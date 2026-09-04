using System.ComponentModel.DataAnnotations;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Application.Catalog;

// Ürünün alt kaynakları (gümrük kodu, teknik iddia, N:N ilişkiler, çeşit istisnası)
// bu dosyada toplanır. ProductDtos.cs ürünün KENDİSİNİ taşır; alt kaynak sayısı
// arttıkça o dosyanın okunamaz hale gelmemesi için ayrıldı.
//
// Okuma DTO'ları (ProductHsCodeDto, ProductClaimDto) ProductDtos.cs'te zaten
// tanımlı ve burada YENİDEN TANIMLANMAZ: ürün detayı ile alt kaynak listesi aynı
// şekli döndürmelidir, iki ayrı kayıt tipi kaçınılmaz olarak birbirinden ayrışır.

// ─────────────────────────────── Gümrük tarife kodu ───────────────────────────────

/// <summary>
/// Gümrük tarife kodu yazma gövdesi. POST ve PUT aynı kaydı tanımladığı için tek
/// şekil kullanılır — HS kodunda "oluştururken verilmeyen, güncellerken verilen"
/// (durum, eşzamanlılık jetonu gibi) hiçbir alan yoktur.
///
/// Sayısal sınırlar double aşırı yüklemesiyle verilir. decimal aşırı yüklemesi
/// ([Range(typeof(decimal), "0", "999,99")]) sınır metnini CurrentCulture ile
/// ayrıştırır; sunucu tr-TR olduğu için bu davranış 500'e yol açar.
/// </summary>
public record ProductHsCodeRequest
{
    /// <summary>
    /// null = varsayılan / uluslararası kod. Ülkeye özgü kayıt bunu doldurur ve
    /// (ProductId, CountryId, CodeSystem) benzersizliği bu alan üzerinden kurulur.
    /// </summary>
    [Range(1, int.MaxValue)]
    public int? CountryId { get; init; }

    /// <summary>
    /// Tek ülke değil ülke grubu için tanım: "EU", "GCC", "UK".
    /// Benzersizlik indeksine DAHİL DEĞİLDİR — yalnızca panelde okunabilirlik sağlar,
    /// bu yüzden aynı kodun iki bölge etiketiyle girilmesi engellenmez.
    /// </summary>
    [MaxLength(10)]
    public string? RegionCode { get; init; }

    /// <summary>Nokta/boşluk biçimi serbesttir; admin 12 haneli GTİP, public site HS-8 taşır.</summary>
    [Required(AllowEmptyStrings = false), MaxLength(20)]
    public string Code { get; init; } = null!;

    public HsCodeSystem CodeSystem { get; init; }

    /// <summary>Üst sınır kolon hassasiyetiyle (5,2) hizalıdır; aşan değer SQL'de taşar.</summary>
    [Range(0, 999.99)]
    public decimal? DutyRatePercent { get; init; }

    [MaxLength(2000)]
    public string? Note { get; init; }

    /// <summary>Gümrük müşaviri teyidi. false iken kod public API'den yayınlanmamalıdır.</summary>
}

// ─────────────────────────────── Teknik iddia ───────────────────────────────

/// <summary>
/// Teknik iddia yazma gövdesi.
///
/// IsVerified BİLİNÇLİ OLARAK YOKTUR: doğrulama tek bir yoldan, PATCH .../verify
/// ucundan geçer. Aksi halde sıradan bir düzenleme isteği doğrulanmamış bir iddiayı
/// "doğrulanmış" yapabilir ve public API filtresi anlamını yitirir.
///
/// Sınırlar kolon hassasiyetiyle (14,4) hizalıdır.
/// </summary>
public record ProductClaimRequest
{
    private const double ValueMin = -9_999_999_999.9999;
    private const double ValueMax = 9_999_999_999.9999;

    public ProductClaimType ClaimType { get; init; }

    /// <summary>İç referans etiketi; görünen metin TranslationKey üzerinden gelir.</summary>
    [Required(AllowEmptyStrings = false), MaxLength(150)]
    public string Label { get; init; } = null!;

    [Range(ValueMin, ValueMax)] public decimal? MinValue { get; init; }
    [Range(ValueMin, ValueMax)] public decimal? MaxValue { get; init; }

    /// <summary>
    /// DİKKAT: birim iddianın kendisi kadar kritiktir. Seed'deki selenyum kaydında
    /// "mg/kg" yazıyor ancak değer bir gıdada fizyolojik olarak mümkün değil;
    /// µg/kg olması muhtemel. Birim değişikliği doğrulamayı düşürür (bkz. controller).
    /// </summary>
    [MaxLength(30)]
    public string? Unit { get; init; }

    [Range(ValueMin, ValueMax)] public decimal? ComparisonMinValue { get; init; }
    [Range(ValueMin, ValueMax)] public decimal? ComparisonMaxValue { get; init; }

    [MaxLength(200)]
    public string? ComparisonLabel { get; init; }

    /// <summary>İddianın dayandığı belge. Verilirse AYNI ürüne ait olmak zorundadır.</summary>
    [Range(1, int.MaxValue)]
    public int? SourceDocumentId { get; init; }

