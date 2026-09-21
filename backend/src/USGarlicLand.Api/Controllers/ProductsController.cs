using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Catalog;
using USGarlicLand.Application.Common;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;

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
public class ProductsController(AppDbContext db) : ControllerBase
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
            // Görünen ad çeviri tablosunda tutulduğu için arama teknik kimliklerle sınırlıdır.
            var term = query.Search.Trim();
            products = products.Where(p => p.Sku.Contains(term) || p.Slug.Contains(term));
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
        product.Status = request.Status;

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

    // ─────────────────────────────── Yardımcılar ───────────────────────────────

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
            })
            .FirstOrDefaultAsync(ct);

        if (detail is null) return null;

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
