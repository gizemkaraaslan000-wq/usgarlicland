using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Api.Infrastructure;
using USGarlicLand.Application.Localization;
using USGarlicLand.Application.PublicCatalog;
using USGarlicLand.Application.Storage;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Localization;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Public site verisi. ANONİM — müşterinin sitesi jeton taşımaz.
///
/// ⚠ BU CONTROLLER PROJEDEKİ TEK GENİŞ ANONİM YÜZEYDİR. Global FallbackPolicy
/// her ucu kimlik ister hâle getiriyor; buradaki [AllowAnonymous] o kuralı
/// bilinçli olarak deliyor. Bu yüzden sızıntı kuralları burada, sınıfın en
/// üstünde, tek yerde toplanmıştır:
///
///  1. YALNIZCA Status = Published ürünler. Taslak bir ürün, üzerinde hâlâ
///     çalışılan bir üründür.
///  2. ProductClaim: YALNIZCA IsVerified = true. Doğrulanmamış selenyum değeri
///     (katalogda mg/kg yazıyor, µg/kg olması muhtemel) buradan ASLA çıkmaz.
///  3. ProductHsCode: YALNIZCA IsVerified = true. Yanlış GTİP kodu varış
///     ülkesinde sevkiyatı takar.
///  4. ProductLogistics: dokuz zorunlu alan tamamlanmadan HİÇBİRİ dönmez.
///     Yarım bir yükleme tablosu alıcıyı yanlış hesaba götürür.
///  5. CompanyCertificate: IsVerified = true VE taraması yüklenmiş olmalı.
///     Belgesiz sertifika numarası yayınlanmaz. (Uç: PublicCertificatesController.)
///  6. ProductDocument: YALNIZCA IsPubliclyDownloadable ve güncel sürüm.
///  7. Çeviri: YALNIZCA Approved. Taslak/güncel değil çeviri siteye çıkmaz.
///     Bu kural iki yerde geçerlidir: ürün adları (ResolveProductNamesAsync) VE
///     arayüz sözlüğü (GetTranslations). Sözlük ucu panelin
///     ?publishedOnly=false önizleme anahtarını KABUL ETMEZ; parametre olarak
///     bile alınmaz ki ileride yanlışlıkla bağlanamasın.
///  8. Dil: YALNIZCA IsActive. Pasife alınmış bir dil sitede seçilebilir
///     değildir; istenirse 404 döner (yarı çevrilmiş sayfa gösterilmez).
///
/// Admin DTO'ları buradan KULLANILMAZ; ayrı sözleşme var ki admin tarafına
/// eklenen bir alan yanlışlıkla public'e sızmasın.
/// </summary>
[ApiController]
[Route("api/public")]
[AllowAnonymous]
public class PublicCatalogController(
    AppDbContext db,
    LanguageCatalog languages,
    IStorageService storage,
    TranslationBundleBuilder bundles,
    EntityTranslationService translations,
    CompanyCache companyCache) : ControllerBase
{
    /// <summary>Public katalog: yayınlanmış ürünler.</summary>
    [HttpGet("products")]
    [ProducesResponseType(typeof(IReadOnlyList<PublicProductListItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PublicProductListItemDto>>> GetProducts(
        [FromQuery] string lang = "tr",
        CancellationToken ct = default)
    {
        var (languageId, fallbackId) = await ResolveLanguagesAsync(lang, ct);

        var products = await db.Products.AsNoTracking()
            .Where(p => p.Status == ProductStatus.Published)
            .OrderBy(p => p.SortOrder)
            .Select(p => new
            {
                p.Id,
                p.Slug,
                p.Sku,
                CategorySlug = p.Category.Slug,
                p.PackagingFormat,
                p.SizeGrade,
                p.BulbsPerPack,
                p.NetWeightMinG,
                p.NetWeightMaxG,
                p.OriginText,
                CoverPath = p.Media
                    .Where(m => m.IsCover)
                    .Select(m => 
                        // Liste kartı küçük boyutu kullanır (kasa Urunler §9 çoklu boyut);
                        // önizleme yoksa (görsel zaten küçük) orijinal.
                        m.MediaAsset.ThumbnailStoragePath ?? m.MediaAsset.StoragePath)
                    .FirstOrDefault(),
            })
            .ToListAsync(ct);

        if (products.Count == 0) return Ok(Array.Empty<PublicProductListItemDto>());

        var names = await ResolveProductNamesAsync(
            products.Select(p => p.Id).ToList(), languageId, fallbackId, ct);

        var summaries = await ResolveProductFieldAsync(
            products.Select(p => p.Id).ToList(), "Summary", languageId, ct);

        var items = products.Select(p =>
        {
            var (name, source) = names.GetValueOrDefault(p.Id, (null, "none"));

            return new PublicProductListItemDto(
                p.Slug, p.Sku, p.CategorySlug, p.PackagingFormat, p.SizeGrade,
                p.BulbsPerPack, p.NetWeightMinG, p.NetWeightMaxG, p.OriginText,
                name, source,
                p.CoverPath is null ? null : storage.GetPublicUrl(p.CoverPath),
                summaries.GetValueOrDefault(p.Id));
        }).ToList();

        return Ok(items);
    }

    /// <summary>Ürün detayı. Slug ile erişilir — public URL'de sayısal id kullanılmaz.</summary>
    [HttpGet("products/{slug}")]
    [ProducesResponseType(typeof(PublicProductDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<PublicProductDetailDto>> GetProduct(
        string slug,
        [FromQuery] string lang = "tr",
        CancellationToken ct = default)
    {
        var (languageId, fallbackId) = await ResolveLanguagesAsync(lang, ct);

        var product = await db.Products.AsNoTracking()
            .Where(p => p.Slug == slug && p.Status == ProductStatus.Published)
            .Select(p => new
            {
                p.Id,
                p.Slug,
                p.Sku,
                CategorySlug = p.Category.Slug,
                p.PackagingFormat,
                p.SizeGrade,
                p.BulbsPerPack,
                p.NetWeightMinG,
                p.NetWeightMaxG,
                p.OriginText,
                p.HarvestSeason,
                Spec = p.VarietalSpecification,
                Gi = p.VarietalSpecification.GeographicalIndication,
                Logistics = p.Logistics,
                ImagePaths = p.Media
                    .OrderByDescending(m => m.IsCover)
                    .ThenBy(m => m.SortOrder)
                    .Select(m => m.MediaAsset.StoragePath)
                    .ToList(),
                Incoterms = p.Incoterms.Select(i => i.Incoterm.Code).ToList(),

                // Kural 2 ve 3: doğrulanmamışlar sorguya hiç girmiyor.
                Claims = p.Claims
                    .Where(c => c.IsVerified)
                    .Select(c => new PublicClaimDto(
                        c.ClaimType.ToString(), c.Label, c.MinValue, c.MaxValue, c.Unit,
                        c.ComparisonMinValue, c.ComparisonMaxValue, c.ComparisonLabel))
                    .ToList(),

                HsCodes = p.HsCodes
                    .Where(h => h.IsVerified)
                    .Select(h => new PublicHsCodeDto(
                        h.Code, h.CodeSystem.ToString(),
                        h.Country != null ? h.Country.IsoAlpha2 : null, h.RegionCode))
                    .ToList(),

                // Kural 6.
                Documents = p.Documents
                    .Where(d => d.IsCurrent && d.IsPubliclyDownloadable)
                    .Select(d => new
                    {
                        Type = d.DocumentType.ToString(),
                        LanguageCode = d.Language != null ? d.Language.Code : null,
                        d.MediaAsset.OriginalFileName,
                        d.MediaAsset.FileSizeBytes,
                        d.MediaAsset.PageCount,
                        d.MediaAssetId,
                    })
                    .ToList(),
            })
            .FirstOrDefaultAsync(ct);

        if (product is null)
        {
            // Eski adres mi? Hedef ürün YAYINDA olmalı: yayından kalkmış ürüne
            // yönlendirmek 301'den sonra 404 demek olurdu.
            var moved = await db.ProductSlugHistory.AsNoTracking()
                .Where(h => h.Slug == slug && h.Product.Status == ProductStatus.Published)
                .Select(h => h.Product.Slug)
                .FirstOrDefaultAsync(ct);

            return moved is not null
                ? StatusCode(StatusCodes.Status301MovedPermanently, new { movedTo = moved })
                : NotFound();
        }

        var names = await ResolveProductNamesAsync([product.Id], languageId, fallbackId, ct);
        var (name, nameSource) = names.GetValueOrDefault(product.Id, (null, "none"));

        List<int> ids = [product.Id];
        var summary = await ResolveProductFieldAsync(ids, "Summary", languageId, ct);
        var description = await ResolveProductFieldAsync(ids, "Description", languageId, ct);
        var meta = await ResolveProductFieldAsync(ids, "MetaDescription", languageId, ct);

        var spec = product.Spec;

        // Kural 4: dokuz alan tamam değilse tek bir lojistik değeri bile dönmez.
        var logisticsComplete = product.Logistics?.IsComplete == true;
        var l = product.Logistics;

        var logistics = logisticsComplete && l is not null
            ? new PublicLogisticsDto(
                true,
                l.CartonLengthCm, l.CartonWidthCm, l.CartonHeightCm,
                l.UnitsPerCarton, l.CartonsPerPallet, l.PalletType?.ToString(),
                l.PalletsPer20ft, l.PalletsPer40ftHq,
                l.MoqValue, l.MoqUnit?.ToString(),
                l.LeadTimeMinDays, l.LeadTimeMaxDays,
                l.StorageTempMinC, l.StorageTempMaxC, l.RequiresReefer,
                product.Incoterms)
            : new PublicLogisticsDto(
                false, null, null, null, null, null, null, null, null,
                null, null, null, null, null, null, false, product.Incoterms);

        var detail = new PublicProductDetailDto(
            product.Slug,
            product.Sku,
            product.CategorySlug,
            product.PackagingFormat,
            product.SizeGrade,
            product.BulbsPerPack,
            product.NetWeightMinG,
            product.NetWeightMaxG,
            product.OriginText,
            product.HarvestSeason,
            name,
            nameSource,
            product.ImagePaths
                .Select(p => storage.GetPublicUrl(p))
                .Where(u => u is not null)
                .Select(u => u!)
                .ToList(),
            new PublicVarietalSpecDto(
                spec.BulbDiameterMinMm, spec.BulbDiameterMaxMm,
                spec.BulbWeightMinG, spec.BulbWeightMaxG,
                spec.ClovesPerBulbMin, spec.ClovesPerBulbMax,
                spec.ProtectiveScalesMin, spec.ProtectiveScalesMax,
                spec.AvgCloveWeightMinG, spec.AvgCloveWeightMaxG,
                spec.ShelfLifeMinMonths, spec.ShelfLifeMaxMonths,
                spec.BulbScaleColor, spec.CloveScaleColor, spec.FleshColor,
                spec.AnthocyaninLevel, spec.AromaProfile,
                spec.DryMatterLevel, spec.TransportResistance),
            logistics,
            product.Claims,
            product.HsCodes,
            product.Documents
                .Select(d => new PublicDocumentDto(
                    d.Type, d.LanguageCode, d.OriginalFileName, d.FileSizeBytes, d.PageCount,
                    // İndirme yetkili uçtan geçer; public dosya bile olsa depo
                    // yolu dışarı verilmez.
                    $"/api/public/documents/{d.MediaAssetId}"))
                .ToList(),
            product.Gi is null
                ? null
                : new PublicGeographicalIndicationDto(
                    product.Gi.ProductName, product.Gi.IndicationType, product.Gi.FileNumber,
                    product.Gi.ApplicationDate, product.Gi.RegistrationNumber,
                    product.Gi.RegistrationDate, product.Gi.ProductGroup,
                    product.Gi.Province, product.Gi.Applicant),
            summary.GetValueOrDefault(product.Id),
            description.GetValueOrDefault(product.Id),
            meta.GetValueOrDefault(product.Id));

        return Ok(detail);
    }

    /// <summary>
    /// Firma bilgisi: iletişim, coğrafi işaret kaydı, YAYINLANABİLİR sertifikalar
    /// ve üretim döngüsü adımları. Anasayfa ve "Hikayemiz" bu ucu kullanır.
    /// </summary>
    [HttpGet("company")]
    [ProducesResponseType(typeof(PublicCompanyDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<PublicCompanyDto>> GetCompany(
        [FromQuery] string lang = "tr",
        CancellationToken ct = default)
    {
        // Kasa Site-Ayarlari §4.5: her sayfada okunuyor → önbellek. Anahtar
        // ÇÖZÜLMÜŞ dil kodu (kasa Diller §4.1), ham ?lang= değil.
        var (requested, fallback) = await languages.ResolveAsync(db, lang, ct);

        var dto = await companyCache.GetOrCreateAsync(requested?.Code ?? "", () =>
            BuildCompanyAsync(requested?.Id ?? 0, fallback?.Id ?? 0, ct));

        return dto is null
            ? Problem("Firma bilgisi tanımlı değil.", statusCode: StatusCodes.Status503ServiceUnavailable)
            : Ok(dto);
    }

    /// <summary>
    /// Kasa Site-Ayarlari §8: SMTP, script ve sunum alanları DÖNMEZ; vergi ve
    /// sicil numaraları da dönmez (panel içi künye).
    /// </summary>
    private async Task<PublicCompanyDto?> BuildCompanyAsync(int languageId, int fallbackId, CancellationToken ct)
    {
        var company = await db.CompanySettings.AsNoTracking().FirstOrDefaultAsync(ct);

        if (company is null)
            return null;

        var texts = await translations.ResolvePublishedAsync(
            CompanySettingsController.CompanyEntity, languageId, fallbackId, ct);

        var gi = await db.GeographicalIndications.AsNoTracking()
            .Select(g => new PublicGeographicalIndicationDto(
                g.ProductName, g.IndicationType, g.FileNumber, g.ApplicationDate,
                g.RegistrationNumber, g.RegistrationDate, g.ProductGroup, g.Province, g.Applicant))
            .FirstOrDefaultAsync(ct);

        // Kural 5 (sertifikalar) PublicCertificatesController'a taşındı.

        var steps = await db.ProcessSteps.AsNoTracking()
            .Where(s => s.IsActive)
            .OrderBy(s => s.StepNumber)
            .Select(s => new PublicProcessStepDto(s.StepNumber, s.Slug, s.IconName))
            .ToListAsync(ct);

        return new PublicCompanyDto(
            company.DisplayName,
            company.AddressLine,
            company.District,
            company.City,
            company.Email,
            company.Phone1,
            company.Phone2,
            company.Latitude,
            company.Longitude,
            gi,
            steps,
            texts.GetValueOrDefault((company.Id, "Slogan")),
            texts.GetValueOrDefault((company.Id, "MetaDescription")));
    }

    /// <summary>
    /// Public arayüz sözlüğü: sitedeki TÜM statik metinler (anahtar → metin).
    /// Next.js her sayfa yüklemesinde buna dayanır.
    ///
    /// Panelin /api/translations/bundle/{lang} ucu ile aynı paketi üretir ama
    /// AYRI bir uçtur; o uç [Authorize(AdminPanel)] altındadır ve anonim istekte
    /// 401 döner — public site oradan besleniyor SANILMAMALIDIR.
    ///
    /// Sızıntı kuralları (sınıf başlığındaki liste):
    ///  • Kural 7 — publishedOnly DAİMA true. Parametre olarak alınmaz:
    ///    ?publishedOnly=false yazan istek sessizce yok sayılır, taslak veya
    ///    incelemedeki çeviri buradan ÇIKMAZ.
    ///  • Kural 8 — dil pasifse veya kod bilinmiyorsa 404. Anonim istemcinin
    ///    yanlış dil kodu yazması bir sunucu hatası değildir; yalnızca o dil yoktur.
    ///
    /// Eksik çeviri varsayılan dile düşer (hangi anahtarların düştüğü
    /// FallbackKeys ile bildirilir); sitede boş metin görünmez.
    /// ETag verilir: içerik değişmediyse istemci 304 alır, gövde aktarılmaz.
    /// </summary>
    [HttpGet("translations/{languageCode}")]
    [ProducesResponseType(typeof(TranslationBundleDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status304NotModified)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetTranslations(string languageCode, CancellationToken ct)
    {
        var result = await bundles.BuildAsync(
            languageCode,
            includeUnapproved: false,
            activeLanguagesOnly: true,
            ct);

        return this.ToActionResult(result);
    }

    /// <summary>
    /// Teklif formunun açılır listeleri: ülkeler, teslim şekilleri ve seçilebilir ürünler.
    ///
    /// Ayrı bir uç olmasının sebebi: ülke ve Incoterm referans listeleri için
    /// panelde HİÇBİR uç yoktur (CountriesController / IncotermsController
    /// yazılmadı — bkz. ROADMAP "Teslim Durumu"). Yazıldığında da bu uç
    /// kalmalıdır: panel DTO'su büyüdükçe ülkenin iç sıralaması, pasiflik
    /// bayrağı ve liman listesi gibi alanlar anonim forma sızardı. Alıcıya
    /// yalnızca formu doldurmak için gereken alanlar verilir.
    /// </summary>
    [HttpGet("quote-form-options")]
    [ProducesResponseType(typeof(PublicQuoteFormOptionsDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<PublicQuoteFormOptionsDto>> GetQuoteFormOptions(
        [FromQuery] string lang = "tr",
        CancellationToken ct = default)
    {
        var (languageId, fallbackId) = await ResolveLanguagesAsync(lang, ct);

        var countries = await db.Countries.AsNoTracking()
            .Where(c => c.IsActive)
            .OrderBy(c => c.SortOrder)
            .Select(c => new PublicCountryOptionDto(c.Id, c.IsoAlpha2, c.NameTr, c.NameEn, c.PhoneCode))
            .ToListAsync(ct);

        var incoterms = await db.Incoterms.AsNoTracking()
            .Where(i => i.IsActive)
            .OrderBy(i => i.SortOrder)
            .Select(i => new PublicIncotermOptionDto(i.Id, i.Code, i.DescriptionTr, i.DescriptionEn))
            .ToListAsync(ct);

        // Formda seçilebilecek ürünler = katalogda görünen ürünler.
        // Taslak bir ürün için teklif istenemez.
        var products = await db.Products.AsNoTracking()
            .Where(p => p.Status == ProductStatus.Published)
            .OrderBy(p => p.SortOrder)
            .Select(p => new
            {
                p.Id,
                p.Slug,
                p.Sku,
                p.PackagingFormat,
                p.SizeGrade,
                p.BulbsPerPack,
                p.NetWeightMinG,
                p.NetWeightMaxG,
            })
            .ToListAsync(ct);

        var names = await ResolveProductNamesAsync(
            products.Select(p => p.Id).ToList(), languageId, fallbackId, ct);

        return Ok(new PublicQuoteFormOptionsDto(
            countries,
            incoterms,
            products.Select(p =>
            {
                var (name, source) = names.GetValueOrDefault(p.Id, (null, "none"));
                return new PublicProductOptionDto(
                    p.Id, p.Slug, p.Sku, p.PackagingFormat, p.SizeGrade,
                    p.BulbsPerPack, p.NetWeightMinG, p.NetWeightMaxG, name, source);
            }).ToList()));
    }

    /// <summary>
    /// Public belge indirme.
    ///
    /// Depo yolu dışarı verilmez; indirme buradan geçer ve belgenin gerçekten
    /// public olarak işaretlenmiş, güncel bir ürün belgesi olduğu doğrulanır.
    /// Böylece private depoya düşmüş bir dosyanın id'si tahmin edilerek
    /// indirilmesi engellenir.
    /// </summary>
    [HttpGet("documents/{mediaAssetId:int}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DownloadDocument(int mediaAssetId, CancellationToken ct)
    {
        var document = await db.ProductDocuments.AsNoTracking()
            .Where(d => d.MediaAssetId == mediaAssetId
                     && d.IsCurrent
                     && d.IsPubliclyDownloadable
                     && d.Product.Status == ProductStatus.Published)
            .Select(d => new
            {
                d.MediaAsset.StoragePath,
                d.MediaAsset.MimeType,
                d.MediaAsset.OriginalFileName,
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

    // ─────────────────────────────── Yardımcılar ───────────────────────────────

    /// <summary>
    /// İstenen dili ve yedek dili çözer. Bilinmeyen dil kodu HATA DEĞİLDİR —
    /// public sitede bir query parametresi yüzünden 400 göstermek anlamsız;
    /// varsayılan dile düşülür.
    /// </summary>
    private Task<(int LanguageId, int FallbackId)> ResolveLanguagesAsync(
        string lang, CancellationToken ct) =>
        languages.ResolveIdsAsync(db, lang, ct);

    /// <summary>
    /// Ürün adlarını çözer. Kural 7: yalnızca Approved çeviriler.
    /// İstenen dilde yoksa varsayılan dile düşer; o da yoksa null döner ve
    /// istemci yapısal alanlardan kendi etiketini kurar.
    ///
    /// Sunucu burada Türkçe bir ad UYDURMAZ: "Sapsız Fileli Sarımsak — Büyük"
    /// gibi bir metin üretmek, çeviri sistemini atlayıp dili koda gömmek olurdu.
    /// </summary>
    private async Task<Dictionary<int, (string? Name, string Source)>> ResolveProductNamesAsync(
        List<int> productIds, int languageId, int fallbackId, CancellationToken ct)
    {
        var values = await db.TranslationValues.AsNoTracking()
            .Where(v => v.TranslationKey.EntityType == "Product"
                     && v.TranslationKey.FieldName == "Name"
                     && v.TranslationKey.EntityId != null
                     && productIds.Contains(v.TranslationKey.EntityId!.Value)
                     && v.Value != null
                     && v.Status == TranslationStatus.Approved
                     && (v.LanguageId == languageId || v.LanguageId == fallbackId))
            .Select(v => new
            {
                ProductId = v.TranslationKey.EntityId!.Value,
                v.LanguageId,
                v.Value,
            })
            .ToListAsync(ct);

        var result = new Dictionary<int, (string?, string)>();

        foreach (var group in values.GroupBy(v => v.ProductId))
        {
            var own = group.FirstOrDefault(v => v.LanguageId == languageId);

            if (own is not null)
            {
                result[group.Key] = (own.Value, "translation");
                continue;
            }

            var viaFallback = group.FirstOrDefault(v => v.LanguageId == fallbackId);
            if (viaFallback is not null) result[group.Key] = (viaFallback.Value, "fallback");
        }

        return result;
    }

    /// <summary>
    /// Adın dışındaki metin alanları (Summary, Description, MetaDescription).
    /// Yalnızca Approved ve YALNIZCA İSTENEN DİL — yedek dile DÜŞMEZ. Ad için
    /// düşüş var ama "fallback" diye işaretleniyor; özet ve açıklama için böyle
    /// bir işaret yok ve İngilizce sayfada açıklamasız Türkçe paragraf çıkıyordu
    /// (ölçüldü). O dilde metin yoksa alan dönmez, bölüm çizilmez.
    /// </summary>
    private async Task<Dictionary<int, string>> ResolveProductFieldAsync(
        List<int> productIds, string field, int languageId, CancellationToken ct)
    {
        var values = await db.TranslationValues.AsNoTracking()
            .Where(v => v.TranslationKey.EntityType == "Product"
                     && v.TranslationKey.FieldName == field
                     && v.TranslationKey.EntityId != null
                     && productIds.Contains(v.TranslationKey.EntityId!.Value)
                     && v.Value != null
                     && v.Status == TranslationStatus.Approved
                     && v.LanguageId == languageId)
            .Select(v => new { ProductId = v.TranslationKey.EntityId!.Value, v.LanguageId, v.Value })
            .ToListAsync(ct);

        return values
            .GroupBy(v => v.ProductId)
            .ToDictionary(
                g => g.Key,
                g => g.First().Value!);
    }
}
