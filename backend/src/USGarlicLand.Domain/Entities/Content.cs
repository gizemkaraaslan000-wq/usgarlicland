using USGarlicLand.Domain.Common;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Domain.Entities;

/// <summary>
/// İçerik sayfası: Anasayfa, Hikayemiz, Kalite ve İhracat, Taşköprü Farkı, yasal sayfalar.
/// Metin bu tabloda SAKLANMAZ — TranslationKey üzerinden 4 dilde tutulur.
/// </summary>
public class Page : BaseEntity, ISoftDeletable
{
    public string Slug { get; set; } = null!;          // "hikayemiz", "kalite-ve-ihracat"
    public string InternalName { get; set; } = null!;  // panelde görünen ad
    public string? Template { get; set; }              // "editorial", "process", "landing"

    public PageStatus Status { get; set; } = PageStatus.Draft;
    public int SortOrder { get; set; }

    /// <summary>Ana menüde görünsün mü.</summary>
    public bool ShowInNavigation { get; set; }

    public int? HeroMediaAssetId { get; set; }
    public DateTime? PublishedAt { get; set; }

    public bool IsDeleted { get; set; }
    public DateTime? DeletedAt { get; set; }

    public MediaAsset? HeroMediaAsset { get; set; }
    public ICollection<PageSection> Sections { get; set; } = new List<PageSection>();
}

/// <summary>
/// Sayfa içi blok. Başlık/gövde metinleri TranslationKey ile bağlanır
/// (EntityType = "PageSection", EntityId = bu kaydın Id'si).
/// </summary>
public class PageSection : BaseEntity
{
    public int PageId { get; set; }
    public PageSectionType SectionType { get; set; }
    public int SortOrder { get; set; }
    public int? MediaAssetId { get; set; }

    /// <summary>Bölüme özel yapılandırma (kolon sayısı, hizalama vb.) — JSON.</summary>
    public string? SettingsJson { get; set; }

    public bool IsVisible { get; set; } = true;

    public Page Page { get; set; } = null!;
    public MediaAsset? MediaAsset { get; set; }
}

/// <summary>
/// Üretim döngüsünün 7 adımı: Dikim → Sulama → Besleme → Hasat → Depolama → İşleme → İhracat.
/// Kaynak: Kalite ve İhracat sayfası + müşteri kataloğu.
/// </summary>
public class ProcessStep : BaseEntity
{
    public int StepNumber { get; set; }                // 1..7
    public string Slug { get; set; } = null!;          // "hand-planting"
    public string? IconName { get; set; }
    public int? MediaAssetId { get; set; }
    public bool IsActive { get; set; } = true;

    public MediaAsset? MediaAsset { get; set; }
}

/// <summary>Ekip üyeleri: Uğur Sönmez, Sefa Özel. Ünvan TranslationKey ile 4 dilde.</summary>
public class TeamMember : BaseEntity
{
    public string FullName { get; set; } = null!;
    public int? PhotoMediaAssetId { get; set; }
    public string? Email { get; set; }
    public string? PhoneNumber { get; set; }
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;

    public MediaAsset? PhotoMediaAsset { get; set; }
}
