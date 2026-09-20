using System.ComponentModel.DataAnnotations;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Application.Content;

// ── Panel ────────────────────────────────────────────────────────────────

public record VideoListItemDto(
    int Id,
    string Slug,
    VideoProvider Provider,
    string VideoKey,
    string? Title,
    string ThumbnailUrl,
    /// <summary>Küçük resim platformdan mı türetildi (kasa §4.3)?</summary>
    bool ThumbnailIsDerived,
    int SortOrder,
    bool ShowOnHome,
    bool IsPublished,
    int ViewCount,
    DateTime? LastCheckedAt,
    /// <summary>Videonun platformdaki adresi — yönetici tek tıkla kontrol edebilsin.</summary>
    string WatchUrl,
    int FilledLanguageCount,
    int LanguageCount);

public record VideoTextDto(
    int LanguageId,
    string LanguageCode,
    string LanguageName,
    string Title,
    string? Summary,
    string? MetaDescription);

public record VideoDetailDto(
    int Id,
    string Slug,
    VideoProvider Provider,
    string VideoKey,
    int? ThumbnailMediaAssetId,
    string ThumbnailUrl,
    bool ThumbnailIsDerived,
    int SortOrder,
    bool ShowOnHome,
    bool IsPublished,
    int ViewCount,
    DateTime? LastCheckedAt,
    string WatchUrl,
    IReadOnlyList<VideoTextDto> Texts);

public record UpsertVideoRequest
{
    /// <summary>
    /// Videonun BAĞLANTISI — kasa §4.2. Ham gömme kodu (iframe) reddedilir;
    /// uygulama bağlantıyı ayrıştırıp sağlayıcı ve kimliği çıkarır.
    /// </summary>
    [Required, MaxLength(500)]
    public string Link { get; init; } = null!;

    /// <summary>Boşsa başlıktan türetilir.</summary>
    [MaxLength(120)]
    public string? Slug { get; init; }

    /// <summary>Boşsa YouTube'da platformdan türetilir; Vimeo'da ZORUNLU (§4.3).</summary>
    public int? ThumbnailMediaAssetId { get; init; }

    public bool ShowOnHome { get; init; }
    public bool IsPublished { get; init; }

    /// <summary>
    /// Yönetici videoyu platformda kontrol etti mi (kasa §3: dış bağımlılık
    /// riski). İşaretlenirse tarih SUNUCUDA damgalanır; istemciden tarih
    /// alınmaz, yoksa "kontrol edildi" damgası uydurulabilirdi.
    /// </summary>
    public bool MarkChecked { get; init; }

    public UpsertVideoText[] Texts { get; init; } = [];

    /*
     * `ViewCount` BİLİNÇLİ OLARAK YOK — kasa §5: "goruntulenme değerini elle
     * değiştirmek: HİÇ KİMSE." Alanın istekte bulunmaması, yetki kontrolüyle
     * korumaktan güçlüdür: yazılacak bir yol yok.
     */
}

public record UpsertVideoText
{
    public int LanguageId { get; init; }

    [MaxLength(200)]
    public string? Title { get; init; }

    [MaxLength(1000)]
    public string? Summary { get; init; }

    [MaxLength(300)]
    public string? MetaDescription { get; init; }
}

/// <summary>Panelde bağlantı yapıştırılır yapıştırılmaz gösterilen önizleme (kasa §6, §14).</summary>
public record VideoLinkPreviewDto(
    VideoProvider Provider,
    string VideoKey,
    string WatchUrl,
    string? DerivedThumbnailUrl,
    /// <summary>Bu sağlayıcıda kendi küçük resmi zorunlu mu (Vimeo).</summary>
    bool RequiresOwnThumbnail,
    /// <summary>Bu video zaten kayıtlıysa o kaydın kimliği — mükerrer ekleme uyarısı.</summary>
    int? ExistingVideoId);

// ── Public ───────────────────────────────────────────────────────────────

/// <summary>
/// Kasa §8: "HAM HTML DÖNMEZ. Sağlayıcı + kimlik döner; istemci kendi
/// oynatıcısını kurar." Mobil uygulama `&lt;iframe&gt;` ile çalışmaz, yerel
/// oynatıcı bileşeni kullanır — parçalanmış model bu yüzden zorunlu.
/// </summary>
public record PublicVideoDto(
    string Slug,
    string Title,
    string? Summary,
    VideoProvider Provider,
    string VideoKey,
    string ThumbnailUrl,
    /// <summary>Oynatıcı yüklenmeden önce gösterilen "platformda aç" adresi (§4.5).</summary>
    string WatchUrl,
    int SortOrder);

public record PublicVideoDetailDto(
    string Slug,
    string Title,
    string? Summary,
    string? MetaDescription,
    VideoProvider Provider,
    string VideoKey,
    string ThumbnailUrl,
    string WatchUrl,
    int ViewCount,
    /// <summary>Kasa §7: "diğer videolar".</summary>
    IReadOnlyList<PublicVideoDto> Others);
