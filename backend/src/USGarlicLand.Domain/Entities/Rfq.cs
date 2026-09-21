using USGarlicLand.Domain.Common;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Domain.Entities;

/// <summary>
/// Teklif talebi. Alanlar birebir public RFQ formundan çıkarılmıştır
/// (companyName, contactPerson, corporateEmail, dischargePort, volumeNumber,
/// volumeUnit, incoterms, shipmentWindow, detailedSpecs + 3 onay kutusu).
/// </summary>
public class QuoteRequest : BaseEntity, ISoftDeletable
{
    /// <summary>Format: {ÜlkeISO}-{Yıl}-{Sıra} — ör. "DE-2026-0142". Panelde mono chip olarak gösterilir.</summary>
    public string ReferenceNo { get; set; } = null!;

    // ── 01 Firma ──
    public string CompanyLegalName { get; set; } = null!;

    /// <summary>Formda tek alan: "Markus Weber, Head of Procurement".</summary>
    public string ContactPerson { get; set; } = null!;

    public string CorporateEmail { get; set; } = null!;
    public string? PhoneCountryCode { get; set; }
    public string? PhoneNumber { get; set; }

    public int CountryId { get; set; }

    /// <summary>Serbest metin — liman listesi kapalı küme değil.</summary>
    public string? DischargePortText { get; set; }

    /// <summary>Bilinen limana eşleşirse bağlanır; eşleşmezse null kalır.</summary>
    public int? DischargePortId { get; set; }

    public string? VatOrRegistrationNo { get; set; }
    public string? Website { get; set; }

    // ── 02 Talep ──
    public decimal VolumeAmount { get; set; }
    public VolumeUnit VolumeUnit { get; set; }
    public RequestFrequency Frequency { get; set; }
    public int? IncotermId { get; set; }
    public ShipmentWindow ShipmentWindow { get; set; }

    // ── 03 Özel istekler ──
    public string? SpecialRequirements { get; set; }
    public bool RequestsCatalogue { get; set; }
    public bool RequestsSamples { get; set; }

    // ── KVKK ──
    /// <summary>Onay ve zaman damgası birlikte saklanır — KVKK ispat yükümlülüğü.</summary>
    public bool ConsentGiven { get; set; }
    public DateTime? ConsentAt { get; set; }

    // ── CRM ──
    public QuoteRequestStatus Status { get; set; } = QuoteRequestStatus.New;

    /// <summary>Panel metriği "Açık Teklif Değeri" bu alanın toplamıdır.</summary>
    public decimal? EstimatedValueEur { get; set; }

    public int? AssignedUserId { get; set; }
    public string? InternalNotes { get; set; }
    public QuoteRequestSource Source { get; set; } = QuoteRequestSource.WebForm;

    /// <summary>Talebin geldiği site dili — yanıt aynı dilde gönderilir.</summary>
    public int? SubmittedLanguageId { get; set; }

    public DateTime? FirstRespondedAt { get; set; }
    public DateTime? ClosedAt { get; set; }

    /// <summary>
    /// Kişisel alanların temizlendiği an — kasa Teklif-Formu §4.6 saklama süresi
    /// (2 yıl, kullanıcı kararı 21.09.2026). Null = kişisel veri hâlâ duruyor.
    /// </summary>
    public DateTime? AnonymizedAt { get; set; }

    // Spam analizi
    public string? IpAddress { get; set; }
    public string? UserAgent { get; set; }

    public bool IsDeleted { get; set; }
    public DateTime? DeletedAt { get; set; }

    public Country Country { get; set; } = null!;
    public Port? DischargePort { get; set; }
    public Incoterm? Incoterm { get; set; }
    public User? AssignedUser { get; set; }
    public Language? SubmittedLanguage { get; set; }

    public ICollection<QuoteRequestItem> Items { get; set; } = new List<QuoteRequestItem>();
    public ICollection<QuoteRequestStatusHistory> StatusHistory { get; set; } = new List<QuoteRequestStatusHistory>();
}

/// <summary>
/// Talep edilen ürünler. Formda çoklu seçim (7 onay kutusu) olduğu için N:N.
/// </summary>
public class QuoteRequestItem : BaseEntity
{
    public int QuoteRequestId { get; set; }
    public int ProductId { get; set; }

    /// <summary>Ürün bazında ayrı hacim verildiyse.</summary>
    public decimal? RequestedVolume { get; set; }
    public VolumeUnit? VolumeUnit { get; set; }
    public string? Notes { get; set; }

    public QuoteRequest QuoteRequest { get; set; } = null!;
    public Product Product { get; set; } = null!;
}

/// <summary>
/// Durum değişikliği geçmişi. Detay çekmecesindeki zaman çizelgesini besler:
/// her değişiklik kim tarafından, ne zaman yapıldı.
/// </summary>
public class QuoteRequestStatusHistory : BaseEntity
{
    public int QuoteRequestId { get; set; }

    public QuoteRequestStatus? FromStatus { get; set; }
    public QuoteRequestStatus ToStatus { get; set; }

    public int? ChangedByUserId { get; set; }
    public string? Note { get; set; }

    public QuoteRequest QuoteRequest { get; set; } = null!;
    public User? ChangedByUser { get; set; }
}
