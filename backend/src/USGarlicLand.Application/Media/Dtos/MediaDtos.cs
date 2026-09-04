using System.ComponentModel.DataAnnotations;
using USGarlicLand.Application.Common;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Application.Media;

// ─────────────────────────────── Sorgu ───────────────────────────────

/// <summary>
/// Medya kitaplığı filtreleri.
///
/// Filtreler tek bir sorgu nesnesinde toplanır (ProductListQuery ile aynı gerekçe):
/// panelin filtre çubuğu durumu tek nesne olarak taşır ve yeni bir filtre eklemek
/// uç imzasını kırmaz.
/// </summary>
public class MediaListQuery : PaginationQuery
{
    /// <summary>
    /// Dosya adı VEYA etiket içinde arar.
    ///
    /// Etiket de aramaya dahildir çünkü operatör yüklediği dosyanın GUID adını değil,
    /// ona verdiği etiketi ("hasat", "ambalaj") hatırlar. Orijinal ad da taranır:
    /// depodaki ad GUID'dir, kullanıcı için anlamsızdır.
    /// </summary>
    public string? Search { get; set; }

    /// <summary>Tür sekmesi: Görseller / PDF'ler. Null = tümü.</summary>
    public MediaType? MediaType { get; set; }

    /// <summary>
    /// "Kullanılmayanlar" sekmesi. Kalıcı IsUsed kolonu üzerinden filtrelenir
    /// (indekslidir); on iki referans tablosunu her listede taramak kabul edilemez.
    /// </summary>
    public bool OnlyUnused { get; set; }

    /// <summary>filename | size | mediatype | createdat. Tanınmayan değer varsayılana düşer.</summary>
    public string? SortBy { get; set; }

    public bool SortDescending { get; set; }
}

// ─────────────────────────────── Okuma DTO'ları ───────────────────────────────

/// <summary>
/// Medya ızgarasının tek kartı.
///
/// PublicUrl yalnızca Public görünürlükteki dosyalarda doludur. Private dosyalar
/// (spesifikasyon PDF'leri, sertifika taramaları) statik servise kapalı bir dizinde
/// durur; onlara URL üretmek, yetki kontrolünü atlatılabilir hale getirirdi.
/// Panel bu alan null olduğunda indirme bağlantısını /api/media/{id}/content'e kurar.
/// </summary>
public record MediaAssetListItemDto(
    int Id,
    string FileName,
    string OriginalFileName,
    string MimeType,
    MediaType MediaType,
    long FileSizeBytes,
    int? Width,
    int? Height,
    int? PageCount,
    bool IsUsed,
    string? PublicUrl,
    int? UploadedByUserId,
    string? UploadedByUserFullName,
    DateTime CreatedAt,
    IReadOnlyList<string> Tags);

/// <summary>
/// Detay çekmecesi.
///
/// AltTexts HER ZAMAN aktif dil sayısı kadar satır taşır — karşılığı olmayan dil için
/// AltText null gelir. Sebep: panel dört locale sekmesini boş girdi kutusuyla açmak
/// zorunda; "kayıt yok" ile "kayıt boş" ayrımını istemciye yaptırmak, eksik alt metni
/// görünmez kılar ve erişilebilirlik borcunu gizler.
/// </summary>
public record MediaAssetDetailDto(
    int Id,
    string FileName,
    string OriginalFileName,
    string MimeType,
    MediaType MediaType,
    long FileSizeBytes,
    int? Width,
    int? Height,
    int? PageCount,
    string? Hash,
    string? Title,
    string? Caption,
    bool IsUsed,
    bool IsPublic,
    string? PublicUrl,

    /// <summary>Yetkili indirme adresi. Private dosyanın TEK erişim yolu budur.</summary>
    string ContentUrl,

    int? UploadedByUserId,
    string? UploadedByUserFullName,
    DateTime CreatedAt,
    DateTime? UpdatedAt,
    IReadOnlyList<string> Tags,
    IReadOnlyList<MediaAltTextDto> AltTexts);

/// <summary>
/// Dil başına alt metin satırı. Dil adı ve RTL bayrağı birlikte taşınır ki panel
/// sekmeyi doğru yazı yönüyle çizebilsin (Arapça girdi kutusu sağdan sola akar).
/// </summary>
public record MediaAltTextDto(
    string LanguageCode,
    string LanguageName,
    bool IsRtl,
    string? AltText);

/// <summary>
/// Medyanın bağlı olduğu tek bir kayıt.
///
/// Silme reddedildiğinde döner: "kullanımda" demek yetmez, operatörün bağı nereden
/// çözeceğini bilmesi gerekir. Label insan tarafından okunabilir bir kimliktir
/// (SKU, slug, kişi adı) — ham Id ile panelde arama yapılamaz.
/// </summary>
public record MediaUsageDto(
    string EntityType,
    int? EntityId,
    string Label);

// ─────────────────────────────── Yazma istekleri ───────────────────────────────

/// <summary>
/// Alt metin toplu yazımı: dil kodu → metin.
///
/// Sözlük semantiği bilinçlidir: gönderilmeyen dile DOKUNULMAZ, boş/whitespace
/// gönderilen dil SİLİNİR. Böylece panel tek bir sekmeyi kaydedebilir ve "boşalt"
/// eylemi için ayrı bir uca ihtiyaç duymaz.
/// </summary>
public record UpdateMediaAltTextsRequest
{
    [Required(ErrorMessage = "Alt metin sözlüğü zorunludur.")]
    public Dictionary<string, string?> AltTexts { get; init; } = [];
}

/// <summary>
/// Etiket listesi — GÖNDERİLEN LİSTE NİHAİDİR (ekleme değil, yerine koyma).
/// Listede olmayan etiketin bağı çözülür. Boş liste tüm etiketleri kaldırır.
///
/// Etiketler ada göre gönderilir, Id'ye göre değil: panelde etiket alanı serbest
/// metin girişidir ve operatör var olmayan bir etiketi yazdığında iki adımlı
/// "önce etiketi oluştur" akışına zorlanmamalıdır.
/// </summary>
public record UpdateMediaTagsRequest
{
    [Required(ErrorMessage = "Etiket listesi zorunludur.")]
    [MaxLength(30, ErrorMessage = "Bir medyaya en fazla 30 etiket atanabilir.")]
    public IReadOnlyList<string> Tags { get; init; } = [];
}
