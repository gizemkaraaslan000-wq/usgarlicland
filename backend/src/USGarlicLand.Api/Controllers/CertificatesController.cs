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
/// Belgeler — panel uçları (kasa: Belgeler).
///
/// ── YARIM MODÜLÜN KAPANMASI ──────────────────────────────────────────────
/// `CompanyCertificates` tablosunda üç kayıt vardı; hiçbir uç onu yazmıyordu.
/// Taramasız oldukları için sitede hiçbiri görünmüyordu ve panelden tarama
/// yüklemenin bir yolu yoktu.
///
/// ── ÇÖZÜNÜRLÜK ALT SINIRI (§4.4) ────────────────────────────────────────
/// Reddedilmez, UYARILIR: operatörün elinde yalnızca düşük çözünürlüklü bir
/// kopya olabilir ve yayınlayıp yayınlamamak onun kararıdır. Ama kararı
/// bilerek vermesi gerekir — satırda rozet, kayıtta açıklama çıkar.
///
/// ── SÜRESİ DOLMUŞ BELGE (§3) ────────────────────────────────────────────
/// Otomatik yayından KALDIRILMAZ. Kasa: "içerikçi yenisini yükleyene kadar
/// eski belge görünmeye devam etmeli mi, bu ticari bir karardır." Panel
/// uyarır; sitede geçerlilik tarihi zaten yazılı.
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize(Policy = AuthorizationPolicies.AdminPanel)]
public class CertificatesController(
    AppDbContext db,
    IStorageService storage,
    MediaAssetFiles files,
    IMediaUsageTracker mediaUsage,
    CertificateCache cache) : ControllerBase
{
    /// <summary>
    /// Taramanın KISA kenarı için alt sınır. A4 dikey 1200 px ≈ 145 dpi:
    /// küçük puntolu satırlar (belge no, kapsam) ışık kutusunda okunabilir.
    /// Altında, tarayıcıda yakınlaştırmak metni değil pikseli büyütür.
    /// </summary>
    public const int MinShortEdgePx = 1200;

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<CertificateDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<CertificateDto>>> GetAll(CancellationToken ct) =>
        Ok(await QueryAsync(null, ct));

    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(CertificateDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CertificateDto>> Get(int id, CancellationToken ct)
    {
        var row = (await QueryAsync(id, ct)).FirstOrDefault();
        return row is null ? NotFound() : Ok(row);
    }

    [HttpPost]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status201Created)]
    public async Task<IActionResult> Create([FromBody] UpsertCertificateRequest request, CancellationToken ct)
    {
        if (!await ValidateAsync(request, null, ct)) return ValidationProblem(ModelState);

        var max = await db.CompanyCertificates.Select(x => (int?)x.SortOrder).MaxAsync(ct);

        var certificate = new CompanyCertificate { SortOrder = (max ?? 0) + 1 };
        Apply(certificate, request);

        db.CompanyCertificates.Add(certificate);
        await CompleteScanAsync(request.ScanMediaAssetId, ct);
        await db.SaveChangesAsync(ct);

        await mediaUsage.RecalculateAsync(MediaIds(request.ScanMediaAssetId, request.DocumentMediaAssetId), ct);
        cache.Invalidate();

        return Created($"/api/certificates/{certificate.Id}", new { certificate.Id });
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Update(int id, [FromBody] UpsertCertificateRequest request, CancellationToken ct)
    {
        var certificate = await db.CompanyCertificates.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (certificate is null) return NotFound();

        if (!await ValidateAsync(request, id, ct)) return ValidationProblem(ModelState);

        // Bağı kopan eski dosyaların "kullanılıyor" bayrağı da tazelenmeli.
        var touched = MediaIds(
            certificate.ScanMediaAssetId, certificate.DocumentMediaAssetId,
            request.ScanMediaAssetId, request.DocumentMediaAssetId);

        Apply(certificate, request);
        await CompleteScanAsync(request.ScanMediaAssetId, ct);
        await db.SaveChangesAsync(ct);

        await mediaUsage.RecalculateAsync(touched, ct);
        cache.Invalidate();

        return NoContent();
    }

    /// <summary>Kasa §4.2: sıra ELLE düzenlenir; önem sırası alfabetik değildir.</summary>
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

        var ordered = await db.CompanyCertificates.OrderBy(x => x.SortOrder).ThenBy(x => x.Id).ToListAsync(ct);
        var index = ordered.FindIndex(x => x.Id == id);
        if (index < 0) return NotFound();

        var target = direction == "up" ? index - 1 : index + 1;
        if (target < 0 || target >= ordered.Count) return NoContent();

        // Takas yerine yeniden numaralandırma: eski kayıtlarda aynı SortOrder
        // değeri olabilir ve iki eşit değeri takas etmek hiçbir şeyi değiştirmez.
        (ordered[index], ordered[target]) = (ordered[target], ordered[index]);
        for (var i = 0; i < ordered.Count; i++) ordered[i].SortOrder = i + 1;

        await db.SaveChangesAsync(ct);
        cache.Invalidate();

        return NoContent();
    }

    /// <summary>
    /// Kasa §3: "Silinen belgenin görsel dosyası da silinir." Medya kitaplığı
    /// paylaşımlı olduğu için KOŞULLU: başka bağı kalmayan dosya gider, kalan
    /// kalır — ve yanıt hangisinin olduğunu söyler.
    /// </summary>
    [HttpDelete("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(typeof(CertificateDeleteResultDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CertificateDeleteResultDto>> Delete(int id, CancellationToken ct)
    {
        var certificate = await db.CompanyCertificates.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (certificate is null) return NotFound();

        var scanId = certificate.ScanMediaAssetId;
        var documentId = certificate.DocumentMediaAssetId;

        db.CompanyCertificates.Remove(certificate);
        await db.SaveChangesAsync(ct);
        cache.Invalidate();

        var scanDeleted = scanId is not null && await files.DeleteIfUnusedAsync(scanId.Value, ct);
        var documentDeleted = documentId is not null && await files.DeleteIfUnusedAsync(documentId.Value, ct);

        // Silinmeyen (başka yerde kullanılan) dosyaların bayrağı zaten doğru;
        // yine de tek satırla tazelemek, bayrağın sapmasına karşı ucuz sigorta.
        await mediaUsage.RecalculateAsync(MediaIds(scanId, documentId), ct);

        return Ok(new CertificateDeleteResultDto(scanDeleted, documentDeleted));
    }

    // ═══════════════════════════ Yardımcılar ═══════════════════════════

    private async Task<IReadOnlyList<CertificateDto>> QueryAsync(int? id, CancellationToken ct)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var published = PublicCertificatesController.IsPublished.Compile();

        var rows = await db.CompanyCertificates.AsNoTracking()
            .Where(c => id == null || c.Id == id)
            .OrderBy(c => c.SortOrder).ThenBy(c => c.Id)
            .Select(c => new
            {
                Entity = c,
                ScanPath = c.ScanMediaAsset != null ? c.ScanMediaAsset.StoragePath : null,
                ThumbPath = c.ScanMediaAsset != null ? c.ScanMediaAsset.ThumbnailStoragePath : null,
                ScanWidth = c.ScanMediaAsset != null ? c.ScanMediaAsset.Width : null,
                ScanHeight = c.ScanMediaAsset != null ? c.ScanMediaAsset.Height : null,
                DocumentName = c.DocumentMediaAsset != null ? c.DocumentMediaAsset.OriginalFileName : null,
            })
            .ToListAsync(ct);

        return rows.Select(r =>
        {
            var c = r.Entity;
            var preview = r.ThumbPath ?? r.ScanPath;

            return new CertificateDto(
                c.Id, c.Name, c.Standard, c.CertificateNumber, c.IssuingBody,
                c.ValidFrom, c.ValidUntil, c.IsVerified, c.IsActive, c.SortOrder, c.SourceNote,
                c.ScanMediaAssetId,
                preview is null ? null : storage.GetPublicUrl(preview),
                r.ScanWidth, r.ScanHeight,
                c.DocumentMediaAssetId, r.DocumentName,
                IsPublished: published(c),
                IsExpired: c.ValidUntil is { } until && until < today,
                IsLowResolution: IsLowResolution(r.ScanWidth, r.ScanHeight));
        }).ToList();
    }

    /// <summary>En/boy bilinmiyorsa (okunamadı) uyarılmaz — bilmediğimiz bir şeyi iddia etmeyiz.</summary>
    private static bool IsLowResolution(int? width, int? height) =>
        width is { } w && height is { } h && Math.Min(w, h) < MinShortEdgePx;

    private async Task<bool> ValidateAsync(UpsertCertificateRequest request, int? id, CancellationToken ct)
    {
        if (!ModelState.IsValid) return false;

        if (request.ValidFrom is { } from && request.ValidUntil is { } until && until < from)
            ModelState.AddModelError(nameof(request.ValidUntil), "Bitiş tarihi başlangıçtan önce olamaz.");

        var number = NullIfBlank(request.CertificateNumber);
        if (number is not null
            && await db.CompanyCertificates.AnyAsync(c => c.CertificateNumber == number && c.Id != id, ct))
        {
            ModelState.AddModelError(nameof(request.CertificateNumber), "Bu belge numarası başka bir kayıtta kullanılıyor.");
        }

        await ValidateMediaAsync(request.ScanMediaAssetId, MediaType.Image,
            nameof(request.ScanMediaAssetId), "Belge görseli yalnızca görsel olabilir (JPG, PNG, WebP).", ct);

        await ValidateMediaAsync(request.DocumentMediaAssetId, MediaType.Pdf,
            nameof(request.DocumentMediaAssetId), "İndirilebilir belge yalnızca PDF olabilir.", ct);

        return ModelState.IsValid;
    }

    private async Task ValidateMediaAsync(int? id, MediaType expected, string field, string wrongType, CancellationToken ct)
    {
        if (id is null) return;

        var kind = await db.MediaAssets.AsNoTracking()
            .Where(m => m.Id == id).Select(m => (MediaType?)m.MediaType)
            .FirstOrDefaultAsync(ct);

        if (kind is null) ModelState.AddModelError(field, "Seçilen medya kaydı bulunamadı.");
        else if (kind != expected) ModelState.AddModelError(field, wrongType);
    }

    /// <summary>
    /// Önizleme alanı eklenmeden önce yüklenmiş bir görsel seçildiyse
    /// önizlemesi burada üretilir; yoksa şerit tam boyutlu dosyayı çekerdi.
    /// </summary>
    private async Task CompleteScanAsync(int? scanId, CancellationToken ct)
    {
        if (scanId is null) return;

        var asset = await db.MediaAssets.FirstOrDefaultAsync(m => m.Id == scanId, ct);
        if (asset is not null) await files.EnsureThumbnailAsync(asset, ct);
    }

    private static void Apply(CompanyCertificate c, UpsertCertificateRequest r)
    {
        c.Name = r.Name.Trim();
        c.Standard = NullIfBlank(r.Standard);
        c.CertificateNumber = NullIfBlank(r.CertificateNumber);
        c.IssuingBody = NullIfBlank(r.IssuingBody);
        c.ValidFrom = r.ValidFrom;
        c.ValidUntil = r.ValidUntil;
        c.ScanMediaAssetId = r.ScanMediaAssetId;
        c.DocumentMediaAssetId = r.DocumentMediaAssetId;
        c.IsVerified = r.IsVerified;
        c.IsActive = r.IsActive;
        c.SourceNote = NullIfBlank(r.SourceNote);
    }

    private static int[] MediaIds(params int?[] ids) => ids.OfType<int>().Distinct().ToArray();

    private static string? NullIfBlank(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
