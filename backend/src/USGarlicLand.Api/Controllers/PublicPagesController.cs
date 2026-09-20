using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Content;
using USGarlicLand.Application.Storage;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Localization;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Serbest sayfaların public yüzeyi — kasa: HTML-Sayfalar §8.
///
/// ── İKİ UÇ ───────────────────────────────────────────────────────────────
///  • `sayfaGetir`      → `/api/public/pages/{slug}`
///  • `sayfalariListele`→ `/api/public/pages`  (menü kurmak için)
///
/// ── ESKİ ADRES 301 DEĞİL, 200 + YENİ ADRES ───────────────────────────────
/// Yönlendirmenin kendisi Next tarafında yapılır; API yalnızca "bu slug
/// taşındı, yenisi şu" bilgisini verir. HTTP yönlendirmesini API'nin
/// üretmesi, tarayıcıyı API adresine göndermek olurdu — ziyaretçinin gitmesi
/// gereken yer sitenin kendi adresi.
/// </summary>
[ApiController]
[Route("api/public/pages")]
[AllowAnonymous]
public class PublicPagesController(
    AppDbContext db,
    EntityTranslationService translations,
    IStorageService storage) : ControllerBase
{
    private const string PageEntity = "Page";

    /// <summary>
    /// Yayındaki sayfaların listesi. Başlığı çözülemeyen sayfa DÖNMEZ:
    /// menüye başlıksız bir bağlantı koymak ziyaretçiye boş bir düğme
    /// göstermekti.
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<PublicPageSummaryDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PublicPageSummaryDto>>> GetAll(
        [FromQuery] string lang = "tr",
        CancellationToken ct = default)
    {
        var (languageId, fallbackId) = await ResolveLanguagesAsync(lang, ct);

        var pages = await db.Pages.AsNoTracking()
            .Where(p => p.Status == PageStatus.Published)
            .OrderBy(p => p.SortOrder).ThenBy(p => p.Id)
            .Select(p => new { p.Id, p.Slug })
            .ToListAsync(ct);

        var text = await translations.ResolvePublishedAsync(PageEntity, languageId, fallbackId, ct);

        var result = pages
            .Select(p => new
            {
                p.Slug,
                Title = text.GetValueOrDefault((p.Id, "Title")),
                Body = text.GetValueOrDefault((p.Id, "Body")),
            })
            // Gövdesi olmayan sayfa da listeden düşer: kasa §4.5'in
            // ziyaretçi tarafındaki karşılığı.
            .Where(p => p.Title is not null && p.Body is not null)
            .Select(p => new PublicPageSummaryDto(p.Slug, p.Title!))
            .ToList();

        return Ok(result);
    }

    /// <summary>
    /// Tek sayfa. Kasa §8: "Yayınlanmamış sayfa dönmez (404)."
    ///
    /// Slug bir ESKİ adresse 404 yerine 301 bilgisi döner (§4.2): gövde
    /// `{ movedTo }`, durum 301. Next tarafı bunu görüp ziyaretçiyi yeni
    /// adrese kalıcı olarak yönlendirir.
    /// </summary>
    [HttpGet("{slug}")]
    [ProducesResponseType(typeof(PublicPageDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status301MovedPermanently)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Get(
        string slug,
        [FromQuery] string lang = "tr",
        CancellationToken ct = default)
    {
        var (languageId, fallbackId) = await ResolveLanguagesAsync(lang, ct);

        var page = await db.Pages.AsNoTracking()
            .Where(p => p.Slug == slug && p.Status == PageStatus.Published)
            .Select(p => new
            {
                p.Id, p.Slug, p.ExcludeFromSearch, p.ContentUpdatedAt,
                HeroPath = p.HeroMediaAsset != null ? p.HeroMediaAsset.StoragePath : null,
            })
            .FirstOrDefaultAsync(ct);

        if (page is null)
        {
            /*
             * Güncel bir sayfa yok. Eski adres olabilir.
             *
             * Hedef sayfanın YAYINDA olması şart: yayından kaldırılmış bir
             * sayfaya yönlendirmek, ziyaretçiyi 301'den sonra 404'e düşürürdü.
             */
            var moved = await db.PageSlugHistory.AsNoTracking()
                .Where(h => h.Slug == slug && h.Page.Status == PageStatus.Published)
                .Select(h => h.Page.Slug)
                .FirstOrDefaultAsync(ct);

            if (moved is not null)
                return StatusCode(StatusCodes.Status301MovedPermanently, new { movedTo = moved });

            return NotFound();
        }

        var text = await translations.ResolvePublishedAsync(PageEntity, languageId, fallbackId, ct);

        var title = text.GetValueOrDefault((page.Id, "Title"));
        var body = text.GetValueOrDefault((page.Id, "Body"));

        // İstenen dilde de varsayılan dilde de metin yoksa sayfa YOKTUR.
        // Başlıksız ya da gövdesiz bir sayfa basmaktansa 404 doğru cevap.
        if (title is null || body is null) return NotFound();

        return Ok(new PublicPageDto(
            page.Slug, title, body,
            text.GetValueOrDefault((page.Id, "MetaDescription")),
            page.ExcludeFromSearch,
            page.ContentUpdatedAt is { } updated
                ? DateTime.SpecifyKind(updated, DateTimeKind.Utc)
                : null,
            // Kasa Sayfa-Basliklari §9: şerit görseli DEKORATİFTİR — alt metni
            // yok, <img> yerine CSS arka planı olarak basılır.
            page.HeroPath is null ? null : storage.GetPublicUrl(page.HeroPath)));
    }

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
