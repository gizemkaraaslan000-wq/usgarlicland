using USGarlicLand.Domain.Common;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Domain.Entities;

/// <summary>
/// Firma bilgileri — tekil kayıt (Id = 1).
/// Kaynak: Genel Ayarlar ekranı "Firma Bilgileri" ve "İletişim" bölümleri.
///
/// UYARI: Stitch'teki VKN, MERSİS, ticaret sicil no, export@... e-postası ve
/// +90 366 ... telefonu UYDURMADIR. Seed'e alınmaz; müşteriden alınacak
/// (DATA_MODELS.md §0 ve §10).
/// </summary>
public class CompanySettings : BaseEntity
{
    public string LegalTitle { get; set; } = null!;
    public string DisplayName { get; set; } = "US GARLIC LAND";

    public string? TaxOffice { get; set; }
    public string? TaxNumber { get; set; }
    public string? TradeRegistryNo { get; set; }
    public string? MersisNo { get; set; }

    /// <summary>T.C. Ticaret Bakanlığı yetkili ihracatçı kodu.</summary>
    public string? ExporterRegistrationCode { get; set; }

    // İletişim — bu değerler müşteri kataloğundan doğrulanmıştır
    public string? AddressLine { get; set; }           // "Mütevelli mevkii No:8"
    public string? District { get; set; }              // "Taşköprü"
    public string? City { get; set; }                  // "Kastamonu"
    public string? PostalCode { get; set; }
    public string CountryCode { get; set; } = "TR";

    public string? Email { get; set; }                 // usgarlicland@gmail.com
    public string? Phone1 { get; set; }                // +90 543 390 10 93
    public string? Phone2 { get; set; }                // +90 545 768 84 62
    public string? WhatsAppNumber { get; set; }

    // Instagram hesabı eskiden burada metin alanıydı (InstagramHandle). Kasa
    // Sosyal-Medya ile kendi tablosuna taşındı: <see cref="SocialAccount"/>.

    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }

    public int? LogoMediaAssetId { get; set; }

    public MediaAsset? LogoMediaAsset { get; set; }
}

/// <summary>
/// FİRMA seviyesindeki sertifikalar: GlobalG.A.P., ISO 22000, İyi Tarım Uygulamaları.
///
/// ProductDocument'tan ayrıdır: o ürün bazlıdır (parti analiz raporu, spesifikasyon
/// föyü), bu ise tüm işletmeyi kapsar ve tek bir kayıttan tüm ürünlerde gösterilir.
///
/// YAYIN KURALI: sertifika public sitede ancak IsVerified = true VE ScanMediaAssetId
/// dolu ise gösterilir. Belgesi yüklenmemiş bir sertifika numarası yayınlanmaz —
/// GlobalG.A.P. numaraları alıcı tarafından herkese açık veritabanından
/// doğrulanabildiği için bu bir uyum gerekliliğidir.
/// </summary>
public class CompanyCertificate : BaseEntity
{
    public string Name { get; set; } = null!;              // "GlobalG.A.P."
    public string? Standard { get; set; }                  // "ISO 22000:2018"

    /// <summary>GGN gibi doğrulanabilir numara.</summary>
    public string? CertificateNumber { get; set; }

    public string? IssuingBody { get; set; }
    public DateOnly? ValidFrom { get; set; }
    public DateOnly? ValidUntil { get; set; }

    /// <summary>
    /// Sertifika taramasının GÖRSELİ. Yüklenmeden public sitede gösterilmez.
    ///
    /// Önceden notu "(PDF)" diyordu ama hiçbir kayıtta dolu değildi. Kasa
    /// Belgeler §2 görseli zorunlu, PDF'i ayrı ve isteğe bağlı alan olarak
    /// tanımlıyor: şerit ve ışık kutusu görsel ister; PDF'ten görsel üretmek
    /// ayrı bir işleyici (PDF render) gerektirir. Bu alan artık yalnızca
    /// MediaType.Image kabul eder; PDF <see cref="DocumentMediaAssetId"/>'de.
    /// </summary>
    public int? ScanMediaAssetId { get; set; }

    /// <summary>
    /// Belgenin indirilebilir PDF hâli — isteğe bağlı (kasa §15 "Ekle").
    /// Private depodadır; public indirme yalnızca yayındaki belge için açılır.
    /// </summary>
    public int? DocumentMediaAssetId { get; set; }

    /// <summary>Müşteri tarafından yazılı olarak beyan edildi mi.</summary>
    public bool IsVerified { get; set; }

    /// <summary>Verinin kaynağı — denetim izi.</summary>
    public string? SourceNote { get; set; }

    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;

