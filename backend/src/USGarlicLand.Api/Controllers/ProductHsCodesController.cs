using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Catalog;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Ürünün gümrük tarife kodları.
///
/// NEDEN AYRI TABLO VE AYRI CONTROLLER (DATA_MODELS.md §1, Karar 2):
/// admin ekranı 12 haneli GTİP (0703.20.00.00.11) tutuyor, public ürün detayı ise
/// HS-8 (0703.20.00) gösteriyor; ayrıca ürünün hedef pazarları farklı (EU / GCC / UK)
/// ve gümrük kodu VARIŞ ÜLKESİNE göre değişiyor. Tek kolon bunu taşıyamaz, bu yüzden
/// 1:N tablo var — ve o tablonun yazma uçları ProductsController'ı şişirmesin diye burada.
///
/// Uçlar ürüne yuvalanmıştır (api/products/{productId}/hs-codes): bir gümrük kodu
/// ürününden bağımsız anlam taşımaz ve alt kaynağın hangi ürüne ait olduğu her
/// istekte URL'den doğrulanabilir olmalıdır.
/// </summary>
[ApiController]
[Route("api/products/{productId:int}/hs-codes")]
// Public katalog uclari henuz yazilmadi: bu controller tamamen panel icidir.
[Authorize(Policy = AuthorizationPolicies.AdminPanel)]
public class ProductHsCodesController(AppDbContext db) : ControllerBase
{
    // ─────────────────────────────── Liste ───────────────────────────────

    /// <summary>
    /// Ürünün tüm gümrük kodları.
    ///
    /// ADMIN ucu: IsVerified = false olan kodlar da döner ve bayrak her kayıtta
    /// açıkça taşınır — panelin görevi zaten bunları müşavire teyit ettirmektir.
    /// Public uçlar aynı listeyi filtrelemeden yayınlayamaz.
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<ProductHsCodeDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IReadOnlyList<ProductHsCodeDto>>> GetList(
        int productId,
        CancellationToken ct)
    {
        if (!await ProductExistsAsync(productId, ct)) return NotFound();

        var codes = await db.ProductHsCodes
            .AsNoTracking()
            .Where(h => h.ProductId == productId)
            .OrderBy(h => h.CodeSystem)
            .ThenBy(h => h.Code)
            .Select(h => new ProductHsCodeDto(
                h.Id, h.Code, h.CodeSystem, h.CountryId,
                h.Country!.IsoAlpha2, h.RegionCode, h.DutyRatePercent, h.Note, h.IsVerified))
            .ToListAsync(ct);

        return Ok(codes);
    }

    // ─────────────────────────────── Oluşturma ───────────────────────────────

