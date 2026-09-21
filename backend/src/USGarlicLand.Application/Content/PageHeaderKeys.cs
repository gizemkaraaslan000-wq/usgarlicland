namespace USGarlicLand.Application.Content;

/// <summary>
/// Başlık şeridi olan sayfaların KAPALI kümesi — kasa Sayfa-Basliklari §4.1:
/// "İçerikçi yeni anahtar uyduramaz — uydurursa hiçbir sayfaya bağlanmayan
/// ölü kayıt olur." Anahtar eklemek geliştiricinin işidir (§5): buraya bir
/// satır + sayfada <c>&lt;PageHeaderStrip pageKey="…"&gt;</c>.
///
/// <see cref="TitleKey"/>: şeritteki h1'in çeviri anahtarı. Panel başlığın
/// NEREDEN düzenlendiğini bununla gösterir (kasa §11: başlık arayüz metni).
///
/// Detay sayfaları (ürün, albüm, video, serbest sayfa) burada YOK: onların
/// üst bölümü kaydın kendisinden gelir (görsel, kırıntı, başlık), şerit
/// ayarı taşıyan bir liste sayfası değildir.
/// </summary>
public static class PageHeaderKeys
{
    public sealed record Entry(string Key, string Label, string Path, string TitleKey);

    public static readonly IReadOnlyList<Entry> All =
    [
        new("products", "Ürünler", "/products", "products.catalog.heading"),
        new("taskopru", "Taşköprü Farkı", "/taskopru", "taskopru.intro.headline"),
        new("about", "Hikayemiz", "/about", "about.intro.headline"),
        new("quality", "Kalite ve İhracat", "/quality", "quality.intro.heading"),
        new("certificates", "Belgeler", "/belgeler", "certificates.intro.heading"),
        new("faq", "Sık Sorulan Sorular", "/sss", "faq.intro.heading"),
        new("catalogs", "E-Katalog", "/e-katalog", "catalog.intro.heading"),
        new("gallery", "Foto Galeri", "/foto-galeri", "gallery.intro.heading"),
        new("videos", "Video Galeri", "/video-galeri", "videos.intro.heading"),
        new("contact", "İletişim", "/contact", "contact.intro.heading"),
        new("quote", "Teklif İsteyin", "/quote", "quote.hero.heading"),
    ];

    public static Entry? Find(string? key) =>
        All.FirstOrDefault(e => string.Equals(e.Key, key, StringComparison.Ordinal));
}
