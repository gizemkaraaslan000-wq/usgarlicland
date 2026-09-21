namespace USGarlicLand.Application.Content;

/// <summary>
/// Menüden seçilebilecek SABİT sayfalar — kasa Header-Menu §12'nin
/// "rota/hedef kataloğu" beklentisi.
///
/// ── NEDEN KAPALI KÜME ────────────────────────────────────────────────────
/// Kasa §4.2: adres elle yazılmamalı. Serbest içerik sayfalarının adresi
/// veritabanından geliyor; koddaki sabit sayfaların ise bir kaydı yok. Bu
/// liste onların kaydı: panel buradan seçer, menü öğesi anahtarı saklar,
/// adres üretim anında buradan çözülür.
///
/// Bir yazım hatası artık sessiz 404 üretemez: anahtar bu kümede yoksa
/// kaydetme reddedilir.
///
/// ── ÜÇ LİSTE, TEK GERÇEK ─────────────────────────────────────────────────
/// Projede sitenin sabit sayfaları üç yerde sayılı:
///   1. burası (menü hedefi)
///   2. Application/Content/ReservedSlugs.cs (serbest sayfa adresi alamaz)
///   3. frontend/src/lib/sitemap.ts → STATIC_ROUTES (site haritası)
/// Üçünü tek kaynağa indirgemek ayrı bir iş; yeni bir sabit sayfa eklendiğinde
/// ÜÇÜNE de eklenmeli. Her üç dosya da bu notu taşıyor.
/// </summary>
public static class MenuRoutes
{
    /// <summary>Anahtar → adres. Adres başında eğik çizgi ile, dil parametresi YOK.</summary>
    private static readonly Dictionary<string, string> Routes = new(StringComparer.OrdinalIgnoreCase)
    {
        ["home"] = "/",
        ["products"] = "/products",
        ["quality"] = "/quality",
        ["about"] = "/about",
        ["taskopru"] = "/taskopru",
        ["contact"] = "/contact",
        ["quote"] = "/quote",
        ["faq"] = "/sss",
        ["catalog"] = "/e-katalog",
        ["gallery"] = "/foto-galeri",
        ["videos"] = "/video-galeri",
        ["certificates"] = "/belgeler",
    };

    /// <summary>Panelde seçenek olarak gösterilecek okunur adlar.</summary>
    private static readonly Dictionary<string, string> Labels = new(StringComparer.OrdinalIgnoreCase)
    {
        ["home"] = "Ana Sayfa",
        ["products"] = "Ürünler",
        ["quality"] = "Kalite ve İhracat",
        ["about"] = "Hikayemiz",
        ["taskopru"] = "Taşköprü Farkı",
        ["contact"] = "İletişim",
        ["quote"] = "Teklif İsteyin",
        ["faq"] = "Sık Sorulan Sorular",
        ["catalog"] = "E-Katalog",
        ["gallery"] = "Foto Galeri",
        ["videos"] = "Video Galeri",
        ["certificates"] = "Belgeler",
    };

    public static bool IsKnown(string? key) => key is not null && Routes.ContainsKey(key);

    public static string? PathFor(string? key) =>
        key is not null && Routes.TryGetValue(key, out var path) ? path : null;

    public static IReadOnlyList<(string Key, string Path, string Label)> All =>
        [.. Routes.Select(r => (r.Key, r.Value, Labels.GetValueOrDefault(r.Key, r.Key)))];
}
