using System.ComponentModel.DataAnnotations;
using USGarlicLand.Application.Common;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Application.Communication;

// ─────────────────────────────── Public gönderim ───────────────────────────────

/// <summary>
/// İletişim formu gövdesi (kasa: Mesajlar §2, §8).
///
/// Kasanın alan modeli ad/eposta/telefon/konu/mesaj. Bu projede iki fark:
///  • Konu SERBEST METİN DEĞİL, dört değerli enum (ContactSubject) — şema öyle
///    kurulmuş, gelen kutusu süzülebilir olsun diye.
///  • Firma alanı eklendi: site B2B, karşıdaki kişi neredeyse hep bir firma
///    adına yazıyor. Kasa §4.7 gereği ZORUNLU DEĞİL.
///
/// Telefon zorunlu değil (kasa §4.7 — dönüşümü düşürür, §15 "Atla").
/// </summary>
public record CreateContactMessageRequest
{
    [Required(ErrorMessage = "Ad soyad zorunludur.")]
    [MaxLength(150)]
    public string FullName { get; init; } = null!;

    [MaxLength(200)]
    public string? Company { get; init; }

    [Required(ErrorMessage = "E-posta zorunludur.")]
    [EmailAddress(ErrorMessage = "Geçerli bir e-posta adresi girin.")]
    [MaxLength(200)]
    public string Email { get; init; } = null!;

    [MaxLength(30)]
    public string? Phone { get; init; }

    public ContactSubject Subject { get; init; } = ContactSubject.Other;

    /// <summary>Düz metin. HTML kabul edilmez; panel kaçışlayarak basar (kasa §4.2).</summary>
    [Required(ErrorMessage = "Mesaj zorunludur.")]
    [MinLength(10, ErrorMessage = "Mesaj en az 10 karakter olmalıdır.")]
    [MaxLength(4000, ErrorMessage = "Mesaj en fazla 4000 karakter olabilir.")]
    public string Message { get; init; } = null!;

    /// <summary>KVKK açık rızası. false ise kayıt hiç açılmaz; damga sunucu saatiyle konur.</summary>
    public bool ConsentGiven { get; init; }

    /// <summary>Formun dili. Tanınmazsa null kalır — kaydı düşürmez.</summary>
    [MaxLength(5)]
    public string? LanguageCode { get; init; }

    /// <summary>
    /// TUZAK ALAN (honeypot) — kasa §4.1. Formda gizlidir; insan doldurmaz, bot
    /// doldurur. Dolu gelirse istek 200 ile "kabul edilmiş gibi" yanıtlanır ama
    /// kayıt AÇILMAZ: bota reddedildiğini söylemek, alanı bulmasına yardım eder.
    /// Ad kasıtlı olarak masum: "website" değil — RFQ formunda gerçek website
    /// alanı var, aynı ad iki formda iki anlam taşımasın.
    /// </summary>
    [MaxLength(200)]
    public string? Nickname { get; init; }
}

/// <summary>Gönderim makbuzu. İç bilgi sızdırmaz (kasa §8): kimlik, IP, durum yok.</summary>
public record ContactMessageReceiptDto(DateTime ReceivedAt);

// ─────────────────────────────── Panel ───────────────────────────────

public class ContactMessageListQuery : PaginationQuery
{
    /// <summary>Ad, e-posta, firma veya mesaj metninde arar.</summary>
    public string? Search { get; set; }

    public ContactMessageStatus? Status { get; set; }
    public ContactSubject? Subject { get; set; }

    /// <summary>Dahil — gün başından.</summary>
    public DateTime? CreatedFrom { get; set; }

    /// <summary>Dahil — günün sonuna kadar.</summary>
    public DateTime? CreatedTo { get; set; }
}

/// <param name="Preview">Mesajın ilk ~120 karakteri — kasa §6: "listede ilk satır görünmeli".</param>
public record ContactMessageListItemDto(
    int Id,
    string FullName,
    string? Company,
    string Email,
    ContactSubject Subject,
    string Preview,
    ContactMessageStatus Status,
    string? SubmittedLanguageCode,
    DateTime CreatedAt,
    string? HandledByFullName);

public record ContactMessageDetailDto(
    int Id,
    string FullName,
    string? Company,
    string Email,
    string? Phone,
    ContactSubject Subject,
    string Message,
    ContactMessageStatus Status,
    bool KvkkConsent,
    DateTime? ConsentAt,
    string? SubmittedLanguageCode,
    string? IpAddress,
    string? UserAgent,
    int? HandledByUserId,
    string? HandledByFullName,
    DateTime? RepliedAt,
    string? InternalNotes,
    DateTime CreatedAt,
    DateTime? UpdatedAt);

/// <summary>
/// Panelden yazılabilen TEK şey: durum ve iç not. Ziyaretçinin yazdıkları
/// değiştirilemez — kayıt bir beyandır, delil değeri korunur.
/// </summary>
public record UpdateContactMessageRequest
{
    public ContactMessageStatus Status { get; init; }

    [MaxLength(4000)]
    public string? InternalNotes { get; init; }
}

/// <summary>Panel rozeti (kasa §4.6): okunmamış adet.</summary>
public record ContactInboxSummaryDto(int NewCount, int TotalCount);
