using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Api.Infrastructure;
using USGarlicLand.Application.Content;
using USGarlicLand.Application.Storage;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Infrastructure.Data;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Belgelerin public yüzeyi — kasa: Belgeler §8.
///
/// ── YAYIN KURALI (tek yerde) ─────────────────────────────────────────────
/// Aktif + müşteri tarafından yazılı beyan edilmiş + taraması yüklenmiş.
/// Belgesiz bir sertifika numarası yayınlanmaz: GlobalG.A.P. numaraları
/// alıcı tarafından herkese açık veritabanından doğrulanabilir, taramasız
/// bir iddia güven değil şüphe üretir. Panel satırındaki "sitede görünüyor"
/// rozeti de <see cref="IsPublished"/> ifadesinden hesaplanır.
///
/// ── İKİ BOYUT ────────────────────────────────────────────────────────────
/// Önizleme ve orijinal birlikte döner (§8). Önizleme üretilemediyse (görsel
/// zaten küçük ya da işleme başarısız) iki adres de orijinali gösterir —
/// kırık bir küçük resim yerine ağır ama doğru bir görsel.
/// </summary>
[ApiController]
[Route("api/public/certificates")]
[AllowAnonymous]
public class PublicCertificatesController(
    AppDbContext db,
    IStorageService storage,
    CertificateCache cache) : ControllerBase
{
    /// <summary>Yayın kuralı — panel ve public uç aynı ifadeyi kullanır.</summary>
    internal static readonly System.Linq.Expressions.Expression<Func<CompanyCertificate, bool>> IsPublished =
        c => c.IsActive && c.IsVerified && c.ScanMediaAssetId != null;

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<PublicCertificateDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PublicCertificateDto>>> Get(CancellationToken ct)
    {
        // Dil parametresi YOK (§8, §11) — önbellek anahtarı da tektir.
        var list = await cache.GetOrCreateAsync("all", async () =>
        {
            var rows = await db.CompanyCertificates.AsNoTracking()
                .Where(IsPublished)
                .OrderBy(c => c.SortOrder).ThenBy(c => c.Id)
                .Select(c => new
                {
                    c.Id, c.Name, c.Standard, c.CertificateNumber, c.IssuingBody, c.ValidUntil, c.SortOrder,
                    c.ScanMediaAsset!.StoragePath,
                    c.ScanMediaAsset.ThumbnailStoragePath,
                    c.ScanMediaAsset.Width,
                    c.ScanMediaAsset.Height,
                    c.ScanMediaAsset.ThumbnailWidth,
                    c.ScanMediaAsset.ThumbnailHeight,
                    c.DocumentMediaAssetId,
                })
                .ToListAsync(ct);

            return (IReadOnlyList<PublicCertificateDto>)rows
                .Select(r =>
                {
                    var full = storage.GetPublicUrl(r.StoragePath);
                    if (full is null) return null; // private depoya düşmüş görsel: yayınlanamaz

                    var thumbnail = r.ThumbnailStoragePath is null
                        ? full
                        : storage.GetPublicUrl(r.ThumbnailStoragePath) ?? full;

                    /*
                     * Width/Height yüklemede dosya başlığından okunur: HAM piksel
                     * boyutudur, EXIF yönünü bilmez. Telefonla çekilmiş dikey bir
                     * belge 2339×1654 kayıtlıdır ama tarayıcı onu dikey gösterir
                     * (ölçüldü). Önizleme yöne göre çizildiği için onun oranı
                     * doğrudur; ikisi çelişiyorsa en/boy yer değiştirir. Yanlış
                     * oranla ışık kutusu yatay yer ayırıp görsel inince zıplıyordu.
                     */
                    var (width, height) = (r.Width, r.Height);
                    if (width is { } w && height is { } h
                        && r.ThumbnailWidth is { } tw && r.ThumbnailHeight is { } th
                        && (w > h) != (tw > th))
                    {
                        (width, height) = (h, w);
                    }

                    return new PublicCertificateDto(
                        r.Id, r.Name, r.Standard, r.CertificateNumber, r.IssuingBody, r.ValidUntil,
                        thumbnail, full, width, height,
                        r.DocumentMediaAssetId is null ? null : $"/api/public/certificates/{r.Id}/document",
                        r.SortOrder);
                })
                .OfType<PublicCertificateDto>()
                .ToList();
        });

        return Ok(list);
    }

    /// <summary>
    /// PDF indirme. PDF'ler PRIVATE depodadır (MediaController notu:
    /// doğrulanmamış bir sertifikanın adresi tahmin edilerek indirilemesin);
    /// bu uç yalnızca YAYINDAKİ bir belgenin PDF'ini verir.
    /// </summary>
    [HttpGet("{id:int}/document")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Document(int id, CancellationToken ct)
    {
        var document = await db.CompanyCertificates.AsNoTracking()
            .Where(IsPublished)
            .Where(c => c.Id == id && c.DocumentMediaAssetId != null)
            .Select(c => new
            {
                c.DocumentMediaAsset!.StoragePath,
                c.DocumentMediaAsset.MimeType,
                c.DocumentMediaAsset.OriginalFileName,
            })
            .FirstOrDefaultAsync(ct);

        if (document is null) return NotFound();

        var stream = await storage.OpenReadAsync(document.StoragePath, ct);
        if (stream is null) return NotFound();

        Response.Headers["X-Content-Type-Options"] = "nosniff";
        Response.Headers.ContentDisposition =
            $"inline; filename*=UTF-8''{Uri.EscapeDataString(document.OriginalFileName)}";

        return File(stream, document.MimeType, enableRangeProcessing: true);
    }
}
