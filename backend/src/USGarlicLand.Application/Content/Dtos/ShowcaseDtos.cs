using System.ComponentModel.DataAnnotations;

namespace USGarlicLand.Application.Content;

/*
 * Vitrin içerik modülleri: SSS, Özellikler, Sayaçlar.
 *
 * Panel DTO'ları KAYNAK DİLDEKİ (Türkçe) metni taşır. Çevirileri panel bu
 * ekrandan değil, Çeviriler ekranından yönetir — aynı metnin iki yerden
 * yazılabilmesi, çeviri onay kapısının etrafından dolaşmak demek olurdu.
 */

// ─────────────────────────────── SSS ───────────────────────────────

public record FaqItemDto(
    int Id,
    string Slug,
    string? Question,
    string? Answer,
    int SortOrder,
    bool ShowOnHome,
    bool IsPublished,
    /// <summary>Kaç dilde onaylı çevirisi var. Panel "3/4 dil" diye gösterir.</summary>
    int ApprovedLanguageCount,
    int TotalLanguageCount);

public record UpsertFaqItemRequest
{
    [Required(ErrorMessage = "Soru zorunludur.")]
    [MaxLength(300, ErrorMessage = "Soru en fazla 300 karakter olabilir.")]
    public string Question { get; init; } = null!;

    /// <summary>
    /// Düz metin. Paragraflar satır sonuyla ayrılır; HTML kabul edilmez ve
    /// ekranda etiket olarak değil metin olarak basılır.
    /// </summary>
    [Required(ErrorMessage = "Cevap zorunludur.")]
    [MaxLength(4000, ErrorMessage = "Cevap en fazla 4000 karakter olabilir.")]
    public string Answer { get; init; } = null!;

    public bool ShowOnHome { get; init; }
    public bool IsPublished { get; init; }
}

// ─────────────────────────────── Özellikler ───────────────────────────────

public record SiteFeatureDto(
    int Id,
    string Slug,
    string IconKey,
    string? Title,
    string? Summary,
    int SortOrder,
    bool ShowOnHome,
    bool IsPublished,
    int ApprovedLanguageCount,
    int TotalLanguageCount);

public record UpsertSiteFeatureRequest
{
    [Required(ErrorMessage = "İkon seçilmelidir.")]
    [MaxLength(60)]
    public string IconKey { get; init; } = null!;

    /// <summary>Kasa §4.4: kart tasarımı sabit, uzun başlık taşar. Sınır 40.</summary>
    [Required(ErrorMessage = "Başlık zorunludur.")]
    [MaxLength(40, ErrorMessage = "Başlık en fazla 40 karakter olabilir; kart taşar.")]
    public string Title { get; init; } = null!;

    [MaxLength(300, ErrorMessage = "Spot en fazla 300 karakter olabilir.")]
    public string? Summary { get; init; }

    public bool ShowOnHome { get; init; }
    public bool IsPublished { get; init; }
}

// ─────────────────────────────── Sayaçlar ───────────────────────────────

public record SiteCounterDto(
    int Id,
    string Slug,
    string? Label,
    int Value,
    string? Suffix,
    string? IconKey,
    bool IsAnimated,
    int SortOrder,
    bool IsPublished,
    /// <summary>Kasa §4.5: sayaçlar eskir. Panel uzun süredir güncellenmemişi işaretler.</summary>
    DateTime? UpdatedAt,
    int ApprovedLanguageCount,
    int TotalLanguageCount);

public record UpsertSiteCounterRequest
{
    [Required(ErrorMessage = "Etiket zorunludur.")]
    [MaxLength(200, ErrorMessage = "Etiket en fazla 200 karakter olabilir.")]
    public string Label { get; init; } = null!;

    /// <summary>Kasa §4.2: değer sayıdır. Negatif sayaç anlamsızdır.</summary>
    [Range(0, int.MaxValue, ErrorMessage = "Değer sıfır veya daha büyük bir tam sayı olmalıdır.")]
    public int Value { get; init; }

    [MaxLength(5, ErrorMessage = "Son ek en fazla 5 karakter olabilir.")]
    public string? Suffix { get; init; }

    [MaxLength(60)]
    public string? IconKey { get; init; }

