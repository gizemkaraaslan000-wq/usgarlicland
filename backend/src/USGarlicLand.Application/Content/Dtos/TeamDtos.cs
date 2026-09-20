using System.ComponentModel.DataAnnotations;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Application.Content;

// ── Panel ────────────────────────────────────────────────────────────────

public record TeamMemberTextDto(
    int LanguageId, string LanguageCode, string LanguageName, string JobTitle, string? Biography);

public record TeamSocialLinkDto(int Id, SocialPlatform Platform, string Url, int SortOrder);

public record TeamMemberListItemDto(
    int Id,
    string FullName,
    /// <summary>Kaynak dildeki pozisyon; girilmemişse null.</summary>
    string? JobTitle,
    string? PhotoUrl,
    /// <summary>İç rehber bilgisi — PUBLIC sözleşmede DÖNMEZ (kasa §4.3, §8).</summary>
    string? Email,
    string? PhoneNumber,
    int SortOrder,
    bool IsActive,
    int SocialLinkCount,
    int FilledLanguageCount,
    int LanguageCount);

public record TeamMemberDetailDto(
    int Id,
    string FullName,
    int? PhotoMediaAssetId,
    string? PhotoUrl,
    string? Email,
    string? PhoneNumber,
    int SortOrder,
    bool IsActive,
    IReadOnlyList<TeamSocialLinkDto> SocialLinks,
    IReadOnlyList<TeamMemberTextDto> Texts);

public record UpsertTeamMemberRequest
{
    [Required, MaxLength(150)]
    public string FullName { get; init; } = null!;

    public int? PhotoMediaAssetId { get; init; }

    /// <summary>
    /// İç rehber için; PUBLIC uçtan dönmez (kasa §4.3 kararı: hiç yayınlama).
    /// </summary>
    [EmailAddress, MaxLength(200)]
    public string? Email { get; init; }

    [MaxLength(30)]
    public string? PhoneNumber { get; init; }

    public bool IsActive { get; init; } = true;

    public UpsertTeamMemberText[] Texts { get; init; } = [];

    /// <summary>
    /// Sosyal bağlantılar KİŞİ FORMUNUN İÇİNDE yönetilir — kasa §6:
    /// "ayrı bir ekrana gitmek zorunda kalmak kötü bir akış."
    /// </summary>
    public UpsertTeamSocialLink[] SocialLinks { get; init; } = [];
}

public record UpsertTeamMemberText
{
    public int LanguageId { get; init; }

    [MaxLength(200)]
    public string? JobTitle { get; init; }

    [MaxLength(1000)]
    public string? Biography { get; init; }
}

/// <summary>
/// Silme sonucu — panel doğru cümleyi kurabilsin diye portreye ne olduğunu
/// döndürür. "Sildim" deyip dosyayı bırakmak, operatöre yanlış bilgi vermektir.
/// </summary>
public record TeamDeleteResultDto(bool HadPhoto, bool PhotoDeleted);

public record UpsertTeamSocialLink
{
    public SocialPlatform Platform { get; init; }

    [MaxLength(500)]
    public string? Url { get; init; }
}

// ── Public ───────────────────────────────────────────────────────────────

/// <summary>
/// Kasa §8: "E-posta ve telefon SÖZLEŞMEDEN DÖNMEZ — mobil uygulamada da
/// toplanabilir veridir." Bu kayıtta o alanlar YOKTUR; döndürmeye çalışmanın
/// bir yolu da yok.
/// </summary>
public record PublicTeamMemberDto(
    string FullName,
    string JobTitle,
    string? Biography,
    string? PhotoUrl,
    IReadOnlyList<PublicTeamSocialDto> Social);

public record PublicTeamSocialDto(SocialPlatform Platform, string Url);
