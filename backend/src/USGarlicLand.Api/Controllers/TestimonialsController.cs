using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Content;
using USGarlicLand.Application.Storage;
using USGarlicLand.Domain.Common;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;
using USGarlicLand.Infrastructure.Localization;
using USGarlicLand.Infrastructure.Storage;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Müşteri görüşleri — panel uçları (kasa: Yorumlar).
///
/// ── YALNIZCA EDİTÖRYAL ───────────────────────────────────────────────────
/// Görüşleri yalnızca yönetici girer; ziyaretçinin yazabileceği bir uç YOK.
/// Böylece moderasyon kuyruğu, spam ve kişisel veri toplama sorunu doğmuyor.
///
/// ── YILDIZ PUANI YOK ─────────────────────────────────────────────────────
/// Modül kararı (Testimonial entity notu): puan ya hepsinde ya hiçbirinde;
/// B2B görüşlerinde hiçbirinde.
///
/// Metin akışı Ekip ile birebir: her dilin metni ana istekte gelir,
/// WriteForLanguageAsync ile yazılır (panelden yazılan = onaylı).
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize(Policy = AuthorizationPolicies.AdminPanel)]
public class TestimonialsController(
    AppDbContext db,
    IStorageService storage,
    EntityTranslationService translations,
    MediaAssetFiles files,
    IMediaUsageTracker mediaUsage,
    ICurrentUserProvider currentUser) : ControllerBase
{
    private const string TestimonialEntity = "Testimonial";

    /// <summary>Kasa Yorumlar: kısa alıntı. İstek, panel sayacı ve bu sınır aynı sayı.</summary>
    public const int ContentMaxLength = 500;

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<TestimonialListItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<TestimonialListItemDto>>> GetAll(CancellationToken ct)
    {
        var rows = await db.Testimonials.AsNoTracking()
            .OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
            .Select(x => new
            {
                x.Id, x.AuthorName, x.ReceivedOn, x.Source, x.SortOrder, x.IsPublished,
                PortraitPath = x.PortraitMediaAsset != null
                    ? x.PortraitMediaAsset.ThumbnailStoragePath ?? x.PortraitMediaAsset.StoragePath
                    : null,
            })
            .ToListAsync(ct);

        var languageCount = await db.Languages.CountAsync(l => l.IsActive, ct);
        var ids = rows.Select(r => r.Id).ToList();

        var source = await translations.GetSourceValuesAsync(TestimonialEntity, ids, ct);
        var all = await translations.GetAllValuesAsync(TestimonialEntity, ids, ct);

        return Ok(rows.Select(r => new TestimonialListItemDto(
            r.Id, r.AuthorName,
            source.GetValueOrDefault((r.Id, "Content")),
            source.GetValueOrDefault((r.Id, "AuthorTitle")),
            r.PortraitPath is null ? null : storage.GetPublicUrl(r.PortraitPath),
            r.ReceivedOn, r.Source, r.SortOrder, r.IsPublished,
            all.Keys.Count(k => k.EntityId == r.Id && k.FieldName == "Content"),
            languageCount))
            .ToList());
    }

    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(TestimonialDetailDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<TestimonialDetailDto>> Get(int id, CancellationToken ct)
    {
        var item = await db.Testimonials.AsNoTracking()
            .Include(x => x.PortraitMediaAsset)
            .FirstOrDefaultAsync(x => x.Id == id, ct);

        if (item is null) return NotFound();

        return Ok(new TestimonialDetailDto(
            item.Id, item.AuthorName, item.PortraitMediaAssetId,
            item.PortraitMediaAsset is null ? null : storage.GetPublicUrl(item.PortraitMediaAsset.StoragePath),
            item.ReceivedOn, item.Source, item.SortOrder, item.IsPublished,
            await ReadTextsAsync(id, ct)));
    }

    [HttpPost]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status201Created)]
    public async Task<IActionResult> Create([FromBody] UpsertTestimonialRequest request, CancellationToken ct)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var texts = await ValidateTextsAsync(request, ct);
        if (texts is null) return ValidationProblem(ModelState);

        if (!await ValidatePortraitAsync(request.PortraitMediaAssetId, ct)) return ValidationProblem(ModelState);

        var max = await db.Testimonials.Select(x => (int?)x.SortOrder).MaxAsync(ct);

        var item = new Testimonial
        {
            AuthorName = request.AuthorName.Trim(),
            PortraitMediaAssetId = request.PortraitMediaAssetId,
            ReceivedOn = request.ReceivedOn,
            Source = NullIfBlank(request.Source),
            IsPublished = request.IsPublished,
            SortOrder = (max ?? 0) + 1,
        };

        db.Testimonials.Add(item);
        await db.SaveChangesAsync(ct);

        await WriteTextsAsync(item, texts, ct);
        await db.SaveChangesAsync(ct);

        if (item.PortraitMediaAssetId is { } portraitId)
            await mediaUsage.RecalculateAsync([portraitId], ct);

        return Created($"/api/testimonials/{item.Id}", new { item.Id });
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Update(int id, [FromBody] UpsertTestimonialRequest request, CancellationToken ct)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var item = await db.Testimonials.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (item is null) return NotFound();

        var texts = await ValidateTextsAsync(request, ct);
        if (texts is null) return ValidationProblem(ModelState);

        if (!await ValidatePortraitAsync(request.PortraitMediaAssetId, ct)) return ValidationProblem(ModelState);

        // Eski ve yeni portre: bağı kopanın da "kullanılıyor" bayrağı tazelenmeli.
        int[] touched = [.. new[] { item.PortraitMediaAssetId, request.PortraitMediaAssetId }.OfType<int>().Distinct()];

        item.AuthorName = request.AuthorName.Trim();
        item.PortraitMediaAssetId = request.PortraitMediaAssetId;
        item.ReceivedOn = request.ReceivedOn;
        item.Source = NullIfBlank(request.Source);
        item.IsPublished = request.IsPublished;

        await WriteTextsAsync(item, texts, ct);

        await db.SaveChangesAsync(ct);
        await mediaUsage.RecalculateAsync(touched, ct);

        return NoContent();
    }

    [HttpPost("{id:int}/move")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Move(int id, [FromQuery] string direction, CancellationToken ct)
    {
        if (direction is not ("up" or "down"))
        {
            ModelState.AddModelError(nameof(direction), "Geçersiz yön.");
            return ValidationProblem(ModelState);
        }

        var ordered = await db.Testimonials.OrderBy(x => x.SortOrder).ThenBy(x => x.Id).ToListAsync(ct);
        var index = ordered.FindIndex(x => x.Id == id);
        if (index < 0) return NotFound();

        var target = direction == "up" ? index - 1 : index + 1;
        if (target < 0 || target >= ordered.Count) return NoContent();

        (ordered[index], ordered[target]) = (ordered[target], ordered[index]);
        for (var i = 0; i < ordered.Count; i++) ordered[i].SortOrder = i + 1;

        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    /// <summary>
    /// Kayıt, çeviri anahtarları ve — başka bağı kalmadıysa — portre dosyası
    /// silinir (Ekip ile aynı kural; sayım kayıt silindikten SONRA).
    /// </summary>
    [HttpDelete("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(typeof(TestimonialDeleteResultDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<TestimonialDeleteResultDto>> Delete(int id, CancellationToken ct)
    {
        var item = await db.Testimonials.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (item is null) return NotFound();

        var portraitId = item.PortraitMediaAssetId;

        await translations.RemoveForEntityAsync(TestimonialEntity, id, ct);

        db.Testimonials.Remove(item);
        await db.SaveChangesAsync(ct);

        if (portraitId is null) return Ok(new TestimonialDeleteResultDto(false, false));

        var deleted = await files.DeleteIfUnusedAsync(portraitId.Value, ct);
        return Ok(new TestimonialDeleteResultDto(true, deleted));
    }

    // ═══════════════════════════ Yardımcılar ═══════════════════════════

    private sealed record ValidatedText(int LanguageId, string? Content, string? AuthorTitle);

    private async Task<List<ValidatedText>?> ValidateTextsAsync(
        UpsertTestimonialRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.AuthorName))
        {
            ModelState.AddModelError(nameof(request.AuthorName), "Ad zorunludur.");
            return null;
        }

        var active = await db.Languages.Where(l => l.IsActive).Select(l => l.Id).ToListAsync(ct);
        var unknown = request.Texts.Select(t => t.LanguageId).Except(active).ToArray();

        if (unknown.Length > 0)
        {
            ModelState.AddModelError(nameof(request.Texts), $"Tanınmayan dil: {string.Join(", ", unknown)}");
            return null;
        }

        var result = request.Texts
            .GroupBy(t => t.LanguageId).Select(g => g.First())
            .Select(t => new ValidatedText(t.LanguageId, NullIfBlank(t.Content), NullIfBlank(t.AuthorTitle)))
            .ToList();

        // Kırpılmış uzunluk da denetlenir (öznitelik ham değere bakıyor).
        if (result.Any(t => t.Content is { Length: > ContentMaxLength }))
        {
            ModelState.AddModelError(nameof(request.Texts), $"Görüş metni en fazla {ContentMaxLength} karakter olabilir.");
            return null;
        }

        // Metinsiz görüş kartı boş bir alıntı işareti olurdu.
        var defaultId = await db.Languages.Where(l => l.IsDefault).Select(l => (int?)l.Id).FirstOrDefaultAsync(ct);
        if (!result.Any(t => t.LanguageId == defaultId && t.Content is not null))
        {
            ModelState.AddModelError(nameof(request.Texts), "Varsayılan dilde görüş metni girilmelidir.");
            return null;
        }

        // Unvan metinsiz bir dilde tek başına duramaz (public'te metin olmadan kart çıkmaz).
        if (result.Any(t => t.Content is null && t.AuthorTitle is not null))
        {
            ModelState.AddModelError(nameof(request.Texts), "Unvan girilen dilde görüş metni de girilmelidir.");
            return null;
        }

        return result;
    }

    private async Task<bool> ValidatePortraitAsync(int? mediaAssetId, CancellationToken ct)
    {
        if (mediaAssetId is null) return true;

        var kind = await db.MediaAssets.AsNoTracking()
            .Where(m => m.Id == mediaAssetId).Select(m => (MediaType?)m.MediaType)
            .FirstOrDefaultAsync(ct);

        if (kind == MediaType.Image) return true;

        ModelState.AddModelError(nameof(UpsertTestimonialRequest.PortraitMediaAssetId),
            kind is null ? "Seçilen medya kaydı bulunamadı." : "Portre yalnızca görsel olabilir.");
        return false;
    }

    private async Task WriteTextsAsync(Testimonial item, List<ValidatedText> texts, CancellationToken ct)
    {
        foreach (var text in texts)
        {
            await translations.WriteForLanguageAsync(
                $"testimonial.{item.Id}.content", TestimonialEntity, item.Id, "Content",
                text.LanguageId, text.Content, TranslationModule.Marketing,
                $"Müşteri görüşü alıntısı ({item.AuthorName}). Düz metin, en fazla {ContentMaxLength} karakter; "
                + "anlamı koruyun, süslemeyin — gerçek bir alıcının sözü.", currentUser.UserId, ct);

            await translations.WriteForLanguageAsync(
                $"testimonial.{item.Id}.authorTitle", TestimonialEntity, item.Id, "AuthorTitle",
                text.LanguageId, text.AuthorTitle, TranslationModule.Marketing,
                "Görüş sahibinin unvanı ve firması, ör. 'Satın Alma Müdürü, X GmbH'. Firma adı çevrilmez.",
                currentUser.UserId, ct);
        }
    }

    private async Task<IReadOnlyList<TestimonialTextDto>> ReadTextsAsync(int id, CancellationToken ct)
    {
        var languages = await db.Languages.AsNoTracking()
            .Where(l => l.IsActive).OrderBy(l => l.SortOrder)
            .Select(l => new { l.Id, l.Code, l.NativeName })
            .ToListAsync(ct);

        var values = await translations.GetAllValuesAsync(TestimonialEntity, [id], ct);

        return languages.Select(l => new TestimonialTextDto(
            l.Id, l.Code, l.NativeName,
            values.GetValueOrDefault((id, "Content", l.Id)) ?? "",
            values.GetValueOrDefault((id, "AuthorTitle", l.Id))))
            .ToList();
    }

    private static string? NullIfBlank(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
