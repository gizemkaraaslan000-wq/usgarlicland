using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Content;
using USGarlicLand.Application.Storage;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Localization;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Videoların public yüzeyi — kasa: Videolar §8.
///
/// ── HAM HTML DÖNMEZ ──────────────────────────────────────────────────────
/// Kasa §8: "Sağlayıcı + kimlik döner; istemci kendi oynatıcısını kurar."
/// Gömme kodunu sunucunun üretip göndermesi, ham HTML alanının başka bir
/// kılıkta geri gelmesi olurdu. Ayrıca mobil uygulama `&lt;iframe&gt;` ile
/// çalışmaz; parçalanmış model bu yüzden zorunlu.
///
/// ── OKUMA YAN ETKİSİZDİR ─────────────────────────────────────────────────
/// Kasa §8, §4.4: sayaç okuma yolunda ARTMAZ. Ayrı bir uç var ve o uç
/// OYNATMA olayında çağrılır — sayfa açılışında değil. Kasa §4.4 iki
/// seçeneği sayıp "ikincisi anlamlıdır" diyor.
/// </summary>
[ApiController]
[Route("api/public/videos")]
[AllowAnonymous]
public class PublicVideosController(
    AppDbContext db,
    IStorageService storage,
    EntityTranslationService translations) : ControllerBase
{
    private const string VideoEntity = "Video";

    /// <summary>Kasa §8 `videolariListele`. `onlyHome` ana sayfa vitrini için.</summary>
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<PublicVideoDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PublicVideoDto>>> GetAll(
        [FromQuery] string lang = "tr",
        [FromQuery] bool onlyHome = false,
        CancellationToken ct = default)
    {
        var (languageId, fallbackId) = await ResolveLanguagesAsync(lang, ct);
        var text = await translations.ResolvePublishedAsync(VideoEntity, languageId, fallbackId, ct);

        return Ok(await ListAsync(onlyHome, excludeId: null, text, ct));
    }

    /// <summary>Kasa §8 `videoGetir`. Yayınlanmamış video 404 döner (§14).</summary>
    [HttpGet("{slug}")]
    [ProducesResponseType(typeof(PublicVideoDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<PublicVideoDetailDto>> Get(
        string slug,
        [FromQuery] string lang = "tr",
        CancellationToken ct = default)
    {
        var (languageId, fallbackId) = await ResolveLanguagesAsync(lang, ct);

        var video = await db.Videos.AsNoTracking()
            .Where(v => v.Slug == slug && v.IsPublished)
            .Select(v => new
            {
                v.Id, v.Slug, v.Provider, v.VideoKey, v.ViewCount,
                ThumbPath = v.ThumbnailMediaAsset != null ? v.ThumbnailMediaAsset.StoragePath : null,
            })
            .FirstOrDefaultAsync(ct);

        if (video is null) return NotFound();

        var text = await translations.ResolvePublishedAsync(VideoEntity, languageId, fallbackId, ct);

        var title = text.GetValueOrDefault((video.Id, "Title"));
        // Başlıksız video sayfası ziyaretçiye adsız bir oynatıcı gösterirdi.
        if (title is null) return NotFound();

        var thumbnail = ResolveThumbnail(video.ThumbPath, video.Provider, video.VideoKey);
        if (thumbnail is null) return NotFound();

        return Ok(new PublicVideoDetailDto(
            video.Slug, title,
            text.GetValueOrDefault((video.Id, "Summary")),
            text.GetValueOrDefault((video.Id, "MetaDescription")),
            video.Provider, video.VideoKey, thumbnail,
            VideoLinkParser.WatchUrl(video.Provider, video.VideoKey),
            video.ViewCount,
            await ListAsync(onlyHome: false, excludeId: video.Id, text, ct)));
    }

    /// <summary>
    /// Kasa §8 `goruntulenmeBildir` — OYNATMA olayında çağrılır.
    ///
    /// ── NEDEN AYRI UÇ ────────────────────────────────────────────────────
    /// Kasa §4.4: "okuma yolunda yazma yapma". Sayfa açılışında artsaydı
    /// arama motoru taramaları ve önizleme botları sayacı şişirirdi.
    ///
    /// ── HIZ SINIRI ───────────────────────────────────────────────────────
    /// §14: "sayaç hız sınırlı". Ayrı kova (`video-view`); form kovasıyla
    /// paylaşsaydı üç video izleyen bir alıcı teklif formunu dolduramazdı.
    ///
    /// Yanıt gövdesi YOK: ziyaretçinin bu sayıyı öğrenmesi gerekmiyor ve
    /// sayıyı döndürmek her oynatmada bir okuma daha demekti.
    /// </summary>
    [HttpPost("{slug}/view")]
    [EnableRateLimiting("video-view")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> ReportView(string slug, CancellationToken ct)
    {
        /*
         * Tek UPDATE, okuma yok. `ExecuteUpdateAsync` değeri veritabanında
         * artırır; önce okuyup sonra yazsaydık iki eşzamanlı oynatma birbirini
         * ezerdi (kayıp güncelleme).
         *
         * Yayında olmayan video için etkilenen satır 0 olur; yine de 204
         * döneriz — ziyaretçiye "böyle bir video yok" demenin bir değeri yok
         * ve bu uç bilgi sızdırmamalı.
         */
        await db.Videos
            .Where(v => v.Slug == slug && v.IsPublished)
            .ExecuteUpdateAsync(s => s.SetProperty(v => v.ViewCount, v => v.ViewCount + 1), ct);

        return NoContent();
    }

    // ═══════════════════════════ Yardımcılar ═══════════════════════════

    private async Task<IReadOnlyList<PublicVideoDto>> ListAsync(
        bool onlyHome,
        int? excludeId,
        Dictionary<(int EntityId, string FieldName), string> text,
        CancellationToken ct)
    {
        var rows = await db.Videos.AsNoTracking()
            .Where(v => v.IsPublished && (!onlyHome || v.ShowOnHome) && (excludeId == null || v.Id != excludeId))
            .OrderBy(v => v.SortOrder).ThenBy(v => v.Id)
            .Select(v => new
            {
                v.Id, v.Slug, v.Provider, v.VideoKey, v.SortOrder,
                ThumbPath = v.ThumbnailMediaAsset != null ? v.ThumbnailMediaAsset.StoragePath : null,
            })
            .ToListAsync(ct);

        return rows
            .Select(v => new
            {
                v.Slug, v.Provider, v.VideoKey, v.SortOrder,
                Title = text.GetValueOrDefault((v.Id, "Title")),
                Summary = text.GetValueOrDefault((v.Id, "Summary")),
                Thumbnail = ResolveThumbnail(v.ThumbPath, v.Provider, v.VideoKey),
            })
            /*
             * Başlığı ya da küçük resmi çözülemeyen video DÜŞER.
             *
             * Küçük resim burada zorunlu çünkü oynatıcı tıklamadan önce
             * yüklenmiyor (§4.5) — görselsiz bir kart, tıklanacak hiçbir şeyi
             * olmayan boş bir kutu olurdu.
             */
            .Where(v => v.Title is not null && v.Thumbnail is not null)
            .Select(v => new PublicVideoDto(
                v.Slug, v.Title!, v.Summary, v.Provider, v.VideoKey,
                v.Thumbnail!, VideoLinkParser.WatchUrl(v.Provider, v.VideoKey), v.SortOrder))
            .ToList();
    }

    /// <summary>Kendi küçük resmi varsa o, yoksa platformdan türetilen (§4.3).</summary>
    private string? ResolveThumbnail(string? ownPath, Domain.Enums.VideoProvider provider, string videoKey) =>
        ownPath is not null
            ? storage.GetPublicUrl(ownPath)
            : VideoLinkParser.DerivedThumbnailUrl(provider, videoKey);

    private async Task<(int LanguageId, int FallbackId)> ResolveLanguagesAsync(string lang, CancellationToken ct)
    {
        var code = lang.Trim().ToLowerInvariant();

        var languages = await db.Languages.AsNoTracking()
            .Where(l => l.IsActive)
            .Select(l => new { l.Id, l.Code, l.IsDefault })
            .ToListAsync(ct);

        var fallback = languages.FirstOrDefault(l => l.IsDefault);
        var requested = languages.FirstOrDefault(l => l.Code == code) ?? fallback;

        return (requested?.Id ?? 0, fallback?.Id ?? 0);
    }
}
