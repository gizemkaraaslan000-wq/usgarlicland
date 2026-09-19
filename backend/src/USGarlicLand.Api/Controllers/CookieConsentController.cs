using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Content;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Çerez rıza bandı ayarı — kasa: Cerez-Bandi.
///
/// ── BU UCUN KRİTİK İŞİ: HANGİ SCRIPT'LER ONAYA BAĞLI ─────────────────────
/// Kasa §6: "Panelde hangi script'lerin onaya bağlı olduğu listelenmeli —
/// yönetici neyin engellendiğini bilmeli." Liste UYDURULMAZ: sunucu, gerçekten
/// yapılandırılmış olan izleyicileri döndürür. Google Analytics kimliği
/// tanımlı değilse listede görünmez, çünkü yüklenen bir şey yoktur.
///
/// Public uç anonimdir: bandı basacak olan ziyaretçinin oturumu yoktur.
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize(Policy = AuthorizationPolicies.AdminPanel)]
public class CookieConsentController(AppDbContext db, IConfiguration configuration) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(CookieConsentSettingsDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CookieConsentSettingsDto>> Get(CancellationToken ct)
    {
        var settings = await LoadAsync(ct);

        var policy = settings.PolicyPageId is null
            ? null
            : await db.Pages.AsNoTracking()
                .Where(p => p.Id == settings.PolicyPageId)
                .Select(p => new { p.Slug, p.InternalName })
                .FirstOrDefaultAsync(ct);

        return Ok(new CookieConsentSettingsDto(
            settings.IsEnabled,
            settings.PolicyPageId,
            policy?.Slug,
            policy?.InternalName,
            settings.RetentionMonths,
            GatedTrackers()));
    }

    [HttpPut]
    [Authorize(Policy = AuthorizationPolicies.SettingsWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Update([FromBody] UpdateCookieConsentRequest request, CancellationToken ct)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        if (request.PolicyPageId is { } pageId && !await db.Pages.AnyAsync(p => p.Id == pageId, ct))
            ModelState.AddModelError(nameof(request.PolicyPageId), "Seçilen sayfa bulunamadı.");

        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var settings = await LoadAsync(ct);
        settings.IsEnabled = request.IsEnabled;
        settings.PolicyPageId = request.PolicyPageId;
        settings.RetentionMonths = request.RetentionMonths;

        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    /// <summary>
    /// Bandı basacak olan public site için ayar. Anonim.
    ///
    /// Yalnızca ziyaretçinin ekranını ilgilendiren alanlar döner; hangi
    /// izleyicilerin yapılandırıldığı SIZDIRILMAZ, o panele ait bir bilgidir.
    /// </summary>
    [HttpGet("/api/public/cookie-consent")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(PublicCookieConsentDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<PublicCookieConsentDto>> GetPublic(CancellationToken ct)
    {
        var settings = await LoadAsync(ct);

        var policySlug = settings.PolicyPageId is null
            ? null
            : await db.Pages.AsNoTracking()
                .Where(p => p.Id == settings.PolicyPageId && p.Status == Domain.Enums.PageStatus.Published)
                .Select(p => p.Slug)
                .FirstOrDefaultAsync(ct);

        return Ok(new PublicCookieConsentDto(settings.IsEnabled, policySlug, settings.RetentionMonths));
    }

    /// <summary>
    /// Ayar satırı yoksa VARSAYILANLA OLUŞTURULUR ve varsayılan "bant açık"tır.
    ///
    /// Gerekçe: satır yokken bandın kapalı sayılması, kurulumu yeni yapılmış
    /// bir sitede rıza sorulmadan analitik çalışması demek olurdu. Güvenli
    /// varsayılan, izlemenin kapalı ve bandın açık olmasıdır.
    /// </summary>
    private async Task<CookieConsentSettings> LoadAsync(CancellationToken ct)
    {
        var settings = await db.CookieConsentSettings.FirstOrDefaultAsync(ct);
        if (settings is not null) return settings;

        settings = new CookieConsentSettings { IsEnabled = true, RetentionMonths = 12 };
        db.CookieConsentSettings.Add(settings);
        await db.SaveChangesAsync(ct);
        return settings;
    }

    /// <summary>
    /// Onaya bağlı izleyiciler. Yapılandırılmamış olan listeye GİRMEZ:
    /// panelde "engelleniyor" yazan ama aslında hiç yüklenmeyen bir satır,
    /// yöneticiye olmayan bir koruma varmış gibi gösterirdi.
    /// </summary>
    private IReadOnlyList<GatedTrackerDto> GatedTrackers()
    {
        var trackers = new List<GatedTrackerDto>();

        var gaId = configuration["GoogleAnalytics:MeasurementId"]
                   ?? Environment.GetEnvironmentVariable("NEXT_PUBLIC_GA_ID");

        trackers.Add(new GatedTrackerDto(
            "Google Analytics 4",
            "Ziyaretçi ve sayfa görüntüleme ölçümü",
            !string.IsNullOrWhiteSpace(gaId)));

        return trackers;
    }
}
