using USGarlicLand.Domain.Common;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Domain.Entities;

/// <summary>
/// Ürüne bağlı belge. Sürümlü ve dil bazlı.
/// Kaynak: admin ürün ekranı sürükle-bırak alanı + "Zorunlu Belge Listesi".
/// UI'da aynı dile ikinci dosya bırakılınca "yeni sürüm" / "yeni dosya" seçimi çıkar,
/// sessiz üzerine yazma yoktur.
/// </summary>
public class ProductDocument : BaseEntity, ISoftDeletable
{
    public int ProductId { get; set; }
    public ProductDocumentType DocumentType { get; set; }

    /// <summary>Dil bazlı varyant (TR spec föyü, EN spec föyü). null = dil bağımsız.</summary>
    public int? LanguageId { get; set; }

    /// <summary>Fiziksel dosya MediaAsset'te tutulur.</summary>
    public int MediaAssetId { get; set; }

    public int Version { get; set; } = 1;

    /// <summary>Aynı (ProductId, DocumentType, LanguageId) için yalnızca bir tane true.</summary>
    public bool IsCurrent { get; set; } = true;

    public ProductDocumentStatus Status { get; set; } = ProductDocumentStatus.Uploaded;

    // Sertifika geçerlilik takibi — süresi dolan belge panelde uyarı üretir
    public DateOnly? ValidFrom { get; set; }
    public DateOnly? ValidUntil { get; set; }

    /// <summary>Belge/sertifika numarası. Doğrulanmadan yayınlanmaz.</summary>
    public string? DocumentNumber { get; set; }
    public string? IssuingBody { get; set; }

    public bool IsPubliclyDownloadable { get; set; }

    public bool IsDeleted { get; set; }
    public DateTime? DeletedAt { get; set; }

    public Product Product { get; set; } = null!;
    public Language? Language { get; set; }
    public MediaAsset MediaAsset { get; set; } = null!;
}

/// <summary>
/// Laboratuvar / belge teyidi gerektiren teknik iddia.
///
/// Bu tablo DATA_MODELS.md §0'daki riski yönetir: Stitch çıktılarındaki selenyum,
/// allicin ve sertifika değerlerinin bir kısmı uydurmadır, bir kısmının birimi şüphelidir.
/// IsVerified = false olan hiçbir kayıt public API'den döndürülmez.
///
/// Selenyum notu: müşteri kataloğunda "3.535-9.330 mg/kg" yazıyor. Bu değer bir gıdada
/// fizyolojik olarak mümkün değil (ağırlıkça %0,35-0,93). Birimin µg/kg olması muhtemel —
/// laboratuvar teyidi alınmadan yayınlanmayacak.
/// </summary>
public class ProductClaim : BaseEntity
{
    public int ProductId { get; set; }
    public ProductClaimType ClaimType { get; set; }

    /// <summary>Görünen etiket TranslationKey üzerinden gelir; bu alan iç referanstır.</summary>
    public string Label { get; set; } = null!;

    public decimal? MinValue { get; set; }
    public decimal? MaxValue { get; set; }

    /// <summary>DİKKAT: birim doğrulanmadan yayınlanmaz. Örn "mg/kg" vs "µg/kg".</summary>
    public string? Unit { get; set; }

    /// <summary>Karşılaştırma değeri: "diğer sarımsaklarda 2.763-3.953".</summary>
    public decimal? ComparisonMinValue { get; set; }
    public decimal? ComparisonMaxValue { get; set; }
    public string? ComparisonLabel { get; set; }

    /// <summary>Varsayılan false — teyitsiz iddia public API'den DÖNMEZ.</summary>
    public bool IsVerified { get; set; }

    /// <summary>İddianın dayandığı belge (analiz raporu, sertifika).</summary>
    public int? SourceDocumentId { get; set; }

    /// <summary>Verinin nereden geldiği: "Müşteri kataloğu s.5", "Stitch mock — DOĞRULANMADI".</summary>
    public string? SourceNote { get; set; }

    public DateTime? VerifiedAt { get; set; }
    public int? VerifiedByUserId { get; set; }

    public Product Product { get; set; } = null!;
    public ProductDocument? SourceDocument { get; set; }
    public User? VerifiedByUser { get; set; }
}
