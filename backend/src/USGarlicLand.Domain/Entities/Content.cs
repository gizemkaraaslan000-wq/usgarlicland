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

    /*
     * ── SERBEST İÇERİK SAYFALARI (kasa: HTML-Sayfalar) ────────────────────
     *
     * Bu tablo modülden ÖNCE de vardı ama hiçbir yerden yazılmıyordu: yapısal
     * (bölümlü) sayfalar için tasarlanmıştı, iki kayıt bile yoktu. İkinci bir
     * "sayfa" varlığı açmak yerine bu genişletildi — kasa §15 kaynak projede
     * tam bunu, "iki farklı adres deseni"ni, düzeltilecek madde olarak
     * gösteriyor.
     *
     * Başlık, gövde ve meta açıklama BU TABLODA DEĞİL: dört dilde
     * TranslationKey üzerinden tutulur (EntityType = "Page"). Projedeki her
     * içerik modülü böyle; metni buraya koymak ikinci bir çeviri mekanizması
     * doğururdu.
     */

    /// <summary>
    /// Arama motoru dışında tutulsun mu — kasa §2'nin "aramaMotoruDisinda"
    /// önerisi. Teşekkür/ara sayfalar için; yasal sayfalar indekslenmeli.
    /// Site haritası da bu bayrağa bakar (Sitemap §4.2).
    /// </summary>
    public bool ExcludeFromSearch { get; set; }

    /// <summary>
    /// Metnin son değiştiği an — kasa §2: "yasal metinlerde 'son güncelleme'
    /// göstermek gerekir."
    ///
    /// <see cref="BaseEntity.UpdatedAt"/> bu iş için YETMEZ: sıralamayı
    /// değiştirmek ya da sayfayı yayından kaldırmak da onu tazeler. Ziyaretçiye
    /// "gizlilik politikası 12.09'da güncellendi" derken kastedilen METNİN
    /// değişmesidir; yalnızca gövde ya da başlık değişince yazılır.
    /// </summary>
    public DateTime? ContentUpdatedAt { get; set; }

    public bool IsDeleted { get; set; }
    public DateTime? DeletedAt { get; set; }

    public MediaAsset? HeroMediaAsset { get; set; }
    public ICollection<PageSection> Sections { get; set; } = new List<PageSection>();
    public ICollection<PageSlugHistory> SlugHistory { get; set; } = new List<PageSlugHistory>();
}

/// <summary>
/// Sayfanın ESKİ adresleri — kasa: HTML-Sayfalar §4.2, §15 "Düzelt: slug
/// değişiminde yönlendirme yok".
///
/// ── NEDEN GEREKLİ ────────────────────────────────────────────────────────
/// Yasal sayfanın adresi e-postalarda, sözleşmelerde ve dış sitelerde geçer.
/// Slug değişince eski adres 404 verirse o bağlantıların hepsi kırılır.
/// Buradaki her satır kalıcı bir 301 yönlendirmesidir.
///
/// ── BENZERSİZLİK TEK HAVUZDA ─────────────────────────────────────────────
/// Eski adresler de yeni slug'larla aynı benzersizlik havuzunu paylaşır:
/// bir sayfanın bıraktığı adres başka bir sayfaya verilemez, yoksa yönlendirme
/// hangi sayfaya gideceğini bilemezdi.
/// </summary>
public class PageSlugHistory : BaseEntity
{
    public int PageId { get; set; }
    public string Slug { get; set; } = null!;

