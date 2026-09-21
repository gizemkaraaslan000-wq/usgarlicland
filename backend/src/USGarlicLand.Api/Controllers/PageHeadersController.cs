using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Api.Infrastructure;
using USGarlicLand.Application.Content;
using USGarlicLand.Application.Storage;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;
using USGarlicLand.Infrastructure.Storage;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Sayfa başlık şeritleri — panel uçları (kasa: Sayfa-Basliklari).
///
/// ── EKLEME/SİLME YOK (§6, §15 "Atla") ────────────────────────────────────
/// Kayıtlar kodun tanıdığı anahtarlarla seed'den gelir; burada yalnızca
/// liste ve güncelleme var. Bilinmeyen anahtara PUT 404 döner.
///
/// ── RENK PALETTEN (kullanıcı kararı 21.09.2026) ─────────────────────────
/// Kasa §4.3 renklerin doğrulanmasını ve stile kaçışlanarak girmesini istiyor.
/// Serbest #RRGGBB yerine tasarım sisteminin jeton kümesi: doğrulama enum'un
/// kendisi, stile basılan şey bir sınıf adı.
///
/// ── OKUNABİLİRLİK ───────────────────────────────────────────────────────
/// Palet rengiyle metin tonu çelişemez: açık zemine açık metin kaydedilmez.
/// Görsel zeminde ton serbest; istemci tona göre bir perde (scrim) çizer.
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize(Policy = AuthorizationPolicies.AdminPanel)]
public class PageHeadersController(
    AppDbContext db,
    IStorageService storage,
    IMediaUsageTracker mediaUsage,
    PageHeaderCache cache) : ControllerBase
{
    /// <summary>Dolgu sınırları (px). Altında başlık tepeye yapışır, üstünde içerik ekranın altına iner.</summary>
    public const int MinPadding = 24, MaxPadding = 160;

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<PageHeaderDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PageHeaderDto>>> GetAll(CancellationToken ct)
    {
        var rows = await db.PageHeaderSettings.AsNoTracking()
            .Select(x => new
            {
                Entity = x,
                MediaPath = x.BackgroundMediaAsset != null ? x.BackgroundMediaAsset.StoragePath : null,
            })
            .ToListAsync(ct);

        var titles = await SourceTitlesAsync(ct);

        // Sıra KODDAKİ listeden: panel sitenin menü sırasını izler.
        return Ok(PageHeaderKeys.All
            .Select(k => (Key: k, Row: rows.FirstOrDefault(r => r.Entity.Key == k.Key)))
            .Where(x => x.Row is not null)
            .Select(x =>
            {
                var e = x.Row!.Entity;
                return new PageHeaderDto(
                    x.Key.Key, x.Key.Label, x.Key.Path, x.Key.TitleKey,
                    titles.GetValueOrDefault(x.Key.TitleKey),
                    e.BackgroundKind, e.BackgroundColor, e.BackgroundMediaAssetId,
                    x.Row.MediaPath is null ? null : storage.GetPublicUrl(x.Row.MediaPath),
                    e.TextTone, e.Border, e.HasShadow, e.IsFullWidth, e.PaddingY);
            })
            .ToList());
    }

    [HttpPut("{key}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Update(string key, [FromBody] UpdatePageHeaderRequest request, CancellationToken ct)
    {
        // §4.1: yalnızca kodun tanıdığı anahtarlar.
        if (PageHeaderKeys.Find(key) is null) return NotFound();

        var setting = await db.PageHeaderSettings.FirstOrDefaultAsync(x => x.Key == key, ct);
        if (setting is null) return NotFound();

        if (!await ValidateAsync(request, ct)) return ValidationProblem(ModelState);

        int[] touched = [.. new[] { setting.BackgroundMediaAssetId, request.BackgroundMediaAssetId }.OfType<int>().Distinct()];

        setting.BackgroundKind = request.BackgroundKind;
        setting.BackgroundColor = request.BackgroundColor;
        // Renk seçilince görsel bağı KOPARILIR: saklanıp görünmeyen bir bağ,
        // medya kitaplığında dosyayı "kullanımda" gösterip silinmez yapardı.
        setting.BackgroundMediaAssetId =
            request.BackgroundKind == PageHeaderBackgroundKind.Image ? request.BackgroundMediaAssetId : null;
        setting.TextTone = request.TextTone;
        setting.Border = request.Border;
        setting.HasShadow = request.HasShadow;
        setting.IsFullWidth = request.IsFullWidth;
        setting.PaddingY = request.PaddingY;

        await db.SaveChangesAsync(ct);
        await mediaUsage.RecalculateAsync(touched, ct);
        cache.Invalidate();

        return NoContent();
    }

    private async Task<bool> ValidateAsync(UpdatePageHeaderRequest r, CancellationToken ct)
    {
        if (!Enum.IsDefined(r.BackgroundKind) || !Enum.IsDefined(r.BackgroundColor)
            || !Enum.IsDefined(r.TextTone) || !Enum.IsDefined(r.Border))
        {
            ModelState.AddModelError("", "Tanınmayan seçenek.");
            return false;
        }

        if (r.PaddingY is { } p && (p < MinPadding || p > MaxPadding))
            ModelState.AddModelError(nameof(r.PaddingY), $"Dolgu {MinPadding}–{MaxPadding} piksel arasında olmalı.");

        if (r.BackgroundKind == PageHeaderBackgroundKind.Image)
        {
            // Kasa §2: tip=görsel ise görsel ZORUNLU.
            if (r.BackgroundMediaAssetId is null)
            {
                ModelState.AddModelError(nameof(r.BackgroundMediaAssetId), "Arka plan türü görsel ise görsel seçilmelidir.");
            }
            else
            {
                var kind = await db.MediaAssets.AsNoTracking()
                    .Where(m => m.Id == r.BackgroundMediaAssetId).Select(m => (MediaType?)m.MediaType)
                    .FirstOrDefaultAsync(ct);

                if (kind != MediaType.Image)
                    ModelState.AddModelError(nameof(r.BackgroundMediaAssetId),
                        kind is null ? "Seçilen medya kaydı bulunamadı." : "Arka plan yalnızca görsel olabilir.");
            }
        }
        else if (IsDark(r.BackgroundColor) != (r.TextTone == PageHeaderTextTone.Light))
        {
            ModelState.AddModelError(nameof(r.TextTone), IsDark(r.BackgroundColor)
                ? "Koyu zemin üzerinde metin açık tonda olmalı; koyu metin okunmaz."
                : "Açık zemin üzerinde metin koyu tonda olmalı; açık metin okunmaz.");
        }

        return ModelState.IsValid;
    }

    private static bool IsDark(PageHeaderColor color) =>
        color is PageHeaderColor.SageDeep;

    /// <summary>Başlıkların kaynak dildeki metni — panelde önizleme için.</summary>
    private async Task<Dictionary<string, string>> SourceTitlesAsync(CancellationToken ct)
    {
        var keys = PageHeaderKeys.All.Select(k => k.TitleKey).ToArray();

        var rows = await db.TranslationValues.AsNoTracking()
            .Where(v => keys.Contains(v.TranslationKey.KeyName)
                        && v.Language.IsDefault && v.Value != null)
            .Select(v => new { v.TranslationKey.KeyName, v.Value })
            .ToListAsync(ct);

        return rows.GroupBy(r => r.KeyName).ToDictionary(g => g.Key, g => g.First().Value!);
    }
}
