using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Application.PublicCatalog;

/// <summary>
/// Public sitenin gördüğü ürün. Admin DTO'sunun kırpılmış hâli DEĞİL, AYRI bir
/// sözleşme — admin DTO'su büyüdükçe yanlışlıkla alan sızmasın diye.
///
/// Burada olmayanlar bilinçlidir: doğrulanmamış iddialar, doğrulanmamış gümrük
/// kodları, taslak ürünler, iç notlar, doluluk yüzdeleri, rowversion.
/// </summary>
public record PublicProductListItemDto(
    string Slug,
    string Sku,
    string CategorySlug,
    PackagingFormat PackagingFormat,
    SizeGrade SizeGrade,
    int? BulbsPerPack,
    int? NetWeightMinG,
    int? NetWeightMaxG,
    string OriginText,

    /// <summary>Çözülen ürün adı. Onaylı çeviri yoksa null.</summary>
    string? Name,

    /// <summary>
    /// Adın nereden geldiği: "translation" (istenen dil), "fallback" (varsayılan
    /// dil) veya "none" (hiç çevirisi yok). İstemci "none" durumunda yapısal
    /// alanlardan kendi etiketini kurar — sunucu Türkçe bir metin uydurmaz.
    /// </summary>
    string NameSource,

    string? CoverImageUrl,

    /// <summary>Kısa özet (kasa "spot"); onaylı çeviri yoksa null ve kartta çizilmez.</summary>
    string? Summary);

public record PublicVarietalSpecDto(
    int? BulbDiameterMinMm,
    int? BulbDiameterMaxMm,
    int? BulbWeightMinG,
    int? BulbWeightMaxG,
    int? ClovesPerBulbMin,
    int? ClovesPerBulbMax,
    int? ProtectiveScalesMin,
    int? ProtectiveScalesMax,
    decimal? AvgCloveWeightMinG,
    decimal? AvgCloveWeightMaxG,
    int? ShelfLifeMinMonths,
    int? ShelfLifeMaxMonths,
    string? BulbScaleColor,
    string? CloveScaleColor,
    string? FleshColor,
    string? AnthocyaninLevel,
    string? AromaProfile,
    string? DryMatterLevel,
    string? TransportResistance);

/// <summary>
/// Public lojistik. Dokuz zorunlu alan tamamlanmadan HİÇBİR ŞEY dönmez —
/// yarım bir yükleme tablosu alıcıyı yanlış hesaba götürür.
/// </summary>
public record PublicLogisticsDto(
    bool IsAvailable,
    decimal? CartonLengthCm,
    decimal? CartonWidthCm,
    decimal? CartonHeightCm,
    int? UnitsPerCarton,
    int? CartonsPerPallet,
    string? PalletType,
    int? PalletsPer20ft,
    int? PalletsPer40ftHq,
    decimal? MoqValue,
    string? MoqUnit,
    int? LeadTimeMinDays,
    int? LeadTimeMaxDays,
    decimal? StorageTempMinC,
    decimal? StorageTempMaxC,
    bool RequiresReefer,
    IReadOnlyList<string> Incoterms);

/// <summary>
/// Public'e çıkan teknik iddia. YALNIZCA IsVerified = true olanlar döner.
/// Kaynak belge zorunlu olduğu için (backend kuralı) her iddianın arkasında
/// bir doküman vardır.
/// </summary>
public record PublicClaimDto(
    string ClaimType,
    string Label,
    decimal? MinValue,
    decimal? MaxValue,
    string? Unit,
    decimal? ComparisonMinValue,
    decimal? ComparisonMaxValue,
    string? ComparisonLabel);

/// <summary>Public'e açık belge. IsPubliclyDownloadable ve güncel sürüm şartı.</summary>
public record PublicDocumentDto(
    string DocumentType,
    string? LanguageCode,
    string FileName,
    long FileSizeBytes,
    int? PageCount,
    string DownloadUrl);

public record PublicHsCodeDto(string Code, string CodeSystem, string? CountryIso, string? RegionCode);

public record PublicProductDetailDto(
    string Slug,
    string Sku,
    string CategorySlug,
    PackagingFormat PackagingFormat,
    SizeGrade SizeGrade,
    int? BulbsPerPack,
    int? NetWeightMinG,
    int? NetWeightMaxG,
    string OriginText,
    string? HarvestSeason,
    string? Name,
    string NameSource,
    IReadOnlyList<string> ImageUrls,
    PublicVarietalSpecDto VarietalSpecification,
    PublicLogisticsDto Logistics,
    IReadOnlyList<PublicClaimDto> Claims,
    IReadOnlyList<PublicHsCodeDto> HsCodes,
    IReadOnlyList<PublicDocumentDto> Documents,
    PublicGeographicalIndicationDto? GeographicalIndication,
    string? Summary,
    /// <summary>Düz metin; paragraflar boş satırla ayrılır. Boşsa bölüm çizilmez.</summary>
    string? Description,
    string? MetaDescription);

public record PublicGeographicalIndicationDto(
    string ProductName,
    string IndicationType,
    string FileNumber,
    DateOnly ApplicationDate,
    string RegistrationNumber,
    DateOnly RegistrationDate,
    string ProductGroup,
    string Province,
    string Applicant);

/// <summary>
/// Sertifikalar bu sözleşmeden ÇIKTI (kasa Belgeler §8): kendi uçları var,
/// <c>/api/public/certificates</c>. Aynı liste iki uçtan dönseydi yayın
/// kuralı iki yerde yazılır ve er ya da geç ayrışırdı.
/// </summary>
public record PublicCompanyDto(
    string DisplayName,
    string? AddressLine,
    string? District,
    string? City,
    string? Email,
    string? Phone1,
    string? Phone2,
    decimal? Latitude,
    decimal? Longitude,
    PublicGeographicalIndicationDto? GeographicalIndication,
    IReadOnlyList<PublicProcessStepDto> ProcessSteps,
    /// <summary>Dile bağlı (kasa Site-Ayarlari §11); yalnızca onaylı, yoksa null.</summary>
    string? Slogan,
    /// <summary>Sayfanın kendi açıklaması yoksa kullanılır (kasa §9).</summary>
    string? MetaDescription);

public record PublicProcessStepDto(int StepNumber, string Slug, string? IconName);

// ─────────────────────────── Teklif formu seçenekleri ───────────────────────────

/// <summary>Formun ülke seçicisi. Panel alanları (SortOrder, IsActive, Region) taşınmaz.</summary>
public record PublicCountryOptionDto(
    int Id,
    string IsoAlpha2,
    string NameTr,
    string NameEn,
    string? PhoneCode);

public record PublicIncotermOptionDto(
    int Id,
    string Code,
    string? DescriptionTr,
    string? DescriptionEn);

/// <summary>
/// Formda seçilebilir ürün. Ad çözülemezse (nameSource = "none") istemci
/// yapısal alanlardan etiket kurar — sunucu ad uydurmaz.
/// </summary>
public record PublicProductOptionDto(
    int Id,
    string Slug,
    string Sku,
    PackagingFormat PackagingFormat,
    SizeGrade SizeGrade,
    int? BulbsPerPack,
    int? NetWeightMinG,
    int? NetWeightMaxG,
    string? Name,
    string NameSource);

public record PublicQuoteFormOptionsDto(
    IReadOnlyList<PublicCountryOptionDto> Countries,
    IReadOnlyList<PublicIncotermOptionDto> Incoterms,
    IReadOnlyList<PublicProductOptionDto> Products);
