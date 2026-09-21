using System.ComponentModel.DataAnnotations;
using USGarlicLand.Application.Common;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Application.Rfq;

// ─────────────────────────────── Liste ───────────────────────────────

/// <summary>
/// Panel "Teklif Talepleri" tablosunun bir satırı.
/// Ülke/Incoterm/kullanıcı alanları ID + gösterim değeri ikilisi olarak taşınır:
/// tablo hücresi metni doğrudan basar, satır tıklanınca filtre için ID'yi kullanır —
/// böylece istemcinin ikinci bir referans çağrısı yapması gerekmez.
/// </summary>
public record QuoteRequestListItemDto(
    int Id,
    string ReferenceNo,
    string CompanyLegalName,
    string ContactPerson,
    string CorporateEmail,
    int CountryId,
    string CountryIsoAlpha2,
    string CountryNameTr,
    decimal VolumeAmount,
    VolumeUnit VolumeUnit,
    string? IncotermCode,
    string? DischargePortText,
    QuoteRequestStatus Status,
    decimal? EstimatedValueEur,
    int? AssignedUserId,
    string? AssignedUserInitials,
    DateTime CreatedAt,
    int ProductCount)
{
    /// <summary>
    /// Talebin yaşı (gün). Bilinçli olarak hesaplanmış özellik: SQL'e taşınırsa
    /// sorgu sunucu saatine bağlanır ve sorgu planı önbelleği bozulur; değer
    /// yalnızca serileştirme anında üretilir. Panel bunu "gecikme" rozetinde kullanır.
    /// </summary>
    public int AgeInDays => (int)(DateTime.UtcNow - CreatedAt).TotalDays;
}

/// <summary>
/// Liste ucunun filtre/sıralama parametreleri.
///
/// SortBy varsayılanı "CreatedAt" + SortDescending = true'dur (en yeni önce).
/// NOT: Panelin gerçek varsayılan görünümü bu DEĞİLDİR — ekran "Bana lazım"
/// mantığıyla çalışır: Status = New/UnderReview olanlar CreatedAt ARTAN
/// (en eski bekleyen en üstte), kalan durumlar CreatedAt AZALAN sırada gelir.
/// Bu bileşik sıralama tek bir SortBy değeriyle ifade edilemediği için
/// şimdilik istemci tarafında iki ayrı çağrı ile kuruluyor; sunucu tarafı
/// "PendingFirst" sıralama anahtarı Faz 2'de eklenecek.
/// </summary>
public class QuoteRequestListQuery : PaginationQuery
{
    /// <summary>Firma adı, referans no veya kurumsal e-posta içinde arar.</summary>
    public string? Search { get; set; }

    public int? CountryId { get; set; }
    public QuoteRequestStatus? Status { get; set; }
    public int? AssignedUserId { get; set; }

    /// <summary>Dahil — gün başından itibaren.</summary>
    public DateTime? CreatedFrom { get; set; }

    /// <summary>Dahil — verilen günün sonuna kadar (saat bileşeni yok sayılır).</summary>
    public DateTime? CreatedTo { get; set; }

    /// <summary>CreatedAt | ReferenceNo | CompanyLegalName | Status | EstimatedValueEur</summary>
    public string? SortBy { get; set; } = "CreatedAt";

    public bool SortDescending { get; set; } = true;
}

// ─────────────────────────────── Detay ───────────────────────────────

/// <summary>
/// Detay çekmecesinin tamamı: form alanları + talep edilen ürünler + durum geçmişi.
/// ConsentGiven/ConsentAt KVKK ispat yükümlülüğü için detayda AÇIKÇA taşınır;
/// listede yoktur çünkü ispat yalnızca tekil kayıt incelenirken gerekir.
/// </summary>
public record QuoteRequestDetailDto(
    int Id,
    string ReferenceNo,
    // 01 Firma
    string CompanyLegalName,
    string ContactPerson,
    string CorporateEmail,
    string? PhoneCountryCode,
    string? PhoneNumber,
    int CountryId,
    string CountryIsoAlpha2,
    string CountryNameTr,
    string? DischargePortText,
    int? DischargePortId,
    string? DischargePortName,
    string? VatOrRegistrationNo,
    string? Website,
    // 02 Talep
    decimal VolumeAmount,
    VolumeUnit VolumeUnit,
    RequestFrequency Frequency,
    int? IncotermId,
    string? IncotermCode,
    ShipmentWindow ShipmentWindow,
    // 03 Özel istekler
    string? SpecialRequirements,
    bool RequestsCatalogue,
    bool RequestsSamples,
    // KVKK
    bool ConsentGiven,
    DateTime? ConsentAt,
    // CRM
    QuoteRequestStatus Status,
    QuoteRequestSource Source,
    decimal? EstimatedValueEur,
    int? AssignedUserId,
    string? AssignedUserFullName,
    string? AssignedUserInitials,
    string? InternalNotes,
    int? SubmittedLanguageId,
    string? SubmittedLanguageCode,
    DateTime? FirstRespondedAt,
    DateTime? ClosedAt,
    DateTime CreatedAt,
    DateTime? UpdatedAt,
    IReadOnlyList<QuoteRequestItemDto> Items,
    IReadOnlyList<QuoteRequestStatusHistoryDto> StatusHistory)
{
    /// <summary>Bkz. <see cref="QuoteRequestListItemDto.AgeInDays"/> — aynı gerekçe.</summary>
    public int AgeInDays => (int)(DateTime.UtcNow - CreatedAt).TotalDays;
}

