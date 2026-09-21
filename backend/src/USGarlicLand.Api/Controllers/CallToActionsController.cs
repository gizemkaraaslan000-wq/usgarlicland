using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Content;
using USGarlicLand.Domain.Common;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;
using USGarlicLand.Infrastructure.Localization;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Duyuru şeridi — panel uçları (kasa: Tetikleyiciler).
///
/// ── KONUM BAŞINA TEK YAYIN ───────────────────────────────────────────────
/// Aynı konumda iki şerit üst üste binerdi. Bir kayıt yayında olarak
/// kaydedildiğinde aynı konumdaki diğer yayındaki kayıtlar AYNI
/// SaveChanges içinde yayından kalkar — ara durumda iki yayın görünmez.
///
/// ── RENK YOK ─────────────────────────────────────────────────────────────
/// Kasa renkleri ayarlara bırakıyor; şerit sabit tasarım jetonlarıyla
/// çizildiği için doğrulanacak bir renk değeri de yok.
///
/// ── DÜĞME: METİN VE ADRES BİRLİKTE ───────────────────────────────────────
/// Adressiz düğme tıklanmaz, etiketsiz düğme okunmaz; ikisi ya birlikte
/// girilir ya hiç.
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize(Policy = AuthorizationPolicies.AdminPanel)]
public class CallToActionsController(
    AppDbContext db,
    EntityTranslationService translations,
    ICurrentUserProvider currentUser) : ControllerBase
{
    private const string CtaEntity = "CallToAction";

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<CallToActionListItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<CallToActionListItemDto>>> GetAll(CancellationToken ct)
    {
        var rows = await db.CallToActions.AsNoTracking()
            .OrderBy(x => x.Position).ThenByDescending(x => x.IsPublished).ThenByDescending(x => x.Id)
            .ToListAsync(ct);

        var languageCount = await db.Languages.CountAsync(l => l.IsActive, ct);
        var ids = rows.Select(r => r.Id).ToList();

        var source = await translations.GetSourceValuesAsync(CtaEntity, ids, ct);
        var all = await translations.GetAllValuesAsync(CtaEntity, ids, ct);

        return Ok(rows.Select(r => new CallToActionListItemDto(
            r.Id, r.Position,
            source.GetValueOrDefault((r.Id, "Text")),
            source.GetValueOrDefault((r.Id, "ButtonText")),
            r.ButtonUrl, r.IsDismissible, r.StartsAt, r.EndsAt, r.IsPublished,
            all.Keys.Count(k => k.EntityId == r.Id && k.FieldName == "Text"),
            languageCount))
            .ToList());
    }

    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(CallToActionDetailDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CallToActionDetailDto>> Get(int id, CancellationToken ct)
    {
        var item = await db.CallToActions.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, ct);
        if (item is null) return NotFound();

        return Ok(new CallToActionDetailDto(
            item.Id, item.Position, item.ButtonUrl, item.IsDismissible,
            item.StartsAt, item.EndsAt, item.IsPublished,
            await ReadTextsAsync(id, ct)));
    }

    [HttpPost]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status201Created)]
    public async Task<IActionResult> Create([FromBody] UpsertCallToActionRequest request, CancellationToken ct)
    {
        var valid = await ValidateAsync(request, ct);
        if (valid is null) return ValidationProblem(ModelState);

        var item = new CallToAction();
        Apply(item, request, valid.Value.ButtonUrl);

        db.CallToActions.Add(item);
        await UnpublishSiblingsAsync(item, ct);
        await db.SaveChangesAsync(ct);

        await WriteTextsAsync(item.Id, valid.Value.Texts, ct);
        await db.SaveChangesAsync(ct);

        return Created($"/api/calltoactions/{item.Id}", new { item.Id });
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Update(int id, [FromBody] UpsertCallToActionRequest request, CancellationToken ct)
    {
        var item = await db.CallToActions.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (item is null) return NotFound();

        var valid = await ValidateAsync(request, ct);
        if (valid is null) return ValidationProblem(ModelState);

        Apply(item, request, valid.Value.ButtonUrl);
        await UnpublishSiblingsAsync(item, ct);
        await WriteTextsAsync(item.Id, valid.Value.Texts, ct);

        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        var item = await db.CallToActions.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (item is null) return NotFound();

        await translations.RemoveForEntityAsync(CtaEntity, id, ct);
        db.CallToActions.Remove(item);
        await db.SaveChangesAsync(ct);

        return NoContent();
    }

    // ═══════════════════════════ Yardımcılar ═══════════════════════════

    private sealed record ValidatedText(int LanguageId, string? Text, string? ButtonText);

    private static void Apply(CallToAction item, UpsertCallToActionRequest request, string? buttonUrl)
    {
        item.Position = request.Position;
        item.ButtonUrl = buttonUrl;
        item.IsDismissible = request.IsDismissible;
        item.StartsAt = ToUtc(request.StartsAt);
        item.EndsAt = ToUtc(request.EndsAt);
        item.IsPublished = request.IsPublished;
    }

    /// <summary>Konum başına tek yayın — değişiklik izleyicisine yazılır, çağıranın SaveChanges'i ile birlikte gider.</summary>
    private async Task UnpublishSiblingsAsync(CallToAction item, CancellationToken ct)
    {
        if (!item.IsPublished) return;

        var others = await db.CallToActions
            .Where(x => x.Position == item.Position && x.IsPublished && x.Id != item.Id)
            .ToListAsync(ct);

        foreach (var other in others) other.IsPublished = false;
    }

    private async Task<(string? ButtonUrl, List<ValidatedText> Texts)?> ValidateAsync(
        UpsertCallToActionRequest request, CancellationToken ct)
    {
        if (!ModelState.IsValid) return null;

        if (!Enum.IsDefined(request.Position))
        {
            ModelState.AddModelError(nameof(request.Position), "Tanınmayan konum.");
            return null;
        }

        var startsAt = ToUtc(request.StartsAt);
        var endsAt = ToUtc(request.EndsAt);

        if (startsAt is not null && endsAt is not null && endsAt <= startsAt)
        {
            ModelState.AddModelError(nameof(request.EndsAt), "Bitiş, başlangıçtan sonra olmalıdır.");
            return null;
        }

        string? buttonUrl = null;

        if (!string.IsNullOrWhiteSpace(request.ButtonUrl))
        {
            buttonUrl = request.ButtonUrl.Trim();

            // Göreli yol "/" ile başlar ama "//" DEĞİL: "//kotu.site" tarayıcıda
            // başka bir alan adına giden protokol-göreli adrestir.
            var relative = buttonUrl.StartsWith('/') && !buttonUrl.StartsWith("//") && !buttonUrl.Contains('\\');

            if (!relative && !SocialPlatformHosts.TryParseWebUrl(buttonUrl, out _))
            {
                ModelState.AddModelError(nameof(request.ButtonUrl),
                    "Adres \"/\" ile başlayan site içi bir yol ya da http(s):// ile başlayan tam adres olmalı.");
                return null;
            }
        }

        var active = await db.Languages.Where(l => l.IsActive).Select(l => l.Id).ToListAsync(ct);
        var unknown = request.Texts.Select(t => t.LanguageId).Except(active).ToArray();

        if (unknown.Length > 0)
        {
            ModelState.AddModelError(nameof(request.Texts), $"Tanınmayan dil: {string.Join(", ", unknown)}");
            return null;
        }

        var texts = request.Texts
            .GroupBy(t => t.LanguageId).Select(g => g.First())
            .Select(t => new ValidatedText(t.LanguageId, NullIfBlank(t.Text), NullIfBlank(t.ButtonText)))
            .ToList();

        var defaultId = await db.Languages.Where(l => l.IsDefault).Select(l => (int?)l.Id).FirstOrDefaultAsync(ct);
        var source = texts.FirstOrDefault(t => t.LanguageId == defaultId);

        if (source?.Text is null)
        {
            ModelState.AddModelError(nameof(request.Texts), "Varsayılan dilde şerit metni girilmelidir.");
            return null;
        }

        // Düğme metni ve adresi birlikte (kaynak dile göre).
        if ((source.ButtonText is null) != (buttonUrl is null))
        {
            ModelState.AddModelError(nameof(request.ButtonUrl),
                "Düğme metni ve düğme adresi birlikte girilmeli ya da ikisi de boş bırakılmalı.");
            return null;
        }

        if (texts.Any(t => t.Text is null && t.ButtonText is not null))
        {
            ModelState.AddModelError(nameof(request.Texts), "Düğme metni girilen dilde şerit metni de girilmelidir.");
            return null;
        }

        // Adres yoksa başka dillerdeki düğme metinleri de anlamsız — temizlenir.
        if (buttonUrl is null)
            texts = [.. texts.Select(t => t with { ButtonText = null })];

        return (buttonUrl, texts);
    }

    private async Task WriteTextsAsync(int id, List<ValidatedText> texts, CancellationToken ct)
    {
        foreach (var text in texts)
        {
            await translations.WriteForLanguageAsync(
                $"cta.{id}.text", CtaEntity, id, "Text",
                text.LanguageId, text.Text, TranslationModule.Marketing,
                "Sitenin üstünde/altında tek satırlık duyuru şeridi. Düz metin, en fazla 200 karakter; kısa tutun.",
                currentUser.UserId, ct);

            await translations.WriteForLanguageAsync(
                $"cta.{id}.buttonText", CtaEntity, id, "ButtonText",
                text.LanguageId, text.ButtonText, TranslationModule.Marketing,
                "Duyuru şeridindeki düğmenin etiketi, en fazla 50 karakter (ör. 'Teklif alın').",
                currentUser.UserId, ct);
        }
    }

    private async Task<IReadOnlyList<CallToActionTextDto>> ReadTextsAsync(int id, CancellationToken ct)
    {
        var languages = await db.Languages.AsNoTracking()
            .Where(l => l.IsActive).OrderBy(l => l.SortOrder)
            .Select(l => new { l.Id, l.Code, l.NativeName })
            .ToListAsync(ct);

        var values = await translations.GetAllValuesAsync(CtaEntity, [id], ct);

        return languages.Select(l => new CallToActionTextDto(
            l.Id, l.Code, l.NativeName,
            values.GetValueOrDefault((id, "Text", l.Id)) ?? "",
            values.GetValueOrDefault((id, "ButtonText", l.Id))))
            .ToList();
    }

    /// <summary>
    /// Panel ISO dizesini "Z" ile gönderir; zaman bölgesi belirtilmemiş bir
    /// değer gelirse UTC kabul edilir (sunucu saatine göre kaydırılmaz).
    /// </summary>
    private static DateTime? ToUtc(DateTime? value) => value switch
    {
        null => null,
        { Kind: DateTimeKind.Utc } v => v,
        { Kind: DateTimeKind.Local } v => v.ToUniversalTime(),
        var v => DateTime.SpecifyKind(v.Value, DateTimeKind.Utc),
    };

    private static string? NullIfBlank(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
