using System.Text.RegularExpressions;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Application.Content;

/// <summary>
/// Video bağlantısını sağlayıcı + kimliğe ayrıştırır — kasa: Videolar §4.2,
/// §12 "bağlantı ayrıştırıcı", §15 "Düzelt: ham embed HTML alanı — bu
/// modülde en kritik madde".
///
/// ── NE YAPMAZ ────────────────────────────────────────────────────────────
/// HTML KABUL ETMEZ. İçerikçi platformdan `&lt;iframe ...&gt;` kopyalayıp
/// yapıştırırsa bu reddedilir; istenen şey adres çubuğundaki bağlantıdır.
/// Kaynak projede tam tersi yapılıyordu ve panele erişen herkes siteye
/// script ekleyebiliyordu.
///
/// ── TANIMADIĞINI REDDEDER ────────────────────────────────────────────────
/// Kasa §4.2: "Tanınmayan bağlantı REDDEDİLİR, sessizce kaydedilmez."
/// Bilinmeyen bir sağlayıcıyı kabul edip gömmeye çalışmak, ziyaretçiye boş
/// bir kutu göstermek demekti.
/// </summary>
public static class VideoLinkParser
{
    public readonly record struct ParsedVideo(VideoProvider Provider, string VideoKey);

    /*
     * Kimlik biçimleri.
     *
     * YouTube: 11 karakter, URL-güvenli base64 alfabesi.
     * Vimeo:   yalnızca rakam.
     *
     * Desenler DAR tutuldu: kimlik doğrudan gömme adresine giriyor, yani
     * burada kabul edilen her karakter oraya da gidiyor. Dar desen,
     * ayrıştırmanın kendisini bir doğrulama katmanı yapar.
     */
    private static readonly Regex YouTubeKey = new(@"^[A-Za-z0-9_-]{11}$", RegexOptions.Compiled);
    private static readonly Regex VimeoKey = new(@"^[0-9]{6,12}$", RegexOptions.Compiled);

    /// <summary>
    /// Ayrıştırır. Başarısızsa `null` ve <paramref name="error"/> dolu döner.
    /// </summary>
    public static ParsedVideo? TryParse(string? input, out string error)
    {
        error = string.Empty;

        if (string.IsNullOrWhiteSpace(input))
        {
            error = "Video bağlantısı girilmedi.";
            return null;
        }

        var raw = input.Trim();

        // Kasa §4.2: HTML kabul edilmez. Yapıştırılanın ne olduğunu SÖYLEMEK,
        // "geçersiz bağlantı" demekten çok daha yardımcı.
        if (raw.Contains('<') || raw.Contains("iframe", StringComparison.OrdinalIgnoreCase))
        {
            error = "Gömme kodu (iframe) kabul edilmiyor; videonun adres çubuğundaki bağlantısını yapıştırın.";
            return null;
        }

        // Şemasız yapıştırma yaygın: "youtu.be/abc" da çalışmalı.
        if (!raw.Contains("://", StringComparison.Ordinal)) raw = $"https://{raw}";

        if (!Uri.TryCreate(raw, UriKind.Absolute, out var uri)
            || (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
        {
            error = "Geçerli bir bağlantı değil.";
            return null;
        }

        var host = uri.Host.StartsWith("www.", StringComparison.OrdinalIgnoreCase)
            ? uri.Host[4..]
            : uri.Host;

        var segments = uri.AbsolutePath.Split('/', StringSplitOptions.RemoveEmptyEntries);
        var query = System.Web.HttpUtility.ParseQueryString(uri.Query);

        switch (host.ToLowerInvariant())
        {
            // youtu.be/<kimlik>
            case "youtu.be":
                return Accept(VideoProvider.YouTube, segments.FirstOrDefault(), ref error);

            case "youtube.com":
            case "m.youtube.com":
            case "youtube-nocookie.com":
                // watch?v=<kimlik>
                if (query["v"] is { Length: > 0 } v)
                    return Accept(VideoProvider.YouTube, v, ref error);

                // embed/<kimlik>, shorts/<kimlik>, live/<kimlik>
                if (segments.Length >= 2
                    && segments[0] is "embed" or "shorts" or "live" or "v")
                    return Accept(VideoProvider.YouTube, segments[1], ref error);

                error = "YouTube bağlantısında video kimliği bulunamadı.";
                return null;

            case "vimeo.com":
            case "player.vimeo.com":
                /*
                 * vimeo.com/<kimlik> ya da player.vimeo.com/video/<kimlik>.
                 * Son SAYISAL parça alınır: vimeo.com/123456789/abcdef1234
                 * biçimindeki "unlisted hash" adreslerinde ilk parça kimliktir.
                 */
                var numeric = segments.FirstOrDefault(s => VimeoKey.IsMatch(s));
                return Accept(VideoProvider.Vimeo, numeric, ref error);

            default:
                error = $"'{host}' desteklenmiyor. Yalnızca YouTube ve Vimeo bağlantıları eklenebilir.";
                return null;
        }
    }

    private static ParsedVideo? Accept(VideoProvider provider, string? key, ref string error)
    {
        if (string.IsNullOrWhiteSpace(key))
        {
            error = "Bağlantıda video kimliği bulunamadı.";
            return null;
        }

        var pattern = provider == VideoProvider.YouTube ? YouTubeKey : VimeoKey;

        if (!pattern.IsMatch(key))
        {
            error = "Video kimliği beklenen biçimde değil; bağlantıyı kontrol edin.";
            return null;
        }

        return new ParsedVideo(provider, key);
    }

    /// <summary>
    /// Ziyaretçinin videoyu platformda açabileceği adres.
    ///
    /// Oynatıcı yüklenmeden önce (çerez onayı yokken) gösterilen bağlantı
    /// budur: üçüncü taraf çerezi bizim sayfamızda yazılmaz, ziyaretçi
    /// isterse platforma gider.
    /// </summary>
    public static string WatchUrl(VideoProvider provider, string videoKey) => provider switch
    {
        VideoProvider.YouTube => $"https://www.youtube.com/watch?v={videoKey}",
        VideoProvider.Vimeo => $"https://vimeo.com/{videoKey}",
        _ => throw new ArgumentOutOfRangeException(nameof(provider)),
    };

    /// <summary>
    /// Platformdan türetilen küçük resim — kasa §4.3.
    ///
    /// YouTube'da adres DETERMİNİSTİKTİR, ağ çağrısı gerekmez. Vimeo'da
    /// gerekir (oEmbed) ve o çağrı kaydetmeyi dış bir servise bağımlı
    /// kılardı; bu yüzden Vimeo'da kendi küçük resmi ZORUNLU tutuluyor ve
    /// panel bunu açıkça söylüyor. `null` dönmesi "türetilemez" demektir.
    /// </summary>
    public static string? DerivedThumbnailUrl(VideoProvider provider, string videoKey) =>
        provider == VideoProvider.YouTube
            ? $"https://i.ytimg.com/vi/{videoKey}/hqdefault.jpg"
            : null;
}
