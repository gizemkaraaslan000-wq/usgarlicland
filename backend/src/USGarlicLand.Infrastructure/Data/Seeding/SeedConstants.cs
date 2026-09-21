namespace USGarlicLand.Infrastructure.Data.Seeding;

/// <summary>
/// Seed verisinin sabitleri ve KAYNAK BEYANI.
///
/// Bu dosya, hangi verinin nereden geldiğinin tek referansıdır. Bir değer buraya
/// girmeden önce kaynağı belli olmalıdır (_DOCS/DATA_MODELS.md §0).
///
/// ── DOĞRULANMIŞ (müşteri kataloğu PDF'i) ──
///   Coğrafi işaret kaydı, çeşit özellikleri, 5 fileli SKU ağırlıkları,
///   adres, e-posta, iki telefon, Instagram, üç kuşak / 200-220 dekar anlatısı.
///
/// ── MÜŞTERİ TARAFINDAN YAZILI OLARAK VERİLDİ ──
///   Resmi ünvan, vergi dairesi, VKN, sahipler, üç sertifika.
///
/// ── ASLA SEED EDİLMEZ (Stitch uydurması) ──
///   "Ahmet Yılmaz" kullanıcısı, export@usgarlicland.com, +90 366 417 28 00,
///   koli ölçüleri, palet matrisi, kalibre aralıkları, allicin oranı,
///   MERSİS ve ticaret sicil numaraları, TR-KST-37400 ihracatçı kodu.
///
/// ── DOĞRULANMADAN YAYINLANMAZ ──
///   Selenyum değeri: katalogda "3.535-9.330 mg/kg" yazıyor; bu bir gıdada
///   fizyolojik olarak mümkün değil (ağırlıkça %0,35-0,93). Birimin µg/kg olması
///   muhtemel. ProductClaim.IsVerified = false olarak seed edilir; laboratuvar
///   teyidi gelene kadar public API'den DÖNMEZ.
/// </summary>
public static class SeedConstants
{
    /// <summary>
    /// Tüm seed kayıtlarının CreatedAt değeri. Sabit tutulur ki tekrar çalıştırma
    /// veya farklı makineler arasında fark oluşmasın.
    /// </summary>
    public static readonly DateTime SeedTimestamp = new(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);

    // ── Müşteri kataloğundan doğrulanmış iletişim bilgileri ──
    public const string ContactEmail = "usgarlicland@gmail.com";
    public const string ContactPhone1 = "+90 543 390 10 93";
    public const string ContactPhone2 = "+90 545 768 84 62";
    public const string InstagramUrl = "https://www.instagram.com/usgarlicland/";
    public const string AddressLine = "Mütevelli mevkii No:8";
    public const string District = "Taşköprü";
    public const string City = "Kastamonu";

    // ── Müşteri tarafından yazılı verilen kurumsal bilgiler ──
    public const string LegalTitle = "US Garlic Land Tarım Ürünleri İhracat San. ve Tic. Ltd. Şti.";
    public const string TaxOffice = "Taşköprü VD.";
    public const string TaxNumber = "8920555555";

    // ── Sabit kayıt anahtarları (idempotent seed için) ──
    public const string GiRegistrationNumber = "135";
    public const string VarietalName = "Taşköprü Coğrafi İşaretli";

    public const string RoleAdmin = "Admin";
    public const string RoleExportOperator = "ExportOperator";
    public const string RoleQualityLogistics = "QualityLogistics";
    public const string RoleContentEditor = "ContentEditor";
    public const string RoleTranslator = "Translator";
}
