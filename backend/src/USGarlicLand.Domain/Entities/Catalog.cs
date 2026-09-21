using USGarlicLand.Domain.Common;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Domain.Entities;

/// <summary>
/// Coğrafi işaret tescil kaydı. Tekil referans veri.
/// Tüm değerler müşteri kataloğundan doğrulanmıştır (DATA_MODELS.md §0).
/// </summary>
public class GeographicalIndication : BaseEntity
{
    public string ProductName { get; set; } = null!;        // "Taşköprü Sarımsağı"
    public string IndicationType { get; set; } = null!;     // "Menşe Adı" / Designation of Origin
    public string FileNumber { get; set; } = null!;         // "C2009/010"
    public DateOnly ApplicationDate { get; set; }           // 28.05.2009
    public string RegistrationNumber { get; set; } = null!; // "135"
    public DateOnly RegistrationDate { get; set; }          // 15.06.2010
    public string ProductGroup { get; set; } = null!;
    public string Province { get; set; } = null!;           // "Kastamonu"
    public string Applicant { get; set; } = null!;          // "Taşköprü Belediyesi"
    public string? ApplicantAddress { get; set; }
    public int? CertificateMediaAssetId { get; set; }

    public MediaAsset? CertificateMediaAsset { get; set; }
    public ICollection<VarietalSpecification> VarietalSpecifications { get; set; } = new List<VarietalSpecification>();
}

/// <summary>
/// PAYLAŞILAN çeşit özellikleri — tüm SKU'larda ortaktır, ürün başına tekrar girilmez.
/// Admin ekranında kilitli/gri blok olarak gösterilir, satır bazında override edilebilir.
/// Aralıklar Min/Max çift kolon olarak modellenmiştir (DATA_MODELS.md §3.1).
/// </summary>
public class VarietalSpecification : BaseEntity
{
    public string Name { get; set; } = null!;               // "Taşköprü Coğrafi İşaretli"
    public string? BotanicalName { get; set; }              // "Allium sativum L. cv. Taşköprü"
    public int? GeographicalIndicationId { get; set; }

    // Sayısal aralıklar — müşteri kataloğundan doğrulanmış
    public int? BulbDiameterMinMm { get; set; }             // 25
    public int? BulbDiameterMaxMm { get; set; }             // 70
    public int? BulbWeightMinG { get; set; }                // 15
    public int? BulbWeightMaxG { get; set; }                // 65
    public int? ClovesPerBulbMin { get; set; }              // 10
    public int? ClovesPerBulbMax { get; set; }              // 17
    public int? ProtectiveScalesMin { get; set; }           // 5
    public int? ProtectiveScalesMax { get; set; }           // 10
    public decimal? AvgCloveWeightMinG { get; set; }        // 2
    public decimal? AvgCloveWeightMaxG { get; set; }        // 3
    public int? ShelfLifeMinMonths { get; set; }            // 8
    public int? ShelfLifeMaxMonths { get; set; }            // 10

    // Sayısal olmayan nitelikler
    public string? BulbScaleColor { get; set; }             // "Beyaz"
    public string? CloveScaleColor { get; set; }            // "Pembe"
    public string? FleshColor { get; set; }                 // "Krem-sarı"
    public string? AnthocyaninLevel { get; set; }           // "Az"
    public string? AromaProfile { get; set; }               // "Keskin, kendine özgü acılık"
    public string? DryMatterLevel { get; set; }             // "Yüksek"
    public string? TransportResistance { get; set; }        // "Yüksek"

    public bool IsActive { get; set; } = true;

    public GeographicalIndication? GeographicalIndication { get; set; }
    public ICollection<Product> Products { get; set; } = new List<Product>();
}

/// <summary>
/// Ürün kategorisi. Görünen ad ve açıklama TranslationKey üzerinden 4 dilde tutulur.
/// </summary>
public class Category : BaseEntity, ISoftDeletable
{
    public string Slug { get; set; } = null!;               // "taze-sarimsak"
    public int? ParentCategoryId { get; set; }
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
    public int? CoverMediaAssetId { get; set; }

    /*
     * ── AŞAĞIDAKİLER ÜRÜN KATEGORİLERİ MODÜLÜYLE EKLENDİ (kasa: §2) ───────
     * Tablo daha önce vardı ama panelden yönetilmiyordu: ad bile yoktu,
     * kategoriler yalnızca sayısal kimlikle anılıyordu.
     *
     * Başlık ve meta açıklama BU TABLODA DEĞİL: TranslationKey üzerinden
     * dört dilde (EntityType = "Category"). Kasa §11: "Ağaç yapısının dilden
     * bağımsız olması ÖNEMLİDİR — satır kopyası kullanırsan her dil için ayrı
     * bir ağaç kurman ve senkron tutman gerekir."
     */

    /// <summary>Menüde kullanılacak ikon — kapalı kümeden (frontend IconSet).</summary>
    public string? IconName { get; set; }

    /// <summary>
    /// Ana sayfada KART olarak görünsün mü — kasa §4.5.
    /// <see cref="ShowAsGroup"/> ile karıştırılmamalı: bu kategoriyi gösterir.
    /// </summary>
    public bool ShowOnHome { get; set; }

