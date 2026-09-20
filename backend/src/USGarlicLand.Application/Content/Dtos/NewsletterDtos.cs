using System.ComponentModel.DataAnnotations;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Application.Content;

// ── Public ───────────────────────────────────────────────────────────────

/// <summary>
/// Abonelik formu gösterilebilir mi — e-posta gönderimi yapılandırılmış mı.
/// Çift onay e-posta göndermeyi gerektiriyor; gönderilemiyorsa form
/// ziyaretçiye tutulamayacak bir söz verirdi.
/// </summary>
public record NewsletterAvailabilityDto(bool IsAvailable);

public record NewsletterSubscribeRequest
{
    [Required, EmailAddress, MaxLength(255)]
    public string Email { get; init; } = null!;

    /// <summary>
    /// Ayrı ve açık onay — kasa §4.2. Sunucu da doğrular; istemcideki kutu
    /// tek başına bir süslemedir.
    /// </summary>
    public bool ConsentGiven { get; init; }

    /// <summary>Rıza kanıtı: ziyaretçinin onayladığı METNİN KENDİSİ (§4.1).</summary>
    [MaxLength(500)]
    public string? ConsentText { get; init; }

    /// <summary>Rıza kanıtı: hangi form/sayfa.</summary>
    [MaxLength(100)]
    public string? Source { get; init; }

    [MaxLength(5)]
    public string? LanguageCode { get; init; }

    /// <summary>
    /// Sitenin kökü — doğrulama ve çıkış bağlantısı bununla kurulur.
    /// Backend yayın adresini bilmez. YALNIZCA CORS'ta izin verilen kökenler
    /// kabul edilir.
    /// </summary>
    [MaxLength(300)]
    public string? SiteUrl { get; init; }
}

/// <summary>
/// Kasa §8: "Adresin listede olup olmadığı SIZDIRILMAZ; her durumda aynı
/// yanıt." Bu yüzden tek bir sabit değer döner.
/// </summary>
public record NewsletterSubscribeResultDto(string Result);

public record NewsletterTokenRequest
{
    [MaxLength(100)]
    public string? Token { get; init; }
}

public record NewsletterTokenResultDto(bool Success);

// ── Panel ────────────────────────────────────────────────────────────────

public record SubscriberListItemDto(
    int Id,
    string Email,
    SubscriberStatus Status,
    DateTime SubscribedAt,
    DateTime? ConfirmedAt,
    DateTime? UnsubscribedAt,
    string LanguageCode,
    string? SignupSource,
    /// <summary>Rıza kanıtı: onaylanan metin (§4.1).</summary>
    string? ConsentText);

public record SubscriberSummaryDto(
    int ActiveCount,
    int PendingCount,
    int UnsubscribedCount);

public record NewsletterCampaignTextDto(
    int LanguageId,
    string LanguageCode,
    string LanguageName,
    string Subject,
    string Body);

public record NewsletterCampaignDto(
    int Id,
    string InternalName,
    CampaignStatus Status,
    DateTime? QueuedAt,
    int RecipientCount,
    IReadOnlyList<NewsletterCampaignTextDto> Texts);

public record UpsertCampaignRequest
{
    [Required, MaxLength(150)]
    public string InternalName { get; init; } = null!;

    public UpsertCampaignText[] Texts { get; init; } = [];
}

public record UpsertCampaignText
{
    public int LanguageId { get; init; }

    [MaxLength(300)]
    public string? Subject { get; init; }

    [MaxLength(20000)]
    public string? Body { get; init; }
}

/// <summary>Test gönderimi — kasa §4.5.</summary>
public record CampaignTestRequest
{
    [Required, EmailAddress, MaxLength(255)]
    public string To { get; init; } = null!;

    [MaxLength(5)]
    public string? LanguageCode { get; init; }

    [MaxLength(300)]
    public string? SiteUrl { get; init; }
}

public record CampaignQueueRequest
{
    [MaxLength(300)]
    public string? SiteUrl { get; init; }
}

public record CampaignQueueResultDto(int RecipientCount);
