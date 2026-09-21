using System.ComponentModel.DataAnnotations;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Application.Content;

/*
 * Kataloglar ve Foto Galeri.
 *
 * İkisi de dosyalarını MEDYA KİTAPLIĞINDAN alır: istekler medya kimliği
 * taşır, dosyanın kendisini değil. Yükleme Medya ekranından yapılır ve
 * imza doğrulaması, tekilleştirme, orijinal ad saklama orada çalışır.
 */

// ─────────────────────────────── Kataloglar ───────────────────────────────

public record CatalogDto(
    int Id,
    string Slug,
    string? Title,
    int CoverMediaAssetId,
    string? CoverUrl,
    CatalogTargetType TargetType,
    int? FileMediaAssetId,
    /// <summary>Dosya hedefinde indirme adresi; bağlantı hedefinde null.</summary>
    string? FileUrl,
    /// <summary>Kasa §8: kullanıcı mobil veriyle 40 MB indirmeden önce boyutu görmeli.</summary>
    long? FileSizeBytes,
    string? FileOriginalName,
    int? PageCount,
    string? LinkUrl,
    int? LanguageId,
    string? LanguageCode,
    int SortOrder,
    bool IsPublished,
    /// <summary>Kasa §6: hedefi boş ya da kırık katalog listede işaretlenmeli.</summary>
    bool TargetIsResolvable,
    int ApprovedLanguageCount,
    int TotalLanguageCount);

public record UpsertCatalogRequest
{
    [Required(ErrorMessage = "Başlık zorunludur.")]
    [MaxLength(250, ErrorMessage = "Başlık en fazla 250 karakter olabilir.")]
    public string Title { get; init; } = null!;

    [Range(1, int.MaxValue, ErrorMessage = "Kapak görseli seçilmelidir.")]
    public int CoverMediaAssetId { get; init; }

    public CatalogTargetType TargetType { get; init; }

    /// <summary>TargetType = File ise zorunlu; Link ise yok sayılır.</summary>
    public int? FileMediaAssetId { get; init; }

    /// <summary>TargetType = Link ise zorunlu; http/https olmalı.</summary>
    [MaxLength(500, ErrorMessage = "Bağlantı en fazla 500 karakter olabilir.")]
    public string? LinkUrl { get; init; }

    /// <summary>null = her dilde görünür.</summary>
    public int? LanguageId { get; init; }

    public bool IsPublished { get; init; }
}

public record PublicCatalogItemDto(
    string Slug,
    string Title,
    string CoverUrl,
    CatalogTargetType TargetType,
    /// <summary>Kasa §8: her iki tip için de TAM adres; istemci ayrım yapmak zorunda kalmaz.</summary>
    string TargetUrl,
    long? FileSizeBytes,
    int? PageCount);

// ─────────────────────────────── Foto Galeri ───────────────────────────────

public record PhotoAlbumListItemDto(
    int Id,
    string Slug,
    string? Title,
    string? CoverUrl,
    /// <summary>Kasa §6: boş albümler listede hemen fark edilsin; tek sorguda sayılır.</summary>
    int PhotoCount,
    int SortOrder,
    bool ShowOnHome,
    bool IsPublished,
    int ApprovedLanguageCount,
    int TotalLanguageCount);

public record AlbumPhotoDto(
    int Id,
    int MediaAssetId,
    string Url,
    string? AltText,
    int SortOrder);

public record PhotoAlbumDetailDto(
    int Id,
    string Slug,
    string? Title,
    string? MetaDescription,
    int? CoverMediaAssetId,
    string? CoverUrl,
    int SortOrder,
    bool ShowOnHome,
    bool IsPublished,
    IReadOnlyList<AlbumPhotoDto> Photos);

public record UpsertPhotoAlbumRequest
{
    [Required(ErrorMessage = "Albüm başlığı zorunludur.")]
    [MaxLength(200, ErrorMessage = "Başlık en fazla 200 karakter olabilir.")]
    public string Title { get; init; } = null!;

    [MaxLength(300, ErrorMessage = "Meta açıklama en fazla 300 karakter olabilir.")]
    public string? MetaDescription { get; init; }

    /// <summary>Boş bırakılabilir: kasa §4.5, o zaman ilk fotoğraf kapak olur.</summary>
    public int? CoverMediaAssetId { get; init; }

    public bool ShowOnHome { get; init; }
    public bool IsPublished { get; init; }
}

/// <summary>Kasa §4.6: fotoğraflar ÇOKLU seçimle eklenir; tek tek eklemek kabul edilemez iş yükü.</summary>
public record AddAlbumPhotosRequest
{
    [Required]
    [MinLength(1, ErrorMessage = "En az bir görsel seçilmelidir.")]
    public int[] MediaAssetIds { get; init; } = [];
}

public record PublicAlbumSummaryDto(string Slug, string Title, string CoverUrl, int PhotoCount);

/// <param name="Url">Büyük boyut — ışık kutusu.</param>
/// <param name="ThumbUrl">Küçük boyut — ızgara (önizleme yoksa Url ile aynı).</param>
public record PublicAlbumPhotoDto(string Url, string? AltText, string ThumbUrl);

public record PublicAlbumDetailDto(
    string Slug,
    string Title,
    string? MetaDescription,
    string CoverUrl,
    IReadOnlyList<PublicAlbumPhotoDto> Photos);
