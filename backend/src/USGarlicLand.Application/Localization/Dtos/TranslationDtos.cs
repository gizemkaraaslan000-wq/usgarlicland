using System.ComponentModel.DataAnnotations;
using USGarlicLand.Application.Common;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Application.Localization;

// ─────────────────────────────── Diller ───────────────────────────────

public record LanguageDto(
    int Id,
    string Code,
    string NativeName,
    string EnglishName,
    bool IsRtl,
    bool IsDefault,
    bool IsActive,
    int SortOrder);

// ─────────────────────────────── Kapsama ───────────────────────────────

/// <summary>
/// Çeviri editörünün üst kartı: dil başına ilerleme.
/// Panel bu değerleri metre olarak gösterir, bu yüzden yüzde SUNUCUDA hesaplanır —
/// iki ekranın farklı yuvarlama yapması engellenir.
///
/// İKİ AYRI YÜZDE VAR, KARIŞTIRILMAMALI:
///  • CompletionPercent — çevirmenin ilerlemesi. Draft ve NeedsReview de sayılır
///    (TranslationRules.CountsAsTranslated), çünkü editörün önündeki iş bitmiştir.
///  • PublishedPercent  — ziyaretçinin GERÇEKTEN gördüğü oran. Yalnızca Approved
///    sayılır (TranslationRules.IsPublishable), çünkü public paket başka hiçbir
///    durumu yayınlamaz; onaylanmamış anahtar sitede kaynak dile düşer.
/// İkisi ayrı ayrı dönmezse panel "%100" derken site Türkçe gösterir; bu tam da
/// TranslationRules'un başındaki uyarının anlattığı durumdur.
/// </summary>
public record LanguageCoverageDto(
    string LanguageCode,
    string NativeName,
    bool IsRtl,
    bool IsDefault,
    int TotalKeys,
    int TranslatedCount,
    int MissingCount,
    int NeedsReviewCount,
    int OutdatedCount,
    int ApprovedCount,
    int CompletionPercent,
    int PublishedPercent);

public record TranslationCoverageDto(
    string SourceLanguageCode,
    int TotalKeys,
    IReadOnlyList<LanguageCoverageDto> Languages);

// ─────────────────────────────── Dize listesi ───────────────────────────────

/// <summary>
/// Editördeki tek satır: kaynak metin solda kilitli, hedef metin sağda düzenlenebilir.
/// RTL bilgisi burada taşınır ki istemci alan yönünü sunucu kararına göre versin.
/// </summary>
public record TranslationRowDto(
    int TranslationKeyId,
    string KeyName,
    TranslationModule Module,
    string? ContextNote,
    int? MaxLength,
    string? EntityType,
    int? EntityId,
    string? FieldName,

    string SourceLanguageCode,
    string? SourceValue,
    DateTime? SourceUpdatedAt,

    string TargetLanguageCode,
    bool TargetIsRtl,
    string? TargetValue,
    TranslationStatus TargetStatus,
    bool IsMachineTranslated,
    DateTime? TargetUpdatedAt,
    string? TargetUpdatedBy,

    /// <summary>Hedef metin MaxLength'i aşıyor mu — panel sayacı kırmızıya çevirir.</summary>
    bool ExceedsMaxLength,
    int TargetLength);

public class TranslationListQuery : PaginationQuery
{
    /// <summary>Düzenlenecek hedef dil. Zorunlu — editör her zaman tek dile odaklanır.</summary>
    [Required(ErrorMessage = "Hedef dil kodu zorunludur.")]
    public string TargetLanguage { get; set; } = null!;

    /// <summary>
    /// Referans dil. Verilmezse sistemin varsayılan dili (IsDefault) kullanılır.
    /// Çevirmen Türkçe yerine İngilizceyi referans almak isteyebilir.
    /// </summary>
    public string? SourceLanguage { get; set; }

    public TranslationModule? Module { get; set; }
    public TranslationStatus? Status { get; set; }

