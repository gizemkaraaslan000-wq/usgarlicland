using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Api.Infrastructure;
using USGarlicLand.Application.Content;
using USGarlicLand.Application.Storage;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Başlık şeritlerinin public yüzeyi — kasa Sayfa-Basliklari §10, §13.
/// TÜMÜ tek çağrıda ve önbellekten döner; istemci kendi anahtarını seçer.
/// Renk değeri değil palet jetonu döner (bkz. PublicPageHeaderDto).
/// </summary>
[ApiController]
[Route("api/public/page-headers")]
[AllowAnonymous]
public class PublicPageHeadersController(
    AppDbContext db,
    IStorageService storage,
    PageHeaderCache cache) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<PublicPageHeaderDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PublicPageHeaderDto>>> Get(CancellationToken ct) =>
        Ok(await cache.GetOrCreateAsync("all", async () =>
        {
            var rows = await db.PageHeaderSettings.AsNoTracking()
                .Select(x => new
                {
                    x.Key, x.BackgroundKind, x.BackgroundColor, x.TextTone, x.Border,
                    x.HasShadow, x.IsFullWidth, x.PaddingY,
                    MediaPath = x.BackgroundMediaAsset != null ? x.BackgroundMediaAsset.StoragePath : null,
                })
                .ToListAsync(ct);

            return (IReadOnlyList<PublicPageHeaderDto>)rows
                .Select(r =>
                {
                    var url = r.MediaPath is null ? null : storage.GetPublicUrl(r.MediaPath);

                    /*
                     * Kasa §3 "Bağlı kayıt silinirse çökmemeli": görsel türü seçili
                     * ama görsel artık yoksa şerit RENGE düşer — boş ya da kırık
                     * bir arka plan basılmaz. Metin tonu da renge uydurulur.
                     */
                    var kind = r.BackgroundKind == PageHeaderBackgroundKind.Image && url is null
                        ? PageHeaderBackgroundKind.Color
                        : r.BackgroundKind;

                    var tone = kind == PageHeaderBackgroundKind.Color
                        ? (r.BackgroundColor is PageHeaderColor.SageDeep
                            ? PageHeaderTextTone.Light : PageHeaderTextTone.Dark)
                        : r.TextTone;

                    return new PublicPageHeaderDto(
                        r.Key, kind, r.BackgroundColor,
                        kind == PageHeaderBackgroundKind.Image ? url : null,
                        tone, r.Border, r.HasShadow, r.IsFullWidth, r.PaddingY);
                })
                .ToList();
        }));
}