    /// <summary>Ürüne yeni gümrük kodu ekler.</summary>
    [HttpPost]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(typeof(ProductHsCodeDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ProductHsCodeDto>> Create(
        int productId,
        [FromBody] ProductHsCodeRequest request,
        CancellationToken ct)
    {
        if (!await ProductExistsAsync(productId, ct)) return NotFound();

        if (!await ValidateCountryAsync(request.CountryId, ct)) return ValidationProblem(ModelState);

        if (await ClashesAsync(productId, request, excludeId: null, ct))
            return UniquenessConflict(request);

        var entity = new ProductHsCode { ProductId = productId };
        Apply(entity, request);

        db.ProductHsCodes.Add(entity);
        await db.SaveChangesAsync(ct);

        var created = await LoadAsync(productId, entity.Id, ct);

        // Tekil GET ucu yok; Location listeyi gösterir (TranslationsController.CreateKey ile aynı desen).
        return CreatedAtAction(nameof(GetList), new { productId }, created);
    }

    // ─────────────────────────────── Güncelleme ───────────────────────────────

    /// <summary>
    /// Kod güncelleme.
    ///
    /// Sorgu hem Id hem ProductId ile daraltılır: yalnızca Id ile arasaydık başka bir
    /// ürünün kodu bu URL üzerinden güncellenebilirdi (yatay yetki aşımı). Eşleşme
    /// yoksa 404 döner — kaydın var olup başka ürüne ait olduğu bilgisi sızdırılmaz.
    /// </summary>
    [HttpPut("{hsCodeId:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Update(
        int productId,
        int hsCodeId,
        [FromBody] ProductHsCodeRequest request,
        CancellationToken ct)
    {
        if (!await ProductExistsAsync(productId, ct)) return NotFound();

        var entity = await db.ProductHsCodes
            .FirstOrDefaultAsync(h => h.Id == hsCodeId && h.ProductId == productId, ct);

        if (entity is null) return NotFound();

        if (!await ValidateCountryAsync(request.CountryId, ct)) return ValidationProblem(ModelState);

        if (await ClashesAsync(productId, request, excludeId: hsCodeId, ct))
            return UniquenessConflict(request);

        Apply(entity, request);

        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    // ─────────────────────────────── Silme ───────────────────────────────

    /// <summary>
    /// Kod silme. ProductHsCode soft-delete uygulamaz: yanlış girilmiş bir gümrük
    /// kodunun kayıtta kalması denetimde fayda değil, karışıklık üretir.
    /// </summary>
    [HttpDelete("{hsCodeId:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int productId, int hsCodeId, CancellationToken ct)
    {
        if (!await ProductExistsAsync(productId, ct)) return NotFound();

        var entity = await db.ProductHsCodes
            .FirstOrDefaultAsync(h => h.Id == hsCodeId && h.ProductId == productId, ct);

        if (entity is null) return NotFound();

        db.ProductHsCodes.Remove(entity);
        await db.SaveChangesAsync(ct);

        return NoContent();
    }

    // ─────────────────────────────── Yardımcılar ───────────────────────────────

    private Task<bool> ProductExistsAsync(int productId, CancellationToken ct) =>
        db.Products.AsNoTracking().AnyAsync(p => p.Id == productId, ct);

    /// <summary>
    /// Ülke referansı. Var olmayan FK doğrudan kaydedilirse istek 500 ile düşer;
    /// panel için anlamlı bir 400 üretmek amacıyla önden bakılır.
    /// </summary>
    private async Task<bool> ValidateCountryAsync(int? countryId, CancellationToken ct)
    {
        if (countryId is int id && !await db.Countries.AsNoTracking().AnyAsync(c => c.Id == id, ct))
            ModelState.AddModelError(nameof(ProductHsCodeRequest.CountryId), "Belirtilen ülke bulunamadı.");

        return ModelState.IsValid;
    }

    /// <summary>
    /// (ProductId, CountryId, CodeSystem) benzersizliği. Veritabanı indeksi bunu zaten
    /// zorluyor; önden bakılmasının nedeni istemcinin 500 yerine anlaşılır bir 409 almasıdır.
    /// </summary>
    private Task<bool> ClashesAsync(
        int productId, ProductHsCodeRequest request, int? excludeId, CancellationToken ct) =>
        db.ProductHsCodes
            .AsNoTracking()
            .AnyAsync(h => h.ProductId == productId
                           && h.CountryId == request.CountryId
                           && h.CodeSystem == request.CodeSystem
                           && (excludeId == null || h.Id != excludeId), ct);

    private static void Apply(ProductHsCode entity, ProductHsCodeRequest request)
    {
        entity.CountryId = request.CountryId;
        entity.RegionCode = Normalize(request.RegionCode);
        entity.Code = request.Code.Trim();
        entity.CodeSystem = request.CodeSystem;
        entity.DutyRatePercent = request.DutyRatePercent;
        entity.Note = Normalize(request.Note);

    }

    private async Task<ProductHsCodeDto?> LoadAsync(int productId, int hsCodeId, CancellationToken ct) =>
        await db.ProductHsCodes
            .AsNoTracking()
            .Where(h => h.Id == hsCodeId && h.ProductId == productId)
            .Select(h => new ProductHsCodeDto(
                h.Id, h.Code, h.CodeSystem, h.CountryId,
                h.Country!.IsoAlpha2, h.RegionCode, h.DutyRatePercent, h.Note, h.IsVerified))
            .FirstOrDefaultAsync(ct);

    /// <summary>Yalnızca boşluktan oluşan metin null'a indirgenir: "" ile null aynı şeydir.</summary>
    private static string? Normalize(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    /// <summary>
    /// Gümrük kodu doğrulama bayrağını değiştiren TEK uç.
    ///
    /// ProductClaim.IsVerified ile aynı gerekçe: doğrulama bir BEYAN değil bir
    /// KARARDIR. Sıradan POST/PUT ile gelseydi, gümrük müşaviri teyidi alınmamış
    /// bir GTİP kodu "doğrulanmış" olarak kaydedilebilirdi. Yanlış gümrük kodu
    /// varış ülkesinde sevkiyatın takılmasına yol açar.
    ///
    /// Not: yeni kodlar HER ZAMAN doğrulanmamış doğar; POST bu alanı kabul etmez.
    /// </summary>
    [HttpPatch("{hsCodeId:int}/verify")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Verify(
        int productId,
        int hsCodeId,
        [FromBody] VerifyProductHsCodeRequest request,
        CancellationToken ct)
    {
        // Hem Id hem ProductId ile daraltılır: başka ürünün kodu bu URL'den değiştirilemez.
        var entity = await db.ProductHsCodes
            .FirstOrDefaultAsync(h => h.Id == hsCodeId && h.ProductId == productId, ct);

        if (entity is null) return NotFound();

        entity.IsVerified = request.IsVerified;

        if (Normalize(request.Note) is string note)
            entity.Note = note;

        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    private ActionResult UniquenessConflict(ProductHsCodeRequest request) =>
        Conflict(new ProblemDetails
        {
            Status = StatusCodes.Status409Conflict,
            Title = "Benzersizlik çakışması",
            Detail = request.CountryId is null
                ? $"Bu ürün için {request.CodeSystem} sisteminde zaten bir varsayılan " +
                  "(ülke belirtilmemiş) gümrük kodu tanımlı."
                : $"Bu ürün için aynı ülke ve {request.CodeSystem} sistemiyle zaten " +
                  "bir gümrük kodu tanımlı.",
        });
}
