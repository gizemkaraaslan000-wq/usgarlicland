using System.ComponentModel.DataAnnotations;

namespace USGarlicLand.Application.Content;

// ── Panel ────────────────────────────────────────────────────────────────

/// <summary>
/// Panel satırı. "Sitede görünüyor mu" sorusunun cevabı hesaplanmış olarak
/// gelir (<see cref="IsPublished"/>) — panelin kuralı kendisi yeniden kurması,
/// public uçla sessizce ayrışmasının en kısa yoludur.
/// </summary>
public record CertificateDto(
    int Id,
    string Name,
    string? Standard,
    string? CertificateNumber,
    string? IssuingBody,
    DateOnly? ValidFrom,
    DateOnly? ValidUntil,
    bool IsVerified,
    bool IsActive,
    int SortOrder,
    string? SourceNote,
    int? ScanMediaAssetId,
    /// <summary>Panel önizlemesi: önizleme varsa o, yoksa orijinal.</summary>
    string? ScanPreviewUrl,
    int? ScanWidth,
    int? ScanHeight,
    int? DocumentMediaAssetId,
    string? DocumentFileName,
    /// <summary>Aktif + doğrulanmış + taraması var → sitede görünür.</summary>
    bool IsPublished,
    /// <summary>Geçerlilik tarihi geçmiş. Otomatik yayından kaldırılmaz (kasa §3).</summary>
    bool IsExpired,
    /// <summary>Taramanın kısa kenarı alt sınırın altında (kasa §4.4).</summary>
    bool IsLowResolution);

public record UpsertCertificateRequest
{
    [Required, MaxLength(120)]
    public string Name { get; init; } = null!;

    [MaxLength(120)]
    public string? Standard { get; init; }

    [MaxLength(60)]
    public string? CertificateNumber { get; init; }

    [MaxLength(200)]
    public string? IssuingBody { get; init; }

    public DateOnly? ValidFrom { get; init; }
    public DateOnly? ValidUntil { get; init; }

    /// <summary>Yalnızca görsel (kasa §2: belge görseli).</summary>
    public int? ScanMediaAssetId { get; init; }

    /// <summary>Yalnızca PDF; isteğe bağlı indirme (kasa §15 "Ekle").</summary>
    public int? DocumentMediaAssetId { get; init; }

    /// <summary>Müşteri bu belgeyi yazılı olarak beyan etti mi.</summary>
    public bool IsVerified { get; init; }

    public bool IsActive { get; init; } = true;

    [MaxLength(500)]
    public string? SourceNote { get; init; }
}

/// <summary>Silme sonucu: dosyalara gerçekte ne olduğu (bkz. TeamDeleteResultDto).</summary>
public record CertificateDeleteResultDto(bool ScanDeleted, bool DocumentDeleted);

// ── Public ───────────────────────────────────────────────────────────────

/// <summary>
/// Kasa Belgeler §8: id, başlık, küçük ve büyük adres, sıra — İKİ BOYUT
/// BİRDEN döner ki istemci büyütme için ikinci çağrı yapmasın. Dil
/// parametresi yoktur; belgeler dilden bağımsızdır (§11).
///
/// Büyük görselin en/boyu da döner: ışık kutusu dikey bir A4'ü yer ayırarak
/// açabilsin, görsel inerken sayfa zıplamasın.
/// </summary>
public record PublicCertificateDto(
    int Id,
    string Name,
    string? Standard,
    string? CertificateNumber,
    string? IssuingBody,
    DateOnly? ValidUntil,
    string ThumbnailUrl,
    string FullUrl,
    int? FullWidth,
    int? FullHeight,
    /// <summary>PDF varsa public indirme adresi (yalnızca yayındaki belge için açık).</summary>
    string? DocumentUrl,
    int SortOrder);
