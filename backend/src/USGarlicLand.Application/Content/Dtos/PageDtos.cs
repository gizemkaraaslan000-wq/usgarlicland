using System.ComponentModel.DataAnnotations;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Application.Content;

/// <summary>
/// Panel listesi. Kasa §6: "Liste ekranında TAM ADRES görünmeli — içerikçi
/// hangi sayfanın nerede olduğunu başlıktan değil adresten anlar."
/// </summary>
public record PageListItemDto(
    int Id,
    string Slug,
    string InternalName,
    PageStatus Status,
    bool ExcludeFromSearch,
    int SortOrder,
    DateTime? ContentUpdatedAt,
    /// <summary>Kaynak dildeki başlık; girilmemişse null.</summary>
    string? Title,
    /// <summary>Metni girilmiş dil sayısı — hangi sayfanın yarım kaldığını gösterir.</summary>
    int FilledLanguageCount,
    int LanguageCount);

public record PageTextDto(
    int LanguageId,
    string LanguageCode,
    string LanguageName,
    string Title,
    string Body,
    string? MetaDescription);

public record PageDetailDto(
    int Id,
    string Slug,
    string InternalName,
    PageStatus Status,
    bool ExcludeFromSearch,
    int SortOrder,
    DateTime? ContentUpdatedAt,
    /// <summary>Şerit arka planı — kasa Sayfa-Basliklari §2 "arkaPlanGorsel".</summary>
    int? HeroMediaAssetId,
    string? HeroImageUrl,
    IReadOnlyList<string> PreviousSlugs,
    IReadOnlyList<PageTextDto> Texts);

public record UpsertPageRequest
{
    [Required, MaxLength(150)]
    public string InternalName { get; init; } = null!;

    /// <summary>
    /// Kasa §4.2: slug ELLE düzenlenebilir. Diğer modüllerde başlıktan türetilip
    /// kilitlenir; burada içerikçinin `/gizlilik` gibi kısa bir adres istemesi
    /// olağandır. Boş bırakılırsa panel adından türetilir.
    /// </summary>
    [MaxLength(120)]
    public string? Slug { get; init; }

    public PageStatus Status { get; init; } = PageStatus.Draft;
    public bool ExcludeFromSearch { get; init; }
    public int SortOrder { get; init; }

    /// <summary>
    /// Şeridin arka plan görseli — kasa Sayfa-Basliklari §2 "arkaPlanGorsel".
    /// Medya kitaplığından seçilir; yükleme Medya ekranında yapılır ve imza
    /// doğrulaması orada çalışır. Yalnızca GÖRSEL kabul edilir.
    /// </summary>
    public int? HeroMediaAssetId { get; init; }

    public UpsertPageText[] Texts { get; init; } = [];
}

public record UpsertPageText
{
    public int LanguageId { get; init; }

    [MaxLength(200)]
    public string? Title { get; init; }

    /// <summary>
    /// Zengin metin. SUNUCUDA TEMİZLENİR (kasa §4.4) — gelen HTML olduğu gibi
    /// saklanmaz. Sınır yüksek çünkü yasal metinler uzundur.
    /// </summary>
    [MaxLength(60000)]
    public string? Body { get; init; }

    [MaxLength(300)]
    public string? MetaDescription { get; init; }
}

/// <summary>Silme öncesi uyarı — kasa §3: "bu sayfaya şu yerlerden bağlantı var".</summary>
public record PageReferenceDto(string Surface, string Description);

// ── Public ───────────────────────────────────────────────────────────────

public record PublicPageDto(
    string Slug,
    string Title,
    /// <summary>Temizlenmiş HTML.</summary>
    string Body,
    string? MetaDescription,
    bool ExcludeFromSearch,
    DateTime? ContentUpdatedAt,
    /// <summary>Dekoratif şerit görseli; kasa §9 gereği CSS arka planı olarak basılır.</summary>
    string? HeroImageUrl);

/// <summary>Kasa §8 `sayfalariListele`: menü kurmak için.</summary>
public record PublicPageSummaryDto(string Slug, string Title);
