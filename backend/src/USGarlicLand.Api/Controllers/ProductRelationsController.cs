using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Catalog;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;
using USGarlicLand.Infrastructure.Storage;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Ürünün ilişki koleksiyonları: teslim şekilleri, hedef pazarlar, galeri ve
/// çeşit istisnaları.
///
/// N:N uçları TAM LİSTE alır, fark değil. Gerekçe: panel bu alanları çoklu seçim
/// kutusu olarak gösteriyor ve kullanıcının zihnindeki işlem "listeyi şu hale getir".
/// İstemciye ekle/çıkar çağrılarını kendisinin türetmesini bıraktığımızda, iki
/// isteğin arasında kalan yarım durum (hepsi silinmiş, hiçbiri eklenmemiş) gerçek
/// bir olasılık haline gelir. Farkı sunucu hesaplar ve tek kaydetmede uygular.
///
/// Çeşit istisnaları ise tam liste DEĞİL, tekil kaynak olarak yönetilir: her satır
/// kendi gerekçesini taşır ve gerekçe metni toplu bir "listeyi şu yap" isteğinde
/// kaçınılmaz olarak kaybolur.
/// </summary>
[ApiController]
[Route("api/products/{productId:int}")]
// Public katalog uclari henuz yazilmadi: bu controller tamamen panel icidir.
[Authorize(Policy = AuthorizationPolicies.AdminPanel)]
public class ProductRelationsController(AppDbContext db, IMediaUsageTracker mediaUsage) : ControllerBase
{
    // ─────────────────────────────── Teslim şekilleri ───────────────────────────────