    /// <summary>Kasa §4.4: yıl gibi sabit değerlerde animasyon kapatılır.</summary>
    public bool IsAnimated { get; init; } = true;

    public bool IsPublished { get; init; }
}

// ─────────────────────────────── Ortak ───────────────────────────────

/// <summary>
/// Sıra değişikliği. Sürükle-bırak yerine bir adım yukarı/aşağı taşıma:
/// klavyeyle de çalışır ve tek istekte sunucuda yer değiştirir.
/// </summary>
public record MoveRequest
{
    public bool Up { get; init; }
}

// ─────────────────────────────── Public ───────────────────────────────

public record PublicFaqItemDto(string Slug, string Question, string Answer);

public record PublicSiteFeatureDto(string Slug, string IconKey, string Title, string? Summary);

public record PublicSiteCounterDto(string Slug, string Label, int Value, string? Suffix, string? IconKey, bool IsAnimated);

// ─────────────────────────────── Çerez rıza bandı ───────────────────────────────

/// <param name="GatedTrackers">
/// Kasa §6: yönetici neyin engellendiğini bilmeli. Liste sunucudan gelir ve
/// yalnızca GERÇEKTEN yapılandırılmış izleyicileri "etkin" işaretler.
/// </param>
public record CookieConsentSettingsDto(
    bool IsEnabled,
    int? PolicyPageId,
    string? PolicyPageSlug,
    string? PolicyPageName,
    int RetentionMonths,
    IReadOnlyList<GatedTrackerDto> GatedTrackers);

/// <param name="IsConfigured">
/// false = bu izleyici hiç kurulmamış; onay verilse de yüklenecek bir şey yok.
/// </param>
public record GatedTrackerDto(string Name, string Purpose, bool IsConfigured);

public record UpdateCookieConsentRequest
{
    public bool IsEnabled { get; init; }

    /// <summary>Kasa §4.6: hedef sayfa kaydından seçilir, elle URL yazılmaz.</summary>
    public int? PolicyPageId { get; init; }

    /// <summary>Kasa §4.3: makul olmalı, sonsuz değil.</summary>
    [System.ComponentModel.DataAnnotations.Range(1, 24,
        ErrorMessage = "Tercih saklama süresi 1 ile 24 ay arasında olmalıdır.")]
    public int RetentionMonths { get; init; } = 12;
}

public record PublicCookieConsentDto(bool IsEnabled, string? PolicyPageSlug, int RetentionMonths);

// ─────────────────────────────── Bakım modu ───────────────────────────────

public record MaintenanceMessageDto(int LanguageId, string LanguageCode, string LanguageName, string Title, string? Body);

public record MaintenanceSettingsDto(
    bool IsEnabled,
    DateTime? EstimatedEndUtc,
    string? ContactLine,
    bool ShowBrand,
    IReadOnlyList<MaintenanceMessageDto> Messages);

public record UpdateMaintenanceRequest
{
    public bool IsEnabled { get; init; }
    public DateTime? EstimatedEndUtc { get; init; }

    [System.ComponentModel.DataAnnotations.MaxLength(200)]
    public string? ContactLine { get; init; }

    public bool ShowBrand { get; init; } = true;

    /// <summary>Dil başına metin. Başlığı boş olan dil KAYDEDİLMEZ.</summary>
    public UpsertMaintenanceMessage[] Messages { get; init; } = [];
}

public record UpsertMaintenanceMessage
{
    public int LanguageId { get; init; }

    [System.ComponentModel.DataAnnotations.MaxLength(200)]
    public string? Title { get; init; }

    [System.ComponentModel.DataAnnotations.MaxLength(1000)]
    public string? Body { get; init; }
}

/// <summary>
/// Bakım sayfasını basacak olan vekil (proxy) için. ANONİM ve bakım
/// sırasında da açık kalır — kapalı olsaydı vekil durumu hiç öğrenemezdi.
/// </summary>
public record PublicMaintenanceDto(
    bool IsEnabled,
    DateTime? EstimatedEndUtc,
    string? ContactLine,
    bool ShowBrand,
    IReadOnlyList<PublicMaintenanceMessageDto> Messages);

public record PublicMaintenanceMessageDto(string LanguageCode, string Title, string? Body);
