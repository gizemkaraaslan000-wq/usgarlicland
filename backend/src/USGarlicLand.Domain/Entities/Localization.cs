using USGarlicLand.Domain.Common;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Domain.Entities;

/// <summary>
/// Çevrilebilir metin anahtarı. Sitedeki TÜM metinler (sayfa içeriği, ürün adı,
/// kategori adı, buton etiketi) bu tablodan gelir — içerik tablolarında metin saklanmaz.
/// Kaynak: Çeviriler ekranı.
/// </summary>
public class TranslationKey : BaseEntity
{
    /// <summary>Örn: "hero_section_heritage_headline", "home.cta.primary"</summary>
    public string KeyName { get; set; } = null!;

    public TranslationModule Module { get; set; } = TranslationModule.Common;

    /// <summary>
    /// Çevirmene bağlam notu. Editörde kaynak metnin altında gösterilir.
    /// Örn: "Coğrafi işarete atıf yapılmaktadır, resmi ve prestijli ton korunmalıdır."
    /// </summary>
    public string? ContextNote { get; set; }

    /// <summary>
    /// Kısıtlı UI dizeleri için karakter üst sınırı (ör. birincil buton = 16).
    /// Editör aşımı terracotta ile uyarır.
    /// </summary>
    public int? MaxLength { get; set; }

    /// <summary>Sitedeki yerini gösteren ekran görüntüsü / referans.</summary>
    public int? ContextMediaAssetId { get; set; }

    // Polimorfik bağ: bu anahtar hangi kayda ait?
    // EntityType: "Product" | "Category" | "PageSection" | "TeamMember" | null (statik UI dizesi)
    public string? EntityType { get; set; }
    public int? EntityId { get; set; }

    /// <summary>Alan adı: "Name", "Description", "Body" — aynı kaydın birden çok çevrilebilir alanı olabilir.</summary>
    public string? FieldName { get; set; }

    public MediaAsset? ContextMediaAsset { get; set; }
    public ICollection<TranslationValue> Values { get; set; } = new List<TranslationValue>();
}

/// <summary>
/// Bir anahtarın belirli bir dildeki karşılığı.
/// Unique: (TranslationKeyId, LanguageId)
/// </summary>
public class TranslationValue : BaseEntity, IHasRowVersion
{
    public int TranslationKeyId { get; set; }
    public int LanguageId { get; set; }

    public string? Value { get; set; }

    public TranslationStatus Status { get; set; } = TranslationStatus.Missing;

    /// <summary>Makine çevirisi ise "Doğrulanmadı" rozeti gösterilir, insan onayı gerekir.</summary>
    public bool IsMachineTranslated { get; set; }

    /// <summary>
    /// Bu çeviri yapıldığında kaynak dilin UpdatedAt değeri.
    /// Kaynak sonradan güncellenirse (kaynak.UpdatedAt > bu değer) durum otomatik Outdated olur.
    /// </summary>
    public DateTime? SourceUpdatedAt { get; set; }

    public DateTime? ApprovedAt { get; set; }
    public int? ApprovedByUserId { get; set; }

    public byte[]? RowVersion { get; set; }

    public TranslationKey TranslationKey { get; set; } = null!;
    public Language Language { get; set; } = null!;
    public User? ApprovedByUser { get; set; }
}

/// <summary>
/// Terim sözlüğü. Editördeki "Tavsiye Edilen Terimler" özelliği ve
/// çevrilmemesi gereken marka adlarının korunması için.
/// </summary>
public class TranslationGlossary : BaseEntity
{
    public int LanguageId { get; set; }

    public string SourceTerm { get; set; } = null!;   // "Taşköprü"
    public string TargetTerm { get; set; } = null!;   // "طاشكوبرو"
    public string? Note { get; set; }

    /// <summary>true = asla çevrilmez, bidi izolasyonu ile korunur (ör. "US GARLIC LAND").</summary>
    public bool IsProtected { get; set; }

    public Language Language { get; set; } = null!;
}
