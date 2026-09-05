using Microsoft.EntityFrameworkCore;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Infrastructure.Data.Seeding;

/// <summary>
/// Anasayfanın anlatı dizeleri (Module = Marketing).
///
/// Metinler MÜŞTERİ KATALOĞUNDAN doğrulanmıştır ve birebir seed edilir; bu
/// dosyada yeni sayı, oran, tarih veya iddia ÜRETİLMEZ (_DOCS/DATA_MODELS.md §0).
/// Sertifika numarası, laboratuvar değeri, iletişim bilgisi gibi doğrulanabilir
/// olgular buraya değil, kendi tablolarına yazılır ve /api/public/company ucundan
/// gelir.
///
/// ⚠ YALNIZCA TÜRKÇE seed edilir. EN/DE/AR karşılıkları panelden çevirmen
/// tarafından girilecektir; makine çevirisi ya da tahmin seed EDİLMEZ. Çevirisi
/// olmayan dilde paket varsayılan dile (tr) düşer — public sitede boş metin
/// görünmez (TranslationBundleBuilder).
///
/// Kaynak dil her zaman Approved kabul edilir (TranslationsController.Upsert ile
/// aynı kural): referans metnin "taslak" olması anlamsızdır ve Approved olmayan
/// değer public pakete hiç girmez.
///
/// İdempotent: anahtar adı zaten varsa o satıra DOKUNULMAZ. Böylece seed'in
/// tekrar çalışması editörün elle düzelttiği metni geri almaz.
/// </summary>
internal static class TranslationDataSeeder
{
    /// <summary>
    /// (Anahtar, Türkçe metin, çevirmen notu).
    ///
    /// Anahtar adları nokta ile bölümlenir ("home.whyus.1.title"); paket düz
    /// sözlük döndürür, ağaçlamayı istemci yapar (TranslationBundleDto).
    /// </summary>
    private static readonly (string Key, string Value, string ContextNote)[] HomeStrings =
    [
        ("home.hero.headline",
         "Taşköprü toprağında üç kuşak.",
         "Anasayfa açılış başlığı. Yer adı (Taşköprü) çevrilmez; sözlükte korunan terimdir."),

        ("home.hero.body",
         "Üç kuşaktır aynı toprakta çalışıyoruz. Kendi 200–220 dekarlık tarlamızda yetiştirdiğimiz "
         + "Taşköprü sarımsağını elle dikiyor, kendi depomuzda kurutuyor, kendi ekipmanımızla "
         + "filelenip sevk edilene kadar hiçbir aşamasını başkasına bırakmıyoruz.",
         "Anasayfa açılış paragrafı. 200–220 dekar müşteri kataloğundan doğrulanmıştır; "
         + "sayı çeviride DEĞİŞTİRİLMEZ, birim hedef pazara uyarlanmaz (dekar kalır)."),

        ("home.gi.heading",
         "Adı toprağına tescilli bir sarımsak.",
         "Coğrafi işaret bölümünün başlığı. Resmi ve prestijli ton korunmalıdır."),

        ("home.gi.body1",
         "Coğrafi işaret, bir ürünün adını ait olduğu yere bağlar: menşe adı tescili yalnızca o "
         + "yörede, o yöntemle üretilen ürüne verilir ve kayıt Türk Patent ve Marka Kurumu "
         + "nezdinde tutulur.",
         "Hukuki tanım. \"Menşe adı\" ve \"coğrafi işaret\" hedef dilin RESMİ terimleriyle "
         + "karşılanmalıdır (AB mevzuatında PDO / PGI). Kurum adı çevrilmez."),

        ("home.gi.body2",
         "Taşköprü sarımsağı Türkiye'nin Avrupa'da coğrafi işaret tescilli 9 ürününden biridir.",
         "Sayı müşteri kataloğundan doğrulanmıştır; çeviride DEĞİŞTİRİLMEZ ve yuvarlanmaz."),

        ("home.whyus.heading",
         "Neden biz?",
         "Dört maddelik farklılaşma bölümünün başlığı."),

        ("home.whyus.1.title",
         "Kendi tarlamız",
         "Kart başlığı. Kısa tutulmalıdır; kart düzeni tek satır varsayar."),

        ("home.whyus.1.body",
         "200–220 dekarlık kendi arazimizde üretiyoruz. Dikim elle yapılır, sulama yer altı "
         + "hatlarından verilir.",
         "200–220 dekar müşteri kataloğundan doğrulanmıştır; sayı ve birim değiştirilmez."),

        ("home.whyus.2.title",
         "Katkısız üretim",
         "Kart başlığı. \"Katkısız\" bir üretim yöntemi anlatır; sertifika iddiası DEĞİLDİR — "
         + "hedef dilde tescilli bir kalite etiketine (ör. \"organic\", \"bio\") çevrilmemelidir."),

        ("home.whyus.2.body",
         "Hormon kullanılmaz. Toprağın beslenmesi hayvansal gübreyle sağlanır — üç kuşaktır aynı yöntem.",
         "Yöntem anlatısı. Yasal/etiket iddiasına dönüştürülmemelidir."),

        ("home.whyus.3.title",
         "Uzun raf ömrü",
         "Kart başlığı."),

        ("home.whyus.3.body",
         "Doğal kurutma ve havalandırmalı depolama sayesinde 8–10 ay raf ömrü; uzun deniz yoluna dayanır.",
         "8–10 ay değeri çeşit özelliklerinden (VarietalSpecification) gelir; çeviride değiştirilmez."),

        ("home.whyus.4.title",
         "Tam kontrol",
         "Kart başlığı."),

        ("home.whyus.4.body",
         "Dikimden ihracata kadar her aşama kendi ekipmanımız ve kendi personelimizle yürütülür.",
         "Üretim döngüsünün (ProcessStep) uçtan uca sahipliğini anlatır."),
    ];

    public static async Task SeedAsync(AppDbContext db, CancellationToken ct)
    {
        var source = await db.Languages.FirstOrDefaultAsync(l => l.IsDefault, ct);

        // Varsayılan dil yoksa referans seed'i hiç çalışmamıştır; anahtarı
        // değersiz bırakmak yerine hiç oluşturmuyoruz.
        if (source is null) return;

        var keyNames = HomeStrings.Select(s => s.Key).ToArray();

        var existing = await db.TranslationKeys
            .Where(k => keyNames.Contains(k.KeyName))
            .Select(k => k.KeyName)
            .ToListAsync(ct);

        var known = new HashSet<string>(existing, StringComparer.Ordinal);

        var added = HomeStrings
            .Where(s => !known.Contains(s.Key))
            .Select(s => new TranslationKey
            {
                KeyName = s.Key,
                Module = TranslationModule.Marketing,
                ContextNote = s.ContextNote,

                // Statik arayüz dizesi: bir kayda bağlı değil.
                EntityType = null,
                EntityId = null,
                FieldName = null,

                Values =
                [
                    new TranslationValue
                    {
                        LanguageId = source.Id,
                        Value = s.Value,
                        Status = TranslationStatus.Approved,
                        IsMachineTranslated = false,
                        ApprovedAt = SeedConstants.SeedTimestamp,

                        // Onaylayan kullanıcı YOK: bu metin panelden değil,
                        // müşteri kataloğundan geldi. Uydurma bir kullanıcı
                        // damgası denetim izini yanıltırdı.
                        ApprovedByUserId = null,
                    },
                ],
            })
            .ToList();

        if (added.Count == 0) return;

        db.TranslationKeys.AddRange(added);
        await db.SaveChangesAsync(ct);
    }
}
