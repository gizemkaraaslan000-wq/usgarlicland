namespace USGarlicLand.Domain.Enums;

// Tüm enum'lar veritabanına nvarchar olarak yazılır (HasConversion<string>()).
// Gerekçe: DATA_MODELS.md §9 — DB okunabilirliği ve rapor/SQL sorgularında anlaşılırlık.

// ─────────────────────────────── Katalog ───────────────────────────────

/// <summary>Ürünün ambalaj formatı. Kaynak: admin ürün ekranı "Form" segmenti.</summary>
public enum PackagingFormat
{
    WithStalk,   // Saplı fileli
    Stemless,    // Sapsız (baş) fileli
    Peeled,      // Soyulmuş
    Powder       // Toz
}

/// <summary>SKU boy sınıfı. Toz ve soyulmuş üründe NotApplicable.</summary>
public enum SizeGrade
{
    Large,
    Medium,
    Small,
    NotApplicable
}

public enum ProductStatus
{
    Draft,
    Published,
    Archived
}

// ─────────────────────────────── Lojistik ───────────────────────────────

public enum MoqUnit
{
    Kg,
    MetricTon,
    Carton,
    Fcl
}

public enum PalletType
{
    Euro1200x800,
    Iso1200x1000
}

/// <summary>
/// Gümrük kodu sistemi. Admin 12 haneli GTİP, public site HS-8 gösteriyor;
/// aynı ürün için varış ülkesine göre farklı kod olabilir (DATA_MODELS.md §1, Karar 2).
/// </summary>
public enum HsCodeSystem
{
    Gtip12,
    Hs6,
    Hs8,
    Cn8,
    Taric10
}

// ─────────────────────────────── Belgeler ───────────────────────────────

public enum ProductDocumentType
{
    Phytosanitary,        // Bitki Sağlık Sertifikası
    MrlAnalysis,          // Pestisit kalıntı analiz raporu
    GlobalGap,
    CertificateOfOrigin,  // Menşe şahadetnamesi
    Eur1,                 // AB dolaşım belgesi
    SpecSheet,            // Spesifikasyon föyü
    LabAnalysis
}

public enum ProductDocumentStatus
{
    Missing,
    Uploaded,
    Expired,
    Rejected
}

/// <summary>
/// Laboratuvar/belge teyidi gerektiren teknik iddialar.
/// IsVerified = false iken public API'den DÖNDÜRÜLMEZ (DATA_MODELS.md §0 ve §3.7).
/// </summary>
public enum ProductClaimType
{
    Selenium,
    Allicin,
    Nutrition,
    Certification,
    Other
}

// ─────────────────────────────── RFQ / CRM ───────────────────────────────

/// <summary>Teklif talebi yaşam döngüsü. Kaynak: admin panel durum filtresi ve rozetleri.</summary>
public enum QuoteRequestStatus
{
    New,             // Yeni
    UnderReview,     // İnceleniyor
    OnHold,          // Beklemede
    SampleSent,      // Numune gönderildi
    Quoted,          // Teklif verildi
    Won,             // Kazanıldı
    Lost,            // Kaybedildi
    Irrelevant       // İlgisiz / spam
}

public enum VolumeUnit
{
    Kg,
    MetricTon,
    Fcl20Reefer,
    Fcl40Reefer
}

public enum RequestFrequency
{
    Spot,
    Monthly,
    Quarterly,
    Annual
}

public enum ShipmentWindow
{
    Immediate,
    Within15Days,
    Within30Days,
    NextHarvest
}

public enum QuoteRequestSource
{
    WebForm,
    Manual,
    Email
}

// ─────────────────────────────── İletişim ───────────────────────────────

/// <summary>Kaynak: public iletişim formu "Konu" seçeneği.</summary>
public enum ContactSubject
{
    WholesaleExport,      // Toptan satış & ihracat talebi
    SpecsAndReports,      // Ürün spesifikasyonları & analiz raporları
    FacilityVisitSample,  // Tesis ziyareti & numune isteği
    Other
}

public enum ContactMessageStatus
{
    New,
    Read,
    Replied,
    Spam
}

// ─────────────────────────────── i18n ───────────────────────────────

