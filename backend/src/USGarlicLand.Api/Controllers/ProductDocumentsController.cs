using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Catalog;
using USGarlicLand.Application.Storage;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;
using USGarlicLand.Infrastructure.Storage;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Ürün belgeleri: spesifikasyon föyü, bitki sağlık sertifikası, MRL analiz raporu,
/// menşe şahadetnamesi, EUR.1, GlobalG.A.P.
///
/// Panelin sürükle-bırak alanı buraya yükler. Belgeler PRIVATE depoya yazılır ve
/// statik servisle erişilemez — /api/media/{id}/content üzerinden, yetki kontrolüyle
/// indirilir. Doğrulanmamış bir analiz raporunun URL'i tahmin edilerek indirilebilmesi
/// kabul edilemez.
///
/// SÜRÜMLEME: aynı (ürün, belge türü, dil) için ikinci dosya sessizce üzerine YAZMAZ.
/// İstemci ReplaceAsNewVersion=true derse yeni sürüm açılır ve eskisi arşive düşer;
/// demezse 409 döner ve panel "v4 olarak değiştir / yeni dosya olarak ekle" sorusunu sorar.
/// </summary>
[ApiController]
[Route("api/products/{productId:int}/documents")]
[Authorize(Policy = AuthorizationPolicies.AdminPanel)]
public class ProductDocumentsController(
    AppDbContext db,
    IStorageService storage,
    IMediaUsageTracker mediaUsage) : ControllerBase
{
    /// <summary>
    /// AB ve GCC ihracatında aranan zorunlu belgeler. İş kuralıdır, istemciden gelmez.
    /// Müşteride bu belgelerin hiçbiri henüz yok — panel tam olarak bunları toplamak için var.
    /// </summary>
    private static readonly (ProductDocumentType Type, string Label, bool Required)[] Checklist =
    [
        (ProductDocumentType.Phytosanitary, "Bitki Sağlık Sertifikası", true),
        (ProductDocumentType.MrlAnalysis, "Pestisit Kalıntı Analiz Raporu (MRL)", true),
        (ProductDocumentType.CertificateOfOrigin, "Menşe Şahadetnamesi", true),
        (ProductDocumentType.SpecSheet, "Spesifikasyon Föyü", true),
        (ProductDocumentType.GlobalGap, "GlobalG.A.P. Sertifikası", false),
        (ProductDocumentType.Eur1, "EUR.1 Dolaşım Belgesi", false),
        (ProductDocumentType.LabAnalysis, "Laboratuvar Analiz Raporu", false),
    ];

    // ─────────────────────────────── Liste ───────────────────────────────

    /// <summary>Ürünün belgeleri. Varsayılan olarak yalnızca güncel sürümler.</summary>
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<ProductDocumentDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IReadOnlyList<ProductDocumentDto>>> GetList(
        int productId,
        [FromQuery] bool includeArchived = false,
        CancellationToken ct = default)
    {
        if (!await ProductExistsAsync(productId, ct)) return NotFound();

        var query = db.ProductDocuments.AsNoTracking().Where(d => d.ProductId == productId);

        if (!includeArchived) query = query.Where(d => d.IsCurrent);

        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        var documents = await query
            .OrderBy(d => d.DocumentType).ThenByDescending(d => d.Version)
            .Select(d => new ProductDocumentDto(
                d.Id, d.ProductId, d.DocumentType, d.LanguageId,
                d.Language != null ? d.Language.Code : null,
                d.MediaAssetId, d.MediaAsset.OriginalFileName, d.MediaAsset.FileSizeBytes,
                d.MediaAsset.PageCount, d.Version, d.IsCurrent, d.Status,
                d.ValidFrom, d.ValidUntil, d.DocumentNumber, d.IssuingBody,
                d.IsPubliclyDownloadable, d.CreatedAt, d.CreatedByUserId,
                d.CreatedByUserId == null
                    ? null
                    : db.Users.Where(u => u.Id == d.CreatedByUserId).Select(u => u.FullName).FirstOrDefault(),
                d.ValidUntil != null && d.ValidUntil < today))
            .ToListAsync(ct);

        return Ok(documents);
    }

    /// <summary>
    /// Zorunlu belge listesi ve durumu — panelin "Eksik Evrak" rozetini besler.
    /// Süresi geçmiş belge YÜKLENMİŞ sayılmaz: geçersiz sertifika, olmayan sertifikadır.
    /// </summary>
    [HttpGet("checklist")]
    [ProducesResponseType(typeof(IReadOnlyList<ProductDocumentChecklistDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IReadOnlyList<ProductDocumentChecklistDto>>> GetChecklist(
        int productId,
        CancellationToken ct)
    {
        if (!await ProductExistsAsync(productId, ct)) return NotFound();

        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        var current = await db.ProductDocuments.AsNoTracking()
            .Where(d => d.ProductId == productId && d.IsCurrent)
            .Select(d => new { d.Id, d.DocumentType, d.Version, d.ValidUntil })
            .ToListAsync(ct);

        var rows = Checklist.Select(entry =>
        {
            var found = current.FirstOrDefault(d => d.DocumentType == entry.Type);
            var expired = found?.ValidUntil is { } until && until < today;

            return new ProductDocumentChecklistDto(
                entry.Type, entry.Label, entry.Required,
                IsUploaded: found is not null && !expired,
                IsExpired: expired,
                ProductDocumentId: found?.Id,
                Version: found?.Version);
        }).ToList();

        return Ok(rows);
    }

    // ─────────────────────────────── Yükleme ───────────────────────────────

    /// <summary>
    /// Spesifikasyon PDF'i yükler. Yalnız PDF, en fazla 10 MB.
    ///
    /// Doğrulama sırası önemlidir: uzantı + boyut + MAGIC BYTES birlikte kontrol edilir.
    /// Uzantı tek başına güvenlik değildir; ".pdf" adı verilmiş bir çalıştırılabilir
    /// dosya imza kontrolünden geçemez.
    /// </summary>
    [HttpPost]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [RequestSizeLimit(12 * 1024 * 1024)]
    [ProducesResponseType(typeof(ProductDocumentDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ProductDocumentDto>> Upload(
        int productId,
        IFormFile file,
        [FromForm] ProductDocumentUploadMetadata metadata,
        CancellationToken ct)
    {
        if (!await ProductExistsAsync(productId, ct)) return NotFound();

        if (file is null || file.Length == 0)
        {
            ModelState.AddModelError(nameof(file), "Dosya gönderilmedi.");
            return ValidationProblem(ModelState);
        }

        int? languageId = null;
        if (!string.IsNullOrWhiteSpace(metadata.LanguageCode))
        {
            var code = metadata.LanguageCode.Trim().ToLowerInvariant();
            var language = await db.Languages.AsNoTracking().FirstOrDefaultAsync(l => l.Code == code, ct);

            if (language is null)
            {
                ModelState.AddModelError(nameof(metadata.LanguageCode), "Geçersiz dil kodu.");
                return ValidationProblem(ModelState);
            }

            languageId = language.Id;
        }

        if (metadata.ValidFrom is { } from && metadata.ValidUntil is { } until && until < from)
        {
            ModelState.AddModelError(nameof(metadata.ValidUntil), "Bitiş tarihi başlangıçtan önce olamaz.");
            return ValidationProblem(ModelState);
        }

        // Mevcut güncel sürüm — sessiz üzerine yazma yok.
        var existingCurrent = await db.ProductDocuments
            .FirstOrDefaultAsync(d => d.ProductId == productId
                                   && d.DocumentType == metadata.DocumentType
                                   && d.LanguageId == languageId
                                   && d.IsCurrent, ct);

        if (existingCurrent is not null && !metadata.ReplaceAsNewVersion)
        {
            return Conflict(new ProblemDetails
            {
                Status = StatusCodes.Status409Conflict,
                Title = "Bu belge türü için zaten güncel bir dosya var",
                Detail = $"Mevcut sürüm: v{existingCurrent.Version}. Yeni sürüm olarak kaydetmek için "
                       + "ReplaceAsNewVersion=true gönderin veya farklı bir belge türü/dil seçin.",
            });
        }

        // ── İmza doğrulaması ──
        await using var upload = file.OpenReadStream();

        var header = new byte[FileSignatureInspector.HeaderSize];
        var read = await upload.ReadAsync(header, ct);
        upload.Position = 0;

        var validation = UploadValidator.Validate(
            UploadKind.Document, file.FileName, file.Length, header.AsSpan(0, read));

        if (!validation.IsValid)
        {
            ModelState.AddModelError(nameof(file), validation.Error!);
            return ValidationProblem(ModelState);
        }

        // İstemcinin ContentType beyanına güvenilmez; tür imzadan türetilir.
        var contentType = FileSignatureInspector.ResolveContentType(header.AsSpan(0, read)) ?? "application/pdf";

        var stored = await storage.SaveAsync(
            upload, file.FileName, contentType, StorageVisibility.Private, ct);

        // Aynı dosya daha önce yüklendiyse yeni MediaAsset açma — ama ProductDocument
        // kaydı yine de açılır: aynı PDF birden çok ürünün föyü olabilir.
        var mediaAssetId = await db.MediaAssets.AsNoTracking()
            .Where(m => m.Hash == stored.Sha256Hash)
            .Select(m => (int?)m.Id)
            .FirstOrDefaultAsync(ct);

        if (mediaAssetId is int reusedId)
        {
            await storage.DeleteAsync(stored.StoragePath, ct);
        }
        else
        {
            int? pageCount = null;
            try
            {
                await using var probe = file.OpenReadStream();
                using var buffer = new MemoryStream();
                await probe.CopyToAsync(buffer, ct);
                pageCount = MediaMetadataReader.ReadPdfPageCount(buffer.ToArray());
            }
            catch
            {
                // Metadata kozmetiktir: okunamazsa yükleme başarısız olmaz.
            }

            var asset = new MediaAsset
            {
                FileName = stored.StoredFileName,
                OriginalFileName = stored.OriginalFileName,
                StoragePath = stored.StoragePath,
                MimeType = stored.ContentType,
                FileSizeBytes = stored.SizeBytes,
                MediaType = MediaType.Pdf,
                PageCount = pageCount,
                Hash = stored.Sha256Hash,
                UploadedByUserId = CurrentUserId,
                IsUsed = true,
            };

            db.MediaAssets.Add(asset);
            await db.SaveChangesAsync(ct);
            mediaAssetId = asset.Id;
        }

        // Sürüm numarası: arşivdekiler dahil en yükseğin bir fazlası.
        var nextVersion = 1 + await db.ProductDocuments
            .Where(d => d.ProductId == productId
                     && d.DocumentType == metadata.DocumentType
                     && d.LanguageId == languageId)
            .Select(d => (int?)d.Version)
            .MaxAsync(ct) ?? 1;

        if (existingCurrent is not null) existingCurrent.IsCurrent = false;

        var document = new ProductDocument
        {
            ProductId = productId,
            DocumentType = metadata.DocumentType,
            LanguageId = languageId,
            MediaAssetId = mediaAssetId!.Value,
            Version = nextVersion,
            IsCurrent = true,
            Status = ProductDocumentStatus.Uploaded,
            ValidFrom = metadata.ValidFrom,
            ValidUntil = metadata.ValidUntil,
            DocumentNumber = metadata.DocumentNumber?.Trim(),
            IssuingBody = metadata.IssuingBody?.Trim(),
            IsPubliclyDownloadable = metadata.IsPubliclyDownloadable,
        };

        db.ProductDocuments.Add(document);
        await db.SaveChangesAsync(ct);

        await mediaUsage.RecalculateAsync([mediaAssetId.Value], ct);

        var created = await LoadAsync(productId, document.Id, ct);
        return CreatedAtAction(nameof(GetList), new { productId }, created);
    }

    // ─────────────────────────────── Güncelleme / silme ───────────────────────────────

    /// <summary>Belge üst verisi. Dosyanın kendisi değişmez — yeni dosya yeni sürümdür.</summary>
    [HttpPut("{documentId:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(
        int productId,
        int documentId,
        [FromBody] UpdateProductDocumentRequest request,
        CancellationToken ct)
    {
        // Sorgu hem Id hem ProductId ile daraltılır: başka ürünün belgesi bu URL'den düzenlenemez.
        var document = await db.ProductDocuments
            .FirstOrDefaultAsync(d => d.Id == documentId && d.ProductId == productId, ct);

        if (document is null) return NotFound();

        if (request.ValidFrom is { } from && request.ValidUntil is { } until && until < from)
        {
            ModelState.AddModelError(nameof(request.ValidUntil), "Bitiş tarihi başlangıçtan önce olamaz.");
            return ValidationProblem(ModelState);
        }

        document.Status = request.Status;
        document.DocumentNumber = request.DocumentNumber?.Trim();
        document.IssuingBody = request.IssuingBody?.Trim();
        document.ValidFrom = request.ValidFrom;
        document.ValidUntil = request.ValidUntil;
        document.IsPubliclyDownloadable = request.IsPubliclyDownloadable;

        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    /// <summary>
    /// Belgeyi arşivler (soft-delete). Fiziksel dosya SİLİNMEZ: aynı MediaAsset
    /// başka bir ürünün belgesi olabilir. Sahipsiz kalan dosyalar medya kitaplığındaki
    /// "Kullanılmayanlar" filtresinden temizlenir.
    ///
    /// Bir iddianın kaynağı olan belge silinemez — silinirse doğrulanmış bir iddia
    /// dayanaksız kalırdı.
    /// </summary>
    [HttpDelete("{documentId:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Delete(int productId, int documentId, CancellationToken ct)
    {
        var document = await db.ProductDocuments
            .FirstOrDefaultAsync(d => d.Id == documentId && d.ProductId == productId, ct);

        if (document is null) return NotFound();

        var dependentClaims = await db.ProductClaims
            .Where(c => c.SourceDocumentId == documentId)
            .Select(c => c.Label)
            .ToListAsync(ct);

        if (dependentClaims.Count > 0)
        {
            return Conflict(new ProblemDetails
            {
                Status = StatusCodes.Status409Conflict,
                Title = "Belge bir iddianın kaynağı",
                Detail = $"Bu belge şu iddiaların dayanağı: {string.Join(", ", dependentClaims)}. "
                       + "Önce iddiaların doğrulamasını kaldırın veya başka bir belgeye bağlayın.",
            });
        }

        var mediaAssetId = document.MediaAssetId;

        db.ProductDocuments.Remove(document);
        await db.SaveChangesAsync(ct);

        await mediaUsage.RecalculateAsync([mediaAssetId], ct);
        return NoContent();
    }

    // ─────────────────────────────── Yardımcılar ───────────────────────────────

    private Task<bool> ProductExistsAsync(int productId, CancellationToken ct) =>
        db.Products.AnyAsync(p => p.Id == productId, ct);

    private async Task<ProductDocumentDto?> LoadAsync(int productId, int documentId, CancellationToken ct)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        return await db.ProductDocuments.AsNoTracking()
            .Where(d => d.Id == documentId && d.ProductId == productId)
            .Select(d => new ProductDocumentDto(
                d.Id, d.ProductId, d.DocumentType, d.LanguageId,
                d.Language != null ? d.Language.Code : null,
                d.MediaAssetId, d.MediaAsset.OriginalFileName, d.MediaAsset.FileSizeBytes,
                d.MediaAsset.PageCount, d.Version, d.IsCurrent, d.Status,
                d.ValidFrom, d.ValidUntil, d.DocumentNumber, d.IssuingBody,
                d.IsPubliclyDownloadable, d.CreatedAt, d.CreatedByUserId,
                d.CreatedByUserId == null
                    ? null
                    : db.Users.Where(u => u.Id == d.CreatedByUserId).Select(u => u.FullName).FirstOrDefault(),
                d.ValidUntil != null && d.ValidUntil < today))
            .FirstOrDefaultAsync(ct);
    }

    private int? CurrentUserId =>
        int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;
}
