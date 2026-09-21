using System.Runtime.CompilerServices;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Api.Infrastructure;
using USGarlicLand.Application.Content;
using USGarlicLand.Application.Storage;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;
using USGarlicLand.Infrastructure.Storage;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Referans / iş ortağı logoları — panel uçları (kasa: Markalar).
///
/// ── AD ÇEVRİLMEZ ────────────────────────────────────────────────────────
/// Firma adı özel isim ve logonun alt metni; dil kolonu da çeviri anahtarı da
/// yok. Bu yüzden uç Sosyal Medya kadar sade: CRUD + sıra.
///
/// ── LOGO KOŞULLU SİLİNİR ─────────────────────────────────────────────────
/// Ekip portresiyle aynı kural: kayıt silindikten SONRA dosyanın başka bağı
/// kalmadıysa dosya da gider (MediaAssetFiles notu).
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize(Policy = AuthorizationPolicies.AdminPanel)]
public class BrandsController(
    AppDbContext db,
    IStorageService storage,
    MediaAssetFiles files,
    IMediaUsageTracker mediaUsage,
    BrandCache cache) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<BrandDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<BrandDto>>> GetAll(CancellationToken ct)
    {
        var rows = await db.Brands.AsNoTracking()
            .OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
            .Select(x => new
            {
                x.Id, x.Name, x.LogoMediaAssetId, x.Url, x.SortOrder, x.IsPublished,
                Path = x.LogoMediaAsset.ThumbnailStoragePath ?? x.LogoMediaAsset.StoragePath,
            })
            .ToListAsync(ct);

        return Ok(rows.Select(r => new BrandDto(
                r.Id, r.Name, r.LogoMediaAssetId,
                r.Path is null ? null : storage.GetPublicUrl(r.Path),
                r.Url, r.SortOrder, r.IsPublished))
            .ToList());
    }

    [HttpPost]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status201Created)]
    public async Task<IActionResult> Create([FromBody] UpsertBrandRequest request, CancellationToken ct)
    {
        var url = await ValidateAsync(request, ct);
        if (url is null) return ValidationProblem(ModelState);

        var max = await db.Brands.Select(x => (int?)x.SortOrder).MaxAsync(ct);

        var brand = new Brand
        {
            Name = request.Name.Trim(),
            LogoMediaAssetId = request.LogoMediaAssetId,
            Url = url.Value,
            IsPublished = request.IsPublished,
            SortOrder = (max ?? 0) + 1,
        };

        db.Brands.Add(brand);
        await db.SaveChangesAsync(ct);
        await mediaUsage.RecalculateAsync([brand.LogoMediaAssetId], ct);
        cache.Invalidate();

        return Created($"/api/brands/{brand.Id}", new { brand.Id });
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Update(int id, [FromBody] UpsertBrandRequest request, CancellationToken ct)
    {
        var brand = await db.Brands.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (brand is null) return NotFound();

        var url = await ValidateAsync(request, ct);
        if (url is null) return ValidationProblem(ModelState);

        // Eski ve yeni logo: bağı kopanın da "kullanılıyor" bayrağı tazelenmeli.
        int[] touched = [.. new[] { brand.LogoMediaAssetId, request.LogoMediaAssetId }.Distinct()];

        brand.Name = request.Name.Trim();
        brand.LogoMediaAssetId = request.LogoMediaAssetId;
        brand.Url = url.Value;
        brand.IsPublished = request.IsPublished;

        await db.SaveChangesAsync(ct);
        await mediaUsage.RecalculateAsync(touched, ct);
        cache.Invalidate();

        return NoContent();
    }

    /// <summary>Sıra ELLE düzenlenir (diğer vitrin modülleriyle aynı: düğme, sürükle-bırak değil).</summary>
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

        var ordered = await db.Brands.OrderBy(x => x.SortOrder).ThenBy(x => x.Id).ToListAsync(ct);
        var index = ordered.FindIndex(x => x.Id == id);
        if (index < 0) return NotFound();

        var target = direction == "up" ? index - 1 : index + 1;
        if (target < 0 || target >= ordered.Count) return NoContent();

        (ordered[index], ordered[target]) = (ordered[target], ordered[index]);
        for (var i = 0; i < ordered.Count; i++) ordered[i].SortOrder = i + 1;

        await db.SaveChangesAsync(ct);
        cache.Invalidate();

        return NoContent();
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(typeof(BrandDeleteResultDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<BrandDeleteResultDto>> Delete(int id, CancellationToken ct)
    {
        var brand = await db.Brands.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (brand is null) return NotFound();

        var logoId = brand.LogoMediaAssetId;

        db.Brands.Remove(brand);
        await db.SaveChangesAsync(ct);
        cache.Invalidate();

        // Sayım kayıt silindikten SONRA yapılır (MediaAssetFiles notu).
        var deleted = await files.DeleteIfUnusedAsync(logoId, ct);
        return Ok(new BrandDeleteResultDto(deleted));
    }

    /// <summary>
    /// Geçerliyse temizlenmiş adresi (boşsa null) sarmalayıp döndürür; değilse
    /// ModelState'e yazar ve null döner. Sarmalama, "adres yok" ile "geçersiz"
    /// ayrımı için.
    /// </summary>
    private async Task<StrongBox<string?>?> ValidateAsync(UpsertBrandRequest request, CancellationToken ct)
    {
        if (!ModelState.IsValid) return null;

        if (string.IsNullOrWhiteSpace(request.Name))
        {
            ModelState.AddModelError(nameof(request.Name), "Firma adı zorunludur.");
            return null;
        }

        var kind = await db.MediaAssets.AsNoTracking()
            .Where(m => m.Id == request.LogoMediaAssetId).Select(m => (MediaType?)m.MediaType)
            .FirstOrDefaultAsync(ct);

        if (kind != MediaType.Image)
        {
            ModelState.AddModelError(nameof(request.LogoMediaAssetId),
                kind is null ? "Seçilen medya kaydı bulunamadı." : "Logo yalnızca görsel olabilir.");
            return null;
        }

        if (string.IsNullOrWhiteSpace(request.Url)) return new StrongBox<string?>(null);

        if (!SocialPlatformHosts.TryParseWebUrl(request.Url, out var uri))
        {
            ModelState.AddModelError(nameof(request.Url), "Adres http:// veya https:// ile başlayan tam bir adres olmalı.");
            return null;
        }

        return new StrongBox<string?>(uri.ToString());
    }
}
