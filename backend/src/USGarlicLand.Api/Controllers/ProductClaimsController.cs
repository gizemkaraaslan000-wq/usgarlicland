using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Catalog;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Ürünün teknik iddiaları (selenyum, allisin, besin değeri, sertifika).
///
/// Bu controller DATA_MODELS.md §0'daki riski yönetir: katalog ve Stitch çıktılarındaki
/// bazı değerler uydurma, bazılarının birimi şüpheli. Kayıt silinmez, "doğrulanmamış"
/// olarak durur ve public API'den DÖNMEZ; panel de tam olarak bunları teyit etmek için var.
///
/// Bu yüzden doğrulama bayrağı sıradan yazma uçlarından geçmez, kendi ucu (PATCH .../verify)
/// vardır: kim, ne zaman, hangi belgeye dayanarak onayladı sorusunun cevabı tek bir yerde
/// üretilir ve istemcinin beyanına bırakılmaz.
/// </summary>
[ApiController]
[Route("api/products/{productId:int}/claims")]
// Public katalog uclari henuz yazilmadi: bu controller tamamen panel icidir.
[Authorize(Policy = AuthorizationPolicies.AdminPanel)]
public class ProductClaimsController(AppDbContext db) : ControllerBase
{
    // ─────────────────────────────── Liste ───────────────────────────────

    /// <summary>
    /// Ürünün tüm iddiaları.
    ///
    /// ADMIN ucu: doğrulanmamışlar DA döner (ProductDetailDto.Claims ile aynı
    /// projeksiyon). Public uçlar IsVerified filtresini kendileri kurmak zorundadır.
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<ProductClaimDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IReadOnlyList<ProductClaimDto>>> GetList(
        int productId,
        CancellationToken ct)
    {
        if (!await ProductExistsAsync(productId, ct)) return NotFound();

        var claims = await db.ProductClaims
            .AsNoTracking()
            .Where(c => c.ProductId == productId)
            .OrderBy(c => c.ClaimType)
            .ThenBy(c => c.Id)
            .Select(c => new ProductClaimDto(
                c.Id, c.ClaimType, c.Label, c.MinValue, c.MaxValue, c.Unit,
                c.ComparisonMinValue, c.ComparisonMaxValue, c.ComparisonLabel,
                c.IsVerified, c.SourceDocumentId, c.SourceNote, c.VerifiedAt))
            .ToListAsync(ct);

        return Ok(claims);
    }

    // ─────────────────────────────── Oluşturma ───────────────────────────────

