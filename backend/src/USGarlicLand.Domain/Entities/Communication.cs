using USGarlicLand.Domain.Common;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Domain.Entities;

/// <summary>
/// Standart iletişim formu mesajı — RFQ'dan AYRI tablo.
/// Gerekçe: farklı amaç, farklı SLA, farklı alan kümesi (DATA_MODELS.md §4.4).
/// Kaynak: public İletişim sayfası formu.
/// </summary>
public class ContactMessage : BaseEntity, ISoftDeletable
{
    public string FullName { get; set; } = null!;
    public string Email { get; set; } = null!;
    public string? Phone { get; set; }

    public ContactSubject Subject { get; set; }
    public string Message { get; set; } = null!;

    /// <summary>KVKK onayı ve zaman damgası — ispat yükümlülüğü.</summary>
    public bool KvkkConsent { get; set; }
    public DateTime? ConsentAt { get; set; }

    public ContactMessageStatus Status { get; set; } = ContactMessageStatus.New;
    public int? HandledByUserId { get; set; }
    public DateTime? RepliedAt { get; set; }
    public string? InternalNotes { get; set; }

    /// <summary>Mesajın geldiği site dili — yanıt aynı dilde gönderilir.</summary>
    public int? SubmittedLanguageId { get; set; }

    public string? IpAddress { get; set; }
    public string? UserAgent { get; set; }

    /// <summary>Kişisel alanların temizlendiği an (saklama süresi 2 yıl). Null = veri duruyor.</summary>
    public DateTime? AnonymizedAt { get; set; }

    public bool IsDeleted { get; set; }
    public DateTime? DeletedAt { get; set; }

    public User? HandledByUser { get; set; }
    public Language? SubmittedLanguage { get; set; }
}

/// <summary>
/// Denetim kaydı. Panelde "Son Güncelleme: 24.10.2025 14:02 (Sefa Ö.)" satırını besler
/// ve lojistik/sertifika değişikliklerinin izlenmesini sağlar.
/// </summary>
public class AuditLog
{
    public long Id { get; set; }

    public string EntityType { get; set; } = null!;   // "Product", "ProductLogistics"
    public int? EntityId { get; set; }
    public AuditAction Action { get; set; }

    /// <summary>Değişiklik öncesi/sonrası değerler — JSON.</summary>
    public string? OldValues { get; set; }
    public string? NewValues { get; set; }

    /// <summary>Değişen alan adları — hızlı filtreleme için.</summary>
    public string? ChangedColumns { get; set; }

    public int? UserId { get; set; }
    public DateTime CreatedAt { get; set; }
    public string? IpAddress { get; set; }

    public User? User { get; set; }
}
