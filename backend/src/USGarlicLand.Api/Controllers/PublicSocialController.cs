using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Api.Infrastructure;
using USGarlicLand.Application.Content;
using USGarlicLand.Infrastructure.Data;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Sosyal hesapların public yüzeyi — kasa Sosyal-Medya §8, §10.
/// Yalnızca yayındakiler; renk ve ikon dönmez; dil parametresi yok; önbellekli.
/// </summary>
[ApiController]
[Route("api/public/social")]
[AllowAnonymous]
public class PublicSocialController(AppDbContext db, SocialCache cache) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<PublicSocialAccountDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PublicSocialAccountDto>>> Get(CancellationToken ct) =>
        Ok(await cache.GetOrCreateAsync("all", async () =>
            (IReadOnlyList<PublicSocialAccountDto>)await db.SocialAccounts.AsNoTracking()
                .Where(x => x.IsActive)
                .OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
                .Select(x => new PublicSocialAccountDto(x.Platform, x.Url, x.SortOrder))
                .ToListAsync(ct)));
}
