using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Application.Content;

/// <summary>
/// Platform → beklenen alan adları — kasa Sosyal-Medya §4.2: "Instagram
/// seçilip YouTube adresi yapıştırılırsa uyarılır."
///
/// UYARI, RED DEĞİL: platformların kısa bağlantı ve bölge alan adları
/// değişebiliyor; listede olmayan meşru bir adres, kaydı imkânsız kılmamalı.
/// Uç eşleşmeyen adresi bir kez reddeder ve nedenini söyler; operatör
/// bilerek onaylarsa (<c>AllowUnrecognizedHost</c>) kaydedilir.
/// </summary>
public static class SocialPlatformHosts
{
    private static readonly Dictionary<SocialPlatform, string[]> Hosts = new()
    {
        [SocialPlatform.LinkedIn] = ["linkedin.com", "lnkd.in"],
        [SocialPlatform.Instagram] = ["instagram.com", "instagr.am"],
        [SocialPlatform.X] = ["x.com", "twitter.com"],
        [SocialPlatform.Facebook] = ["facebook.com", "fb.com", "fb.me"],
        [SocialPlatform.YouTube] = ["youtube.com", "youtu.be"],
    };

    /// <summary>Adres http(s) mi — biçim kontrolü. Bu kısım HER ZAMAN zorunlu.</summary>
    public static bool TryParseWebUrl(string? value, out Uri uri)
    {
        uri = null!;
        if (string.IsNullOrWhiteSpace(value)) return false;

        return Uri.TryCreate(value.Trim(), UriKind.Absolute, out uri!)
               && (uri.Scheme == Uri.UriSchemeHttps || uri.Scheme == Uri.UriSchemeHttp);
    }

    /// <summary>Alan adı platforma ait mi (alt alan adları dahil: www., m., tr-tr.).</summary>
    public static bool Matches(SocialPlatform platform, Uri uri)
    {
        if (!Hosts.TryGetValue(platform, out var expected)) return true;

        var host = uri.Host.ToLowerInvariant();
        return expected.Any(d => host == d || host.EndsWith("." + d, StringComparison.Ordinal));
    }

    public static IReadOnlyList<string> ExpectedFor(SocialPlatform platform) =>
        Hosts.TryGetValue(platform, out var expected) ? expected : [];
}
