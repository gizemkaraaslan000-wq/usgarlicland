using Microsoft.EntityFrameworkCore;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Infrastructure.Data.Seeding;

/// <summary>
/// Header ve Footer menüleri — kasa: Header-Menu, Footer-Menu.
///
/// ── NEDEN SEED, NEDEN BOŞ BAŞLAMIYORUZ ───────────────────────────────────
/// Menü modülünden ÖNCE navigasyon koda gömülüydü ve çalışıyordu. Tabloyu boş
/// bırakıp panelde "menü yok" göstermek, sitede görünen menüyle panelin
/// birbirini yalanlaması demekti — bu projede tekrar tekrar düzelttiğimiz
/// hatanın aynısı. Buradaki satırlar UYDURMA DEĞİL: koddaki menünün birebir
/// karşılığı, dört dildeki metinleriyle birlikte taşınmış hâli.
///
/// ── NEDEN DÖRT DİL DE ONAYLI ─────────────────────────────────────────────
/// TranslationSeedWriter kaynak dışı dilleri NeedsReview + makine çevirisi
/// olarak yazar; doğru kural, çünkü oradaki metinler makine çıktısı.
/// Buradakiler değil: frontend/src/lib/locale.ts içinde ELLE yazılmış ve
/// aylardır sitede yayında olan metinler. Onları "onay bekliyor" saymak,
/// İngilizce gezen ziyaretçiye bir anda Türkçe menü göstermek olurdu.
/// Bu yüzden ayrı yazıcı: IsMachineTranslated = false, Approved.
///
/// ── İDEMPOTENT ───────────────────────────────────────────────────────────
/// Tabloda satır varsa hiç çalışmaz. Yöneticinin panelden yaptığı düzenleme
/// seed tekrar çalıştığında geri gelmez.
/// </summary>
internal static class MenuSeeder
{
    private readonly record struct Label(string Tr, string En, string De, string Ar);

    private readonly record struct Node(
        MenuTargetType TargetType,
        string? RouteKey,
        Label Title,
        Node[]? Children = null);

    /// <summary>Üst menü — SiteHeader.tsx'teki `nav` dizisinin birebir karşılığı.</summary>
    private static readonly Node[] Header =
    [
        new(MenuTargetType.Route, "home", new("Ana Sayfa", "Home", "Startseite", "الصفحة الرئيسية")),
        new(MenuTargetType.Route, "products", new("Ürünler", "Products", "Produkte", "المنتجات")),
        new(MenuTargetType.Route, "taskopru", new("Taşköprü Farkı", "The Taşköprü Difference", "Der Taşköprü-Unterschied", "ما يميّز طاشكوپرو")),
        new(MenuTargetType.Route, "about", new("Hikayemiz", "Our Story", "Unsere Geschichte", "قصتنا")),
        new(MenuTargetType.Route, "quality", new("Kalite ve İhracat", "Quality & Export", "Qualität und Export", "الجودة والتصدير")),
        new(MenuTargetType.Route, "contact", new("İletişim", "Contact", "Kontakt", "اتصل بنا")),
    ];