    public MediaAsset? ScanMediaAsset { get; set; }
    public MediaAsset? DocumentMediaAsset { get; set; }
}

/// <summary>Sistem tercihleri — tekil kayıt (Id = 1). Kaynak: Ayarlar "Diller ve Bölge".</summary>
public class SystemSettings : BaseEntity
{
    public string TimeZoneId { get; set; } = "Turkey Standard Time";  // GMT+03:00 İstanbul
    public string CurrencyCode { get; set; } = "EUR";
    public string DateFormat { get; set; } = "dd.MM.yyyy";

    /// <summary>Sitenin varsayılan içerik dili — Ayarlar'daki radio seçimi.</summary>
    public int DefaultLanguageId { get; set; }

    public string? GoogleAnalyticsId { get; set; }

    /// <summary>RFQ formu için saatlik istek limiti (bot koruması).</summary>
    public int RfqRateLimitPerHour { get; set; } = 5;

    public Language DefaultLanguage { get; set; } = null!;
}

/// <summary>Çalışma saatleri. Kaynak: public iletişim sayfası "Çalışma Saatleri" kartı.</summary>
public class BusinessHours : BaseEntity
{
    public DayOfWeek DayOfWeek { get; set; }
    public TimeOnly? OpenTime { get; set; }
    public TimeOnly? CloseTime { get; set; }
    public bool IsClosed { get; set; }

    /// <summary>Ör. "(Sevk & Yükleme)" — TranslationKey ile 4 dilde.</summary>
    public string? NoteKey { get; set; }
}

/// <summary>
/// Bildirim tercihi. Kaynak: Ayarlar "Bildirimler" bölümü.
/// UserId null ise sistem geneli varsayılan.
/// </summary>
public class NotificationSetting : BaseEntity
{
    public int? UserId { get; set; }
    public NotificationType NotificationType { get; set; }
    public bool IsEnabled { get; set; } = true;

    /// <summary>Günlük özet için 08:30, haftalık rapor için pazartesi saati.</summary>
    public TimeOnly? ScheduleTime { get; set; }
    public DayOfWeek? ScheduleDayOfWeek { get; set; }

    public User? User { get; set; }
}

/// <summary>
/// Çerez rıza bandı ayarı — kasa: Cerez-Bandi.
///
/// TEK SATIR. SystemSettings'e alan eklenmedi: kasa (Site-Ayarlari §2.6) o
/// tablonun "çöp çekmecesi" hâline gelmesinden açıkça şikâyet ediyor ve modül
/// ayarlarının kendi tablosunda durmasını istiyor.
///
/// ── BURADA METİN YOK ─────────────────────────────────────────────────────
/// Bant metni, düğme yazıları ve bağlantı etiketi `cookie.*` çeviri
/// anahtarlarından gelir; dört dilde yönetilir ve onay kapısından geçer.
/// Kasa §11 dil başına ayrı satır öneriyor, bu projede karşılığı çeviri tablosu.
///
/// ── BURADA RENK YOK ──────────────────────────────────────────────────────
/// Kasa §15 "Düzelt" listesinde renklerin içerik tablosunda durması var.
/// Bu projede renk hiç alan olarak açılmadı: bant tasarım sisteminin rengini
/// kullanır, müşteri renk seçmez. Sorun doğmadan çözülmüş olur.
/// </summary>
public class CookieConsentSettings : BaseEntity
{
    /// <summary>
    /// Kapalıyken bant hiç basılmaz. DİKKAT: bant kapalıyken analitik de
    /// yüklenmez — rıza alınmadan izleme çalıştırmak bandı kapatmanın
    /// gerekçesi olamaz (kasa §4.1).
    /// </summary>
    public bool IsEnabled { get; set; } = true;

    /// <summary>
    /// Çerez politikası sayfası. Kasa §4.6: hedef elle URL yazılarak değil,
    /// sayfa kaydından SEÇİLİR. HTML-Sayfalar modülü kurulana kadar null kalır
    /// ve bant bağlantısız basılır; panel bunu uyarı olarak söyler.
    /// </summary>
    public int? PolicyPageId { get; set; }

    /// <summary>
    /// Tercihin geçerlilik süresi (ay). Kasa §4.3: makul olmalı, sonsuz değil.
    /// Süre dolunca ziyaretçiye yeniden sorulur.
    /// </summary>
    public int RetentionMonths { get; set; } = 12;

    public Page? PolicyPage { get; set; }
}

