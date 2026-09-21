using USGarlicLand.Domain.Common;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Domain.Entities;

/// <summary>
/// Medya kitaplığındaki tek dosya. Görseller ve PDF'ler aynı tabloda tutulur;
/// tür filtresi MediaType ile yapılır (UI: Tümü / Görseller / PDF'ler / Kullanılmayanlar).
/// </summary>
public class MediaAsset : BaseEntity, ISoftDeletable
{
    /// <summary>Depolamadaki benzersiz ad.</summary>
    public string FileName { get; set; } = null!;

    /// <summary>Yüklenen orijinal ad: "taskopru_file_sarimsak_export_01.jpg"</summary>
    public string OriginalFileName { get; set; } = null!;

    public string StoragePath { get; set; } = null!;
    public string MimeType { get; set; } = null!;
    public long FileSizeBytes { get; set; }
    public MediaType MediaType { get; set; }

    // Görsel meta — UI'da "2400×2400" olarak gösterilir
    public int? Width { get; set; }
    public int? Height { get; set; }

    /// <summary>
    /// Önizleme (küçük boyut) — yalnızca görseller için, yükleme anında
    /// üretilir. Null ise görsel zaten küçüktür ya da üretim başarısız oldu;
    /// her iki durumda da orijinal kullanılır. Büyük boyut orijinalin
    /// kendisidir (kasa Belgeler §4.3, §9).
    /// </summary>
    public string? ThumbnailStoragePath { get; set; }
    public int? ThumbnailWidth { get; set; }
    public int? ThumbnailHeight { get; set; }

    /// <summary>PDF sayfa sayısı — UI'da "PDF · 3 sayfa".</summary>
    public int? PageCount { get; set; }

    /// <summary>SHA-256. Mükerrer yükleme tespiti için unique index.</summary>
    public string? Hash { get; set; }

    public string? Title { get; set; }
    public string? Caption { get; set; }

    /// <summary>
    /// Hiçbir yerde kullanılmıyor mu — UI'daki "Kullanılmayanlar (6)" filtresi.
    /// Servis katmanında referans sayımıyla güncellenir.
    /// </summary>
    public bool IsUsed { get; set; }

    public int? UploadedByUserId { get; set; }

    public bool IsDeleted { get; set; }
    public DateTime? DeletedAt { get; set; }

    public User? UploadedByUser { get; set; }
    public ICollection<MediaAssetAltText> AltTexts { get; set; } = new List<MediaAssetAltText>();
    public ICollection<MediaAssetTag> Tags { get; set; } = new List<MediaAssetTag>();
    public ICollection<ProductMedia> ProductMedia { get; set; } = new List<ProductMedia>();
}

/// <summary>
/// Dil başına alt metin. Detay çekmecesindeki "Alt metin" alanı 4 locale sekmesi taşır.
/// SEO ve erişilebilirlik için zorunlu.
/// </summary>
public class MediaAssetAltText : BaseEntity
{
    public int MediaAssetId { get; set; }
    public int LanguageId { get; set; }
    public string AltText { get; set; } = null!;

    public MediaAsset MediaAsset { get; set; } = null!;
    public Language Language { get; set; } = null!;
}

/// <summary>Etiket. Medya aramasında "dosya adı VEYA etikete göre" arandığı için gerekli.</summary>
public class MediaTag : BaseEntity
{
    public string Name { get; set; } = null!;
    public string Slug { get; set; } = null!;

    public ICollection<MediaAssetTag> MediaAssets { get; set; } = new List<MediaAssetTag>();
}

public class MediaAssetTag
{
    public int MediaAssetId { get; set; }
    public int MediaTagId { get; set; }

    public MediaAsset MediaAsset { get; set; } = null!;
    public MediaTag MediaTag { get; set; } = null!;
}
