namespace USGarlicLand.Application.Content;

/// <summary>
/// Serbest sayfaya verilemeyecek adresler — kasa: HTML-Sayfalar §4.3.
///
/// ── NEDEN ────────────────────────────────────────────────────────────────
/// Sayfa adresi `/&lt;slug&gt;` biçiminde, yani sitenin köküne yazılıyor
/// (kasa §9: "İkincisi daha temizdir ama §4.3'teki rezerve adres kontrolünü
/// zorunlu kılar"). `/products` adında bir sayfa açılırsa ya ürün listesini
/// gölgeler ya da hiç açılmaz — ikisi de sessizce olur.
///
/// ── LİSTE ELLE TUTULUYOR, BİLİNÇLİ ───────────────────────────────────────
/// Next tarafındaki rota dosyalarını backend'den okumanın bir yolu yok.
/// Yeni bir sabit public sayfa eklendiğinde BURAYA ve
/// `frontend/src/lib/sitemap.ts` içindeki STATIC_ROUTES listesine eklenmeli.
/// İki listeyi tek kaynağa indirgemek ayrı bir iş; şimdilik ikisi de bu notu
/// taşıyor.
///
/// Kontrol yalnızca uyarı değil, KAYDETMEYİ ENGELLER: "dikkat et" diyen bir
/// uyarı, acelesi olan içerikçi tarafından geçilir.
///
/// ⚠ Sitenin sabit sayfaları ÜÇ yerde sayılı: burası, <see cref="MenuRoutes"/>
/// (menü hedefi) ve frontend/src/lib/sitemap.ts (STATIC_ROUTES). Yeni bir
/// sabit sayfa eklendiğinde üçüne de eklenmeli.
/// </summary>
public static class ReservedSlugs
{
    private static readonly HashSet<string> Reserved = new(StringComparer.OrdinalIgnoreCase)
    {
        // Sabit public sayfalar
        "products", "urunler",
        "about", "hakkimizda",
        "contact", "iletisim",
        "quality", "kalite",
        "taskopru",
        "quote", "teklif",
        "sss", "faq",
        "e-katalog", "katalog", "catalogs",
        "foto-galeri", "galeri", "gallery",
        "video-galeri", "video", "videolar", "videos",
        "bulten", "newsletter",
        "belgeler", "certificates", "sertifikalar",

        // Uygulama yolları — sayfa buralara yazılamaz
        "admin", "api", "_next", "uploads",

        // Next'in ürettiği özel dosyalar
        "robots.txt", "sitemap.xml", "favicon.ico", "manifest.json",
        "robots", "sitemap", "favicon",

        // İleride açılması olası yollar; şimdiden kapatmak, açıldığında
        // çakışan bir sayfayla karşılaşmaktan ucuz.
        "blog", "haberler", "news", "search", "arama", "sepet", "cart",
    };

    public static bool IsReserved(string slug) => Reserved.Contains(slug.Trim());

    /// <summary>Panelin gösterebilmesi için; sıralı ve salt okunur.</summary>
    public static IReadOnlyList<string> All => [.. Reserved.OrderBy(x => x, StringComparer.Ordinal)];
}