    /// <summary>
    /// Ürünün teslim şekilleri (N:N). Sıra dizideki konumdan türetilir; istemcinin
    /// ayrıca SortOrder göndermesi, sürükle-bırak listesinde iki ayrı doğruluk kaynağı yaratırdı.
    /// </summary>
    [HttpPut("incoterms")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateIncoterms(
        int productId,
        [FromBody] UpdateProductIncotermsRequest request,
        CancellationToken ct)
    {
        if (!await ProductExistsAsync(productId, ct)) return NotFound();

        // Distinct: aynı teslim şeklinin iki kez gönderilmesi bileşik anahtarı ihlal
        // ederdi. Bu bir kullanıcı hatası değil, istemci tarafı gürültüsü — sessizce tekilleştirilir.
        var ids = request.IncotermIds.Distinct().ToList();

        var known = await db.Incoterms.AsNoTracking()
            .Where(i => ids.Contains(i.Id))
            .Select(i => i.Id)
            .ToListAsync(ct);

        if (!ValidateAllKnown(ids, known, nameof(request.IncotermIds), "teslim şekli"))
            return ValidationProblem(ModelState);

        var current = await db.ProductIncoterms
            .Where(x => x.ProductId == productId)
            .ToListAsync(ct);

        foreach (var row in current.Where(r => !ids.Contains(r.IncotermId)))
            db.ProductIncoterms.Remove(row);

        for (var index = 0; index < ids.Count; index++)
        {
            var existing = current.FirstOrDefault(r => r.IncotermId == ids[index]);

            if (existing is null)
            {
                db.ProductIncoterms.Add(new ProductIncoterm
                {
                    ProductId = productId,
                    IncotermId = ids[index],
                    SortOrder = index,
                });
            }
            else
            {
                existing.SortOrder = index;
            }
        }

        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    // ─────────────────────────────── Hedef pazarlar ───────────────────────────────

    /// <summary>
    /// Ürünün hedef pazarları (N:N). Sıralama yoktur: liste okunurken ülkenin kendi
    /// SortOrder'ına göre dizilir (bkz. ProductsController detay projeksiyonu).
    /// </summary>
    [HttpPut("target-markets")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateTargetMarkets(
        int productId,
        [FromBody] UpdateProductTargetMarketsRequest request,
        CancellationToken ct)
    {
        if (!await ProductExistsAsync(productId, ct)) return NotFound();

        var ids = request.CountryIds.Distinct().ToList();

        var known = await db.Countries.AsNoTracking()
            .Where(c => ids.Contains(c.Id))
            .Select(c => c.Id)
            .ToListAsync(ct);

        if (!ValidateAllKnown(ids, known, nameof(request.CountryIds), "ülke"))
            return ValidationProblem(ModelState);

        var current = await db.ProductTargetMarkets
            .Where(x => x.ProductId == productId)
            .ToListAsync(ct);

        foreach (var row in current.Where(r => !ids.Contains(r.CountryId)))
            db.ProductTargetMarkets.Remove(row);

        foreach (var id in ids.Where(id => current.All(r => r.CountryId != id)))
            db.ProductTargetMarkets.Add(new ProductTargetMarket { ProductId = productId, CountryId = id });

        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    // ─────────────────────────────── Galeri ───────────────────────────────

    /// <summary>
    /// Ürün galerisi (N:N, sıralı, kapak işaretli).
    ///
    /// İKİ AŞAMALI KAYDETME, tek transaction içinde. Sebep: veritabanında ürün başına
    /// tek kapak zorlayan filtreli benzersiz indeks var (UX_ProductMedia_SingleCover).
    /// Kapak A'dan B'ye taşınırken tek kaydetmede iki satır anlık olarak birlikte
    /// IsCover = 1 olabilir ve deyimlerin sırası garanti edilmediği için istek 500 ile düşer.
    /// Önce tüm kapak bayrakları düşürülür ve çıkarılan satırlar silinir, sonra yeni
    /// düzen yazılır. Transaction, aradaki "kapaksız" ara durumun kalıcı olmasını engeller.
    ///
    /// MediaAsset'in kendisi silinmez; yalnızca ürünle bağı kaldırılır — aynı görsel
    /// başka üründe veya kategori kapağında kullanılıyor olabilir.
    /// </summary>
    [HttpPut("media")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateMedia(
        int productId,
        [FromBody] UpdateProductMediaRequest request,
        CancellationToken ct)
    {
        if (!await ProductExistsAsync(productId, ct)) return NotFound();

        var items = request.Items;

        // Aynı görselin iki kez gönderilmesi (ProductId, MediaAssetId) bileşik anahtarını
        // ihlal eder. Sessizce tekilleştirmek yerine hata döner: hangi sıra ve hangi kapak
        // bayrağı geçerli olacağı belirsizdir, tahmin etmek yanlış galeri üretir.
        var duplicates = items
            .GroupBy(i => i.MediaAssetId)
            .Where(g => g.Count() > 1)
            .Select(g => g.Key)
            .ToList();

        if (duplicates.Count > 0)
        {
            ModelState.AddModelError(
                nameof(request.Items),
                $"Aynı görsel birden çok kez gönderildi: {string.Join(", ", duplicates)}.");
        }

        if (items.Count(i => i.IsCover) > 1)
        {
            ModelState.AddModelError(
                nameof(request.Items),
                "Ürün başına yalnızca bir kapak görseli olabilir.");
        }

        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var assetIds = items.Select(i => i.MediaAssetId).ToList();

        if (assetIds.Count > 0)
        {
            var assets = await db.MediaAssets.AsNoTracking()
                .Where(m => assetIds.Contains(m.Id))
                .Select(m => new { m.Id, m.MediaType })
                .ToListAsync(ct);

            var missing = assetIds.Except(assets.Select(a => a.Id)).ToList();
            if (missing.Count > 0)
            {
                ModelState.AddModelError(
                    nameof(request.Items),
                    $"Şu medya kayıtları bulunamadı: {string.Join(", ", missing)}.");
            }

            // Galeri yalnızca görsel taşır. PDF (spesifikasyon föyü, analiz raporu)
            // ProductDocument'a aittir; buraya bağlanırsa public galeride bozuk kart çıkar.
            var notImages = assets.Where(a => a.MediaType != MediaType.Image).Select(a => a.Id).ToList();
            if (notImages.Count > 0)
            {
                ModelState.AddModelError(
                    nameof(request.Items),
                    $"Yalnızca görsel türündeki medya ürüne bağlanabilir. Uygun olmayanlar: {string.Join(", ", notImages)}.");
            }

            if (!ModelState.IsValid) return ValidationProblem(ModelState);
        }

        var current = await db.ProductMedia
            .Where(x => x.ProductId == productId)
            .ToListAsync(ct);

        // Hem yeni bağlananlar hem BAĞI KOPARILANLAR yeniden hesaplanmalı:
        // galeriden çıkarılan bir görsel başka hiçbir yerde kullanılmıyorsa
        // "Kullanılmayanlar" sekmesine geri düşmelidir.
        var touchedMediaIds = current.Select(r => r.MediaAssetId)
            .Union(assetIds)
            .ToList();

        await using var transaction = await db.Database.BeginTransactionAsync(ct);

        // 1. aşama — çıkarılanları sil, kalanların kapak bayrağını düşür.
        foreach (var row in current)
        {
            if (assetIds.Contains(row.MediaAssetId))
                row.IsCover = false;
            else
                db.ProductMedia.Remove(row);
        }

        await db.SaveChangesAsync(ct);

        // 2. aşama — yeni düzen: sıra ve kapak.
        foreach (var item in items)
        {
            var row = current.FirstOrDefault(r => r.MediaAssetId == item.MediaAssetId);

            if (row is null)
            {
                db.ProductMedia.Add(new ProductMedia
                {
                    ProductId = productId,
                    MediaAssetId = item.MediaAssetId,
                    SortOrder = item.SortOrder,
                    IsCover = item.IsCover,
                });
            }
            else
            {
                row.SortOrder = item.SortOrder;
                row.IsCover = item.IsCover;
            }
        }

        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        // Galeri bağı kuruldu/koparıldı: IsUsed önbelleğini tazele.
        // Atlanırsa kullanımdaki her görsel "Kullanılmayanlar" sekmesinde kalır
        // ve operatör silmeye çalışıp 409 ile karşılaşır.
        await mediaUsage.RecalculateAsync(touchedMediaIds, ct);

        return NoContent();
    }

    // ─────────────────────────────── Çeşit istisnaları ───────────────────────────────

    /// <summary>
    /// Ürünün çeşit özelliği istisnaları.
    /// Paylaşılan VarietalSpecification tüm SKU'larda ortaktır; burada dönen her satır
    /// o ortak değerin bu üründe neden geçerli olmadığını gerekçesiyle taşır.
    /// </summary>
    [HttpGet("overrides")]
    [ProducesResponseType(typeof(IReadOnlyList<VarietalOverrideDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IReadOnlyList<VarietalOverrideDto>>> GetOverrides(
        int productId,
        CancellationToken ct)
    {
        if (!await ProductExistsAsync(productId, ct)) return NotFound();

        var overrides = await db.VarietalOverrides
            .AsNoTracking()
            .Where(o => o.ProductId == productId)
            .OrderBy(o => o.FieldName)
            .Select(o => new VarietalOverrideDto(
                o.Id, o.ProductId, o.FieldName,
                o.OverrideMinValue, o.OverrideMaxValue, o.OverrideTextValue,
                o.Reason, o.CreatedAt, o.UpdatedAt))
            .ToListAsync(ct);

        return Ok(overrides);
    }

    /// <summary>
    /// Yeni istisna. (ProductId, FieldName) benzersizdir: aynı alanın iki farklı
    /// gerekçeyle ezilmesi, hangisinin geçerli olduğunu belirsiz bırakırdı.
    /// </summary>
    [HttpPost("overrides")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(typeof(VarietalOverrideDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<VarietalOverrideDto>> CreateOverride(
        int productId,
        [FromBody] VarietalOverrideRequest request,
        CancellationToken ct)
    {
        if (!await ProductExistsAsync(productId, ct)) return NotFound();

        if (!ValidateOverride(request)) return ValidationProblem(ModelState);

        var fieldName = request.FieldName.Trim();

        if (await OverrideClashesAsync(productId, fieldName, excludeId: null, ct))
            return OverrideConflict(fieldName);

        var entity = new VarietalOverride { ProductId = productId };
        Apply(entity, request);

        db.VarietalOverrides.Add(entity);
        await db.SaveChangesAsync(ct);

        var created = await LoadOverrideAsync(productId, entity.Id, ct);

        // Tekil GET ucu yok; Location listeyi gösterir (TranslationsController.CreateKey ile aynı desen).
        return CreatedAtAction(nameof(GetOverrides), new { productId }, created);
    }

    /// <summary>
    /// İstisna güncelleme. Sorgu hem Id hem ProductId ile daraltılır — başka ürünün
    /// istisnası bu URL üzerinden değiştirilemez (yatay yetki aşımı).
    /// </summary>
    [HttpPut("overrides/{overrideId:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> UpdateOverride(
        int productId,
        int overrideId,
        [FromBody] VarietalOverrideRequest request,
        CancellationToken ct)
    {
        if (!await ProductExistsAsync(productId, ct)) return NotFound();

        var entity = await db.VarietalOverrides
            .FirstOrDefaultAsync(o => o.Id == overrideId && o.ProductId == productId, ct);

        if (entity is null) return NotFound();

        if (!ValidateOverride(request)) return ValidationProblem(ModelState);

        var fieldName = request.FieldName.Trim();

        if (await OverrideClashesAsync(productId, fieldName, excludeId: overrideId, ct))
            return OverrideConflict(fieldName);

        Apply(entity, request);

        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    /// <summary>
    /// İstisna silme — ürün paylaşılan çeşit değerine geri döner.
    /// </summary>
    [HttpDelete("overrides/{overrideId:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteOverride(int productId, int overrideId, CancellationToken ct)
    {
        if (!await ProductExistsAsync(productId, ct)) return NotFound();

        var entity = await db.VarietalOverrides
            .FirstOrDefaultAsync(o => o.Id == overrideId && o.ProductId == productId, ct);

        if (entity is null) return NotFound();

        db.VarietalOverrides.Remove(entity);
        await db.SaveChangesAsync(ct);

        return NoContent();
    }

    // ─────────────────────────────── Yardımcılar ───────────────────────────────

    private Task<bool> ProductExistsAsync(int productId, CancellationToken ct) =>
        db.Products.AsNoTracking().AnyAsync(p => p.Id == productId, ct);

    /// <summary>
    /// Var olmayan FK doğrudan kaydedilirse istek 500 ile düşer; hangi kimliklerin
    /// tanınmadığını söyleyen bir 400 üretmek için önden bakılır.
    /// </summary>
    private bool ValidateAllKnown(
        IReadOnlyCollection<int> requested, IReadOnlyCollection<int> known, string fieldName, string label)
    {
        var missing = requested.Except(known).ToList();

        if (missing.Count > 0)
            ModelState.AddModelError(fieldName, $"Şu {label} kayıtları bulunamadı: {string.Join(", ", missing)}.");

        return ModelState.IsValid;
    }

    /// <summary>
    /// Gerekçe kontrolü. [Required(AllowEmptyStrings = false)] yalnızca boş dizeyi
    /// eler; tek boşluktan oluşan bir "gerekçe" attribute'tan geçer ama hiçbir şey anlatmaz.
    /// </summary>
    private bool ValidateOverride(VarietalOverrideRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Reason))
            ModelState.AddModelError(nameof(request.Reason), "Gerekçe zorunludur ve boş olamaz.");

        if (string.IsNullOrWhiteSpace(request.FieldName))
            ModelState.AddModelError(nameof(request.FieldName), "Ezilecek alan adı zorunludur.");

        if (request.OverrideMinValue is decimal min && request.OverrideMaxValue is decimal max && min > max)
            ModelState.AddModelError(nameof(request.OverrideMinValue), "Asgari değer azami değerden büyük olamaz.");

        // Değersiz bir istisna kaydı, paylaşılan değeri ezmez ama "ezildi" görünür.
        if (request.OverrideMinValue is null &&
            request.OverrideMaxValue is null &&
            string.IsNullOrWhiteSpace(request.OverrideTextValue))
        {
            ModelState.AddModelError(
                nameof(request.OverrideTextValue),
                "En az bir ezme değeri girilmelidir (asgari, azami veya metin).");
        }

        return ModelState.IsValid;
    }

    private Task<bool> OverrideClashesAsync(
        int productId, string fieldName, int? excludeId, CancellationToken ct) =>
        db.VarietalOverrides
            .AsNoTracking()
            .AnyAsync(o => o.ProductId == productId
                           && o.FieldName == fieldName
                           && (excludeId == null || o.Id != excludeId), ct);

    private static void Apply(VarietalOverride entity, VarietalOverrideRequest request)
    {
        entity.FieldName = request.FieldName.Trim();
        entity.OverrideMinValue = request.OverrideMinValue;
        entity.OverrideMaxValue = request.OverrideMaxValue;
        entity.OverrideTextValue = string.IsNullOrWhiteSpace(request.OverrideTextValue)
            ? null
            : request.OverrideTextValue.Trim();
        entity.Reason = request.Reason.Trim();
    }

    private async Task<VarietalOverrideDto?> LoadOverrideAsync(int productId, int overrideId, CancellationToken ct) =>
        await db.VarietalOverrides
            .AsNoTracking()
            .Where(o => o.Id == overrideId && o.ProductId == productId)
            .Select(o => new VarietalOverrideDto(
                o.Id, o.ProductId, o.FieldName,
                o.OverrideMinValue, o.OverrideMaxValue, o.OverrideTextValue,
                o.Reason, o.CreatedAt, o.UpdatedAt))
            .FirstOrDefaultAsync(ct);

    private ActionResult OverrideConflict(string fieldName) =>
        Conflict(new ProblemDetails
        {
            Status = StatusCodes.Status409Conflict,
            Title = "Benzersizlik çakışması",
            Detail = $"'{fieldName}' alanı bu üründe zaten geçersiz kılınmış. " +
                     "Mevcut istisnayı güncelleyin veya kaldırın.",
        });
}