    public Page Page { get; set; } = null!;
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
/// <summary>
/// Ekip üyesi — kasa: Ekipler.
///
/// ── KİŞİSEL VERİ ─────────────────────────────────────────────────────────
/// Kasa §5: "bu modüldeki kayıtlar GERÇEK KİŞİLERE ait. Kişi ayrıldığında
/// kaydın kaldırılması operasyonel bir yükümlülüktür; SİLME TALEBİ gelirse
/// fotoğraf dosyası da dahil tamamen silinmelidir."
///
/// ── E-POSTA VE TELEFON YAYINLANMIYOR (§4.3 KARARI) ───────────────────────
/// Kasa üç seçenek sunup "notta KARAR OLARAK kaydedilmeli" diyor. SEÇİLEN:
/// HİÇ YAYINLAMA. Alanlar panelde duruyor (iç rehber), ama public sözleşme
/// onları DÖNDÜRMEZ — kasa §8 zaten bunu şart koşuyor. Gerekçe: firmanın
/// iletişim e-postası ve telefonu altbilgide zaten var; kişi başına adres
/// yayınlamak spam toplayıcılarına yem vermekten başka bir şey katmıyor.
///
/// ── POZİSYON VE BİYOGRAFİ BU TABLODA DEĞİL ───────────────────────────────
/// Kasa §11: isim, fotoğraf, sosyal bağlantı ve sıra DİLDEN BAĞIMSIZ;
/// yalnızca pozisyon (ve biyografi) dile bağlı. Bu yüzden çeviri tablosu
/// (EntityType = "TeamMember") — satır kopyası olsaydı aynı kişiyi dört kez
/// kurup fotoğrafını dört kez yüklemek gerekirdi.
/// </summary>
public class TeamMember : BaseEntity
{
    public string FullName { get; set; } = null!;
    public int? PhotoMediaAssetId { get; set; }
    public string? Email { get; set; }
    public string? PhoneNumber { get; set; }
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;

    public MediaAsset? PhotoMediaAsset { get; set; }
    public ICollection<TeamMemberSocialLink> SocialLinks { get; set; } = new List<TeamMemberSocialLink>();
}

// ═══════════════════ Vitrin içerik modülleri (kasa: SSS, Ozellikler, Sayaclar) ═══════════════════
//
// ÜÇÜNÜN ORTAK KURALI: gösterilecek METİN BU TABLOLARDA DURMAZ.
// Projenin çeviri sistemi varlık bazlı anahtarları zaten destekliyor
// (TranslationKey.EntityType + EntityId + FieldName) ve public paket yalnızca
// ONAYLANMIŞ değerleri yayınlıyor. Kasanın önerdiği `dil` kolonu + satır kopyası
// yöntemi burada KULLANILMADI: aynı projede iki ayrı çok dillilik mekanizması
// olurdu ve ikincisi onay kapısını atlardı.
//
// Bunun bedeli kasada yazılı: satır kopyasıyla bir soru yalnızca Almanca
// sorulabilirdi, bu modelde soru her dilde görünür ve yalnızca metni çevrilir.
// Kabul edildi — onay kapısını ikiye bölmek daha pahalı.

/// <summary>
/// Sık sorulan soru (kasa: SSS).
///
/// Soru ve cevap metni TranslationKey ile bağlanır:
/// EntityType = "FaqItem", FieldName = "Question" / "Answer".
///
/// CEVAP ZENGİN METİN DEĞİL, DÜZ METİNDİR. Kasa §4.3 dar bir etiket kümesiyle
/// zengin metin öneriyor, §8 ise mobil için "yapılandırılmış düz metin"i
/// seçenek olarak sunuyor. Projede ne editör ne de temizleyici var; HTML kabul
/// eden bir alan açmak, temizlenmemiş bir yol açmak olurdu. Paragraflar satır
/// sonuyla ayrılır ve ekranda korunur.
/// </summary>
public class FaqItem : BaseEntity
{
    /// <summary>Panelde ayırt etmek için kısa kod. Çeviri anahtarına girmez.</summary>
    public string Slug { get; set; } = null!;

    /// <summary>Kasa §4.2: sıralama anlamlıdır, en sık sorulan başa alınır.</summary>
    public int SortOrder { get; set; }

    /// <summary>Kasa §2: ana sayfada seçili sorular gösterilir.</summary>
    public bool ShowOnHome { get; set; }

