using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Api.Infrastructure;
using USGarlicLand.Application.Content;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Sosyal medya hesapları — panel uçları (kasa: Sosyal-Medya).
///
/// ── YARIM MODÜLÜN KAPANMASI ──────────────────────────────────────────────
/// Instagram, firma ayarlarında bir metin alanıydı (`InstagramHandle`) ve
/// panelde salt okunurdu. Gizlenemiyor, ikinci bir platform eklenemiyordu.
/// Değer bu tabloya taşındı, eski alan kaldırıldı — aynı bilgi iki yerde
/// durmasın.
///
/// ── İKON VE RENK YOK (§4.1) ──────────────────────────────────────────────
/// Operatör yalnızca platform seçer ve adres yapıştırır; ikon ve renk istemcide
/// platformdan türetilir.
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize(Policy = AuthorizationPolicies.AdminPanel)]
public class SocialAccountsController(AppDbContext db, SocialCache cache) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<SocialAccountDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<SocialAccountDto>>> GetAll(CancellationToken ct) =>
        Ok(await db.SocialAccounts.AsNoTracking()
            .OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
            .Select(x => new SocialAccountDto(x.Id, x.Platform, x.Url, x.SortOrder, x.IsActive))
            .ToListAsync(ct));

    [HttpPost]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status201Created)]
    public async Task<IActionResult> Create([FromBody] UpsertSocialAccountRequest request, CancellationToken ct)
    {
        var url = await ValidateAsync(request, null, ct);
        if (url is null) return ValidationProblem(ModelState);

        var max = await db.SocialAccounts.Select(x => (int?)x.SortOrder).MaxAsync(ct);

        var account = new SocialAccount
        {
            Platform = request.Platform,
            Url = url,
            IsActive = request.IsActive,
            SortOrder = (max ?? 0) + 1,
        };

        db.SocialAccounts.Add(account);
        await db.SaveChangesAsync(ct);
        cache.Invalidate();

        return Created($"/api/socialaccounts/{account.Id}", new { account.Id });
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Update(int id, [FromBody] UpsertSocialAccountRequest request, CancellationToken ct)
    {
        var account = await db.SocialAccounts.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (account is null) return NotFound();

        var url = await ValidateAsync(request, id, ct);
        if (url is null) return ValidationProblem(ModelState);

        account.Platform = request.Platform;
        account.Url = url;
        account.IsActive = request.IsActive;

        await db.SaveChangesAsync(ct);
        cache.Invalidate();

        return NoContent();
    }

    /// <summary>Kasa §4.5: sıra, id. Sürükle-bırak yerine düğme (diğer modüllerle aynı gerekçe).</summary>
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

        var ordered = await db.SocialAccounts.OrderBy(x => x.SortOrder).ThenBy(x => x.Id).ToListAsync(ct);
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
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        var account = await db.SocialAccounts.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (account is null) return NotFound();

        db.SocialAccounts.Remove(account);
        await db.SaveChangesAsync(ct);
        cache.Invalidate();

        return NoContent();
    }

    /// <summary>Geçerliyse temizlenmiş adresi döndürür; değilse ModelState'e yazar ve null döner.</summary>
    private async Task<string?> ValidateAsync(UpsertSocialAccountRequest request, int? id, CancellationToken ct)
    {
        if (!ModelState.IsValid) return null;

        if (!Enum.IsDefined(request.Platform))
        {
            ModelState.AddModelError(nameof(request.Platform), "Tanınmayan platform.");
            return null;
        }

        // Kasa §4.4: platform başına tek hesap. Veritabanında da benzersiz indeks var;
        // burada kontrol etmek 500 yerine anlaşılır bir 400 verir.
        if (await db.SocialAccounts.AnyAsync(x => x.Platform == request.Platform && x.Id != id, ct))
        {
            ModelState.AddModelError(nameof(request.Platform), $"{request.Platform} hesabı zaten ekli.");
            return null;
        }

        if (!SocialPlatformHosts.TryParseWebUrl(request.Url, out var uri))
        {
            ModelState.AddModelError(nameof(request.Url), "Adres http:// veya https:// ile başlayan tam bir adres olmalı.");
            return null;
        }

        // Kasa §4.2: platforma ait olmayan alan adı UYARILIR (red değil — bkz. SocialPlatformHosts).
        if (!request.AllowUnrecognizedHost && !SocialPlatformHosts.Matches(request.Platform, uri))
        {
            ModelState.AddModelError("UnrecognizedHost",
                $"Bu adres {request.Platform} adresine benzemiyor ({uri.Host}). Beklenen: "
                + string.Join(", ", SocialPlatformHosts.ExpectedFor(request.Platform))
                + ". Doğruysa \"yine de kaydet\" ile onaylayın.");
            return null;
        }

        return uri.ToString();
    }
}
