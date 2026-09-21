using System.ComponentModel.DataAnnotations;
using USGarlicLand.Application.Common;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Application.Catalog;

// ─────────────────────────────── Sorgu ───────────────────────────────

/// <summary>
/// Ürün listesi filtreleri.
///
/// Filtreler sorgu nesnesinde toplanır (ayrı ayrı parametre yerine): admin
/// tablosu filtre durumunu tek bir nesne olarak taşıyor ve uç imzası büyüdükçe
/// yeni filtre eklemek kırıcı olmasın diye.
/// </summary>
public class ProductListQuery : PaginationQuery
{
    /// <summary>SKU veya slug içinde arar. Görünen ad çeviri tablosunda olduğu için aramaya dahil değildir.</summary>
    public string? Search { get; set; }

    public int? CategoryId { get; set; }
    public ProductStatus? Status { get; set; }
    public PackagingFormat? PackagingFormat { get; set; }

    /// <summary>
    /// Panelin ana iş akışı: "lojistiği eksik ürünler" kuyruğu.
    /// Lojistik satırı hiç olmayan ürünler de bu filtreye dahildir.
    /// </summary>
    public bool OnlyIncompleteLogistics { get; set; }

    /// <summary>sku | slug | status | sortorder | completion | updatedat | createdat. Tanınmayan değer varsayılana düşer.</summary>
    public string? SortBy { get; set; }

    public bool SortDescending { get; set; }
}

// ─────────────────────────────── Okuma DTO'ları ───────────────────────────────

/// <summary>
/// Ürün tablosu satırı. Lojistiğin kendisi değil, yalnızca doluluk göstergesi
/// taşınır — liste ekranı dokuz nullable kolonu okumaz (DATA_MODELS.md §1, Karar 1).
/// </summary>
public record ProductListItemDto(
    int Id,
    string Sku,
    string Slug,
    int CategoryId,
    PackagingFormat PackagingFormat,
    SizeGrade SizeGrade,
    int? BulbsPerPack,
    int? NetWeightMinG,
    int? NetWeightMaxG,
    ProductStatus Status,
    int CompletionPercent,
    int SortOrder,
    bool LogisticsComplete,
    int MissingLogisticsFieldCount,
    DateTime? UpdatedAt);