    /// <summary>
    /// Alt menü — SiteFooter.tsx'teki iki sütunun karşılığı.
    ///
    /// Üst seviye öğe bir SÜTUNDUR (Heading, bağlantısız); alt öğeleri o
    /// sütunun bağlantılarıdır. Kasa Footer-Menu §2 ayrı bir `sutunBasligi`
    /// alanı öneriyordu; hiyerarşi bunu zaten veriyor.
    ///
    /// Yasal sütun (§4.5: gizlilik, şartlar, çerez) BİLİNÇLİ OLARAK YOK:
    /// o sayfalar henüz yazılmadı ve olmayan sayfaya menü öğesi açmak kırık
    /// bağlantı üretirdi. Sayfalar girilince panelden eklenir.
    /// </summary>
    private static readonly Node[] Footer =
    [
        new(MenuTargetType.Heading, null,
            new("Site Haritası", "Site Map", "Sitemap", "خريطة الموقع"),
            [
                new(MenuTargetType.Route, "home", new("Ana Sayfa", "Home", "Startseite", "الصفحة الرئيسية")),
                new(MenuTargetType.Route, "products", new("Ürünler", "Products", "Produkte", "المنتجات")),
                new(MenuTargetType.Route, "quote", new("Teklif İsteyin", "Request a Quote", "Angebot anfordern", "اطلب عرض سعر")),
                new(MenuTargetType.Route, "taskopru", new("Taşköprü Farkı", "The Taşköprü Difference", "Der Taşköprü-Unterschied", "ما يميّز طاشكوپرو")),
                new(MenuTargetType.Route, "about", new("Hikayemiz", "Our Story", "Unsere Geschichte", "قصتنا")),
                new(MenuTargetType.Route, "quality", new("Kalite ve İhracat", "Quality & Export", "Qualität und Export", "الجودة والتصدير")),
                new(MenuTargetType.Route, "contact", new("İletişim", "Contact", "Kontakt", "اتصل بنا")),
            ]),

        new(MenuTargetType.Heading, null,
            new("Kaynaklar", "Resources", "Ressourcen", "الموارد"),
            [
                new(MenuTargetType.Route, "faq", new("Sık Sorulan Sorular", "FAQ", "Häufige Fragen", "الأسئلة الشائعة")),
                new(MenuTargetType.Route, "catalog", new("E-Katalog", "Catalogues", "Kataloge", "الكتالوجات")),
                new(MenuTargetType.Route, "gallery", new("Foto Galeri", "Photo Gallery", "Fotogalerie", "معرض الصور")),
            ]),
    ];

    public static async Task SeedAsync(AppDbContext db, CancellationToken ct)
    {
        if (await db.MenuItems.AnyAsync(ct)) return;

        var languages = await db.Languages
            .Select(l => new { l.Id, l.Code })
            .ToListAsync(ct);

        // Diller seed edilmemişse menü metinsiz kalırdı; hiç kurmuyoruz.
        if (languages.Count == 0) return;

        var byCode = languages.ToDictionary(l => l.Code, l => l.Id, StringComparer.OrdinalIgnoreCase);

        await WriteAsync(db, byCode, MenuLocation.Header, Header, parentId: null, ct);
        await WriteAsync(db, byCode, MenuLocation.Footer, Footer, parentId: null, ct);
    }

    private static async Task WriteAsync(
        AppDbContext db,
        Dictionary<string, int> languages,
        MenuLocation location,
        Node[] nodes,
        int? parentId,
        CancellationToken ct)
    {
        var order = 1;

        foreach (var node in nodes)
        {
            var item = new MenuItem
            {
                Location = location,
                ParentId = parentId,
                TargetType = node.TargetType,
                RouteKey = node.RouteKey,
                SortOrder = order++,
                IsPublished = true,
            };

            db.MenuItems.Add(item);
            await db.SaveChangesAsync(ct);

            AddTitle(db, languages, item.Id, node.Title);
            await db.SaveChangesAsync(ct);

            if (node.Children is { Length: > 0 } children)
                await WriteAsync(db, languages, location, children, item.Id, ct);
        }
    }

    private static void AddTitle(
        AppDbContext db,
        Dictionary<string, int> languages,
        int itemId,
        Label label)
    {
        var key = new TranslationKey
        {
            KeyName = $"menu.item.{itemId}.title",
            Module = TranslationModule.Common,
            ContextNote = "Menü öğesinin görünen adı. Kısa tutulur; menüde tek satıra sığmalı.",
            EntityType = "MenuItem",
            EntityId = itemId,
            FieldName = "Title",
            Values = [],
        };

        foreach (var (code, value) in new[]
                 {
                     ("tr", label.Tr), ("en", label.En), ("de", label.De), ("ar", label.Ar),
                 })
        {
            if (!languages.TryGetValue(code, out var languageId)) continue;

            key.Values.Add(new TranslationValue
            {
                LanguageId = languageId,
                Value = value,
                // Dördü de Approved: bunlar makine çevirisi değil, siteden
                // taşınan ve aylardır yayında olan metinler (bkz. sınıf notu).
                Status = TranslationStatus.Approved,
                IsMachineTranslated = false,
                ApprovedAt = SeedConstants.SeedTimestamp,
                // Onaylayan kullanıcı YOK: panelden değil seed'den geldi.
                ApprovedByUserId = null,
            });
        }

        db.TranslationKeys.Add(key);
    }
}