    public bool IsPublished { get; set; }
}

/// <summary>
/// "Neden biz" maddesi (kasa: Ozellikler).
///
/// Başlık ve spot TranslationKey ile bağlanır:
/// EntityType = "SiteFeature", FieldName = "Title" / "Summary".
///
/// Kasa Bilgi-Kutuları modülünü AYRICA kurmayı §15'te "Atla" diyor: ikisi de
/// ikon + kısa metin listesi, çoğu projede biri yeter. Bu proje sepetle
/// satmadığı için o modül hiç kurulmadı, yeri bu.
/// </summary>
public class SiteFeature : BaseEntity
{
    public string Slug { get; set; } = null!;

    /// <summary>Kapalı ikon kümesinden ANAHTAR (kasa §4.2). Bilinmeyen anahtar varsayılana düşer.</summary>
    public string IconKey { get; set; } = null!;

    public int SortOrder { get; set; }
    public bool ShowOnHome { get; set; }
    public bool IsPublished { get; set; }
}

/// <summary>
/// Rakam şeridi kaydı (kasa: Sayaclar).
///
/// Etiket TranslationKey ile bağlanır: EntityType = "SiteCounter", FieldName = "Label".
/// Değer, son ek, ikon ve sıra dile bağlı DEĞİLDİR (kasa §11).
/// </summary>
public class SiteCounter : BaseEntity
{
    public string Slug { get; set; } = null!;

    /// <summary>
    /// Kasa §4.2: değer SAYIDIR, metin değil. Animasyon sıfırdan buraya sayar;
    /// "1.250" gibi biçimli bir metin 1 olarak okunurdu. Binlik ayracı sunumda
    /// ve kullanıcının diline göre konur.
    /// </summary>
    public int Value { get; set; }

    /// <summary>Kasa §4.3: "+", "%", "K" gibi son ek AYRI alandır, değere yapıştırılmaz.</summary>
    public string? Suffix { get; set; }

    public string? IconKey { get; set; }

    /// <summary>
    /// Kasa §4.4: "1998'den beri" bir sayaç değil sabit yıldır; sıfırdan 1998'e
    /// saymak anlamsız görünür. Böyle kayıtlarda animasyon kapatılır.
    /// </summary>
    public bool IsAnimated { get; set; } = true;

    public int SortOrder { get; set; }
    public bool IsPublished { get; set; }
}

// ═══════════════════ Kataloglar ve Foto Galeri (kasa: aynı adlı modüller) ═══════════════════
//
// İKİSİ DE MEDYA KİTAPLIĞINI KULLANIR, kendi yükleme yolunu kurmaz.
// Projede MediaAsset zaten imzadan tür doğrulaması, orijinal ad saklama,
// SHA-256 ile tekilleştirme ve kullanım takibi yapıyor. İkinci bir yükleme
// hattı açmak bu korumaları baştan yazmak olurdu.
//
// Bunun bir sonucu var ve kasadan sapıyor: kasa "albüm silinince diskteki
// dosyalar da silinsin" diyor (Foto-Galeri §3). Burada dosya albüme değil
// PAYLAŞILAN kitaplığa ait; aynı görsel bir üründe de kullanılıyor olabilir.
// Albüm silindiğinde bağlantı silinir, dosya kitaplıkta kalır ve oradan
// silinebilir — Medya ekranı zaten kullanımdaki dosyayı silmeyi reddediyor.

/// <summary>
/// İndirilebilir katalog, fiyat listesi veya tanıtım dosyası (kasa: Kataloglar).
///
/// Başlık TranslationKey ile bağlanır: EntityType = "Catalog", FieldName = "Title".
/// </summary>
public class Catalog : BaseEntity
{
    public string Slug { get; set; } = null!;

    /// <summary>Kapak görseli. Kasa §2: zorunlu; katalog kapağı metin listesinden çok daha tanınır.</summary>
    public int CoverMediaAssetId { get; set; }