/// <summary>
/// Paylaşılan çeşit özellikleri. Ürüne kopyalanmaz, referansla taşınır;
/// panelde kilitli blok olarak gösterildiği için salt okunur döner.
/// </summary>
public record VarietalSpecificationDto(
    int Id,
    string Name,
    string? BotanicalName,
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
/// Türetilmiş konteyner/tonaj özeti.
/// Yalnızca dokuz zorunlu lojistik alanı doluyken üretilir; aksi halde
/// ProductLogisticsDto.ContainerSummary null kalır.
/// </summary>
public record ContainerSummaryDto(
    int CartonsPer20ft,
    int CartonsPer40ftHq,
    int? UnitsPer20ft,
    int? UnitsPer40ftHq,
    decimal? GrossWeightKg20ft,
    decimal? GrossWeightKg40ftHq);

/// <summary>
/// Ürünün fiziksel yükleme verisi. Tüm alanlar nullable — panel bu tabloyu
/// doldurmak için var, dolayısıyla yarım kayıt geçerli bir durumdur.
/// </summary>
public record ProductLogisticsDto
{
    public int ProductId { get; init; }

    public decimal? CartonLengthCm { get; init; }
    public decimal? CartonWidthCm { get; init; }
    public decimal? CartonHeightCm { get; init; }
    public string? CartonMaterial { get; init; }
    public int? UnitsPerCarton { get; init; }
    public decimal? CartonGrossWeightKg { get; init; }

    public int? CartonsPerPallet { get; init; }
    public PalletType? PalletType { get; init; }
    public int? PalletsPer20ft { get; init; }
    public int? PalletsPer40ftHq { get; init; }
    public decimal? MaxPayloadKg20ft { get; init; }
    public decimal? MaxPayloadKg40ftHq { get; init; }

    public decimal? MoqValue { get; init; }
    public MoqUnit? MoqUnit { get; init; }

    public decimal? StorageTempMinC { get; init; }
    public decimal? StorageTempMaxC { get; init; }
    public int? StorageHumidityMinPct { get; init; }
    public int? StorageHumidityMaxPct { get; init; }
    public bool RequiresReefer { get; init; }

    public int? LeadTimeMinDays { get; init; }
    public int? LeadTimeMaxDays { get; init; }
    public int? DefaultPortId { get; init; }
    public string? DefaultPortName { get; init; }

    public bool IsComplete { get; init; }

    /// <summary>Eksik zorunlu alanların teknik adları — panel "Eksik Alanlar" rozetini bundan üretir.</summary>
    public IReadOnlyList<string> MissingFields { get; init; } = [];

    /// <summary>IsComplete false iken null. Eksik veriden konteyner hesabı gösterilmez.</summary>
    public ContainerSummaryDto? ContainerSummary { get; init; }

    public DateTime? UpdatedAt { get; init; }
    public byte[]? RowVersion { get; init; }
}

/// <summary>Gümrük tarife kodu. Ürün başına birden çok olabilir (ülke/bölge bazlı).</summary>
public record ProductHsCodeDto(
    int Id,
    string Code,
    HsCodeSystem CodeSystem,
    int? CountryId,
    string? CountryIsoAlpha2,
    string? RegionCode,
    decimal? DutyRatePercent,
    string? Note,
    bool IsVerified);

/// <summary>Hedef pazar. Ülke adı iki dilde döner; panel kendi arayüz diline göre seçer.</summary>
public record ProductTargetMarketDto(
    int CountryId,
    string IsoAlpha2,
    string NameTr,
    string NameEn,
    string? Region);

/// <summary>
/// Teknik iddia (selenyum, allisin, sertifika...).
///
/// Bu ADMIN DTO'sudur: doğrulanmamış iddialar da döner, çünkü panelin görevi
/// tam olarak bunları doğrulamaktır. IsVerified her kayıtta açıkça taşınır ki
/// public uçlar aynı veriyi filtrelemeden yayınlayamasın.
/// </summary>
public record ProductClaimDto(
    int Id,
    ProductClaimType ClaimType,
    string Label,
    decimal? MinValue,
    decimal? MaxValue,
    string? Unit,
    decimal? ComparisonMinValue,
    decimal? ComparisonMaxValue,
    string? ComparisonLabel,
    bool IsVerified,
    int? SourceDocumentId,
    string? SourceNote,
    DateTime? VerifiedAt);

/// <summary>
/// Ürün detayı — admin düzenleme ekranının tamamını besler.
/// Pozisyonel değil, init-property record: alan sayısı yüksek olduğu için
/// çağrı tarafında sıra hatası riskini kaldırmak amacıyla.
/// </summary>
public record ProductDetailDto
{
    public int Id { get; init; }
    public string Sku { get; init; } = null!;
    public string Slug { get; init; } = null!;
    public int CategoryId { get; init; }
    public string? CategorySlug { get; init; }

    public PackagingFormat PackagingFormat { get; init; }
    public SizeGrade SizeGrade { get; init; }
    public int? BulbsPerPack { get; init; }
    public int? NetWeightMinG { get; init; }
    public int? NetWeightMaxG { get; init; }
    public decimal? WeightTolerancePercent { get; init; }

    /// <summary>Kalibre değerleri müşteri teyidi alınmadan doldurulmaz; boş dönmesi normaldir.</summary>
    public int? CaliberMinMm { get; init; }
    public int? CaliberMaxMm { get; init; }

    public string? HarvestSeason { get; init; }
    public string OriginText { get; init; } = null!;

    public ProductStatus Status { get; init; }
    public int CompletionPercent { get; init; }
    public int SortOrder { get; init; }

    public string? PublishedVersion { get; init; }
    public string? DraftVersion { get; init; }
    public DateTime? PublishedAt { get; init; }

    public bool LogisticsComplete { get; init; }
    public int MissingLogisticsFieldCount { get; init; }

    public DateTime CreatedAt { get; init; }
    public DateTime? UpdatedAt { get; init; }

    /// <summary>Eşzamanlılık jetonu — PUT isteğinde aynen geri gönderilmelidir.</summary>
    public byte[]? RowVersion { get; init; }

    public VarietalSpecificationDto? VarietalSpecification { get; init; }

    /// <summary>Lojistik satırı henüz yoksa null; POST ile oluşturulan ürünlerde boş satır hazır gelir.</summary>
    public ProductLogisticsDto? Logistics { get; init; }

    public IReadOnlyList<ProductHsCodeDto> HsCodes { get; init; } = [];

    /// <summary>Teslim şekli kodları ("FOB", "CIF"...), ürün sıralamasına göre.</summary>
    public IReadOnlyList<string> IncotermCodes { get; init; } = [];

    public IReadOnlyList<ProductTargetMarketDto> TargetMarkets { get; init; } = [];

    /// <summary>Doğrulanmamışlar DA yer alır — bkz. ProductClaimDto.</summary>
    public IReadOnlyList<ProductClaimDto> Claims { get; init; } = [];

    /// <summary>Dil başına ad, özet, açıklama, meta açıklama — çeviri tablosundan.</summary>
    public IReadOnlyList<ProductTextDto> Texts { get; init; } = [];

    /// <summary>Galeri, sıraya göre; kapak işaretli.</summary>
    public IReadOnlyList<ProductMediaItemDto> Media { get; init; } = [];

    /// <summary>
    /// Bu ürünü içeren teklif talebi satırı sayısı. 0 değilse ürün SİLİNEMEZ,
    /// yalnızca arşivlenir (kasa Urunler §4.9'un teklif karşılığı).
    /// </summary>
    public int QuoteReferenceCount { get; init; }
}

// ─────────────────────────────── Yazma DTO'ları ───────────────────────────────

/// <summary>
/// Yeni SKU. Durum ve lojistik satırı istemciden alınmaz: ürün her zaman Draft
/// doğar ve boş lojistik satırı sunucu tarafında açılır — panelin "eksik lojistik"
/// kuyruğu ancak satır varsa doğru çalışır.
/// </summary>
public record CreateProductRequest
{
    [Required, MaxLength(50)]
    public string Sku { get; init; } = null!;

    [Required, MaxLength(150)]
    public string Slug { get; init; } = null!;

    [Range(1, int.MaxValue)]
    public int CategoryId { get; init; }

    [Range(1, int.MaxValue)]
    public int VarietalSpecificationId { get; init; }

    public PackagingFormat PackagingFormat { get; init; }

    /// <summary>Toz ve soyulmuş üründe NotApplicable kalır.</summary>
    public SizeGrade SizeGrade { get; init; } = SizeGrade.NotApplicable;

    [Range(1, 100)]
    public int? BulbsPerPack { get; init; }

    [Range(0, 1_000_000)]
    public int? NetWeightMinG { get; init; }

    [Range(0, 1_000_000)]
    public int? NetWeightMaxG { get; init; }

    [Required, MaxLength(150)]
    public string OriginText { get; init; } = null!;

    [Range(0, int.MaxValue)]
    public int SortOrder { get; init; }
}

/// <summary>
/// Ürün güncelleme. RowVersion zorunludur: panelde iki operatör aynı kaydı
/// açabildiği için kör üzerine yazma (last-writer-wins) kabul edilmez.
/// </summary>
public record UpdateProductRequest
{
    [Required, MaxLength(50)]
    public string Sku { get; init; } = null!;

    [Required, MaxLength(150)]
    public string Slug { get; init; } = null!;

    [Range(1, int.MaxValue)]
    public int CategoryId { get; init; }

    [Range(1, int.MaxValue)]
    public int VarietalSpecificationId { get; init; }

    public PackagingFormat PackagingFormat { get; init; }
    public SizeGrade SizeGrade { get; init; } = SizeGrade.NotApplicable;

    [Range(1, 100)]
    public int? BulbsPerPack { get; init; }

    [Range(0, 1_000_000)]
    public int? NetWeightMinG { get; init; }

    [Range(0, 1_000_000)]
    public int? NetWeightMaxG { get; init; }

    [Required, MaxLength(150)]
    public string OriginText { get; init; } = null!;

    [Range(0, int.MaxValue)]
    public int SortOrder { get; init; }

    [MaxLength(80)]
    public string? HarvestSeason { get; init; }

    [Range(0, 100)]
    public decimal? WeightTolerancePercent { get; init; }

    // Status BURADA YOK: yayın durumu POST /api/products/{id}/status ile değişir
    // ki yayına alma anı ve kişisi (PublishedAt/By) her seferinde kaydedilsin.

    /// <summary>GET detayından alınan jeton, değiştirilmeden geri gönderilir.</summary>
    [Required]
    public byte[] RowVersion { get; init; } = null!;
}

/// <summary>
/// Lojistik güncelleme. Alanların tamamı opsiyoneldir — panel veriyi parça parça
/// topluyor; IsComplete istemciden ALINMAZ, sunucu dokuz alana bakarak yeniden
/// hesaplar (tek kaynak: ProductLogisticsCompleteness).
/// </summary>
public record UpdateProductLogisticsRequest
{
    /// <summary>
    /// Lojistik GET'inden alınan eşzamanlılık jetonu.
    /// İki operatör aynı ürünün lojistiğini açtığında, bayat formla kaydeden
    /// kişinin diğerinin girdiğini sessizce ezmesini engeller — 409 Conflict döner.
    /// Satır ilk kez oluşturuluyorsa boş bırakılabilir.
    /// </summary>
    public byte[]? RowVersion { get; init; }

    // ── Koli ──
    [Range(0.01, 999.99)] public decimal? CartonLengthCm { get; init; }
    [Range(0.01, 999.99)] public decimal? CartonWidthCm { get; init; }
    [Range(0.01, 999.99)] public decimal? CartonHeightCm { get; init; }
    [MaxLength(150)] public string? CartonMaterial { get; init; }
    [Range(1, 100_000)] public int? UnitsPerCarton { get; init; }
    [Range(0.001, 10_000)] public decimal? CartonGrossWeightKg { get; init; }

    // ── Palet ve konteyner ──
    [Range(1, 100_000)] public int? CartonsPerPallet { get; init; }
    public PalletType? PalletType { get; init; }
    [Range(1, 1_000)] public int? PalletsPer20ft { get; init; }
    [Range(1, 1_000)] public int? PalletsPer40ftHq { get; init; }
    [Range(0, 100_000)] public decimal? MaxPayloadKg20ft { get; init; }
    [Range(0, 100_000)] public decimal? MaxPayloadKg40ftHq { get; init; }

    // ── Sipariş ──
    [Range(0.01, 1_000_000)] public decimal? MoqValue { get; init; }
    public MoqUnit? MoqUnit { get; init; }

    // ── Depolama / soğuk zincir ──
    [Range(-50, 60)] public decimal? StorageTempMinC { get; init; }
    [Range(-50, 60)] public decimal? StorageTempMaxC { get; init; }
    [Range(0, 100)] public int? StorageHumidityMinPct { get; init; }
    [Range(0, 100)] public int? StorageHumidityMaxPct { get; init; }
    public bool RequiresReefer { get; init; }

    // ── Tedarik ──
    [Range(0, 3_650)] public int? LeadTimeMinDays { get; init; }
    [Range(0, 3_650)] public int? LeadTimeMaxDays { get; init; }
    [Range(1, int.MaxValue)] public int? DefaultPortId { get; init; }
}

// ─────────────────────────────── Metinler, galeri, durum ───────────────────────────────

/// <summary>
/// Ürünün dile bağlı metinleri (kasa Urunler §11: baslik, spot, icerik,
/// metaAciklama). Teknik ek bilgi (ekBilgi) BİLİNÇLİ YOK: çeşit özellikleri,
/// lojistik ve belgeler zaten yapılandırılmış sekmelerde (kullanıcı kararı).
/// </summary>
public record ProductTextDto(
    int LanguageId,
    string LanguageCode,
    string LanguageName,
    bool IsRtl,
    string? Name,
    string? Summary,
    string? Description,
    string? MetaDescription);

public record UpdateProductTextsRequest
{
    public ProductTextInput[] Texts { get; init; } = [];
}

public record ProductTextInput
{
    public int LanguageId { get; init; }

    [MaxLength(200)] public string? Name { get; init; }

    /// <summary>Kasa "spot": listede görünen kısa özet.</summary>
    [MaxLength(400)] public string? Summary { get; init; }

    /// <summary>Düz metin; paragraflar boş satırla ayrılır. HTML kabul edilmez.</summary>
    [MaxLength(4000)] public string? Description { get; init; }

    [MaxLength(300)] public string? MetaDescription { get; init; }
}

public record ProductMediaItemDto(
    int MediaAssetId,
    string? PreviewUrl,
    int? Width,
    int? Height,
    bool IsCover,
    int SortOrder);

public record ChangeProductStatusRequest
{
    public ProductStatus Status { get; init; }
}

/// <summary>Silme sonucu: dosyalara gerçekte ne olduğu (bkz. CertificateDeleteResultDto).</summary>
public record ProductDeleteResultDto(int ImagesDeleted, int ImagesKept, int DocumentsDeleted, int DocumentsKept);