    /// <summary>Anahtar adında veya kaynak/hedef metin içinde arar.</summary>
    public string? Search { get; set; }

    /// <summary>Yalnızca hiç çevrilmemiş veya kaynağı değişmiş dizeler.</summary>
    public bool OnlyNeedsWork { get; set; }

    public string? EntityType { get; set; }
    public int? EntityId { get; set; }
}

// ─────────────────────────────── Yazma ───────────────────────────────

public record UpsertTranslationRequest
{
    /// <summary>Boş gönderilirse çeviri "Eksik" durumuna döner ve değer silinir.</summary>
    [MaxLength(4000, ErrorMessage = "Çeviri metni 4000 karakteri aşamaz.")]
    public string? Value { get; init; }

    /// <summary>Makine önerisi kabul edildiyse true — panelde "Doğrulanmadı" rozeti çıkar.</summary>
    public bool IsMachineTranslated { get; init; }

    /// <summary>
    /// İnsan onayı. true ise durum Approved, false ise Draft olur.
    /// Kaynak dile yazarken yok sayılır: kaynak her zaman Approved kabul edilir.
    /// </summary>
    public bool Approve { get; init; }
}

public record CreateTranslationKeyRequest
{
    [Required(ErrorMessage = "Anahtar adı zorunludur.")]
    [MaxLength(200)]
    [RegularExpression(@"^[a-zA-Z0-9_.\-]+$",
        ErrorMessage = "Anahtar adı yalnızca harf, rakam, nokta, alt çizgi ve tire içerebilir.")]
    public string KeyName { get; init; } = null!;

    public TranslationModule Module { get; init; } = TranslationModule.Common;

    [MaxLength(500)]
    public string? ContextNote { get; init; }

    [Range(1, 4000, ErrorMessage = "Karakter sınırı 1 ile 4000 arasında olmalıdır.")]
    public int? MaxLength { get; init; }

    [MaxLength(60)]
    public string? EntityType { get; init; }

    public int? EntityId { get; init; }

    [MaxLength(60)]
    public string? FieldName { get; init; }

    /// <summary>Anahtar oluşturulurken kaynak dildeki metni de yazmak için.</summary>
    [MaxLength(4000)]
    public string? SourceValue { get; init; }
}

public record BulkTranslationStatusRequest
{
    [Required]
    [MinLength(1, ErrorMessage = "En az bir dize seçilmelidir.")]
    [MaxLength(500, ErrorMessage = "Tek seferde en fazla 500 dize güncellenebilir.")]
    public int[] TranslationKeyIds { get; init; } = [];

    [Required]
    [MaxLength(5)]
    public string LanguageCode { get; init; } = null!;

    public TranslationStatus Status { get; init; }
}

public record BulkTranslationStatusResult(int UpdatedCount, int SkippedCount, string? Note);

// ─────────────────────────────── Frontend paketi ───────────────────────────────

/// <summary>
/// Next.js'in tükettiği düz sözlük. Anahtar → metin.
///
/// Düz (nested değil) döndürülür: anahtar adları hem "hero_section_headline" hem
/// "home.cta.primary" biçiminde olabiliyor; sunucuda nokta üzerinden ağaçlamak
/// birinci biçimi bozardı. İstemci gerekiyorsa kendi ağaçlamasını yapar.
///
/// Eksik çeviriler varsayılan dile düşer (fallback) — public sitede boş metin
/// gösterilmez. Hangi anahtarların düştüğü FallbackKeys içinde bildirilir ki
/// panel eksikleri raporlayabilsin.
/// </summary>
public record TranslationBundleDto(
    string LanguageCode,
    bool IsRtl,
    string FallbackLanguageCode,
    IReadOnlyDictionary<string, string> Values,
    IReadOnlyList<string> FallbackKeys,
    DateTime GeneratedAt,
    string Version);

// ─────────────────────────────── Sözlük ───────────────────────────────

public record GlossaryTermDto(
    int Id,
    string LanguageCode,
    string SourceTerm,
    string TargetTerm,
    string? Note,
    bool IsProtected);