/// <summary>
/// Talep edilen tek bir ürün satırı.
/// NOT: Product entity'sinde görünen ad kolonu YOKTUR — ad 4 dilde TranslationKey
/// üzerinden çözülür. Bu yüzden burada dil bağımsız iki kimlik taşınıyor:
/// operatörün tanıdığı Sku ve i18n anahtarı türetmeye yarayan Slug.
/// </summary>
public record QuoteRequestItemDto(
    int Id,
    int ProductId,
    string ProductSku,
    string ProductSlug,
    decimal? RequestedVolume,
    VolumeUnit? VolumeUnit,
    string? Notes);

/// <summary>
/// Detay çekmecesindeki zaman çizelgesi öğesi.
/// ChangedByUserFullName okunabilirlik için birlikte taşınır; kimlik doğrulama
/// (Faz 2.1) devreye girene kadar ChangedByUserId null kalabilir.
/// </summary>
public record QuoteRequestStatusHistoryDto(
    int Id,
    QuoteRequestStatus? FromStatus,
    QuoteRequestStatus ToStatus,
    int? ChangedByUserId,
    string? ChangedByUserFullName,
    string? Note,
    DateTime CreatedAt);

// ─────────────────────────────── İstekler ───────────────────────────────

/// <summary>
/// Public RFQ formunun birebir karşılığı.
///
/// Bilinçli olarak init-only özellikli record: doğrulama öznitelikleri MVC tarafından
/// ÖZELLİK üzerinden okunur, positional record'da öznitelik varsayılan olarak
/// parametreye bağlanır ve ModelState'e hiç yansımaz.
///
/// Formun kontrol ETMEDİĞİ alanlar (ReferenceNo, Status, Source, ConsentAt, IpAddress)
/// bilinçli olarak burada yoktur — sunucuda üretilir; istemcinin damgalaması güvenilmez.
/// </summary>
public record CreateQuoteRequestRequest
{
    [Required(ErrorMessage = "Firma ünvanı zorunludur.")]
    [MaxLength(200, ErrorMessage = "Firma ünvanı 200 karakteri aşamaz.")]
    public string CompanyLegalName { get; init; } = null!;

    /// <summary>Formda tek alan: "Markus Weber, Head of Procurement".</summary>
    [Required(ErrorMessage = "İlgili kişi zorunludur.")]
    [MaxLength(150, ErrorMessage = "İlgili kişi 150 karakteri aşamaz.")]
    public string ContactPerson { get; init; } = null!;

    // Hata mesajları TÜRKÇE verilir: bu uç artık anonim ve mesajları
    // müşterinin ALICISI okuyor. Framework varsayılanı İngilizcedir.
    [Required(ErrorMessage = "Kurumsal e-posta zorunludur.")]
    [EmailAddress(ErrorMessage = "Geçerli bir e-posta adresi girin.")]
    [MaxLength(200, ErrorMessage = "E-posta adresi 200 karakteri aşamaz.")]
    public string CorporateEmail { get; init; } = null!;

    [MaxLength(8)]
    public string? PhoneCountryCode { get; init; }

    [MaxLength(30)]
    public string? PhoneNumber { get; init; }

    [Range(1, int.MaxValue, ErrorMessage = "Ülke seçilmelidir.")]
    public int CountryId { get; init; }

    /// <summary>Serbest metin — liman listesi kapalı küme değil.</summary>
    [MaxLength(200)]
    public string? DischargePortText { get; init; }

    /// <summary>İstemci bilinen bir limanı eşleştirebildiyse gönderir; zorunlu değildir.</summary>
    public int? DischargePortId { get; init; }

    [MaxLength(80)]
    public string? VatOrRegistrationNo { get; init; }

    /// <summary>
    /// [Url] BİLİNÇLİ olarak yok: alıcılar çoğunlukla "www.firma.de" yazıyor ve
    /// şema zorunluluğu geçerli talepleri reddediyor. Normalizasyon Faz 2'de.
    /// </summary>
    [MaxLength(200)]
    public string? Website { get; init; }