/// <summary>Kaynak: çeviri editörü rozetleri.</summary>
public enum TranslationStatus
{
    Missing,      // Eksik dize
    Draft,        // Taslak
    NeedsReview,  // İncelemede
    Outdated,     // Kaynak sonradan değişti
    Approved      // Doğrulandı
}

/// <summary>Çeviri editöründeki "Modül" filtresi.</summary>
public enum TranslationModule
{
    Common,
    Marketing,
    ProductCatalog,
    ProformaLogistics
}

// ─────────────────────────────── Medya ───────────────────────────────

public enum MediaType
{
    Image,
    Pdf,
    Document
}

// ─────────────────────────────── İçerik ───────────────────────────────

public enum PageStatus
{
    Draft,
    Published,
    Archived
}

/// <summary>Menünün bulunduğu yer — kasa: Header-Menu, Footer-Menu.</summary>
public enum MenuLocation
{
    Header,
    Footer
}

/// <summary>
/// Menü öğesinin hedefi — kasa Header-Menu §4.2, bu modülün EN KRİTİK maddesi.
///
/// Kaynak projede menü öğesinin adresi serbest metindi: hedef sayfa silinince
/// bağlantı kırılıyor, slug değişince eski adrese gidiyor, yazım hatası sessizce
/// 404 üretiyordu. Burada adres SAKLANMAZ, üretim anında hesaplanır.
/// </summary>
public enum MenuTargetType
{
    /// <summary>Serbest içerik sayfası; adres o sayfanın güncel slug'ından üretilir.</summary>
    Page,

    /// <summary>Koddaki sabit sayfalardan biri — kapalı küme (bkz. MenuRoutes).</summary>
    Route,

    /// <summary>Dış bağlantı; tek serbest URL hâli.</summary>
    External,

    /// <summary>
    /// Hedefi olmayan başlık. Footer sütun başlıkları ve tıklanmayan üst
    /// menü öğeleri için — kasa Footer-Menu §2'nin "sutunBasligi" önerisi
    /// ayrı bir alan yerine böyle karşılanıyor.
    /// </summary>
    Heading
}

/// <summary>Katalog hedefi: yüklenen dosya ya da dış bağlantı (kasa Kataloglar §4.1).</summary>
public enum CatalogTargetType
{
    File,
    Link
}

public enum PageSectionType
{
    Hero,
    RichText,
    ImageBand,
    StatGrid,
    PullQuote,
    Timeline,
    TeamGrid,
    ProductGrid,
    CertificateRecord,
    CallToAction
}

// ─────────────────────────────── Sistem ───────────────────────────────

public enum NotificationType
{
    NewRfqEmail,
    DailyDigest,
    WeeklyReport,
    /// <summary>İletişim formundan yeni mesaj — Mesajlar modülü §4.3.</summary>
    NewContactMessage
}

public enum AuditAction
{
    Created,
    Updated,
    Deleted,
    Published,
    Unpublished,
    Login,
    LoginFailed
}

/// <summary>
/// Video sağlayıcısı — kasa: Videolar §2, §4.2.
///
/// Kapalı küme. Kaynak projede gömme kodu ham HTML olarak saklanıyordu ve
/// sayfaya olduğu gibi basılıyordu: panele erişimi olan herkes siteye
/// istediği script'i ekleyebiliyordu. Burada saklanan şey sağlayıcı + kimlik;
/// gömme kodunu UYGULAMA üretir.
/// </summary>
public enum VideoProvider
{
    YouTube,
    Vimeo
}

// ─────────────────────────────── E-posta ───────────────────────────────

/// <summary>
/// E-postanın türü — kasa E-Bulten §4.7: "Pazarlama e-postası ile işlem
/// e-postası FARKLI YOLLARDAN gitmeli."
///
/// Sebebi somut: toplu pazarlama gönderimi adresin spam listesine düşmesine
/// yol açabilir ve o zaman şifre sıfırlama, teklif bildirimi gibi KRİTİK
/// e-postalar da ulaşmaz. Tür ayrımı, ileride iki ayrı SMTP profili
/// tanımlanabilmesi için var.
/// </summary>
public enum EmailKind
{
    /// <summary>Şifre sıfırlama, teklif bildirimi, otomatik yanıt.</summary>
    Transactional,

