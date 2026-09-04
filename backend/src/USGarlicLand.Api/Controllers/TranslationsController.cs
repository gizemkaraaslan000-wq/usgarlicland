using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Common;
using USGarlicLand.Application.Localization;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Çeviri yönetimi — sitenin TÜM metinleri buradan gelir.
///
/// Mimari: içerik tablolarında (Page, Product, Category) metin SAKLANMAZ.
/// Her çevrilebilir metin bir TranslationKey'dir; dil başına karşılığı
/// TranslationValue'dur. Böylece yeni bir dil eklemek şema değişikliği gerektirmez.
///
/// İş kuralları TranslationRules'ta toplanmıştır; bu controller onları çağırır,
/// yeniden yorumlamaz.
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize(Policy = AuthorizationPolicies.AdminPanel)]
public class TranslationsController(AppDbContext db) : ControllerBase
{
    // ─────────────────────────────── Kapsama ───────────────────────────────

    /// <summary>
    /// Dil başına ilerleme — editörün üst kartı.
    /// Tek sorguda gruplanır; dil sayısı kadar ayrı sorgu atılmaz.
    /// </summary>
    [HttpGet("coverage")]
    [ProducesResponseType(typeof(TranslationCoverageDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<TranslationCoverageDto>> GetCoverage(CancellationToken ct)
    {
        var languages = await db.Languages.AsNoTracking()
            .Where(l => l.IsActive)
            .OrderBy(l => l.SortOrder)
            .ToListAsync(ct);

        var source = languages.FirstOrDefault(l => l.IsDefault);
        if (source is null)
            return Problem("Varsayılan dil tanımlı değil.", statusCode: StatusCodes.Status500InternalServerError);

        var totalKeys = await db.TranslationKeys.CountAsync(ct);

        // Dil × durum kırılımı tek sorguda.
        var breakdown = await db.TranslationValues.AsNoTracking()
            .GroupBy(v => new { v.LanguageId, v.Status })
            .Select(g => new { g.Key.LanguageId, g.Key.Status, Count = g.Count() })
            .ToListAsync(ct);

        var rows = languages.Select(language =>
        {
            var stats = breakdown.Where(b => b.LanguageId == language.Id).ToList();
            int CountOf(TranslationStatus s) => stats.FirstOrDefault(x => x.Status == s)?.Count ?? 0;

            var translated = stats
                .Where(s => TranslationRules.CountsAsTranslated(s.Status))
                .Sum(s => s.Count);

            // Hiç satırı olmayan anahtarlar da eksiktir: toplam anahtar - kaydı olanlar.
            var missing = totalKeys - stats.Sum(s => s.Count) + CountOf(TranslationStatus.Missing);

            return new LanguageCoverageDto(
                language.Code,
                language.NativeName,
                language.IsRtl,
                language.IsDefault,
                totalKeys,
                translated,
                missing,
                CountOf(TranslationStatus.NeedsReview),
                CountOf(TranslationStatus.Outdated),
                CountOf(TranslationStatus.Approved),
                TranslationRules.CompletionPercent(translated, totalKeys));
        }).ToList();

        return Ok(new TranslationCoverageDto(source.Code, totalKeys, rows));
    }

    // ─────────────────────────────── Dize listesi ───────────────────────────────

    /// <summary>
    /// Editörün ana listesi: her satırda kilitli kaynak metin ve düzenlenebilir hedef metin.
    ///
    /// Anahtar tablosundan başlanır (değer tablosundan değil): hiç çevirisi olmayan
    /// anahtarlar da listelenmelidir, yoksa "eksik" olanlar hiç görünmez.
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<TranslationRowDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<PagedResult<TranslationRowDto>>> GetList(
        [FromQuery] TranslationListQuery query,
        CancellationToken ct)
    {
        var target = await FindLanguageAsync(query.TargetLanguage, ct);
        if (target is null)
        {
            ModelState.AddModelError(nameof(query.TargetLanguage), "Geçersiz hedef dil kodu.");
            return ValidationProblem(ModelState);
        }

        var source = query.SourceLanguage is null
            ? await db.Languages.AsNoTracking().FirstOrDefaultAsync(l => l.IsDefault, ct)
            : await FindLanguageAsync(query.SourceLanguage, ct);

        if (source is null)
        {
            ModelState.AddModelError(nameof(query.SourceLanguage), "Geçersiz kaynak dil kodu.");
            return ValidationProblem(ModelState);
        }

        var keys = db.TranslationKeys.AsNoTracking();

        if (query.Module is { } module)
            keys = keys.Where(k => k.Module == module);

        if (!string.IsNullOrWhiteSpace(query.EntityType))
            keys = keys.Where(k => k.EntityType == query.EntityType);

        if (query.EntityId is { } entityId)
            keys = keys.Where(k => k.EntityId == entityId);

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            // Anahtar adı VEYA her iki dildeki metin içinde arar — çevirmen
            // bazen kaynağı, bazen kendi yazdığını hatırlar.
            keys = keys.Where(k =>
                k.KeyName.Contains(term) ||
                k.Values.Any(v =>
                    (v.LanguageId == source.Id || v.LanguageId == target.Id) &&
                    v.Value != null && v.Value.Contains(term)));
        }

        // Durum filtresi hedef dilin durumuna göredir; satırı hiç yoksa Missing sayılır.
        if (query.Status is { } status)
        {
            keys = status == TranslationStatus.Missing
                ? keys.Where(k => !k.Values.Any(v => v.LanguageId == target.Id) ||
                                   k.Values.Any(v => v.LanguageId == target.Id && v.Status == TranslationStatus.Missing))
                : keys.Where(k => k.Values.Any(v => v.LanguageId == target.Id && v.Status == status));
        }

        if (query.OnlyNeedsWork)
        {
            keys = keys.Where(k =>
                !k.Values.Any(v => v.LanguageId == target.Id) ||
                k.Values.Any(v => v.LanguageId == target.Id &&
                    (v.Status == TranslationStatus.Missing ||
                     v.Status == TranslationStatus.Outdated ||
                     v.Status == TranslationStatus.Draft)));
        }

        var totalCount = await keys.CountAsync(ct);

        var rows = await keys
            .OrderBy(k => k.Module).ThenBy(k => k.KeyName)
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .Select(k => new
            {
                k.Id,
                k.KeyName,
                k.Module,
                k.ContextNote,
                k.MaxLength,
                k.EntityType,
                k.EntityId,
                k.FieldName,
                Source = k.Values.FirstOrDefault(v => v.LanguageId == source.Id),
                Target = k.Values.FirstOrDefault(v => v.LanguageId == target.Id),
                TargetUpdatedBy = k.Values
                    .Where(v => v.LanguageId == target.Id && v.UpdatedByUserId != null)
                    .Select(v => v.UpdatedByUserId)
                    .FirstOrDefault(),
            })
            .ToListAsync(ct);

        // Güncelleyen kullanıcı adlarını tek sorguda çöz (satır başına sorgu atılmaz).
        var userIds = rows.Where(r => r.TargetUpdatedBy is not null)
            .Select(r => r.TargetUpdatedBy!.Value).Distinct().ToList();

        var userNames = userIds.Count == 0
            ? []
            : await db.Users.AsNoTracking()
                .Where(u => userIds.Contains(u.Id))
                .ToDictionaryAsync(u => u.Id, u => u.FullName, ct);

        var items = rows.Select(r =>
        {
            var targetValue = r.Target?.Value;
            var targetStatus = r.Target?.Status ?? TranslationStatus.Missing;

            return new TranslationRowDto(
                r.Id, r.KeyName, r.Module, r.ContextNote, r.MaxLength,
                r.EntityType, r.EntityId, r.FieldName,

                source.Code, r.Source?.Value, r.Source?.UpdatedAt ?? r.Source?.CreatedAt,

                target.Code, target.IsRtl, targetValue, targetStatus,
                r.Target?.IsMachineTranslated ?? false,
                r.Target?.UpdatedAt ?? r.Target?.CreatedAt,
                r.TargetUpdatedBy is { } uid && userNames.TryGetValue(uid, out var name) ? name : null,

                TranslationRules.ExceedsMaxLength(targetValue, r.MaxLength),
                targetValue?.Length ?? 0);
        }).ToList();

        return Ok(PagedResult<TranslationRowDto>.Create(items, query.Page, query.PageSize, totalCount));
    }

    // ─────────────────────────────── Yazma ───────────────────────────────

    /// <summary>
    /// Tek dizenin bir dildeki karşılığını yazar (yoksa oluşturur).
    ///
    /// KAYNAK DİLE yazıldığında, o anahtarın diğer TÜM dillerdeki çevirileri
    /// "Güncel değil" durumuna geçer — kaynağı değişmiş bir çeviri artık güvenilir
    /// değildir. Yalnızca anlamlı değişiklikte tetiklenir (boşluk farkı sayılmaz).
    /// </summary>
    [HttpPut("{keyId:int}/{languageCode}")]
    [Authorize(Policy = AuthorizationPolicies.TranslationWrite)]
    [ProducesResponseType(typeof(TranslationRowDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TranslationRowDto>> Upsert(
        int keyId,
        string languageCode,
        [FromBody] UpsertTranslationRequest request,
        CancellationToken ct)
    {
        var key = await db.TranslationKeys.FirstOrDefaultAsync(k => k.Id == keyId, ct);
        if (key is null) return NotFound();

        var language = await FindLanguageAsync(languageCode, ct);
        if (language is null)
        {
            ModelState.AddModelError(nameof(languageCode), "Geçersiz dil kodu.");
            return ValidationProblem(ModelState);
        }

        if (TranslationRules.ExceedsMaxLength(request.Value, key.MaxLength))
        {
            ModelState.AddModelError(nameof(request.Value),
                $"Bu dize en fazla {key.MaxLength} karakter olabilir (girilen: {request.Value!.Length}).");
            return ValidationProblem(ModelState);
        }

        var value = await db.TranslationValues
            .FirstOrDefaultAsync(v => v.TranslationKeyId == keyId && v.LanguageId == language.Id, ct);

        var previousValue = value?.Value;
        var now = DateTime.UtcNow;

        if (value is null)
        {
            value = new TranslationValue { TranslationKeyId = keyId, LanguageId = language.Id };
            db.TranslationValues.Add(value);
        }

        value.Value = string.IsNullOrWhiteSpace(request.Value) ? null : request.Value.Trim();
        value.IsMachineTranslated = request.IsMachineTranslated;

        // Kaynak dil her zaman onaylı kabul edilir: referans metnin "taslak" olması anlamsız.
        value.Status = language.IsDefault
            ? (value.Value is null ? TranslationStatus.Missing : TranslationStatus.Approved)
            : TranslationRules.ResolveStatusOnWrite(value.Value, request.Approve, request.IsMachineTranslated);

        if (value.Status == TranslationStatus.Approved)
        {
            value.ApprovedAt = now;
            value.ApprovedByUserId = CurrentUserId;
        }

        // Hedef dile yazarken kaynağın o anki halini damgala: sonradan kaynak
        // değişirse bu damga sayesinde "güncel değil" tespiti yapılabilir.
        if (!language.IsDefault)
            value.SourceUpdatedAt = await GetSourceUpdatedAtAsync(keyId, ct);

        var affectedLanguages = 0;

        if (language.IsDefault && TranslationRules.IsMeaningfulSourceChange(previousValue, value.Value))
        {
            affectedLanguages = await MarkDependentsOutdatedAsync(keyId, language.Id, now, ct);
        }

        await db.SaveChangesAsync(ct);

        var row = await BuildRowAsync(keyId, language, ct);

        if (affectedLanguages > 0)
            Response.Headers["X-Outdated-Translations"] = affectedLanguages.ToString();

        return Ok(row);
    }

    /// <summary>Yeni çevrilebilir dize tanımlar.</summary>
    [HttpPost("keys")]
    [Authorize(Policy = AuthorizationPolicies.TranslationWrite)]
    [ProducesResponseType(typeof(TranslationRowDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<TranslationRowDto>> CreateKey(
        [FromBody] CreateTranslationKeyRequest request,
        CancellationToken ct)
    {
        var keyName = request.KeyName.Trim();

        if (await db.TranslationKeys.AnyAsync(k => k.KeyName == keyName, ct))
            return Conflict(new ProblemDetails { Title = "Bu anahtar adı zaten kullanılıyor.", Detail = keyName });

        var source = await db.Languages.FirstOrDefaultAsync(l => l.IsDefault, ct);
        if (source is null)
            return Problem("Varsayılan dil tanımlı değil.", statusCode: StatusCodes.Status500InternalServerError);

        var key = new TranslationKey
        {
            KeyName = keyName,
            Module = request.Module,
            ContextNote = request.ContextNote,
            MaxLength = request.MaxLength,
            EntityType = request.EntityType,
            EntityId = request.EntityId,
            FieldName = request.FieldName,
        };

        db.TranslationKeys.Add(key);

        if (!string.IsNullOrWhiteSpace(request.SourceValue))
        {
            key.Values.Add(new TranslationValue
            {
                LanguageId = source.Id,
                Value = request.SourceValue.Trim(),
                Status = TranslationStatus.Approved,
                ApprovedAt = DateTime.UtcNow,
                ApprovedByUserId = CurrentUserId,
            });
        }

        await db.SaveChangesAsync(ct);

        var row = await BuildRowAsync(key.Id, source, ct);
        return CreatedAtAction(nameof(GetList), new { targetLanguage = source.Code }, row);
    }

    /// <summary>
    /// Toplu durum değişikliği — editörün "3 dize seçildi · Onayla" çubuğu.
    /// Değeri olmayan dizeler atlanır: boş bir çeviri onaylanamaz.
    /// </summary>
    [HttpPost("bulk-status")]
    [Authorize(Policy = AuthorizationPolicies.TranslationWrite)]
    [ProducesResponseType(typeof(BulkTranslationStatusResult), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<BulkTranslationStatusResult>> BulkStatus(
        [FromBody] BulkTranslationStatusRequest request,
        CancellationToken ct)
    {
        var language = await FindLanguageAsync(request.LanguageCode, ct);
        if (language is null)
        {
            ModelState.AddModelError(nameof(request.LanguageCode), "Geçersiz dil kodu.");
            return ValidationProblem(ModelState);
        }

        if (request.Status == TranslationStatus.Missing)
        {
            ModelState.AddModelError(nameof(request.Status),
                "Toplu işlemle 'Eksik' durumuna geçilemez; metni silmek için ilgili dizeyi boş kaydedin.");
            return ValidationProblem(ModelState);
        }

        var ids = request.TranslationKeyIds.Distinct().ToArray();

        var values = await db.TranslationValues
            .Where(v => v.LanguageId == language.Id && ids.Contains(v.TranslationKeyId))
            .ToListAsync(ct);

        var now = DateTime.UtcNow;
        var updated = 0;

        foreach (var value in values.Where(v => !string.IsNullOrWhiteSpace(v.Value)))
        {
            value.Status = request.Status;

            if (request.Status == TranslationStatus.Approved)
            {
                value.ApprovedAt = now;
                value.ApprovedByUserId = CurrentUserId;
            }

            updated++;
        }

        await db.SaveChangesAsync(ct);

        var skipped = ids.Length - updated;
        return Ok(new BulkTranslationStatusResult(
            updated,
            skipped,
            skipped > 0 ? "Metni boş olan veya bu dilde kaydı bulunmayan dizeler atlandı." : null));
    }

    // ─────────────────────────────── Frontend paketi ───────────────────────────────

    /// <summary>
    /// Next.js'in tükettiği düz sözlük. Frontend her sayfa yüklemesinde buna dayanır.
    ///
    /// ETag verilir: içerik değişmediyse istemci 304 alır ve gövde aktarılmaz.
    /// Eksik çeviriler varsayılan dile düşer; public sitede boş metin görünmez.
    ///
    /// publishedOnly=true (varsayılan) yalnızca ONAYLANMIŞ çevirileri alır —
    /// yarım kalmış taslaklar canlı siteye sızmaz. Panel önizlemesi false geçer.
    /// </summary>
    [HttpGet("bundle/{languageCode}")]
    [ProducesResponseType(typeof(TranslationBundleDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status304NotModified)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetBundle(
        string languageCode,
        [FromQuery] bool publishedOnly = true,
        CancellationToken ct = default)
    {
        var language = await FindLanguageAsync(languageCode, ct);
        if (language is null) return NotFound();

        var fallback = await db.Languages.AsNoTracking().FirstOrDefaultAsync(l => l.IsDefault, ct);
        if (fallback is null)
            return Problem("Varsayılan dil tanımlı değil.", statusCode: StatusCodes.Status500InternalServerError);

        var statuses = publishedOnly
            ? new[] { TranslationStatus.Approved }
            : [TranslationStatus.Approved, TranslationStatus.NeedsReview, TranslationStatus.Draft, TranslationStatus.Outdated];

        var rows = await db.TranslationValues.AsNoTracking()
            .Where(v => (v.LanguageId == language.Id || v.LanguageId == fallback.Id)
                        && v.Value != null
                        && statuses.Contains(v.Status))
            .Select(v => new
            {
                v.TranslationKey.KeyName,
                v.LanguageId,
                v.Value,
                Stamp = v.UpdatedAt ?? v.CreatedAt,
            })
            .ToListAsync(ct);

        var values = new Dictionary<string, string>(StringComparer.Ordinal);
        var fallbackKeys = new List<string>();

        foreach (var group in rows.GroupBy(r => r.KeyName))
        {
            var own = group.FirstOrDefault(r => r.LanguageId == language.Id);

            if (own is not null)
            {
                values[group.Key] = own.Value!;
                continue;
            }

            var fromFallback = group.FirstOrDefault(r => r.LanguageId == fallback.Id);
            if (fromFallback is null) continue;

            values[group.Key] = fromFallback.Value!;
            fallbackKeys.Add(group.Key);
        }

        var version = TranslationRules.BuildBundleVersion(
            rows.Count == 0 ? null : rows.Max(r => r.Stamp),
            values.Count);

        var etag = $"\"{language.Code}-{(publishedOnly ? "pub" : "all")}-{version}\"";

        if (Request.Headers.IfNoneMatch.Contains(etag))
            return StatusCode(StatusCodes.Status304NotModified);

        Response.Headers.ETag = etag;

        return Ok(new TranslationBundleDto(
            language.Code,
            language.IsRtl,
            fallback.Code,
            values,
            fallbackKeys.OrderBy(k => k, StringComparer.Ordinal).ToList(),
            DateTime.UtcNow,
            version));
    }

    // ─────────────────────────────── Sözlük ───────────────────────────────

    /// <summary>
    /// Terim sözlüğü — editördeki "Tavsiye edilen terimler" ve çevrilmemesi gereken
    /// marka adları. Arapça çeviride Latin marka adlarının bidi izolasyonu buna dayanır.
    /// </summary>
    [HttpGet("glossary/{languageCode}")]
    [ProducesResponseType(typeof(IReadOnlyList<GlossaryTermDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IReadOnlyList<GlossaryTermDto>>> GetGlossary(
        string languageCode,
        CancellationToken ct)
    {
        var language = await FindLanguageAsync(languageCode, ct);
        if (language is null) return NotFound();

        var terms = await db.TranslationGlossaries.AsNoTracking()
            .Where(g => g.LanguageId == language.Id)
            .OrderBy(g => g.SourceTerm)
            .Select(g => new GlossaryTermDto(
                g.Id, language.Code, g.SourceTerm, g.TargetTerm, g.Note, g.IsProtected))
            .ToListAsync(ct);

        return Ok(terms);
    }

    // ─────────────────────────────── Yardımcılar ───────────────────────────────

    private Task<Language?> FindLanguageAsync(string code, CancellationToken ct)
    {
        var normalized = code.Trim().ToLowerInvariant();
        return db.Languages.FirstOrDefaultAsync(l => l.Code == normalized, ct);
    }

    private async Task<DateTime?> GetSourceUpdatedAtAsync(int keyId, CancellationToken ct) =>
        await db.TranslationValues.AsNoTracking()
            .Where(v => v.TranslationKeyId == keyId && v.Language.IsDefault)
            .Select(v => v.UpdatedAt ?? v.CreatedAt)
            .FirstOrDefaultAsync(ct);

    /// <summary>
    /// Kaynak değişti: diğer dillerdeki çevirileri "Güncel değil" yap.
    /// Missing olanlara dokunulmaz — çevrilmemiş bir metin eskiyemez.
    /// </summary>
    private async Task<int> MarkDependentsOutdatedAsync(
        int keyId, int sourceLanguageId, DateTime now, CancellationToken ct)
    {
        var dependents = await db.TranslationValues
            .Where(v => v.TranslationKeyId == keyId
                        && v.LanguageId != sourceLanguageId
                        && v.Status != TranslationStatus.Missing)
            .ToListAsync(ct);

        foreach (var dependent in dependents)
            dependent.Status = TranslationRules.ResolveStatusOnSourceChanged(dependent.Status);

        return dependents.Count;
    }

    private async Task<TranslationRowDto> BuildRowAsync(int keyId, Language target, CancellationToken ct)
    {
        var source = await db.Languages.AsNoTracking().FirstAsync(l => l.IsDefault, ct);

        var key = await db.TranslationKeys.AsNoTracking()
            .Where(k => k.Id == keyId)
            .Select(k => new
            {
                k.Id, k.KeyName, k.Module, k.ContextNote, k.MaxLength,
                k.EntityType, k.EntityId, k.FieldName,
                Source = k.Values.FirstOrDefault(v => v.LanguageId == source.Id),
                Target = k.Values.FirstOrDefault(v => v.LanguageId == target.Id),
            })
            .FirstAsync(ct);

        var targetValue = key.Target?.Value;

        return new TranslationRowDto(
            key.Id, key.KeyName, key.Module, key.ContextNote, key.MaxLength,
            key.EntityType, key.EntityId, key.FieldName,
            source.Code, key.Source?.Value, key.Source?.UpdatedAt ?? key.Source?.CreatedAt,
            target.Code, target.IsRtl, targetValue,
            key.Target?.Status ?? TranslationStatus.Missing,
            key.Target?.IsMachineTranslated ?? false,
            key.Target?.UpdatedAt ?? key.Target?.CreatedAt,
            null,
            TranslationRules.ExceedsMaxLength(targetValue, key.MaxLength),
            targetValue?.Length ?? 0);
    }

    private int? CurrentUserId =>
        int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;
}