    /// <summary>Denetim izi: "Müşteri kataloğu s.5", "Stitch mock — DOĞRULANMADI".</summary>
    [MaxLength(2000)]
    public string? SourceNote { get; init; }
}

/// <summary>
/// Doğrulama gövdesi — teyitsiz bir iddianın public'e açılmasının TEK yolu.
///
/// VerifiedAt ve VerifiedByUserId istemciden ALINMAZ: kim ne zaman onayladı
/// sorusunun cevabı, onayı yapan isteğin kendisinden türetilmelidir. İstemcinin
/// gönderdiği bir zaman damgası denetim izi değil, beyandır.
/// </summary>
public record VerifyProductClaimRequest
{
    public bool IsVerified { get; init; }

    /// <summary>
    /// Laboratuvar raporu / analiz belgesi. Verilirse AYNI ürüne ait olduğu doğrulanır;
    /// başka ürünün raporuyla iddia onaylanamaz.
    /// </summary>
    [Range(1, int.MaxValue)]
    public int? SourceDocumentId { get; init; }

    /// <summary>Doluysa SourceNote'a yazılır — onayın gerekçesi kayıtta kalır.</summary>
    [MaxLength(2000)]
    public string? Note { get; init; }
}

// ─────────────────────────────── N:N ilişkiler ───────────────────────────────

/// <summary>
/// Teslim şekli listesi. Gövde TAM LİSTEDİR (fark değil): panel çoklu seçim
/// kutusunun son halini gönderir, sunucu ekleme/çıkarmayı kendisi türetir.
/// Boş dizi "tüm teslim şekillerini kaldır" demektir ve geçerli bir istektir.
/// </summary>
public record UpdateProductIncotermsRequest
{
    /// <summary>Sıra, dizideki konumdan türetilir; ayrıca SortOrder alınmaz.</summary>
    [Required]
    public List<int> IncotermIds { get; init; } = [];
}

/// <summary>Hedef pazar listesi. Tam liste semantiği UpdateProductIncotermsRequest ile aynıdır.</summary>
public record UpdateProductTargetMarketsRequest
{
    [Required]
    public List<int> CountryIds { get; init; } = [];
}

/// <summary>Ürün galerisinin tek bir satırı.</summary>
public record ProductMediaItemRequest
{
    [Range(1, int.MaxValue)]
    public int MediaAssetId { get; init; }

    [Range(0, int.MaxValue)]
    public int SortOrder { get; init; }

    /// <summary>Ürün başına en fazla BİR öğede true olabilir (filtered unique index).</summary>
    public bool IsCover { get; init; }
}

/// <summary>
/// Ürün galerisi. Tam liste semantiği: listede olmayan görselin bağı kaldırılır.
/// MediaAsset'in kendisi SİLİNMEZ — kitaplıkta kalır, başka ürün kullanabilir.
/// </summary>
public record UpdateProductMediaRequest
{
    [Required]
    public List<ProductMediaItemRequest> Items { get; init; } = [];
}

// ─────────────────────────────── Çeşit istisnası ───────────────────────────────

/// <summary>
/// Ürün bazlı çeşit özelliği istisnası (okuma).
/// Reason her zaman doludur — gerekçesiz kayıt veritabanına giremez.
/// </summary>
public record VarietalOverrideDto(
    int Id,
    int ProductId,
    string FieldName,
    decimal? OverrideMinValue,
    decimal? OverrideMaxValue,
    string? OverrideTextValue,
    string Reason,
    DateTime CreatedAt,
    DateTime? UpdatedAt);

/// <summary>
/// Çeşit istisnası yazma gövdesi.
///
/// Reason ZORUNLUDUR ve boş olamaz: paylaşılan çeşit özelliği tüm SKU'larda ortaktır,
/// tek üründe ezilmesi bir istisnadır ve istisnanın nedeni kayıtta durmalıdır.
/// Bu, admin UI'daki "Bu üründe geçersiz kıl → gerekçe" kuralının veritabanı karşılığıdır.
///
/// Sınırlar kolon hassasiyetiyle (12,3) hizalıdır.
/// </summary>
public record VarietalOverrideRequest
{
    private const double ValueMin = -999_999_999.999;
    private const double ValueMax = 999_999_999.999;

    /// <summary>Hangi çeşit alanı ezildi: "BulbDiameter", "ShelfLife" vb.</summary>
    [Required(AllowEmptyStrings = false), MaxLength(100)]
    public string FieldName { get; init; } = null!;

    [Range(ValueMin, ValueMax)] public decimal? OverrideMinValue { get; init; }
    [Range(ValueMin, ValueMax)] public decimal? OverrideMaxValue { get; init; }

    /// <summary>Sayısal olmayan nitelikler için ("Krem-sarı", "Yüksek").</summary>
    [MaxLength(256)]
    public string? OverrideTextValue { get; init; }

    [Required(AllowEmptyStrings = false), MaxLength(500)]
    public string Reason { get; init; } = null!;
}