    /// <summary>
    /// Kasa §4.1: hedef YA dosyadır YA bağlantı. İkisi birden ya da hiçbiri olamaz.
    /// Kaynak projede bu kural olmadığı için veritabanında hedefi boş kayıt oluşmuş.
    /// </summary>
    public CatalogTargetType TargetType { get; set; }

    /// <summary>TargetType = File ise zorunlu. Medya kitaplığındaki PDF.</summary>
    public int? FileMediaAssetId { get; set; }

    /// <summary>TargetType = Link ise zorunlu. Katalog başka bir platformda barındırılıyor olabilir.</summary>
    public string? LinkUrl { get; set; }

    /// <summary>
    /// Kasa §11: katalog her dilde AYRI bir PDF'tir, yani dosyanın kendisi dile bağlıdır.
    /// Kasa bunun için satır kopyası öneriyor; burada satır tek kalıyor ve dil
    /// İSTEĞE BAĞLI bir süzgeç oluyor. null = her dilde görünür (dil bağımsız katalog),
    /// dolu = yalnızca o dildeki sitede görünür. Aynı katalogun İngilizcesi ayrı bir
    /// kayıt olarak eklenir; başlıkları çeviri sisteminden gelir.
    /// </summary>
    public int? LanguageId { get; set; }

    public int SortOrder { get; set; }
    public bool IsPublished { get; set; }

    public MediaAsset CoverMediaAsset { get; set; } = null!;
    public MediaAsset? FileMediaAsset { get; set; }
    public Language? Language { get; set; }
}

/// <summary>
/// Fotoğraf albümü (kasa: Foto-Galeri).
///
/// Başlık ve meta açıklama TranslationKey ile bağlanır:
/// EntityType = "PhotoAlbum", FieldName = "Title" / "MetaDescription".
/// Fotoğrafların alt metni MediaAssetAltText'te, zaten dil bazlı.
/// </summary>
public class PhotoAlbum : BaseEntity
{
    public string Slug { get; set; } = null!;

    /// <summary>
    /// Kasa §4.5: kapak boş bırakılabilir, o zaman albümün İLK fotoğrafı kapak olur.
    /// İçerikçiyi aynı görseli iki kez seçmeye zorlamamak için null'a izin var.
    /// </summary>
    public int? CoverMediaAssetId { get; set; }

    public int SortOrder { get; set; }
    public bool ShowOnHome { get; set; }
    public bool IsPublished { get; set; }

    public MediaAsset? CoverMediaAsset { get; set; }
    public ICollection<AlbumPhoto> Photos { get; set; } = new List<AlbumPhoto>();
}

/// <summary>
/// Albümdeki bir fotoğraf: albüm ile medya kitaplığındaki görsel arasındaki bağ.
///
/// Kasa §3'teki en kritik madde bu: kaynak projede `kat_id` metin ve yabancı
/// anahtar kısıtı yok, bu yüzden 15 yetim fotoğraf oluşmuş ve galeri sayfası
/// bomboş görünüyor. Burada gerçek yabancı anahtar + cascade var; albüm
/// silindiğinde bağlar da silinir, yetim satır OLUŞAMAZ.
/// </summary>
public class AlbumPhoto : BaseEntity
{
    public int PhotoAlbumId { get; set; }
    public int MediaAssetId { get; set; }
    public int SortOrder { get; set; }