    /// <summary>
    /// Ana sayfada bu kategorinin ÜRÜNLERİ bir blok olarak görünsün mü —
    /// kasa §4.5. Kaynak projede iki bayrağın adı (`anasayfa`,
    /// `anasayfa_grup`) ne yaptıklarını anlatmıyordu; burada ayrımı isim
    /// taşıyor.
    /// </summary>
    public bool ShowAsGroup { get; set; }

    /// <summary>Ana sayfadaki ürün grubu bloklarının kendi arasındaki sırası.</summary>
    public int GroupSortOrder { get; set; }

    public bool IsDeleted { get; set; }
    public DateTime? DeletedAt { get; set; }

    public Category? ParentCategory { get; set; }
    public ICollection<Category> Children { get; set; } = new List<Category>();
    public MediaAsset? CoverMediaAsset { get; set; }
    public ICollection<Product> Products { get; set; } = new List<Product>();
}

/// <summary>
/// SKU kaydı. Lojistik verisi bilinçli olarak AYRI tabloda (ProductLogistics, 1:1) tutulur —
/// gerekçe DATA_MODELS.md §1, Karar 1.
/// </summary>
public class Product : BaseEntity, ISoftDeletable, IHasRowVersion
{
    public string Sku { get; set; } = null!;                // "UGL-NB-L-10"
    public string Slug { get; set; } = null!;               // URL, dil bağımsız

    public int CategoryId { get; set; }
    public int VarietalSpecificationId { get; set; }

    public PackagingFormat PackagingFormat { get; set; }
    public SizeGrade SizeGrade { get; set; } = SizeGrade.NotApplicable;

    /// <summary>File başına baş adedi: 6 veya 10. Toz/soyulmuş üründe null.</summary>
    public int? BulbsPerPack { get; set; }

    // Net ağırlık aralığı — ör. 400-500 g
    public int? NetWeightMinG { get; set; }
    public int? NetWeightMaxG { get; set; }
    public decimal? WeightTolerancePercent { get; set; }

    /// <summary>
    /// UYARI: Kalibre değerleri Stitch mock verisidir, müşteri kataloğunda yoktur.
    /// Müşteri teyidi alınmadan doldurulmayacak (DATA_MODELS.md §0).
    /// </summary>
    public int? CaliberMinMm { get; set; }
    public int? CaliberMaxMm { get; set; }

    public string? HarvestSeason { get; set; }              // "2025 Temmuz Hasadı"
    public string OriginText { get; set; } = "Taşköprü / Kastamonu, Türkiye";

    public ProductStatus Status { get; set; } = ProductStatus.Draft;

    /// <summary>Kayıt doluluk yüzdesi — servis katmanında hesaplanır, panelde metre olarak gösterilir.</summary>
    public int CompletionPercent { get; set; }

    public string? PublishedVersion { get; set; }           // "v2.3"
    public string? DraftVersion { get; set; }               // "v2.4"
    public DateTime? PublishedAt { get; set; }
    public int? PublishedByUserId { get; set; }

    public int SortOrder { get; set; }

    public bool IsDeleted { get; set; }
    public DateTime? DeletedAt { get; set; }
    public byte[]? RowVersion { get; set; }

    public Category Category { get; set; } = null!;
    public VarietalSpecification VarietalSpecification { get; set; } = null!;
    public User? PublishedByUser { get; set; }

    public ProductLogistics? Logistics { get; set; }
    public ICollection<ProductHsCode> HsCodes { get; set; } = new List<ProductHsCode>();
    public ICollection<ProductIncoterm> Incoterms { get; set; } = new List<ProductIncoterm>();
    public ICollection<ProductTargetMarket> TargetMarkets { get; set; } = new List<ProductTargetMarket>();
    public ICollection<ProductMedia> Media { get; set; } = new List<ProductMedia>();
    public ICollection<ProductDocument> Documents { get; set; } = new List<ProductDocument>();
    public ICollection<ProductClaim> Claims { get; set; } = new List<ProductClaim>();
    public ICollection<VarietalOverride> VarietalOverrides { get; set; } = new List<VarietalOverride>();
    public ICollection<QuoteRequestItem> QuoteRequestItems { get; set; } = new List<QuoteRequestItem>();
}

/// <summary>
/// Ürün bazlı çeşit özelliği istisnası.
/// Admin UI'da "Bu üründe geçersiz kıl" ile açılır ve GEREKÇE zorunludur.
/// </summary>
public class VarietalOverride : BaseEntity
{
    public int ProductId { get; set; }

    /// <summary>Hangi alan geçersiz kılındı: "BulbDiameter", "ShelfLife" vb.</summary>
    public string FieldName { get; set; } = null!;

    public decimal? OverrideMinValue { get; set; }
    public decimal? OverrideMaxValue { get; set; }
    public string? OverrideTextValue { get; set; }

    /// <summary>Zorunlu — gerekçesiz override kabul edilmez.</summary>
    public string Reason { get; set; } = null!;

    public Product Product { get; set; } = null!;
}

/// <summary>
/// Ürünün ESKİ adresleri. Slug değişince eski adres 301 ile yenisine gider —
/// alıcıya gönderilmiş teklif e-postasındaki, arama motorundaki, başka bir
/// sitedeki bağlantı kırılmasın. Serbest sayfalardaki PageSlugHistory ile
/// aynı kalıp (kasa HTML-Sayfalar §4.2).
/// </summary>
public class ProductSlugHistory : BaseEntity
{
    public int ProductId { get; set; }
    public string Slug { get; set; } = null!;

    public Product Product { get; set; } = null!;
}