/// <summary>
/// Bakım modu — kasa: Bakim-Modu. TEK SATIR.
///
/// ── ESKİ BAYRAK KALDIRILDI ───────────────────────────────────────────────
/// `SystemSettings.MaintenanceMode` vardı, Ayarlar ekranında gösteriliyordu ve
/// HİÇBİR YER onu uygulamıyordu: panel çalışmayan bir anahtar gösteriyordu.
/// İki bayrak bırakmak aynı yalanı ikiye katlardı; o kolon silindi, tek
/// doğruluk kaynağı burası.
///
/// ── LOGO VE ARKA PLAN GÖRSELİ YOK ────────────────────────────────────────
/// Kasa §2 bunları alan olarak sayıyor ama bu sitenin logosu bir GÖRSEL DEĞİL,
/// yazı markası. Arka plan görseli ise kasa §7'nin kendi uyarısına takılıyor:
/// "arka plan görseli büyükse bakım sayfası bile yavaş açılır." Bakım sayfası
/// hiçbir dosyaya bağlı değil; bu sayede depolama erişilemezken de açılır.
/// Renk alanları da yok — kasa §15 "Atla" zaten bunu istiyor.
/// </summary>
public class MaintenanceSettings : BaseEntity
{
    public bool IsEnabled { get; set; }

    /// <summary>
    /// Kasa §4.3: "Kısa süreliğine" belirsizdir; saat vermek ziyaretçinin geri
    /// gelmesini sağlar. `Retry-After` başlığı da bu değerden üretilir.
    /// </summary>
    public DateTime? EstimatedEndUtc { get; set; }

    /// <summary>
    /// Acil durumda ulaşılacak bilgi. Firma künyesinden OKUNMAZ, burada
    /// saklanır: bakımın sebebi veritabanı arızasıysa künye de okunamaz.
    /// </summary>
    public string? ContactLine { get; set; }

    /// <summary>Kasa §15 "Al": logo gösterimini opsiyonel yapmak doğru karar.</summary>
    public bool ShowBrand { get; set; } = true;

    public ICollection<MaintenanceMessage> Messages { get; set; } = new List<MaintenanceMessage>();
}

/// <summary>
/// Bakım sayfasının dil başına metni (kasa §11).
///
/// ── ÇEVİRİ SİSTEMİNDEN GEÇMEZ ────────────────────────────────────────────
/// Projedeki diğer tüm metinler TranslationKey üzerinden gider ve bir
/// çevirmenin ONAYINI bekler. Bakım metni acil bir yüzeydir: "veritabanı
/// arızalandı, iki saat sonra dönüyoruz" cümlesinin yayına girmesi için
/// çevirmen onayı beklemek, modülün amacını yok ederdi.
///
/// Bu yüzden metin doğrudan burada durur ve panelden anında yayına girer.
/// </summary>
public class MaintenanceMessage : BaseEntity
{
    public int MaintenanceSettingsId { get; set; }
    public int LanguageId { get; set; }

    public string Title { get; set; } = null!;
    public string? Body { get; set; }

    public MaintenanceSettings MaintenanceSettings { get; set; } = null!;
    public Language Language { get; set; } = null!;
}

/// <summary>
/// Giden e-posta kuyruğu (outbox) — kasa E-Bulten §4.4, §12; Videolar dışı
/// her e-posta isteyen modülün ortak altyapısı.
///
/// ── NEDEN KUYRUK ─────────────────────────────────────────────────────────
/// Kasa §4.4: "5.000 kişilik listeye TEK İSTEKTE e-posta gönderilemez —
/// sunucu zaman aşımına uğrar, yarısı gider yarısı gitmez ve kimlere gittiği
/// bilinmez." Kasa §13 (ASP.NET) da açık: "SmtpClient ile döngüde gönderim
/// YAPMA", `IHostedService` kullan.
///
/// ── NEDEN VERİTABANINDA, BELLEKTE DEĞİL ──────────────────────────────────
/// Bellekteki kuyruk uygulama yeniden başlayınca kaybolur ve kimseye
/// gitmeyen e-postalar sessizce yok olur. Satır, gönderilene kadar diskte
/// durur ve gitmediyse panelde görünür.
///
/// ── HER ALICIYA AYRI SATIR ───────────────────────────────────────────────
/// Kasa §4.6: "Toplu gönderimde her alıcıya AYRI e-posta gider. Tüm listeyi
/// To veya Cc alanına koymak, tüm abonelerin adresini birbirine sızdırır —
/// klasik ve ağır bir veri ihlali." Bu tabloda çoklu alıcı alanı YOKTUR;
/// toplu gönderim N satır açar.
/// </summary>
public class OutboundEmail : BaseEntity
{
    public string To { get; set; } = null!;
    public string Subject { get; set; } = null!;
    public string TextBody { get; set; } = null!;
    public string? ReplyTo { get; set; }