    /// <summary>
    /// Yeni iddia. HER ZAMAN doğrulanmamış doğar: yeni girilen bir laboratuvar
    /// değerinin daha ilk kaydedilirken güvenilir sayılması, bu tablonun var olma
    /// gerekçesini ortadan kaldırır.
    /// </summary>
    [HttpPost]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(typeof(ProductClaimDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ProductClaimDto>> Create(
        int productId,
        [FromBody] ProductClaimRequest request,
        CancellationToken ct)
    {
        if (!await ProductExistsAsync(productId, ct)) return NotFound();

        if (!await ValidateAsync(productId, request, ct)) return ValidationProblem(ModelState);

        var claim = new ProductClaim { ProductId = productId, IsVerified = false };
        Apply(claim, request);

        db.ProductClaims.Add(claim);
        await db.SaveChangesAsync(ct);

        var created = await LoadAsync(productId, claim.Id, ct);

        // Tekil GET ucu yok; Location listeyi gösterir (TranslationsController.CreateKey ile aynı desen).
        return CreatedAtAction(nameof(GetList), new { productId }, created);
    }

    // ─────────────────────────────── Güncelleme ───────────────────────────────

    /// <summary>
    /// İddia güncelleme.
    ///
    /// ÖNEMLİ: doğrulanmış bir iddianın değeri, birimi veya etiketi değişirse
    /// doğrulama DÜŞÜRÜLÜR. Teyit belirli bir sayıya ve belirli bir birime verilmiştir;
    /// "3.535-9.330 mg/kg" onaylandı diye "3.535-9.330 µg/kg" onaylanmış sayılamaz.
    /// Bu davranış sessiz kalmasın diye yanıtta X-Claim-Verification-Reset başlığı döner.
    ///
    /// Sorgu hem Id hem ProductId ile daraltılır — başka ürünün iddiası bu URL'den
    /// düzenlenemez (yatay yetki aşımı).
    /// </summary>
    [HttpPut("{claimId:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(
        int productId,
        int claimId,
        [FromBody] ProductClaimRequest request,
        CancellationToken ct)
    {
        if (!await ProductExistsAsync(productId, ct)) return NotFound();

        var claim = await db.ProductClaims
            .FirstOrDefaultAsync(c => c.Id == claimId && c.ProductId == productId, ct);

        if (claim is null) return NotFound();

        if (!await ValidateAsync(productId, request, ct)) return ValidationProblem(ModelState);

        // İddianın ÖZÜNÜ değiştiren her alan doğrulamayı düşürmelidir.
        // ClaimType ve karşılaştırma değerleri de buraya dahildir: Selenium→Allicin
        // dönüşümü ya da "diğer sarımsaklarda ortalama" aralığının değişmesi,
        // onaylanan iddiayı artık farklı bir iddia yapar.
        var substanceChanged =
            claim.MinValue != request.MinValue ||
            claim.MaxValue != request.MaxValue ||
            claim.ClaimType != request.ClaimType ||
            claim.ComparisonMinValue != request.ComparisonMinValue ||
            claim.ComparisonMaxValue != request.ComparisonMaxValue ||
            !string.Equals(claim.Unit, Normalize(request.Unit), StringComparison.Ordinal) ||
            !string.Equals(claim.ComparisonLabel, Normalize(request.ComparisonLabel), StringComparison.Ordinal) ||
            !string.Equals(claim.Label, request.Label.Trim(), StringComparison.Ordinal);

        var verificationReset = claim.IsVerified && substanceChanged;

        Apply(claim, request);

        if (verificationReset)
        {
            claim.IsVerified = false;
            claim.VerifiedAt = null;
            claim.VerifiedByUserId = null;
        }

        await db.SaveChangesAsync(ct);

        if (verificationReset)
            Response.Headers["X-Claim-Verification-Reset"] = "true";

        return NoContent();
    }

    // ─────────────────────────────── Doğrulama ───────────────────────────────

    /// <summary>
    /// Doğrulama bayrağını değiştiren TEK uç.
    ///
    /// Seed'deki selenyum iddiası tam olarak bu yoldan onaylanacaktır: katalogda
    /// "3.535-9.330 mg/kg" yazıyor, ancak bu bir gıdada ağırlıkça %0,35-0,93 demek
    /// ve fizyolojik olarak mümkün değil — birimin µg/kg olması muhtemel. Laboratuvar
    /// raporu geldiğinde rapor ProductDocument olarak yüklenir, buraya SourceDocumentId
    /// olarak verilir ve iddia onaylanır. Rapor birimi düzeltiyorsa önce PUT ile birim
    /// düzeltilir (bu da doğrulamayı sıfırlar), sonra bu uç çağrılır.
    ///
    /// isVerified = true : VerifiedAt sunucu saatiyle, VerifiedByUserId oturumdaki
    ///                     kullanıcıyla damgalanır. İkisi de istemciden alınmaz.
    /// isVerified = false: damgalar TEMİZLENİR — geri alınmış bir onayın izini
    ///                     bırakmak, kaydı "bir zamanlar onaylıydı" diye okutur.
    /// </summary>
    [HttpPatch("{claimId:int}/verify")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Verify(
        int productId,
        int claimId,
        [FromBody] VerifyProductClaimRequest request,
        CancellationToken ct)
    {
        if (!await ProductExistsAsync(productId, ct)) return NotFound();

        var claim = await db.ProductClaims
            .FirstOrDefaultAsync(c => c.Id == claimId && c.ProductId == productId, ct);

        if (claim is null) return NotFound();

        // Belge AYNI ürüne ait olmalı: başka bir ürünün analiz raporuyla iddia
        // onaylanabilseydi, "kaynağı var" görünen ama alakasız bir teyit üretilirdi.
        if (request.SourceDocumentId is int documentId)
        {
            if (!await DocumentBelongsToProductAsync(productId, documentId, ct))
            {
                ModelState.AddModelError(
                    nameof(request.SourceDocumentId),
                    "Belirtilen belge bu ürüne ait değil veya bulunamadı.");
                return ValidationProblem(ModelState);
            }

            claim.SourceDocumentId = documentId;
        }

        // BELGESİZ DOĞRULAMA YOK.
        // ProductClaim.IsVerified kapısının varlık sebebi tam olarak budur:
        // "arkasında belge olmayan teknik iddiayı yayınlama". Kaynak belge
        // bağlanmadan onaylanabilseydi kapı kendi amacını boşa çıkarırdı.
        // Örnek: katalogdaki selenyum değeri (3.535-9.330 mg/kg — birimi şüpheli,
        // µg/kg olması muhtemel) ancak laboratuvar raporu yüklenip bağlandığında onaylanır.
        if (request.IsVerified && claim.SourceDocumentId is null)
        {
            ModelState.AddModelError(
                nameof(request.SourceDocumentId),
                "Doğrulama için kaynak belge zorunludur. Önce analiz raporunu veya "
                + "sertifikayı ürün belgelerine yükleyip bu iddiaya bağlayın.");
            return ValidationProblem(ModelState);
        }

        // Not doluysa denetim izine yazılır; boş gövde mevcut notu SİLMEZ.
        if (Normalize(request.Note) is string note)
            claim.SourceNote = note;

        if (request.IsVerified)
        {
            claim.IsVerified = true;
            claim.VerifiedAt = DateTime.UtcNow;
            claim.VerifiedByUserId = CurrentUserId;
        }
        else
        {
            claim.IsVerified = false;
            claim.VerifiedAt = null;
            claim.VerifiedByUserId = null;
        }

        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    // ─────────────────────────────── Silme ───────────────────────────────

    /// <summary>
    /// İddia silme. Yanlış girilmiş bir iddiayı silmek, doğrulanmamış bırakmaktan
    /// farklıdır: "teyit bekliyor" listesinde durmaması gereken kayıtlar buradan çıkar.
    /// </summary>
    [HttpDelete("{claimId:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int productId, int claimId, CancellationToken ct)
    {
        if (!await ProductExistsAsync(productId, ct)) return NotFound();

        var claim = await db.ProductClaims
            .FirstOrDefaultAsync(c => c.Id == claimId && c.ProductId == productId, ct);

        if (claim is null) return NotFound();

        db.ProductClaims.Remove(claim);
        await db.SaveChangesAsync(ct);

        return NoContent();
    }

    // ─────────────────────────────── Yardımcılar ───────────────────────────────

    private Task<bool> ProductExistsAsync(int productId, CancellationToken ct) =>
        db.Products.AsNoTracking().AnyAsync(p => p.Id == productId, ct);

    /// <summary>
    /// ProductDocument'in global query filter'ı silinmiş belgeleri zaten düşürüyor;
    /// burada ek olarak belgenin AYNI ürüne bağlı olduğu doğrulanır.
    /// </summary>
    private Task<bool> DocumentBelongsToProductAsync(int productId, int documentId, CancellationToken ct) =>
        db.ProductDocuments
            .AsNoTracking()
            .AnyAsync(d => d.Id == documentId && d.ProductId == productId, ct);

    private async Task<bool> ValidateAsync(int productId, ProductClaimRequest request, CancellationToken ct)
    {
        if (request.MinValue is decimal min && request.MaxValue is decimal max && min > max)
            ModelState.AddModelError(nameof(request.MinValue), "Asgari değer azami değerden büyük olamaz.");

        if (request.ComparisonMinValue is decimal cmin && request.ComparisonMaxValue is decimal cmax && cmin > cmax)
            ModelState.AddModelError(
                nameof(request.ComparisonMinValue),
                "Karşılaştırma asgari değeri azami değerden büyük olamaz.");

        if (request.SourceDocumentId is int documentId &&
            !await DocumentBelongsToProductAsync(productId, documentId, ct))
        {
            ModelState.AddModelError(
                nameof(request.SourceDocumentId),
                "Belirtilen belge bu ürüne ait değil veya bulunamadı.");
        }

        return ModelState.IsValid;
    }

    /// <summary>
    /// Doğrulama alanlarına (IsVerified, VerifiedAt, VerifiedByUserId) BİLİNÇLİ OLARAK
    /// dokunmaz — onlar yalnızca Verify ucundan değişir.
    /// </summary>
    private static void Apply(ProductClaim claim, ProductClaimRequest request)
    {
        claim.ClaimType = request.ClaimType;
        claim.Label = request.Label.Trim();
        claim.MinValue = request.MinValue;
        claim.MaxValue = request.MaxValue;
        claim.Unit = Normalize(request.Unit);
        claim.ComparisonMinValue = request.ComparisonMinValue;
        claim.ComparisonMaxValue = request.ComparisonMaxValue;
        claim.ComparisonLabel = Normalize(request.ComparisonLabel);
        claim.SourceDocumentId = request.SourceDocumentId;
        // Verify ucunun yazdigi onay gerekcesini sirsdan bir PUT silmemeli:
        // yalnizca istekte deger geldiyse guncellenir.
        if (Normalize(request.SourceNote) is string incomingNote)
            claim.SourceNote = incomingNote;
    }

    private async Task<ProductClaimDto?> LoadAsync(int productId, int claimId, CancellationToken ct) =>
        await db.ProductClaims
            .AsNoTracking()
            .Where(c => c.Id == claimId && c.ProductId == productId)
            .Select(c => new ProductClaimDto(
                c.Id, c.ClaimType, c.Label, c.MinValue, c.MaxValue, c.Unit,
                c.ComparisonMinValue, c.ComparisonMaxValue, c.ComparisonLabel,
                c.IsVerified, c.SourceDocumentId, c.SourceNote, c.VerifiedAt))
            .FirstOrDefaultAsync(ct);

    /// <summary>Yalnızca boşluktan oluşan metin null'a indirgenir: "" ile null aynı şeydir.</summary>
    private static string? Normalize(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private int? CurrentUserId =>
        int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;
}
