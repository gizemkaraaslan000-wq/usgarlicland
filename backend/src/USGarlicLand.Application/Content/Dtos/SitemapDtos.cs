namespace USGarlicLand.Application.Content;

/// <summary>
/// Haritaya girecek tek bir adres. Tam URL DEĞİL, yalnızca adres parçası —
/// yayın adresi (alan adı) frontend'in ortam değişkeninde durur, backend onu
/// bilmez ve bilmemelidir.
/// </summary>
public record SitemapEntryDto(string Slug, DateTime LastModified);

/// <summary>
/// Liste sayfalarının son değişiklik tarihleri.
///
/// Kasa §4.3: "Her kayda bugünün tarihini yazmak sinyali değersizleştirir."
/// Liste sayfasının kendi tarihi yoktur; içindeki kayıtların en yenisi ise
/// gerçek bir tarihtir. Hiç kayıt yoksa `null` — o zaman `lastModified`
/// alanı HİÇ yazılmaz, uydurulmaz.
/// </summary>
public record SitemapSectionDatesDto(
    DateTime? Products,
    DateTime? Albums,
    DateTime? Faq,
    DateTime? Catalogs,
    DateTime? Videos);

public record SitemapDataDto(
    IReadOnlyList<SitemapEntryDto> Products,
    IReadOnlyList<SitemapEntryDto> Albums,
    /// <summary>Serbest içerik sayfaları; `ExcludeFromSearch` olanlar dışarıda.</summary>
    IReadOnlyList<SitemapEntryDto> Pages,
    IReadOnlyList<SitemapEntryDto> Videos,
    SitemapSectionDatesDto Sections);
