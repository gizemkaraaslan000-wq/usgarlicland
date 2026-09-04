using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Localization;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Site içerik dilleri (TR/EN/DE/AR).
///
/// Panelin kendi arayüz dilinden (User.PanelLanguageCode) ayrıdır: bu uç sitenin
/// hangi dillerde yayınlandığını söyler, panelin hangi dilde göründüğünü değil.
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize(Policy = AuthorizationPolicies.AdminPanel)]
public class LanguagesController(AppDbContext db) : ControllerBase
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
            .OrderBy(l => l.SortOrder)
            .Select(l => new LanguageDto(
                l.Id, l.Code, l.NativeName, l.EnglishName,
                l.IsRtl, l.IsDefault, l.IsActive, l.SortOrder))
            .ToListAsync(ct);

        return Ok(languages);
    }
}