    public PhotoAlbum PhotoAlbum { get; set; } = null!;
    public MediaAsset MediaAsset { get; set; } = null!;
}

/// <summary>
/// Menü öğesi — kasa: Header-Menu, Footer-Menu.
///
/// ── İKİ MODÜL, TEK TABLO ─────────────────────────────────────────────────
/// Kasa ikisini ayrı modül olarak yazıyor ama alanların neredeyse tamamı
/// ortak; Footer-Menu §10 da "Header ile aynı istekte okunuyorsa tek sorguyla
/// alınabilir" diyor. `Location` ayırıyor.
///
/// Footer'ın "sütun"u ayrı bir alan DEĞİL: üst seviye bir öğe bir sütundur,
/// alt öğeleri o sütunun bağlantılarıdır. Kasa Footer-Menu §2 "sutunBasligi"
/// alanı öneriyordu; hiyerarşi bunu zaten veriyor ve sütun başlığı böylece
/// panelden yönetilebilir oluyor (§14).
///
/// ── ADRES SAKLANMAZ ──────────────────────────────────────────────────────
/// Header-Menu §4.2, bu modülün en kritik maddesi. Öğe hedef TİPİ + KİMLİĞİ
/// taşır; URL üretim anında hesaplanır. Böylece sayfanın slug'ı değişince
/// menü kendiliğinden güncel kalır ve hedef silinmek istendiğinde "bu sayfaya
/// menüden bağlantı var" uyarısı verilebilir.
///
/// ── BAŞLIK BU TABLODA DEĞİL ──────────────────────────────────────────────
/// Dört dilde TranslationKey üzerinden (EntityType = "MenuItem"). Kasa §11
/// kaynak projedeki satır kopyasını — her dil için ayrı menü ağacı — §15'te
/// düzeltilecek madde sayıyor. Burada ağaç TEK, başlık dört dilli.
/// </summary>
public class MenuItem : BaseEntity
{
    public MenuLocation Location { get; set; }

    /// <summary>
    /// Üst öğe. Boşsa üst seviye. Kasa §4.3 derinliği 2-3 seviyeyle
    /// sınırlıyor; burada sınır 2 ve üst öğenin kendisi üst seviye olmak
    /// zorunda — böylece döngü (§3) yapısal olarak imkânsız, ayrı bir
    /// döngü kontrolüne gerek kalmıyor.
    /// </summary>
    public int? ParentId { get; set; }

    public MenuTargetType TargetType { get; set; }

    /// <summary>TargetType = Page ise dolu.</summary>
    public int? PageId { get; set; }

    /// <summary>TargetType = Route ise dolu; MenuRoutes'taki kapalı kümeden.</summary>
    public string? RouteKey { get; set; }

    /// <summary>TargetType = External ise dolu; http/https şart.</summary>
    public string? ExternalUrl { get; set; }

    public bool OpenInNewTab { get; set; }

    /// <summary>
    /// Geniş açılır panel — kasa §4.5. Yeterli alt öğe yoksa sunum tarafı
    /// normal açılır menüye düşer; bayrak "istek", sonuç değil.
    /// </summary>
    public bool IsMegaMenu { get; set; }

    public int SortOrder { get; set; }
    public bool IsPublished { get; set; } = true;

    public MenuItem? Parent { get; set; }
    public ICollection<MenuItem> Children { get; set; } = new List<MenuItem>();
    public Page? Page { get; set; }
}

/// <summary>
/// Gömülü video — kasa: Videolar.
///
/// ── HAM GÖMME KODU SAKLANMAZ (§4.2, bu modülün en kritik maddesi) ────────
/// İçerikçi video BAĞLANTISINI yapıştırır; uygulama ayrıştırıp sağlayıcı ve
/// kimliği çıkarır, gömme kodunu kendisi üretir. Sonuçları:
///  • Yalnızca bilinen sağlayıcılar gömülebilir.
///  • Gizlilik modu ve izleme parametreleri MERKEZÎ olarak yönetilir.
///  • Panele erişen biri siteye script enjekte edemez.
///
/// ── METİN BU TABLODA DEĞİL ───────────────────────────────────────────────
/// Başlık, spot ve meta açıklama TranslationKey üzerinden dört dilde
/// (EntityType = "Video"). Projedeki her içerik modülü böyle.
///
/// ── SAYAÇ ────────────────────────────────────────────────────────────────
/// <see cref="ViewCount"/> yalnızca ayrı bir uçtan, OYNATMA olayında artar
/// (§4.4). Panelden elle değiştirilemez (§5) — bu yüzden güncelleme
/// isteğinde böyle bir alan yok.
/// </summary>
public class Video : BaseEntity
{
    public string Slug { get; set; } = null!;

