using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Catalog;
using USGarlicLand.Application.Common;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;
using USGarlicLand.Infrastructure.Localization;
using USGarlicLand.Infrastructure.Storage;
using USGarlicLand.Application.Storage;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Admin panelindeki "Ürün ve Spesifikasyon Yönetimi" ekranının veri kaynağı.
///
/// Bu uçlar ADMIN uçlarıdır: doğrulanmamış teknik iddialar (ProductClaim.IsVerified = false)
/// da döner, çünkü panelin görevi tam olarak bunları doğrulamaktır. Public katalog uçları
/// aynı veriyi kullanamaz; kendi filtrelenmiş projeksiyonlarını kurmak zorundadır.
/// </summary>
[ApiController]
[Route("api/[controller]")]
// Okuma AdminPanel (tüm panel rolleri); YAZMA uç bazında CatalogWrite. Önceden yazma
// uçları korumasızdı: Çevirmen ve İhracat Operatörü ürün oluşturup yayına alabiliyordu.
[Authorize(Policy = AuthorizationPolicies.AdminPanel)]
public class ProductsController(
    AppDbContext db,
    IStorageService storage,
    EntityTranslationService translations,
    ICurrentUserProvider currentUser,
    MediaAssetFiles files,
    IMediaUsageTracker mediaUsage) : ControllerBase
{
    // ─────────────────────────────── Liste ───────────────────────────────

    /// <summary>
    /// Ürün listesi. Lojistiğin dokuz nullable kolonu satır bazında okunmaz;
    /// yalnızca doluluk göstergesi için gereken alanlar çekilir.
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<ProductListItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<ProductListItemDto>>> GetList(
        [FromQuery] ProductListQuery query,
        CancellationToken ct)
    {
        var products = db.Products.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            // Kasa §6: "ürün kodu ve başlıkla aramak". Başlık çeviri tablosunda —
            // HERHANGİ bir dildeki ad eşleşirse ürün bulunur (operatör adı hangi
            // dilde hatırlıyorsa).
            var term = query.Search.Trim();
            products = products.Where(p =>
                p.Sku.Contains(term) || p.Slug.Contains(term)
                || db.TranslationValues.Any(v =>
                    v.TranslationKey.EntityType == ProductEntity
                    && v.TranslationKey.EntityId == p.Id
                    && v.TranslationKey.FieldName == "Name"
                    && v.Value != null && v.Value.Contains(term)));
        }

        if (query.CategoryId is int categoryId)
            products = products.Where(p => p.CategoryId == categoryId);

        if (query.Status is ProductStatus status)
            products = products.Where(p => p.Status == status);

        if (query.PackagingFormat is PackagingFormat format)
            products = products.Where(p => p.PackagingFormat == format);

        if (query.OnlyIncompleteLogistics)
        {
            // Kalıcı IsComplete kolonu üzerinden filtrelenir: bu kolon indekslidir
            // (ProductLogisticsConfiguration) ve tek yazma yolu olan lojistik PUT'u
            // her kayıtta ProductLogisticsCompleteness ile yeniden hesaplar.
            // Lojistik satırı hiç açılmamış ürünler de eksik sayılır.
            products = products.Where(p => p.Logistics == null || !p.Logistics.IsComplete);
        }

        products = ApplySort(products, query.SortBy, query.SortDescending);

        var totalCount = await products.CountAsync(ct);

        var rows = await products
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .Select(p => new
            {
                p.Id,
                p.Sku,
                p.Slug,
                p.CategoryId,
                p.PackagingFormat,
                p.SizeGrade,
                p.BulbsPerPack,
                p.NetWeightMinG,
                p.NetWeightMaxG,
                p.Status,
                p.CompletionPercent,
                p.SortOrder,
                p.UpdatedAt,

                // 1:1 bağımlı satır yoksa LEFT JOIN sonucu null gelir — bu da
                // "dokuz alanın tamamı eksik" anlamına gelir.
                HasLogistics = p.Logistics != null,
                p.Logistics!.CartonLengthCm,
                p.Logistics!.CartonWidthCm,
                p.Logistics!.CartonHeightCm,
                p.Logistics!.CartonsPerPallet,
                p.Logistics!.PalletsPer20ft,
                p.Logistics!.PalletsPer40ftHq,
                p.Logistics!.MoqValue,
                p.Logistics!.MoqUnit,
                p.Logistics!.LeadTimeMinDays,
            })
            .ToListAsync(ct);

        var items = rows.Select(r =>
        {
            // Eksik alan hesabı liste ve detayda aynı fonksiyondan geçer.
            var missingCount = ProductLogisticsCompleteness.MissingCount(
                new ProductLogisticsCompleteness.LogisticsRequiredFields(
                    r.CartonLengthCm, r.CartonWidthCm, r.CartonHeightCm,
                    r.CartonsPerPallet, r.PalletsPer20ft, r.PalletsPer40ftHq,
                    r.MoqValue, r.MoqUnit, r.LeadTimeMinDays));

            return new ProductListItemDto(
                r.Id, r.Sku, r.Slug, r.CategoryId,
                r.PackagingFormat, r.SizeGrade, r.BulbsPerPack,
                r.NetWeightMinG, r.NetWeightMaxG,
                r.Status, r.CompletionPercent, r.SortOrder,
                LogisticsComplete: r.HasLogistics && missingCount == 0,
                MissingLogisticsFieldCount: missingCount,
                UpdatedAt: r.UpdatedAt);
        }).ToList();

        return Ok(PagedResult<ProductListItemDto>.Create(items, query.Page, query.PageSize, totalCount));
    }

    /// <summary>
    /// Sıralama. Tanınmayan SortBy değeri hata değil, varsayılan sıralamadır —
    /// panel filtre çubuğu serbest metin gönderdiğinde tablo boş kalmamalı.
    /// Bağ (tie) durumunda Id ile kararlı sıralama yapılır, aksi halde sayfalar arası kayma olur.
    /// </summary>
    private static IQueryable<Product> ApplySort(IQueryable<Product> source, string? sortBy, bool descending)
    {
        var key = sortBy?.Trim().ToLowerInvariant();

        return (key, descending) switch
        {
            ("sku", false) => source.OrderBy(p => p.Sku).ThenBy(p => p.Id),
            ("sku", true) => source.OrderByDescending(p => p.Sku).ThenBy(p => p.Id),
            ("slug", false) => source.OrderBy(p => p.Slug).ThenBy(p => p.Id),
            ("slug", true) => source.OrderByDescending(p => p.Slug).ThenBy(p => p.Id),
            ("status", false) => source.OrderBy(p => p.Status).ThenBy(p => p.Id),
            ("status", true) => source.OrderByDescending(p => p.Status).ThenBy(p => p.Id),
            ("completion", false) => source.OrderBy(p => p.CompletionPercent).ThenBy(p => p.Id),
            ("completion", true) => source.OrderByDescending(p => p.CompletionPercent).ThenBy(p => p.Id),
            ("updatedat", false) => source.OrderBy(p => p.UpdatedAt).ThenBy(p => p.Id),
            ("updatedat", true) => source.OrderByDescending(p => p.UpdatedAt).ThenBy(p => p.Id),
            ("createdat", false) => source.OrderBy(p => p.CreatedAt).ThenBy(p => p.Id),
            ("createdat", true) => source.OrderByDescending(p => p.CreatedAt).ThenBy(p => p.Id),
            (_, true) => source.OrderByDescending(p => p.SortOrder).ThenByDescending(p => p.Id),
            _ => source.OrderBy(p => p.SortOrder).ThenBy(p => p.Id),
        };
    }

    // ─────────────────────────────── Detay ───────────────────────────────

    /// <summary>Tek ürünün düzenleme ekranı verisi.</summary>
    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(ProductDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ProductDetailDto>> GetById(int id, CancellationToken ct)
    {
        var detail = await LoadDetailAsync(id, ct);
        return detail is null ? NotFound() : Ok(detail);
    }

    // ─────────────────────────────── Oluşturma ───────────────────────────────

    /// <summary>
    /// Yeni SKU. Ürün her zaman Draft doğar ve BOŞ bir lojistik satırı ile birlikte
    /// oluşturulur: panelin "lojistiği eksik ürünler" kuyruğu satır üzerinden çalıştığı
    /// için, satırı sonradan açmayı kullanıcıya bırakmak kaydı kuyruktan gizler.
    /// </summary>
    [HttpPost]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(typeof(ProductDetailDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ProductDetailDto>> Create(
        [FromBody] CreateProductRequest request,
        CancellationToken ct)
    {
        if (!ValidateWeightRange(request.NetWeightMinG, request.NetWeightMaxG))
            return ValidationProblem(ModelState);

        if (!await ValidateReferencesAsync(request.CategoryId, request.VarietalSpecificationId, ct))
            return ValidationProblem(ModelState);

        // IgnoreQueryFilters: benzersizlik indeksi soft-delete edilmiş satırları da
        // kapsar, dolayısıyla silinmiş bir SKU da çakışma üretir. Filtreli sorgu ile
        // kontrol edilseydi istek 500 (DbUpdateException) olarak patlardı.
        var clash = await db.Products
            .IgnoreQueryFilters()
            .AsNoTracking()
            .Where(p => p.Sku == request.Sku || p.Slug == request.Slug)
            .Select(p => new { p.Sku, p.Slug })
            .FirstOrDefaultAsync(ct);

        if (clash is not null)
            return UniquenessConflict(clash.Sku == request.Sku ? request.Sku : request.Slug);

        // Başka bir ürünün ESKİ adresi de verilemez: o adres oraya yönlendiriyor.
        if (await db.ProductSlugHistory.AnyAsync(h => h.Slug == request.Slug, ct))
            return UniquenessConflict(request.Slug);

        var product = new Product
        {
            Sku = request.Sku,
            Slug = request.Slug,
            CategoryId = request.CategoryId,
            VarietalSpecificationId = request.VarietalSpecificationId,
            PackagingFormat = request.PackagingFormat,
            SizeGrade = request.SizeGrade,
            BulbsPerPack = request.BulbsPerPack,
            NetWeightMinG = request.NetWeightMinG,
            NetWeightMaxG = request.NetWeightMaxG,
            OriginText = request.OriginText,
            SortOrder = request.SortOrder,
            Status = ProductStatus.Draft,

            // Tüm alanları null olan lojistik satırı: IsComplete = false ile başlar.
            Logistics = new ProductLogistics { IsComplete = false },
        };

        db.Products.Add(product);
        await db.SaveChangesAsync(ct);

        var detail = await LoadDetailAsync(product.Id, ct);
        return CreatedAtAction(nameof(GetById), new { id = product.Id }, detail);
    }

    // ─────────────────────────────── Güncelleme ───────────────────────────────

    /// <summary>
    /// Ürün güncelleme. RowVersion orijinal değer olarak işaretlenir; böylece
    /// araya giren başka bir kaydetme UPDATE'in 0 satır etkilemesine ve
    /// DbUpdateConcurrencyException'a yol açar — panel operatörü kör üzerine yazmaz.
    /// </summary>
    [HttpPut("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] UpdateProductRequest request,
        CancellationToken ct)
    {
        if (!ValidateWeightRange(request.NetWeightMinG, request.NetWeightMaxG))
            return ValidationProblem(ModelState);

        if (!await ValidateReferencesAsync(request.CategoryId, request.VarietalSpecificationId, ct))
            return ValidationProblem(ModelState);

        var product = await db.Products.FirstOrDefaultAsync(p => p.Id == id, ct);
        if (product is null) return NotFound();

        var clash = await db.Products
            .IgnoreQueryFilters()
            .AsNoTracking()
            .Where(p => p.Id != id && (p.Sku == request.Sku || p.Slug == request.Slug))
            .Select(p => new { p.Sku, p.Slug })
            .FirstOrDefaultAsync(ct);

        if (clash is not null)
            return UniquenessConflict(clash.Sku == request.Sku ? request.Sku : request.Slug);

        if (await db.ProductSlugHistory.AnyAsync(h => h.Slug == request.Slug && h.ProductId != id, ct))
            return UniquenessConflict(request.Slug);

        /*
         * Slug DEĞİŞTİYSE eski adres yönlendirme olarak saklanır; yeni slug bu
         * ürünün eski adreslerinden biriyse geçmişten düşer (bir adres aynı anda
         * hem güncel hem yönlendirme olamaz). PagesController ile aynı kural.
         */
        if (!string.Equals(product.Slug, request.Slug, StringComparison.Ordinal))
        {
            if (!await db.ProductSlugHistory.AnyAsync(h => h.ProductId == id && h.Slug == product.Slug, ct))
                db.ProductSlugHistory.Add(new ProductSlugHistory { ProductId = id, Slug = product.Slug });

            db.ProductSlugHistory.RemoveRange(
                await db.ProductSlugHistory.Where(h => h.ProductId == id && h.Slug == request.Slug).ToListAsync(ct));
        }

        product.Sku = request.Sku;
        product.Slug = request.Slug;
        product.CategoryId = request.CategoryId;
        product.VarietalSpecificationId = request.VarietalSpecificationId;
        product.PackagingFormat = request.PackagingFormat;
        product.SizeGrade = request.SizeGrade;
        product.BulbsPerPack = request.BulbsPerPack;
        product.NetWeightMinG = request.NetWeightMinG;
        product.NetWeightMaxG = request.NetWeightMaxG;
        product.OriginText = request.OriginText;
        product.SortOrder = request.SortOrder;
        product.HarvestSeason = string.IsNullOrWhiteSpace(request.HarvestSeason) ? null : request.HarvestSeason.Trim();
        product.WeightTolerancePercent = request.WeightTolerancePercent;

        db.Entry(product).Property(p => p.RowVersion).OriginalValue = request.RowVersion;

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Conflict(new ProblemDetails
            {
                Status = StatusCodes.Status409Conflict,
                Title = "Kayıt başka bir kullanıcı tarafından değiştirildi",
                Detail = "Bu ürün siz düzenlerken güncellenmiş. Değişiklikleriniz kaydedilmedi; " +
                         "kaydı yeniden yükleyip düzenlemenizi tekrar uygulayın.",
            });
        }

        return NoContent();
    }

    /// <summary>
    /// Lojistik güncelleme.
    ///
    /// IsComplete istemciden ALINMAZ: kaydetmeden sonra dokuz zorunlu alan üzerinden
    /// ProductLogisticsCompleteness ile yeniden hesaplanır. Aksi halde panel bayrağı
    /// elle "tamam" işaretleyip eksik veriden konteyner hesabı üretilmesine yol açabilir.
    /// </summary>
    [HttpPut("{id:int}/logistics")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> UpdateLogistics(
        int id,
        [FromBody] UpdateProductLogisticsRequest request,
        CancellationToken ct)
    {
        ValidateMinMax(nameof(request.StorageTempMinC), request.StorageTempMinC, request.StorageTempMaxC);
        ValidateMinMax(nameof(request.StorageHumidityMinPct), request.StorageHumidityMinPct, request.StorageHumidityMaxPct);
        ValidateMinMax(nameof(request.LeadTimeMinDays), request.LeadTimeMinDays, request.LeadTimeMaxDays);

        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        if (request.DefaultPortId is int portId &&
            !await db.Ports.AnyAsync(p => p.Id == portId, ct))
        {
            ModelState.AddModelError(nameof(request.DefaultPortId), "Belirtilen liman bulunamadı.");
            return ValidationProblem(ModelState);
        }

        var product = await db.Products
            .Include(p => p.Logistics)
            .FirstOrDefaultAsync(p => p.Id == id, ct);

        if (product is null) return NotFound();

        // Seed edilmiş eski kayıtlarda satır olmayabilir; kullanıcıyı ayrı bir
        // "önce satırı oluştur" adımına zorlamamak için burada açılır.
        var logistics = product.Logistics;
        if (logistics is null)
        {
            logistics = new ProductLogistics { ProductId = product.Id };
            product.Logistics = logistics;
            db.Add(logistics);
        }
        else if (request.RowVersion is { Length: > 0 })
        {
            // Jetonu OriginalValue'ya yazmadan DbUpdateConcurrencyException asla
            // tetiklenmez; aşağıdaki catch bloğu bu satır olmadan ölü koddur.
            db.Entry(logistics).Property(x => x.RowVersion).OriginalValue = request.RowVersion;
        }

        logistics.CartonLengthCm = request.CartonLengthCm;
        logistics.CartonWidthCm = request.CartonWidthCm;
        logistics.CartonHeightCm = request.CartonHeightCm;
        logistics.CartonMaterial = request.CartonMaterial;
        logistics.UnitsPerCarton = request.UnitsPerCarton;
        logistics.CartonGrossWeightKg = request.CartonGrossWeightKg;

        logistics.CartonsPerPallet = request.CartonsPerPallet;
        logistics.PalletType = request.PalletType;
        logistics.PalletsPer20ft = request.PalletsPer20ft;
        logistics.PalletsPer40ftHq = request.PalletsPer40ftHq;
        logistics.MaxPayloadKg20ft = request.MaxPayloadKg20ft;
        logistics.MaxPayloadKg40ftHq = request.MaxPayloadKg40ftHq;

        logistics.MoqValue = request.MoqValue;
        logistics.MoqUnit = request.MoqUnit;

        logistics.StorageTempMinC = request.StorageTempMinC;
        logistics.StorageTempMaxC = request.StorageTempMaxC;
        logistics.StorageHumidityMinPct = request.StorageHumidityMinPct;
        logistics.StorageHumidityMaxPct = request.StorageHumidityMaxPct;
        logistics.RequiresReefer = request.RequiresReefer;

        logistics.LeadTimeMinDays = request.LeadTimeMinDays;
        logistics.LeadTimeMaxDays = request.LeadTimeMaxDays;
        logistics.DefaultPortId = request.DefaultPortId;

        // Tek kaynak: bayrak her kaydetmede yeniden türetilir.
        logistics.IsComplete = ProductLogisticsCompleteness.IsComplete(logistics);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Conflict(new ProblemDetails
            {
                Status = StatusCodes.Status409Conflict,
                Title = "Lojistik kaydı başka bir kullanıcı tarafından değiştirildi",
                Detail = "Bu ürünün lojistik verisi siz düzenlerken güncellenmiş. " +
                         "Değişiklikleriniz kaydedilmedi; kaydı yeniden yükleyin.",
            });
        }

        return NoContent();
    }

    /// <summary>Çeşit tanımları — ürün formundaki açılır liste (serbest kimlik girişi değil).</summary>
    [HttpGet("varietals")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetVarietals(CancellationToken ct) =>
        Ok(await db.VarietalSpecifications.AsNoTracking()
            .OrderBy(v => v.Name)
            .Select(v => new { v.Id, v.Name })
            .ToListAsync(ct));

    // ─────────────────────────────── Metinler ───────────────────────────────

    /// <summary>
    /// Ürün adı, kısa özet, açıklama ve meta açıklama — dört dilde, tek istekte.
    ///
    /// Önceden bu metinlerin panelde yazılacağı HİÇBİR yer yoktu: 7 üründen 6'sının
    /// adı yoktu ve sitede yapısal etiketle ("Sapsız fileli, büyük boy") çıkıyordu.
    /// Anahtarlar varlığa bağlı (EntityType=Product), yani Çeviriler ekranında da
    /// aynı satırlar görünür ve onay akışından geçer.
    /// </summary>
    [HttpPut("{id:int}/texts")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateTexts(int id, [FromBody] UpdateProductTextsRequest request, CancellationToken ct)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var product = await db.Products.FirstOrDefaultAsync(p => p.Id == id, ct);
        if (product is null) return NotFound();

        var active = await db.Languages.Where(l => l.IsActive).Select(l => l.Id).ToListAsync(ct);
        var unknown = request.Texts.Select(t => t.LanguageId).Except(active).ToArray();
        if (unknown.Length > 0)
        {
            ModelState.AddModelError(nameof(request.Texts), $"Tanınmayan dil: {string.Join(", ", unknown)}");
            return ValidationProblem(ModelState);
        }

        // Açıklama DÜZ METİN (kullanıcı kararı): HTML işareti reddedilir; sessizce
        // silmek, yazanın neyin kaybolduğunu anlamamasına yol açardı.
        foreach (var text in request.Texts)
        {
            if (LooksLikeHtml(text.Description) || LooksLikeHtml(text.Summary))
            {
                ModelState.AddModelError(nameof(request.Texts),
                    "Özet ve açıklama düz metin olmalı; < > işaretleriyle HTML yazılamaz.");
                return ValidationProblem(ModelState);
            }
        }

        foreach (var text in request.Texts.GroupBy(t => t.LanguageId).Select(g => g.First()))
        {
            await WriteTextAsync(product, "Name", "name", text.LanguageId, text.Name,
                "Ürün adı — katalog kartı ve ürün sayfası başlığı.", ct);
            await WriteTextAsync(product, "Summary", "summary", text.LanguageId, text.Summary,
                "Kısa özet — katalog kartında adın altında, 1–2 cümle.", ct);
            await WriteTextAsync(product, "Description", "description", text.LanguageId, text.Description,
                "Ürün açıklaması — düz metin, paragraflar boş satırla ayrılır.", ct);
            await WriteTextAsync(product, "MetaDescription", "metaDescription", text.LanguageId, text.MetaDescription,
                "Arama sonucu açıklaması (en fazla 300 karakter).", ct);
        }

        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    // ─────────────────────────────── Yayın durumu ───────────────────────────────

    /// <summary>
    /// Yayına al / taslağa çek / arşivle. Genel güncellemeden AYRI: yayına alma
    /// anı ve kişisi (PublishedAt/By) her geçişte kaydedilir. Önceden PUT durumu
    /// değiştiriyor ama bu alanları hiç doldurmuyordu.
    /// </summary>
    [HttpPost("{id:int}/status")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ChangeStatus(int id, [FromBody] ChangeProductStatusRequest request, CancellationToken ct)
    {
        if (!Enum.IsDefined(request.Status))
        {
            ModelState.AddModelError(nameof(request.Status), "Tanınmayan durum.");
            return ValidationProblem(ModelState);
        }

        var product = await db.Products.FirstOrDefaultAsync(p => p.Id == id, ct);
        if (product is null) return NotFound();

        if (product.Status == request.Status) return NoContent();

        if (request.Status == ProductStatus.Published)
        {
            product.PublishedAt = DateTime.UtcNow;
            product.PublishedByUserId = currentUser.UserId;
        }

        product.Status = request.Status;
        await db.SaveChangesAsync(ct);

        return NoContent();
    }

    // ─────────────────────────────── Silme ───────────────────────────────

    /// <summary>
    /// Kasa Urunler §4.9: "Siparişi olan ürün silinmez — yayından kaldırılır."
    /// Bu sitede sipariş yok, TEKLİF TALEBİ var: bir talepte geçen ürün silinirse
    /// talebin ürün satırı anlamsızlaşır. O ürün yalnızca arşivlenir (409).
    ///
    /// Silme soft-delete'tir (ISoftDeletable): SKU ve adres benzersizlik
    /// indeksinde kalır, yeniden kullanılamaz — bilinçli, eski bağlantılar başka
    /// bir ürüne gitmesin. Galeri bağları kaldırılır; başka yerde kullanılmayan
    /// görsel dosyaları silinir. Belgeler ürünle birlikte kalır: teknik
    /// iddialar kaynak belge olarak onlara bağlı ve denetim izi taşıyorlar.
    /// </summary>
    [HttpDelete("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(typeof(ProductDeleteResultDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ProductDeleteResultDto>> Delete(int id, CancellationToken ct)
    {
        var product = await db.Products.FirstOrDefaultAsync(p => p.Id == id, ct);
        if (product is null) return NotFound();

        var references = await db.QuoteRequestItems.CountAsync(i => i.ProductId == id, ct);
        if (references > 0)
        {
            return Conflict(new ProblemDetails
            {
                Status = StatusCodes.Status409Conflict,
                Title = "Ürün silinemez",
                Detail = $"Bu ürün {references} teklif talebinde geçiyor. Silmek yerine arşivleyin: " +
                         "ürün sitede görünmez, talepler bozulmaz.",
            });
        }

        var gallery = await db.ProductMedia.Where(m => m.ProductId == id).ToListAsync(ct);
        var mediaIds = gallery.Select(m => m.MediaAssetId).Distinct().ToList();

        db.ProductMedia.RemoveRange(gallery);
        await translations.RemoveForEntityAsync(ProductEntity, id, ct);

        product.IsDeleted = true;
        product.DeletedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);

        var deleted = 0;
        foreach (var mediaId in mediaIds)
            if (await files.DeleteIfUnusedAsync(mediaId, ct)) deleted++;

        await mediaUsage.RecalculateAsync(mediaIds, ct);

        var documents = await db.ProductDocuments.IgnoreQueryFilters().CountAsync(d => d.ProductId == id, ct);
        return Ok(new ProductDeleteResultDto(deleted, mediaIds.Count - deleted, 0, documents));
    }

    // ─────────────────────────────── Yardımcılar ───────────────────────────────

    private const string ProductEntity = "Product";

    private async Task<IReadOnlyList<ProductTextDto>> ReadTextsAsync(int productId, CancellationToken ct)
    {
        var languages = await db.Languages.AsNoTracking()
            .Where(l => l.IsActive).OrderBy(l => l.SortOrder)
            .Select(l => new { l.Id, l.Code, l.NativeName, l.IsRtl })
            .ToListAsync(ct);

        var values = await translations.GetAllValuesAsync(ProductEntity, [productId], ct);

        string? Get(string field, int languageId) => values.GetValueOrDefault((productId, field, languageId));

        return languages.Select(l => new ProductTextDto(
            l.Id, l.Code, l.NativeName, l.IsRtl,
            Get("Name", l.Id), Get("Summary", l.Id), Get("Description", l.Id), Get("MetaDescription", l.Id)))
            .ToList();
    }

    /// <summary>
    /// Anahtar adı ürünün SKU'sundan değil kimliğinden türetilir (`product.{id}.name`):
    /// SKU düzenlenebilir, kimlik değişmez. Mevcut anahtarlar varlık + alan ile
    /// bulunduğu için eski adlandırmalı anahtar (ör. products.netted_bulb_large.name)
    /// yeniden kullanılır, yinelenmez.
    /// </summary>
    private Task WriteTextAsync(
        Product product, string field, string keySuffix, int languageId, string? value, string context, CancellationToken ct) =>
        translations.WriteForLanguageAsync(
            $"product.{product.Id}.{keySuffix}", ProductEntity, product.Id, field,
            languageId, string.IsNullOrWhiteSpace(value) ? null : value.Trim(),
            TranslationModule.ProductCatalog, context, currentUser.UserId, ct);

    private static bool LooksLikeHtml(string? value) =>
        value is not null && System.Text.RegularExpressions.Regex.IsMatch(value, @"<\s*/?\s*[a-zA-Z!]");

    /// <summary>
    /// Detay projeksiyonu. Türetilmiş alanlar (eksik alan listesi, konteyner özeti)
    /// SQL'e çevrilemediği için materyalizasyondan sonra tek kaynaktan doldurulur.
    /// </summary>
    private async Task<ProductDetailDto?> LoadDetailAsync(int id, CancellationToken ct)
    {
        var detail = await db.Products
            .AsNoTracking()
            .Where(p => p.Id == id)
            .Select(p => new ProductDetailDto
            {
                Id = p.Id,
                Sku = p.Sku,
                Slug = p.Slug,
                CategoryId = p.CategoryId,
                CategorySlug = p.Category.Slug,
                PackagingFormat = p.PackagingFormat,
                SizeGrade = p.SizeGrade,
                BulbsPerPack = p.BulbsPerPack,
                NetWeightMinG = p.NetWeightMinG,
                NetWeightMaxG = p.NetWeightMaxG,
                WeightTolerancePercent = p.WeightTolerancePercent,
                CaliberMinMm = p.CaliberMinMm,
                CaliberMaxMm = p.CaliberMaxMm,
                HarvestSeason = p.HarvestSeason,
                OriginText = p.OriginText,
                Status = p.Status,
                CompletionPercent = p.CompletionPercent,
                SortOrder = p.SortOrder,
                PublishedVersion = p.PublishedVersion,
                DraftVersion = p.DraftVersion,
                PublishedAt = p.PublishedAt,
                CreatedAt = p.CreatedAt,
                UpdatedAt = p.UpdatedAt,
                RowVersion = p.RowVersion,

                VarietalSpecification = new VarietalSpecificationDto(
                    p.VarietalSpecification.Id,
                    p.VarietalSpecification.Name,
                    p.VarietalSpecification.BotanicalName,
                    p.VarietalSpecification.BulbDiameterMinMm,
                    p.VarietalSpecification.BulbDiameterMaxMm,
                    p.VarietalSpecification.BulbWeightMinG,
                    p.VarietalSpecification.BulbWeightMaxG,
                    p.VarietalSpecification.ClovesPerBulbMin,
                    p.VarietalSpecification.ClovesPerBulbMax,
                    p.VarietalSpecification.ProtectiveScalesMin,
                    p.VarietalSpecification.ProtectiveScalesMax,
                    p.VarietalSpecification.AvgCloveWeightMinG,
                    p.VarietalSpecification.AvgCloveWeightMaxG,
                    p.VarietalSpecification.ShelfLifeMinMonths,
                    p.VarietalSpecification.ShelfLifeMaxMonths,
                    p.VarietalSpecification.BulbScaleColor,
                    p.VarietalSpecification.CloveScaleColor,
                    p.VarietalSpecification.FleshColor,
                    p.VarietalSpecification.AnthocyaninLevel,
                    p.VarietalSpecification.AromaProfile,
                    p.VarietalSpecification.DryMatterLevel,
                    p.VarietalSpecification.TransportResistance),

                Logistics = p.Logistics == null ? null : new ProductLogisticsDto
                {
                    ProductId = p.Logistics.ProductId,
                    CartonLengthCm = p.Logistics.CartonLengthCm,
                    CartonWidthCm = p.Logistics.CartonWidthCm,
                    CartonHeightCm = p.Logistics.CartonHeightCm,
                    CartonMaterial = p.Logistics.CartonMaterial,
                    UnitsPerCarton = p.Logistics.UnitsPerCarton,
                    CartonGrossWeightKg = p.Logistics.CartonGrossWeightKg,
                    CartonsPerPallet = p.Logistics.CartonsPerPallet,
                    PalletType = p.Logistics.PalletType,
                    PalletsPer20ft = p.Logistics.PalletsPer20ft,
                    PalletsPer40ftHq = p.Logistics.PalletsPer40ftHq,
                    MaxPayloadKg20ft = p.Logistics.MaxPayloadKg20ft,
                    MaxPayloadKg40ftHq = p.Logistics.MaxPayloadKg40ftHq,
                    MoqValue = p.Logistics.MoqValue,
                    MoqUnit = p.Logistics.MoqUnit,
                    StorageTempMinC = p.Logistics.StorageTempMinC,
                    StorageTempMaxC = p.Logistics.StorageTempMaxC,
                    StorageHumidityMinPct = p.Logistics.StorageHumidityMinPct,
                    StorageHumidityMaxPct = p.Logistics.StorageHumidityMaxPct,
                    RequiresReefer = p.Logistics.RequiresReefer,
                    LeadTimeMinDays = p.Logistics.LeadTimeMinDays,
                    LeadTimeMaxDays = p.Logistics.LeadTimeMaxDays,
                    DefaultPortId = p.Logistics.DefaultPortId,
                    DefaultPortName = p.Logistics.DefaultPort!.Name,
                    UpdatedAt = p.Logistics.UpdatedAt,
                    RowVersion = p.Logistics.RowVersion,
                },

                HsCodes = p.HsCodes
                    .OrderBy(h => h.CodeSystem)
                    .ThenBy(h => h.Code)
                    .Select(h => new ProductHsCodeDto(
                        h.Id, h.Code, h.CodeSystem, h.CountryId,
                        h.Country!.IsoAlpha2, h.RegionCode, h.DutyRatePercent, h.Note, h.IsVerified))
                    .ToList(),

                IncotermCodes = p.Incoterms
                    .OrderBy(i => i.SortOrder)
                    .Select(i => i.Incoterm.Code)
                    .ToList(),

                TargetMarkets = p.TargetMarkets
                    .OrderBy(t => t.Country.SortOrder)
                    .Select(t => new ProductTargetMarketDto(
                        t.CountryId, t.Country.IsoAlpha2, t.Country.NameTr, t.Country.NameEn, t.Country.Region))
                    .ToList(),

                // ADMIN ucu: IsVerified = false olan iddialar da döner, her kayıtta
                // bayrak açıkça taşınır. Public uçlar bunları filtrelemek zorundadır.
                Claims = p.Claims
                    .OrderBy(c => c.ClaimType)
                    .ThenBy(c => c.Id)
                    .Select(c => new ProductClaimDto(
                        c.Id, c.ClaimType, c.Label, c.MinValue, c.MaxValue, c.Unit,
                        c.ComparisonMinValue, c.ComparisonMaxValue, c.ComparisonLabel,
                        c.IsVerified, c.SourceDocumentId, c.SourceNote, c.VerifiedAt))
                    .ToList(),

                QuoteReferenceCount = p.QuoteRequestItems.Count(),
            })
            .FirstOrDefaultAsync(ct);

        if (detail is null) return null;

        // Galeri: önizleme varsa o (panelde küçük kart), yoksa orijinal.
        var media = await db.ProductMedia.AsNoTracking()
            .Where(m => m.ProductId == id)
            .OrderByDescending(m => m.IsCover).ThenBy(m => m.SortOrder)
            .Select(m => new
            {
                m.MediaAssetId, m.IsCover, m.SortOrder,
                m.MediaAsset.StoragePath, m.MediaAsset.ThumbnailStoragePath,
                m.MediaAsset.Width, m.MediaAsset.Height,
            })
            .ToListAsync(ct);

        detail = detail with
        {
            Texts = await ReadTextsAsync(id, ct),
            Media = media.Select(m => new ProductMediaItemDto(
                m.MediaAssetId,
                storage.GetPublicUrl(m.ThumbnailStoragePath ?? m.StoragePath),
                m.Width, m.Height, m.IsCover, m.SortOrder)).ToList(),
        };

        var fields = detail.Logistics is null
            ? default
            : ProductLogisticsCompleteness.Fields(detail.Logistics);

        var missing = ProductLogisticsCompleteness.MissingFields(fields);

        return detail with
        {
            LogisticsComplete = detail.Logistics is not null && missing.Count == 0,
            MissingLogisticsFieldCount = missing.Count,
            Logistics = detail.Logistics is null ? null : detail.Logistics with
            {
                // Bayrak da özet de aynı hesaptan gelir; ContainerSummary eksik
                // kayıtta null döner (konteyner/tonaj çevrimi gösterilmez).
                IsComplete = missing.Count == 0,
                MissingFields = missing,
                ContainerSummary = ProductLogisticsCompleteness.BuildContainerSummary(detail.Logistics),
            },
        };
    }

    /// <summary>Net ağırlık aralığı tutarlılığı — ters aralık sessizce kaydedilmemeli.</summary>
    private bool ValidateWeightRange(int? minG, int? maxG)
    {
        if (minG is int min && maxG is int max && min > max)
        {
            ModelState.AddModelError(
                nameof(CreateProductRequest.NetWeightMinG),
                "Asgari net ağırlık, azami net ağırlıktan büyük olamaz.");
            return false;
        }

        return true;
    }

    /// <summary>
    /// Kategori ve çeşit referansları. Var olmayan FK doğrudan kaydedilirse
    /// istek 500 ile düşer; panel için anlamlı bir 400 üretmek amacıyla önden bakılır.
    /// </summary>
    private async Task<bool> ValidateReferencesAsync(int categoryId, int varietalId, CancellationToken ct)
    {
        if (!await db.Categories.AnyAsync(c => c.Id == categoryId, ct))
            ModelState.AddModelError(nameof(CreateProductRequest.CategoryId), "Belirtilen kategori bulunamadı.");

        if (!await db.VarietalSpecifications.AnyAsync(v => v.Id == varietalId, ct))
            ModelState.AddModelError(nameof(CreateProductRequest.VarietalSpecificationId), "Belirtilen çeşit tanımı bulunamadı.");

        return ModelState.IsValid;
    }

    /// <summary>Min/Max çift kolonlarının tutarlılığı (depolama sıcaklığı, nem, tedarik süresi).</summary>
    private void ValidateMinMax<T>(string fieldName, T? min, T? max) where T : struct, IComparable<T>
    {
        if (min is T minValue && max is T maxValue && minValue.CompareTo(maxValue) > 0)
            ModelState.AddModelError(fieldName, "Asgari değer azami değerden büyük olamaz.");
    }

    /// <summary>SKU/slug benzersizlik ihlali — veritabanı hatası yerine anlaşılır 409.</summary>
    private ActionResult UniquenessConflict(string value) =>
        Conflict(new ProblemDetails
        {
            Status = StatusCodes.Status409Conflict,
            Title = "Benzersizlik çakışması",
            Detail = $"'{value}' değeri başka bir ürün tarafından kullanılıyor. " +
                     "Silinmiş ürünler de benzersizlik indeksinde yer alır.",
        });
}
