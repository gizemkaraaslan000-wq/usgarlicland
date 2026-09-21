using System.ComponentModel.DataAnnotations;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Application.Content;

public record SocialAccountDto(int Id, SocialPlatform Platform, string Url, int SortOrder, bool IsActive);

public record UpsertSocialAccountRequest
{
    public SocialPlatform Platform { get; init; }

    [Required, MaxLength(500)]
    public string Url { get; init; } = null!;

    public bool IsActive { get; init; } = true;

    /// <summary>
    /// Adres platformun bilinen alan adlarından birinde değilse uç bir kez
    /// reddeder (kasa §4.2 uyarısı). Operatör bilerek onaylarsa true gönderir.
    /// </summary>
    public bool AllowUnrecognizedHost { get; init; }
}

/// <summary>
/// Kasa Sosyal-Medya §8: platform, adres, sıra. RENK VE İKON DÖNMEZ —
/// platform anahtarı yeterli, görsel karar istemcinin. Dil parametresi yok.
/// </summary>
public record PublicSocialAccountDto(SocialPlatform Platform, string Url, int SortOrder);