    public VideoProvider Provider { get; set; }

    /// <summary>Platformdaki kimlik — ham gömme kodu DEĞİL (§2).</summary>
    public string VideoKey { get; set; } = null!;

    /// <summary>
    /// Kendi küçük resmi. Boşsa YouTube için platformdan TÜRETİLİR (§4.3);
    /// Vimeo'da türetme deterministik olmadığı için bu alan zorunludur.
    /// </summary>
    public int? ThumbnailMediaAssetId { get; set; }

    public int SortOrder { get; set; }
    public bool ShowOnHome { get; set; }
    public bool IsPublished { get; set; }

    /// <summary>
    /// Kasa §3: "video kaynak platformda silinirse kayıt geçerliliğini
    /// yitirir ama sitede durmaya devam eder." Otomatik kontrol kurulmadı;
    /// bu alan yöneticinin en son ne zaman baktığını kaydeder ve panel
    /// uzun süre bakılmamış kayıtları işaretler.
    /// </summary>
    public DateTime? LastCheckedAt { get; set; }

    /// <summary>Yalnızca oynatma olayında artar; panelden yazılamaz (§4.4, §5).</summary>
    public int ViewCount { get; set; }

    public MediaAsset? ThumbnailMediaAsset { get; set; }
}

/// <summary>
/// Bülten abonesi — kasa: E-Bulten.
///
/// ── RIZA KAYDI BU SINIFIN VARLIK SEBEBİ (§4.1) ───────────────────────────
/// Kasa: "Pazarlama e-postası göndermek için kişinin izni gerekir ve İZNİ
/// İSPATLAMAK GÖNDERENİN YÜKÜMLÜLÜĞÜDÜR. İspat şu bilgileri gerektirir:
/// HANGİ ADRES, NE ZAMAN, HANGİ FORMDAN, HANGİ METNİ ONAYLAYARAK."
///
/// Kaynak projede tabloda TEK alan vardı: e-posta. Tarih yok, onay yok,
/// kaynak yok, çıkış yolu yok. Bir şikâyette izin gösterilemezdi.
/// Aşağıdaki dört alan o dört soruyu tek tek cevaplıyor.
///
/// ── ONAY METNİ NEDEN KOPYALANIYOR ────────────────────────────────────────
/// <see cref="ConsentText"/> çeviri anahtarına referans DEĞİL, metnin
/// kendisi. Çeviri yarın değişirse, dün onay veren kişinin neyi onayladığı
/// değişmemeli; ispat ancak o günkü metinle yapılır.
/// </summary>
public class NewsletterSubscriber : BaseEntity
{
    public string Email { get; set; } = null!;

    public SubscriberStatus Status { get; set; } = SubscriberStatus.PendingConfirmation;

    /// <summary>Rıza kanıtı: NE ZAMAN.</summary>
    public DateTime SubscribedAt { get; set; }

    /// <summary>Çift onay tamamlandığı an.</summary>
    public DateTime? ConfirmedAt { get; set; }

    /// <summary>
    /// Rıza kanıtı: hangi IP. Kasa §2 "süreli saklanır" diyor; temizleme işi
    /// kurulmadı, eksik raporda.
    /// </summary>
    public string? SignupIp { get; set; }

    /// <summary>Rıza kanıtı: HANGİ FORMDAN ("public-form:/", "public-form:/sss" …).</summary>
    public string? SignupSource { get; set; }

    /// <summary>Rıza kanıtı: HANGİ METNİ onaylayarak. Bkz. sınıf notu.</summary>
    public string? ConsentText { get; set; }

