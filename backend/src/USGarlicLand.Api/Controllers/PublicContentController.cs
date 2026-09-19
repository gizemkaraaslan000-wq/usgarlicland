using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Content;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Localization;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Vitrin içerik uçları: SSS, Özellikler, Sayaçlar.
///
/// PublicCatalogController'dan AYRI dosyada ama aynı rota kökünde. Gerekçe o
/// dosyanın başındakiyle aynı: public sözleşme admin sözleşmesinden ayrı durur,
/// admin DTO'suna eklenen bir alan buraya sızmaz.
///
/// ÜÇ KURAL HER ÜÇ UÇTA DA AYNI:
///  1. Yalnızca yayındaki kayıtlar döner.
///  2. Metin yalnızca ONAYLANMIŞ çeviriden gelir; istenen dilde yoksa varsayılan
///     dile düşer. İkisi de yoksa KAYIT HİÇ DÖNMEZ — yarısı çevrilmiş bir kart
///     basmaktansa hiç basmamak doğrudur.
///  3. Sunum bilgisi (renk, sütun) dönmez; o istemcinin kararıdır (kasa §8).
/// </summary>
[ApiController]
[Route("api/public")]
[AllowAnonymous]
public class PublicContentController(
    AppDbContext db,
    EntityTranslationService translations) : ControllerBase
{
    /// <summary>
    /// Sık sorulan sorular. `onlyHome=true` ana sayfa şeridi için seçilmişleri verir.
    /// Sayfalama YOK: kasa §7, SSS listesi tek sayfada okunur.
    /// </summary>
    [HttpGet("faq")]
    [ProducesResponseType(typeof(IReadOnlyList<PublicFaqItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PublicFaqItemDto>>> GetFaq(
        [FromQuery] string lang = "tr",
        [FromQuery] bool onlyHome = false,
        CancellationToken ct = default)
    {
        var (languageId, fallbackId) = await ResolveLanguagesAsync(lang, ct);

        var items = await db.FaqItems.AsNoTracking()
            .Where(x => x.IsPublished && (!onlyHome || x.ShowOnHome))
            .OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
            .Select(x => new { x.Id, x.Slug })
            .ToListAsync(ct);

        var text = await translations.ResolvePublishedAsync("FaqItem", languageId, fallbackId, ct);

        // Soru VEYA cevap çözülemediyse satır düşer: yarım bir akordeon,
        // ziyaretçiye cevabı olmayan bir soru göstermek demektir.
        var result = items
            .Select(x => new
            {
                x.Slug,
                Question = text.GetValueOrDefault((x.Id, "Question")),
                Answer = text.GetValueOrDefault((x.Id, "Answer")),
            })
            .Where(x => x.Question is not null && x.Answer is not null)
            .Select(x => new PublicFaqItemDto(x.Slug, x.Question!, x.Answer!))
            .ToList();

        return Ok(result);
    }

    /// <summary>"Neden biz" kartları.</summary>
    [HttpGet("features")]
    [ProducesResponseType(typeof(IReadOnlyList<PublicSiteFeatureDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PublicSiteFeatureDto>>> GetFeatures(
        [FromQuery] string lang = "tr",
        [FromQuery] bool onlyHome = false,
        CancellationToken ct = default)
    {
        var (languageId, fallbackId) = await ResolveLanguagesAsync(lang, ct);

        var items = await db.SiteFeatures.AsNoTracking()
            .Where(x => x.IsPublished && (!onlyHome || x.ShowOnHome))
            .OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
            .Select(x => new { x.Id, x.Slug, x.IconKey })
            .ToListAsync(ct);

        var text = await translations.ResolvePublishedAsync("SiteFeature", languageId, fallbackId, ct);

        // Spot ZORUNLU DEĞİL: başlık varsa kart basılır. Başlık yoksa düşer.
        var result = items
            .Select(x => new
            {
                x.Slug,
                x.IconKey,
                Title = text.GetValueOrDefault((x.Id, "Title")),
                Summary = text.GetValueOrDefault((x.Id, "Summary")),
            })
            .Where(x => x.Title is not null)
            .Select(x => new PublicSiteFeatureDto(x.Slug, x.IconKey, x.Title!, x.Summary))
            .ToList();

        return Ok(result);
    }

    /// <summary>
    /// Rakam şeridi. Değer HAM SAYI döner (kasa §8); binlik ayracı istemcide ve
    /// kullanıcının diline göre konur.
    /// </summary>
    [HttpGet("counters")]
    [ProducesResponseType(typeof(IReadOnlyList<PublicSiteCounterDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PublicSiteCounterDto>>> GetCounters(
        [FromQuery] string lang = "tr",
        CancellationToken ct = default)
    {
        var (languageId, fallbackId) = await ResolveLanguagesAsync(lang, ct);

        var items = await db.SiteCounters.AsNoTracking()
            .Where(x => x.IsPublished)
            .OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
            .Select(x => new { x.Id, x.Slug, x.Value, x.Suffix, x.IconKey, x.IsAnimated })
            .ToListAsync(ct);

        var text = await translations.ResolvePublishedAsync("SiteCounter", languageId, fallbackId, ct);

        var result = items
            .Select(x => new { x.Slug, x.Value, x.Suffix, x.IconKey, x.IsAnimated, Label = text.GetValueOrDefault((x.Id, "Label")) })
            .Where(x => x.Label is not null)
            .Select(x => new PublicSiteCounterDto(x.Slug, x.Label!, x.Value, x.Suffix, x.IconKey, x.IsAnimated))
            .ToList();

        return Ok(result);
    }

    /// <summary>PublicCatalogController'daki ile aynı kural; orada özel açıklaması var.</summary>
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
