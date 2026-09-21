using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Api.Infrastructure;
using USGarlicLand.Application.Localization;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Site içerik dilleri (TR/EN/DE/AR) — kasa Diller.
///
/// Panelin kendi arayüz dilinden (User.PanelLanguageCode) ayrıdır: bu uç sitenin
/// hangi dillerde yayınlandığını söyler, panelin hangi dilde göründüğünü değil.
///
/// ── NE YÖNETİLİR, NE YÖNETİLMEZ ──────────────────────────────────────────
/// Yönetilir (yalnızca Admin, kasa §5): ad, sıra, aktiflik.
///
/// PANELDEN DİL EKLENMEZ: desteklenen diller KAPALI KÜMEDİR (kasa §4.1) ve
/// sitenin arayüz kabuğu (menü, düğme, bant metinleri) bu dört dilin
/// sözlüğünü kodda taşır. Sözlüğü olmayan bir dili panelden açmak yarım bir
/// site üretir; yeni dil = geliştirici işi (sözlük + tohum satırı).
///
/// PANELDEN SİLİNMEZ: kasa §3 "genelde engelle". Pasife almak yeterli —
/// içerik kalır, görünmez olur.
///
/// VARSAYILAN DEĞİŞTİRİLMEZ: varsayılan dil çeviri sisteminin KAYNAK dilidir
/// (EntityTranslationService, çeviri editörünün kilitli sütunu) ve her eksik
/// çeviri ona düşer. Değiştirmek bütün içeriğin kaynağını değiştirmek demek;
/// bir düğme değil, bir göç işidir. Varsayılan dil pasife de alınamaz
/// (kasa §3: site dilsiz kalır).
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize(Policy = AuthorizationPolicies.AdminPanel)]
public class LanguagesController(AppDbContext db, LanguageCatalog catalog) : ControllerBase
{
    /// <summary>
    /// Dil listesi. Varsayılan olarak yalnızca aktif diller döner;
    /// panelin ayarlar ekranı pasifleri de görmek için includeInactive=true geçer.
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<LanguageDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<LanguageDto>>> GetAll(
        [FromQuery] bool includeInactive = false,
        CancellationToken ct = default)
    {
        var query = db.Languages.AsNoTracking();

        if (!includeInactive)
            query = query.Where(l => l.IsActive);

        var languages = await query
            .OrderBy(l => l.SortOrder).ThenBy(l => l.Id)
            .Select(l => new LanguageDto(
                l.Id, l.Code, l.NativeName, l.EnglishName,
                l.IsRtl, l.IsDefault, l.IsActive, l.SortOrder))
            .ToListAsync(ct);

        return Ok(languages);
    }

    public record UpdateLanguageRequest(
        [Required, StringLength(60, MinimumLength = 1)] string NativeName,
        [Required, StringLength(60, MinimumLength = 1)] string EnglishName,
        bool IsActive);

    [HttpPut("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.SettingsWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Update(int id, UpdateLanguageRequest request, CancellationToken ct)
    {
        var language = await db.Languages.FirstOrDefaultAsync(l => l.Id == id, ct);
        if (language is null) return NotFound();

        if (language.IsDefault && !request.IsActive)
            return Problem(
                statusCode: StatusCodes.Status409Conflict,
                title: "Varsayılan dil pasife alınamaz.",
                detail: "Eksik çeviriler bu dile düşer; pasife alınırsa site dilsiz kalır.");

        language.NativeName = request.NativeName.Trim();
        language.EnglishName = request.EnglishName.Trim();
        language.IsActive = request.IsActive;

        await db.SaveChangesAsync(ct);
        catalog.Invalidate();

        return NoContent();
    }

    /// <summary>Dil seçicideki sırayı bir adım kaydırır.</summary>
    [HttpPost("{id:int}/move")]
    [Authorize(Policy = AuthorizationPolicies.SettingsWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Move(int id, [FromQuery] string direction, CancellationToken ct)
    {
        if (direction is not ("up" or "down"))
        {
            ModelState.AddModelError(nameof(direction), "Geçersiz yön.");
            return ValidationProblem(ModelState);
        }

        var ordered = await db.Languages.OrderBy(l => l.SortOrder).ThenBy(l => l.Id).ToListAsync(ct);
        var index = ordered.FindIndex(l => l.Id == id);
        if (index < 0) return NotFound();

        var target = direction == "up" ? index - 1 : index + 1;
        if (target < 0 || target >= ordered.Count) return NoContent();

        (ordered[index], ordered[target]) = (ordered[target], ordered[index]);
        for (var i = 0; i < ordered.Count; i++) ordered[i].SortOrder = i + 1;

        await db.SaveChangesAsync(ct);
        catalog.Invalidate();

        return NoContent();
    }
}

/// <summary>
/// Kasa Diller §8 `dilleriListele`: yalnızca aktif diller, sırayla.
/// Arayüz metinleri bu uçtan DÖNMEZ; istemci kendi sözlüğünü taşır.
/// </summary>
[ApiController]
[Route("api/public/languages")]
[AllowAnonymous]
public class PublicLanguagesController(AppDbContext db, LanguageCatalog catalog) : ControllerBase
{
    public record PublicLanguageDto(string Code, string NativeName, bool IsDefault, bool IsRtl, int SortOrder);

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<PublicLanguageDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PublicLanguageDto>>> Get(CancellationToken ct) =>
        Ok((await catalog.GetActiveAsync(db, ct))
            .Select(l => new PublicLanguageDto(l.Code, l.NativeName, l.IsDefault, l.IsRtl, l.SortOrder))
            .ToList());
}