    /// <summary>
    /// Çift onay bağlantısının belirteci. Onaylandıktan sonra TEMİZLENİR:
    /// kullanılmış bir belirtecin veritabanında durmasının bir faydası yok.
    /// </summary>
    public string? ConfirmToken { get; set; }

    public DateTime? ConfirmTokenExpiresAt { get; set; }

    /// <summary>
    /// Çıkış belirteci — kasa §4.3: "tek tıkla, giriş yapmadan, ek soru
    /// sormadan" ve "TAHMİN EDİLEMEZ olmalı, aksi hâlde başkası senin adına
    /// çıkış yaptırabilir".
    ///
    /// Abone kaydı boyunca SABİT kalır: her e-postanın altındaki bağlantı
    /// aynı olmalı, yoksa eski bir bültendeki çıkış bağlantısı çalışmazdı.
    /// </summary>
    public string UnsubscribeToken { get; set; } = null!;

    public DateTime? UnsubscribedAt { get; set; }

    /// <summary>
    /// Hangi dilde gönderileceği — kasa §11. Kaynak projede bu alan yoktu ve
    /// çok dilli sitede herkese aynı dilde gönderiliyordu.
    /// </summary>
    public string LanguageCode { get; set; } = "tr";
}

/// <summary>
/// Bülten gönderimi — kasa: E-Bulten §6, §4.4, §4.5.
///
/// Gönderim BU TABLODAN yapılmaz: "kuyruğa al" denince aktif abone başına
/// bir <see cref="OutboundEmail"/> satırı açılır (§4.4, §4.6). Bu kayıt
/// yalnızca neyin ne zaman kuyruğa alındığının geçmişidir.
/// </summary>
public class NewsletterCampaign : BaseEntity
{
    /// <summary>Panelde ayırt etmek için; ziyaretçi görmez.</summary>
    public string InternalName { get; set; } = null!;

    public CampaignStatus Status { get; set; } = CampaignStatus.Draft;

    public DateTime? QueuedAt { get; set; }

    /// <summary>Kuyruğa alındığında kaç alıcı için satır açıldı.</summary>
    public int RecipientCount { get; set; }

    public ICollection<NewsletterCampaignText> Texts { get; set; } = new List<NewsletterCampaignText>();
}

/// <summary>
/// Bültenin dil başına metni — kasa §11: "Bülten içeriği DİL BAŞINA
/// hazırlanır." Abonenin dili yoksa varsayılan dile düşülür.
/// </summary>
public class NewsletterCampaignText : BaseEntity
{
    public int NewsletterCampaignId { get; set; }
    public int LanguageId { get; set; }

    public string Subject { get; set; } = null!;

    /// <summary>
    /// Düz metin gövde. HTML YOK: e-posta HTML'i ayrı bir uzmanlık alanı
    /// (istemci uyumu, karanlık mod, resim engelleme) ve bu projede gönderilen
    /// her şey düz metinle yeterli. Ayrıca kullanıcı girdisini HTML'e gömme
    /// riski hiç doğmuyor.
    /// </summary>
    public string Body { get; set; } = null!;

    public NewsletterCampaign Campaign { get; set; } = null!;
    public Language Language { get; set; } = null!;
}

/// <summary>
/// Ekip üyesinin sosyal medya bağlantısı — kasa: Ekipler §2, §3.
///
/// ── GERÇEK YABANCI ANAHTAR ───────────────────────────────────────────────
/// Kasa §3, §15 "Düzelt": kaynak projede `ekip_sosyal.ekip_id` bir `varchar`
/// ve yabancı anahtar YOK; Foto Galeri modülünde aynı hata yüzünden 15 yetim
/// kayıt oluşmuş. Burada gerçek FK + cascade: kişi silinince bağlantıları da
/// gider, yetim satır YAPISAL OLARAK imkânsız.
/// </summary>
public class TeamMemberSocialLink : BaseEntity
{
    public int TeamMemberId { get; set; }
    public SocialPlatform Platform { get; set; }
    public string Url { get; set; } = null!;
    public int SortOrder { get; set; }