    public EmailKind Kind { get; set; }
    public EmailStatus Status { get; set; } = EmailStatus.Pending;

    public int AttemptCount { get; set; }
    public DateTime? LastAttemptAt { get; set; }

    /// <summary>Son hatanın kısa açıklaması; panelde gösterilir.</summary>
    public string? LastError { get; set; }

    public DateTime? SentAt { get; set; }

    /// <summary>
    /// Bu andan önce denenmez — üstel geri çekilme (backoff).
    /// Sunucu kapalıyken saniyede bir denemek ne bize ne karşı tarafa fayda.
    /// </summary>
    public DateTime NotBefore { get; set; }

    /// <summary>
    /// Bu andan sonra gönderilmez, vazgeçilir.
    ///
    /// SMTP haftalar sonra yapılandırılırsa, kuyrukta bekleyen eski şifre
    /// sıfırlama e-postalarının aniden yola çıkması ZARARLIDIR: geçersiz bir
    /// geçici şifreyi taşır ve alıcıyı şaşırtır. İşlem e-postası kısa,
    /// pazarlama e-postası uzun ömürlüdür.
    /// </summary>
    public DateTime ExpiresAt { get; set; }
}

/// <summary>
/// Firmanın sosyal medya hesabı — kasa: Sosyal-Medya.
///
/// ── PLATFORM KAPALI KÜME (§4.1) ──────────────────────────────────────────
/// İkon ve marka rengi platformdan TÜRETİLİR; kayıtta ikon/renk alanı yoktur.
/// Kaynak projede her kayıtta serbest metin ikon ve iki renk giriliyordu —
/// kasa bunu "dördüncü tekrar" diye işaretliyor.
///
/// ── PLATFORM BAŞINA TEK HESAP (§4.4) ─────────────────────────────────────
/// Benzersiz indeks. İkinci bir Instagram gerekirse bu bilinçli bir istisna
/// olarak ele alınmalı; varsayılan teklik.
///
/// Dilden bağımsızdır (§11) — hesaplar her dilde aynı.
/// </summary>
public class SocialAccount : BaseEntity
{
    public SocialPlatform Platform { get; set; }
    public string Url { get; set; } = null!;
    public int SortOrder { get; set; }

    /// <summary>Kasa §3 "Düzelt": kaynak projede hesap gizlenemiyor, yalnızca silinebiliyordu.</summary>
    public bool IsActive { get; set; } = true;
}

/// <summary>
/// Sayfa türü başına başlık şeridi ayarı — kasa: Sayfa-Basliklari.
///
/// ── ANAHTAR KAPALI KÜME (§4.1) ───────────────────────────────────────────
/// <see cref="Key"/> kodun tanıdığı sayfalardan biridir (Application
/// PageHeaderKeys). Kayıtlar seed ile gelir; panelde EKLEME/SİLME YOK (§15
/// "Atla"), yalnızca düzenleme.
///
/// ── BAŞLIK METNİ BURADA YOK (§11) ────────────────────────────────────────
/// Kasa: "en uygunu arayüz metni gibi davranıp kaynak dosyasına almaktır."
/// Başlıklar zaten çeviri anahtarlarında, dört dilde (ör. videos.intro.heading).
/// Panel her kaydın başlığını hangi anahtardan aldığını gösterir.
///
/// ── VARSAYILAN = BUGÜNKÜ GÖRÜNÜM ─────────────────────────────────────────
/// Canvas zemin, koyu metin, kenarlıksız, gölgesiz, tam genişlik, kodun
/// kendi dolgusu (PaddingY = null).
/// </summary>
public class PageHeaderSetting : BaseEntity
{
    public string Key { get; set; } = null!;

    public PageHeaderBackgroundKind BackgroundKind { get; set; } = PageHeaderBackgroundKind.Color;
    public PageHeaderColor BackgroundColor { get; set; } = PageHeaderColor.Canvas;
    public int? BackgroundMediaAssetId { get; set; }

    public PageHeaderTextTone TextTone { get; set; } = PageHeaderTextTone.Dark;
    public PageHeaderBorder Border { get; set; } = PageHeaderBorder.None;
    public bool HasShadow { get; set; }
    public bool IsFullWidth { get; set; } = true;

    /// <summary>Dikey dolgu (px). Null = sayfanın kod içindeki kendi dolgusu.</summary>
    public int? PaddingY { get; set; }

    public MediaAsset? BackgroundMediaAsset { get; set; }
}
