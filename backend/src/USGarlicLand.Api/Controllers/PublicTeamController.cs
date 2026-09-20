using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Content;
using USGarlicLand.Application.Storage;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Localization;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Ekibin public yüzeyi — kasa: Ekipler §8.
///
/// ── E-POSTA VE TELEFON BURADAN ÇIKMAZ ────────────────────────────────────
/// Kasa §8: "E-posta ve telefon SÖZLEŞMEDEN DÖNMEZ — mobil uygulamada da
/// toplanabilir veridir." <see cref="PublicTeamMemberDto"/> içinde o alanlar
/// YOK; yanlışlıkla döndürmenin bir yolu da yok. Kasa §4.3'ün üç
/// seçeneğinden "hiç yayınlama" seçildi, gerekçe TeamMember notunda.
///
/// ── TEK SORGU ────────────────────────────────────────────────────────────
/// Kasa §10: "sosyal bağlantılar kişi listesiyle BİRLİKTE çekilmeli, kişi
/// başına ayrı sorgu değil."
/// </summary>
[ApiController]
[Route("api/public/team")]
[AllowAnonymous]
public class PublicTeamController(
    AppDbContext db,
    IStorageService storage,
    EntityTranslationService translations) : ControllerBase
{
    private const string TeamEntity = "TeamMember";

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<PublicTeamMemberDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PublicTeamMemberDto>>> Get(
        [FromQuery] string lang = "tr",
        CancellationToken ct = default)
    {
        var code = lang.Trim().ToLowerInvariant();

        var languages = await db.Languages.AsNoTracking()
            .Where(l => l.IsActive)
            .Select(l => new { l.Id, l.Code, l.IsDefault })
            .ToListAsync(ct);

        var fallback = languages.FirstOrDefault(l => l.IsDefault);
        var requested = languages.FirstOrDefault(l => l.Code == code) ?? fallback;

        var rows = await db.TeamMembers.AsNoTracking()
            .Where(x => x.IsActive)
            .OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
            .Select(x => new
            {
                x.Id,
                x.FullName,
                PhotoPath = x.PhotoMediaAsset != null ? x.PhotoMediaAsset.StoragePath : null,
                Social = x.SocialLinks
                    .OrderBy(l => l.SortOrder).ThenBy(l => l.Id)
                    .Select(l => new PublicTeamSocialDto(l.Platform, l.Url))
                    .ToList(),
            })
            .ToListAsync(ct);

        var text = await translations.ResolvePublishedAsync(
            TeamEntity, requested?.Id ?? 0, fallback?.Id ?? 0, ct);

        return Ok(rows
            .Select(r => new
            {
                r.FullName,
                r.Social,
                JobTitle = text.GetValueOrDefault((r.Id, "JobTitle")),
                Biography = text.GetValueOrDefault((r.Id, "Biography")),
                Photo = r.PhotoPath is null ? null : storage.GetPublicUrl(r.PhotoPath),
            })
            /*
             * Pozisyonu çözülemeyen kişi DÖNMEZ: adın altında boş bir satır
             * olan bir kart, eksik olduğunu gizler. Fotoğraf şart değil —
             * kasa §4.5 fotoğrafsız durumda YER TUTUCU istiyor, kaydı
             * düşürmeyi değil.
             */
            .Where(r => r.JobTitle is not null)
            .Select(r => new PublicTeamMemberDto(
                r.FullName, r.JobTitle!, r.Biography, r.Photo, r.Social))
            .ToList());
    }
}