    public TeamMember TeamMember { get; set; } = null!;
}

// ═══════════════════ Pazarlama şeritleri (kasa: Markalar, Yorumlar, Tetikleyiciler) ═══════════════════

/// <summary>
/// Referans / iş ortağı logosu — kasa: Markalar.
///
/// ── AD ÇEVRİLMEZ ─────────────────────────────────────────────────────────
/// Firma adı özel isimdir ve logonun alt metni olarak kullanılır; dile göre
/// değişmez. Bu yüzden ne dil kolonu ne çeviri anahtarı var.
///
/// Logo ZORUNLU ve yalnızca görsel: logosuz bir marka şeridinde gösterilecek
/// bir şey yoktur.
/// </summary>
public class Brand : BaseEntity
{
    public string Name { get; set; } = null!;
    public int LogoMediaAssetId { get; set; }

    /// <summary>İsteğe bağlı; yalnızca mutlak http(s) adres.</summary>
    public string? Url { get; set; }

    public int SortOrder { get; set; }
    public bool IsPublished { get; set; } = true;

    public MediaAsset LogoMediaAsset { get; set; } = null!;
}

/// <summary>
/// Müşteri görüşü — kasa: Yorumlar. YALNIZCA PANELDEN girilir; ziyaretçi
/// gönderemez (form yok, public yazma ucu yok).
///
/// Metinler TranslationKey'de (EntityType = "Testimonial"):
/// FieldName = "Content" (zorunlu, düz metin, ≤500) / "AuthorTitle".
///
/// ── YILDIZ PUANI YOK (MODÜL KARARI) ──────────────────────────────────────
/// Kasa: puan modül genelinde "ya hepsinde ya hiçbirinde" olmalı — bir kısmı
/// yıldızlı bir kısmı yıldızsız bir liste güvensiz görünür. B2B alıcı
/// görüşlerinde yıldız anlamsız olduğundan HİÇBİRİNDE seçildi; alan bilerek
/// yok, eklenmemeli.
/// </summary>
public class Testimonial : BaseEntity
{
    public string AuthorName { get; set; } = null!;
    public int? PortraitMediaAssetId { get; set; }
    public DateOnly? ReceivedOn { get; set; }

    /// <summary>Nereden geldi (e-posta, fuar, Google…). Yalnız panel; public'te DÖNMEZ.</summary>
    public string? Source { get; set; }

    public int SortOrder { get; set; }
    public bool IsPublished { get; set; } = true;

    public MediaAsset? PortraitMediaAsset { get; set; }
}

/// <summary>
/// Duyuru / çağrı şeridi — kasa: Tetikleyiciler.
///
/// Metinler TranslationKey'de (EntityType = "CallToAction"):
/// FieldName = "Text" (zorunlu, ≤200) / "ButtonText" (≤50).
///
/// ── RENK ALANI YOK ───────────────────────────────────────────────────────
/// Kasa renkleri ayarlara bırakıyor; burada şerit sabit tasarım jetonlarıyla
/// çiziliyor, yani doğrulanacak/enjekte edilecek bir renk değeri hiç yok.
/// </summary>
public class CallToAction : BaseEntity
{
    public CallToActionPosition Position { get; set; }

    /// <summary>Göreli "/yol" ya da mutlak http(s). Düğme metniyle birlikte ya var ya yok.</summary>
    public string? ButtonUrl { get; set; }

    public bool IsDismissible { get; set; }

    /// <summary>UTC. Boşsa hemen; <see cref="EndsAt"/> boşsa süresiz.</summary>
    public DateTime? StartsAt { get; set; }
    public DateTime? EndsAt { get; set; }

    public bool IsPublished { get; set; }
}
