using System.ComponentModel.DataAnnotations;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Application.Catalog;

/// <summary>
/// Ürüne bağlı belge. Panelin "Belgeler ve Sertifikalar" bölümünü besler.
/// Dosyanın kendisi MediaAsset'te (private depoda) durur.
/// </summary>
public record ProductDocumentDto(
    int Id,
    int ProductId,
    ProductDocumentType DocumentType,
    int? LanguageId,
    string? LanguageCode,
    int MediaAssetId,
    string OriginalFileName,
    long FileSizeBytes,
    int? PageCount,
    int Version,
    bool IsCurrent,
    ProductDocumentStatus Status,
    DateOnly? ValidFrom,
    DateOnly? ValidUntil,
    string? DocumentNumber,
    string? IssuingBody,
    bool IsPubliclyDownloadable,
    DateTime CreatedAt,
    int? UploadedByUserId,
    string? UploadedByUserFullName,
    /// <summary>Geçerlilik tarihi geçmiş mi — panel bunu uyarı olarak gösterir.</summary>
    bool IsExpired);

/// <summary>
/// Zorunlu belge listesi ve durumu — panelin "Eksik Evrak" rozetini besler.
/// Hangi türlerin zorunlu olduğu iş kuralıdır, istemciden gelmez.
/// </summary>
public record ProductDocumentChecklistDto(
    ProductDocumentType DocumentType,
    string Label,
    bool IsRequired,
    bool IsUploaded,
    bool IsExpired,
    int? ProductDocumentId,
    int? Version);

public record ProductDocumentUploadMetadata
{
    public ProductDocumentType DocumentType { get; init; } = ProductDocumentType.SpecSheet;

    /// <summary>Dil bazlı varyant (TR föyü, EN föyü). Boşsa dil bağımsız belge.</summary>
    [MaxLength(5)]
    public string? LanguageCode { get; init; }

    [MaxLength(100)]
    public string? DocumentNumber { get; init; }

    [MaxLength(200)]
    public string? IssuingBody { get; init; }

    public DateOnly? ValidFrom { get; init; }
    public DateOnly? ValidUntil { get; init; }

    /// <summary>
    /// Public sitede indirilebilir mi. Varsayılan FALSE: analiz raporu ve sertifika
    /// taraması bilinçli bir karar olmadan yayınlanmaz.
    /// </summary>
    public bool IsPubliclyDownloadable { get; init; }

    /// <summary>
    /// Aynı (ürün, tür, dil) için belge zaten varsa:
    /// true  → yeni SÜRÜM oluşturulur, eskisi arşive düşer (IsCurrent = false)
    /// false → 409 Conflict döner ve kullanıcıya sorulur
    /// Panelde "v4 olarak değiştir" / "yeni dosya olarak ekle" seçimi budur;
    /// sessiz üzerine yazma YOKTUR.
    /// </summary>
    public bool ReplaceAsNewVersion { get; init; }
}

public record UpdateProductDocumentRequest
{
    public ProductDocumentStatus Status { get; init; } = ProductDocumentStatus.Uploaded;

    [MaxLength(100)]
    public string? DocumentNumber { get; init; }

    [MaxLength(200)]
    public string? IssuingBody { get; init; }

    public DateOnly? ValidFrom { get; init; }
    public DateOnly? ValidUntil { get; init; }

    public bool IsPubliclyDownloadable { get; init; }
}

public record VerifyProductHsCodeRequest
{
    public bool IsVerified { get; init; }

    [MaxLength(500)]
    public string? Note { get; init; }
}