    // ParseLimitsInInvariantCulture ZORUNLU: RangeAttribute sınır metinlerini
    // CurrentCulture ile ayrıştırır. Sunucu tr-TR ise ondalık ayıracı "," olduğu için
    // "0.01" parse edilemez ve model doğrulaması action'a girmeden 500 fırlatır.
    [Range(typeof(decimal), "0.01", "1000000",
        ErrorMessage = "Hacim 0'dan büyük olmalıdır.",
        ParseLimitsInInvariantCulture = true,
        ConvertValueInInvariantCulture = true)]
    public decimal VolumeAmount { get; init; }

    public VolumeUnit VolumeUnit { get; init; }

    public RequestFrequency Frequency { get; init; }

    public int? IncotermId { get; init; }

    public ShipmentWindow ShipmentWindow { get; init; }

    /// <summary>Kolon nvarchar(max); sınır yalnızca kötüye kullanımı engellemek için.</summary>
    [MaxLength(4000)]
    public string? SpecialRequirements { get; init; }

    public bool RequestsCatalogue { get; init; }

    public bool RequestsSamples { get; init; }

    /// <summary>
    /// KVKK açık rızası. false ise kayıt hiç açılmaz (bkz. controller).
    /// Zaman damgası istemciden ALINMAZ, sunucu saatiyle konur.
    /// </summary>
    public bool ConsentGiven { get; init; }

    /// <summary>
    /// Formdaki 7 ürün onay kutusu. En az bir ürün zorunlu: ürünsüz bir talebe
    /// fiyat verilemez ve panelin "Ürün" sütunu boş satır üretir.
    /// </summary>
    [Required, MinLength(1, ErrorMessage = "En az bir ürün seçilmelidir.")]
    public int[] ProductIds { get; init; } = [];

    /// <summary>
    /// Formun gönderildiği dil ("tr" | "en" | "de" | "ar"). İSTEĞE BAĞLI ve
    /// doğrulanmaz: tanınmayan/boş kod kaydı reddetmez, SubmittedLanguageId
    /// null kalır ve panel "bilinmiyor" der. Talebi dil bilgisi yüzünden
    /// düşürmek, alıcıyı kaybetmek demek olurdu.
    ///
    /// Bu alan önce YOKTU: kolon şemada duruyordu ama hiçbir istek onu
    /// doldurmuyordu — panelin "Formun Dili" dağılımı tamamen boştu (ölçüldü:
    /// 14 kaydın 14'ünde null).
    /// </summary>
    [MaxLength(5)]
    public string? LanguageCode { get; init; }

    /// <summary>
    /// TUZAK ALAN (kasa Teklif-Formu §4.1 → Mesajlar §4.1). Görsel olarak gizli;
    /// insan doldurmaz, bot doldurur. Doluysa kayıt AÇILMAZ ama sahte makbuz döner
    /// (bota hangi alanın tuzak olduğunu öğretmemek için). İletişim formuyla aynı kalıp.
    /// </summary>
    [MaxLength(200)]
    public string? Nickname { get; init; }
}

/// <summary>
/// Panel tarafındaki CRM güncellemesi — form alanlarına DOKUNMAZ.
/// Gerekçe: talebi alıcı doldurdu; operatörün müşteri beyanını sonradan
/// değiştirmesi kaydın delil değerini bozar. Düzeltme gerekirse yeni kayıt açılır.
/// </summary>
public record UpdateQuoteRequestRequest
{
    public QuoteRequestStatus Status { get; init; }

    public int? AssignedUserId { get; init; }

    [Range(typeof(decimal), "0", "99999999999",
        ErrorMessage = "Tahmini değer negatif olamaz.",
        ParseLimitsInInvariantCulture = true,
        ConvertValueInInvariantCulture = true)]
    public decimal? EstimatedValueEur { get; init; }

    /// <summary>
    /// Operatör notu. Durum geçişi notu için AYRI bir alan yok: geçiş anındaki
    /// InternalNotes zaten kaydın o günkü gerekçesini taşıyor ve iki ayrı not
    /// alanı panelde çift veri girişi yaratıyordu.
    /// </summary>
    [MaxLength(4000)]
    public string? InternalNotes { get; init; }
}

/// <summary>
/// Teklif talebi oluşturulduğunda dönen MAKBUZ.
///
/// NEDEN AYRI DTO:
/// POST ucu public forma açıldı (anonim). Admin detay DTO'sunu döndürmek,
/// her anonim gönderene panelin iç veri şeklini — InternalNotes, AssignedUser,
/// EstimatedValueEur, StatusHistory — teslim etmek olurdu. Bu alanlar oluşturma
/// anında boş olsa bile şeklin kendisi sızıntıdır: admin DTO'suna ileride
/// eklenecek her alan otomatik olarak public'e düşerdi.
///
/// Gönderen kişinin ihtiyacı olan tek şey, talebini geri izleyebileceği
/// referans numarasıdır.
/// </summary>
public record QuoteRequestReceiptDto(
    string ReferenceNo,
    DateTime ReceivedAt,
    int ProductCount);