    /// <summary>Bülten ve duyuru.</summary>
    Marketing
}

/// <summary>Kuyruktaki e-postanın durumu.</summary>
public enum EmailStatus
{
    /// <summary>Kuyrukta, gönderilmeyi bekliyor.</summary>
    Pending,

    /// <summary>Gönderildi.</summary>
    Sent,

    /// <summary>
    /// Son deneme başarısız; yeniden denenecek. Kalıcı hata (geçersiz adres)
    /// ile geçici hata (sunucu kapalı) ayrımı yapılmaz — ikisi de yeniden
    /// denenir, deneme hakkı bitince Abandoned olur.
    /// </summary>
    Failed,

    /// <summary>
    /// Vazgeçildi: deneme hakkı bitti ya da geçerlilik süresi doldu.
    /// SİLİNMEZ — neyin gitmediği panelde görünmeli.
    /// </summary>
    Abandoned
}

/// <summary>
/// Bülten aboneliğinin durumu — kasa: E-Bulten §2, §3.
///
/// Kaynak projede bu alan HİÇ YOK: tabloda yalnızca e-posta adresi var,
/// yani kimin onay verdiği, kimin çıktığı ayırt edilemiyor.
/// </summary>
public enum SubscriberStatus
{
    /// <summary>Adres girildi, doğrulama e-postası gitti, tıklanmadı (§4.1 çift onay).</summary>
    PendingConfirmation,

    /// <summary>Doğrulandı; yalnızca bu duruma gönderim yapılır.</summary>
    Active,

    /// <summary>
    /// Çıktı. Kasa §3: çıkan abone SİLİNMEZ, işaretlenir — aksi halde aynı
    /// adres yeniden eklenebilir ve çıkış talebi unutulmuş olur.
    /// </summary>
    Unsubscribed
}

/// <summary>Bülten gönderiminin durumu.</summary>
public enum CampaignStatus
{
    Draft,

    /// <summary>Kuyruğa alındı; alıcı başına satır açıldı.</summary>
    Queued
}

/// <summary>
/// Ekip kartındaki sosyal bağlantının platformu — kasa Ekipler §4.2.
///
/// KAPALI KÜME. Kaynak projede `ekip_sosyal.icon` serbest metindi ve
/// DOĞRUDAN CSS SINIFI olarak basılıyordu — yani panele erişen biri sayfaya
/// istediği sınıfı enjekte edebiliyordu. Burada platform bir enum; ikon ve
/// etiket ondan türetilir.
/// </summary>
public enum SocialPlatform
{
    LinkedIn,
    Instagram,
    X,
    Facebook,
    YouTube
}

// ─────────────────────────────── Sayfa başlıkları ───────────────────────────────

/// <summary>Şerit arka planının türü — kasa Sayfa-Basliklari §2 `arkaPlanTipi`.</summary>
public enum PageHeaderBackgroundKind { Color, Image }

/// <summary>
/// Şerit arka plan rengi — SERBEST #RRGGBB DEĞİL, tasarım sisteminin paleti
/// (kullanıcı kararı 21.09.2026). Kasa §4.3'ün doğrulama/enjeksiyon kuralı
/// böylece yapısal olarak karşılanır: stile basılan şey bir jeton adıdır.
///
/// SageDark (#707D5C) BİLİNÇLİ YOK: üzerinde açık gövde metni ~3.4:1 kontrast
/// veriyor, WCAG AA (4.5:1) altında. SageDeep (#5B6749) beyaz metinle ~6:1.
/// </summary>
public enum PageHeaderColor { Canvas, Card, Subtle, SageDeep }

/// <summary>Metin tonu — kasa §2 `metinRengi` + `pasifMetinRengi` çiftinin palet karşılığı.</summary>
public enum PageHeaderTextTone { Dark, Light }

/// <summary>Kasa §2 `kenarlikRengi` (isteğe bağlı).</summary>
public enum PageHeaderBorder { None, Line, Gold }

/// <summary>
/// Duyuru şeridinin yeri — kasa Tetikleyiciler. Konum başına YALNIZCA BİR
/// yayında kayıt olur (uç, yayına alınan kaydın eşini aynı kaydetmede kapatır).
/// </summary>
public enum CallToActionPosition { Top, Bottom }
