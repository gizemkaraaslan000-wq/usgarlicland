/**
 * Public site için API istemcisi.
 *
 * NEDEN `lib/api.ts` DEĞİL:
 * `apiGet` httpOnly çerezden jeton okur ve jeton YOKSA 401 döner. Public site
 * ANONİMDİR — ziyaretçide çerez yoktur. Aynı yardımcıyı paylaşmak, panelin
 * kimlik mantığını müşteriye açık sayfalara sızdırırdı. Buradaki istemci
 * kimlik ŞART KOŞMAZ: çerez yoksa istek tamamen anonim gider.
 *
 * Tek istisna `maintenanceBypassHeader` (bkz. aşağısı): çerez VARSA jeton
 * eklenir, yalnızca bakım kapısından geçebilmek için. Uçlar değişmedi, hepsi
 * hâlâ herkese açık veri döndürüyor.
 *
 * HATA STRATEJİSİ: fırlatmaz, `null` döner.
 * Backend ayaktayken bile boş dönebilir (ürünlerin hepsi Draft, firma kaydı yok).
 * Alıcıya açık bir sitede tek bir uç yüzünden 500 ekranı göstermek kabul edilemez;
 * çağıran sayfa `null` durumunda o bölümü ya gizler ya da dürüst bir metin yazar.
 * Sahte veri ÜRETİLMEZ.
 */

import { ACCESS_TOKEN_COOKIE, API_BASE_URL } from "./auth";
import type { LocaleCode } from "./locale";

// ─────────────────────────── API sözleşmesi ───────────────────────────
// Kaynak: USGarlicLand.Application/PublicCatalog/Dtos/PublicCatalogDtos.cs
// Enum'lar API'de İSİM olarak serileşir (JsonStringEnumConverter).

export type PackagingFormat = "WithStalk" | "Stemless" | "Peeled" | "Powder";
export type SizeGrade = "Large" | "Medium" | "Small" | "NotApplicable";

/** Adın kaynağı. "none" ise istemci yapısal alanlardan kendi etiketini kurar. */
export type NameSource = "translation" | "fallback" | "none";

export interface PublicProductListItem {
  slug: string;
  sku: string;
  categorySlug: string;
  packagingFormat: PackagingFormat;
  sizeGrade: SizeGrade;
  bulbsPerPack: number | null;
  netWeightMinG: number | null;
  netWeightMaxG: number | null;
  originText: string;
  name: string | null;
  nameSource: NameSource;
  coverImageUrl: string | null;
  /** Kısa özet; onaylı çeviri yoksa null. */
  summary: string | null;
}

export interface PublicVarietalSpec {
  bulbDiameterMinMm: number | null;
  bulbDiameterMaxMm: number | null;
  bulbWeightMinG: number | null;
  bulbWeightMaxG: number | null;
  clovesPerBulbMin: number | null;
  clovesPerBulbMax: number | null;
  protectiveScalesMin: number | null;
  protectiveScalesMax: number | null;
  avgCloveWeightMinG: number | null;
  avgCloveWeightMaxG: number | null;
  shelfLifeMinMonths: number | null;
  shelfLifeMaxMonths: number | null;
  bulbScaleColor: string | null;
  cloveScaleColor: string | null;
  fleshColor: string | null;
  anthocyaninLevel: string | null;
  aromaProfile: string | null;
  dryMatterLevel: string | null;
  transportResistance: string | null;
}

/**
 * Lojistik. `isAvailable === false` ise TÜM sayısal alanlar null'dır — backend
 * dokuz zorunlu alan tamamlanmadan yarım tablo döndürmez. İstemci de yarım
 * tablo ÇİZMEZ.
 */
export interface PublicLogistics {
  isAvailable: boolean;
  cartonLengthCm: number | null;
  cartonWidthCm: number | null;
  cartonHeightCm: number | null;
  unitsPerCarton: number | null;
  cartonsPerPallet: number | null;
  palletType: string | null;
  palletsPer20ft: number | null;
  palletsPer40ftHq: number | null;
  moqValue: number | null;
  moqUnit: string | null;
  leadTimeMinDays: number | null;
  leadTimeMaxDays: number | null;
  storageTempMinC: number | null;
  storageTempMaxC: number | null;
  requiresReefer: boolean;
  incoterms: string[];
}

/** Yalnızca IsVerified = true olan iddialar buraya düşer. Liste boşsa bölüm çizilmez. */
export interface PublicClaim {
  claimType: string;
  label: string;
  minValue: number | null;
  maxValue: number | null;
  unit: string | null;
  comparisonMinValue: number | null;
  comparisonMaxValue: number | null;
  comparisonLabel: string | null;
}

export interface PublicDocument {
  documentType: string;
  languageCode: string | null;
  fileName: string;
  fileSizeBytes: number;
  pageCount: number | null;
  /** Depo yolu değil, `/api/public/documents/{id}` biçiminde yetkili indirme ucu. */
  downloadUrl: string;
}

export interface PublicHsCode {
  code: string;
  codeSystem: string;
  countryIso: string | null;
  regionCode: string | null;
}

export interface PublicGeographicalIndication {
  productName: string;
  indicationType: string;
  fileNumber: string;
  /** DateOnly — "2009-05-28". */
  applicationDate: string;
  registrationNumber: string;
  registrationDate: string;
  productGroup: string;
  province: string;
  applicant: string;
}

export interface PublicProductDetail {
  slug: string;
  sku: string;
  categorySlug: string;
  packagingFormat: PackagingFormat;
  sizeGrade: SizeGrade;
  bulbsPerPack: number | null;
  netWeightMinG: number | null;
  netWeightMaxG: number | null;
  originText: string;
  harvestSeason: string | null;
  name: string | null;
  nameSource: NameSource;
  imageUrls: string[];
  varietalSpecification: PublicVarietalSpec;
  logistics: PublicLogistics;
  claims: PublicClaim[];
  hsCodes: PublicHsCode[];
  documents: PublicDocument[];
  geographicalIndication: PublicGeographicalIndication | null;
  summary: string | null;
  /** Düz metin; paragraflar boş satırla ayrılır. Boşsa bölüm çizilmez. */
  description: string | null;
  metaDescription: string | null;
}

export interface PublicProcessStep {
  stepNumber: number;
  slug: string;
  iconName: string | null;
}

export interface PublicCompany {
  displayName: string;
  addressLine: string | null;
  district: string | null;
  city: string | null;
  email: string | null;
  phone1: string | null;
  phone2: string | null;
  /* Instagram buradan çıktı — `getPublicSocial()` (kasa Sosyal-Medya). */
  latitude: number | null;
  longitude: number | null;
  geographicalIndication: PublicGeographicalIndication | null;
  /* Sertifikalar bu sözleşmeden çıktı — `getPublicCertificates()`. */
  processSteps: PublicProcessStep[];
  /** Dile bağlı, yalnızca onaylı (kasa Site-Ayarlari §11). */
  slogan: string | null;
  /** Sayfanın kendi açıklaması yoksa kullanılır (kasa Site-Ayarlari §9). */
  metaDescription: string | null;
}

// ─────────────────────────── İstemci ───────────────────────────

/**
 * Oturumu olan ziyaretçi için `Authorization` başlığı, başka HİÇBİR ŞEY.
 *
 * ── NEDEN VAR ────────────────────────────────────────────────────────────
 * Kasa Bakim-Modu §4.4: yönetici bakım sırasında siteyi görebilmeli. Next
 * vekili onu public sayfalara alıyor; ama sayfanın veri çağrıları anonim
 * gittiği için backend'in bakım kapısından 503 alıyordu — yönetici sitenin
 * kabuğunu görüyor, içeriğini görmüyordu (ölçüldü: 90 KB yerine 46 KB).
 *
 * ── KİMLİK SIZDIRMAZ ─────────────────────────────────────────────────────
 * Çerez yoksa başlık HİÇ EKLENMEZ: ziyaretçinin isteği eskisi gibi tamamen
 * anonimdir. Uçlar da değişmedi — hepsi hâlâ [AllowAnonymous] ve herkese açık
 * veri döndürüyor. Başlığın tek etkisi bakım kapısından geçmek.
 *
 * ── RENDER MALİYETİ YOK ──────────────────────────────────────────────────
 * `cookies()` sayfayı dinamik render'a zorlar; bu istemcinin başındaki not
 * tam da bundan kaçınmak için yazılmıştı. Ama aşağıdaki her çağrı zaten
 * `cache: "no-store"`, yani public sayfalar hâlihazırda dinamik. Fazladan
 * maliyet yok.
 */
async function maintenanceBypassHeader(): Promise<Record<string, string>> {
  try {
    const { cookies } = await import("next/headers");
    const token = (await cookies()).get(ACCESS_TOKEN_COOKIE)?.value;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    // İstek kapsamı dışında (yapı zamanı) `cookies()` fırlatır. Oturum da
    // yoktur; anonim devam edilir.
    return {};
  }
}

/**
 * Anonim GET. Hata, 404 ve ağ kopması ayrımı yapmaz — hepsi `null`.
 * Çağıran taraf zaten "veri var mı" sorusunu soruyor; ayrıntılı hata sunucu
 * günlüğüne yazılır, alıcının ekranına değil.
 */
async function publicGet<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      headers: {
        Accept: "application/json",
        ...(await maintenanceBypassHeader()),
      },
      // Katalog ve firma bilgisi panelden anlık değiştirilebiliyor; alıcı bayat
      // fiyat/spesifikasyon görmemeli.
      cache: "no-store",
    });

    if (!response.ok) {
      console.warn(`[public-api] ${API_BASE_URL}${path} → HTTP ${response.status}`);
      return null;
    }

    return (await response.json()) as T;
  } catch (error) {
    /*
     * TAM ADRES yazilir, yalnizca yol DEGIL.
     *
     * Onceden gunluge sadece "[public-api] /api/public/company → fetch failed"
     * dusuyordu; bu mesaj HANGI adrese gidildigini soylemedigi icin, backend
     * baska bir portta acikken (launchSettings 5105 / .env 5199) sorunun
     * kaynagi gorunmuyordu. Adres yazilinca yanlis port ilk bakista belli olur.
     */
    const reason = error instanceof Error ? error.message : "bilinmeyen hata";
    const ipucu =
      reason === "fetch failed"
        ? " — backend bu adreste calisiyor mu? (API_BASE_URL)"
        : "";
    console.warn(`[public-api] ${API_BASE_URL}${path} → ${reason}${ipucu}`);
    return null;
  }
}

/** Yayınlanmış ürünler. Hepsi Draft ise BOŞ DİZİ döner — bu bir hata değildir. */
export function getPublicProducts(lang: LocaleCode): Promise<PublicProductListItem[] | null> {
  return publicGet<PublicProductListItem[]>(
    `/api/public/products?lang=${encodeURIComponent(lang)}`,
  );
}

/** Ürün detayı. Slug yoksa veya ürün Draft ise API 404 döner → `null`. */
export function getPublicProduct(
  slug: string,
  lang: LocaleCode,
): Promise<PublicProductDetail | null> {
  return publicGet<PublicProductDetail>(
    `/api/public/products/${encodeURIComponent(slug)}?lang=${encodeURIComponent(lang)}`,
  );
}

/** Firma bilgisi, coğrafi işaret kaydı, yayınlanabilir sertifikalar, üretim adımları. */
export function getPublicCompany(lang: string = "tr"): Promise<PublicCompany | null> {
  return publicGet<PublicCompany>(`/api/public/company?lang=${encodeURIComponent(lang)}`);
}

/**
 * TARAYICININ backend'e ulaştığı kök.
 *
 * `API_BASE_URL` sunucudan sunucuya çağrılar içindir ve dağıtımda backend'in
 * İÇ AĞ adresi olabilir (örn. http://api:8080); tarayıcı oraya erişemez.
 * Görsel ve belge bağlantıları tarayıcıda açıldığı için bu kökü kullanır.
 * Değişken adı ürün detay sayfasındaki indirme kökü ile aynıdır.
 */
const BROWSER_ORIGIN = process.env.NEXT_PUBLIC_API_BASE_URL ?? API_BASE_URL;

/**
 * Backend'in döndürdüğü GÖRELİ varlık yolunu tarayıcıda açılabilir hâle getirir.
 *
 * NEDEN GEREKLİ: `LocalFileStorageService.GetPublicUrl` göreli bir yol döner
 * ("/uploads/public/2026/09/xyz.jpg"). Bu değer `<img src>` içine olduğu gibi
 * konursa tarayıcı onu NEXT sunucusunun kökenine göre çözer ve dosyayı orada
 * arar — ölçüldü: 3000'de 404, 5199'da 200. Yani müşteri panelden ilk ürün
 * görselini yüklediği anda katalogdaki bütün görseller kırılırdı.
 *
 * Mutlak adres gelirse (ileride S3/CDN'e geçilirse) olduğu gibi bırakılır.
 */
export function assetUrl(path: string): string {
  const lower = path.toLowerCase();
  if (lower.startsWith("http://") || lower.startsWith("https://")) return path;
  return `${BROWSER_ORIGIN}${path.startsWith("/") ? "" : "/"}${path}`;
}

/** Public belge indirme adresi. Bkz. `assetUrl` — aynı gerekçe. */
export function documentHref(downloadUrl: string): string {
  return assetUrl(downloadUrl);
}

// ─────────────────────────── Teklif formu (RFQ) ───────────────────────────
// Kaynak: PublicCatalogController.GetQuoteFormOptions + CreateQuoteRequestRequest

export interface PublicCountryOption {
  id: number;
  isoAlpha2: string;
  nameTr: string;
  nameEn: string;
  phoneCode: string | null;
}

export interface PublicIncotermOption {
  id: number;
  code: string;
  descriptionTr: string | null;
  descriptionEn: string | null;
}

export interface PublicProductOption {
  id: number;
  slug: string;
  sku: string;
  packagingFormat: PackagingFormat;
  sizeGrade: SizeGrade;
  bulbsPerPack: number | null;
  netWeightMinG: number | null;
  netWeightMaxG: number | null;
  name: string | null;
  nameSource: NameSource;
}

export interface PublicQuoteFormOptions {
  countries: PublicCountryOption[];
  incoterms: PublicIncotermOption[];
  products: PublicProductOption[];
}

/** Enum'lar API'de isimle serileşir; sıraları Domain/Enums/Enums.cs ile birebir. */
export type VolumeUnit = "Kg" | "MetricTon" | "Fcl20Reefer" | "Fcl40Reefer";
export type RequestFrequency = "Spot" | "Monthly" | "Quarterly" | "Annual";
export type ShipmentWindow =
  | "Immediate"
  | "Within15Days"
  | "Within30Days"
  | "NextHarvest";

/** POST /api/quoterequests gövdesi. Sunucunun ürettiği alanlar burada YOKTUR. */
export interface CreateQuoteRequestBody {
  companyLegalName: string;
  contactPerson: string;
  corporateEmail: string;
  phoneCountryCode?: string | null;
  phoneNumber?: string | null;
  countryId: number;
  dischargePortText?: string | null;
  vatOrRegistrationNo?: string | null;
  website?: string | null;
  volumeAmount: number;
  volumeUnit: VolumeUnit;
  frequency: RequestFrequency;
  incotermId?: number | null;
  shipmentWindow: ShipmentWindow;
  specialRequirements?: string | null;
  requestsCatalogue: boolean;
  requestsSamples: boolean;
  consentGiven: boolean;
  productIds: number[];
  /**
   * Formun gönderildiği dil. Sunucu tanımıyorsa kaydı DÜŞÜRMEZ, alanı boş
   * bırakır — panelde "bilinmiyor" görünür. Önceden hiç gönderilmiyordu ve
   * hangi pazarın hangi dilde yazdığı bilgisi kayboluyordu.
   */
  languageCode?: string;
  /** Tuzak alan — insan boş bırakır; doluysa sunucu kayıt açmaz (kasa §4.1). */
  nickname?: string;
}

/** 201 yanıtı — MAKBUZ. Panel alanları (iç not, atanan kişi) bilinçli olarak yok. */
export interface QuoteRequestReceipt {
  referenceNo: string;
  receivedAt: string;
  productCount: number;
}

/** Formun açılış verisi. Ülke/Incoterm listesi olmadan form kurulamaz. */
export function getQuoteFormOptions(
  lang: LocaleCode,
): Promise<PublicQuoteFormOptions | null> {
  return publicGet<PublicQuoteFormOptions>(
    `/api/public/quote-form-options?lang=${encodeURIComponent(lang)}`,
  );
}

/* ── Vitrin içerik modülleri ──────────────────────────────────────────── */

export interface PublicFaqItem {
  slug: string;
  question: string;
  answer: string;
}

export interface PublicSiteFeature {
  slug: string;
  iconKey: string;
  title: string;
  summary: string | null;
}

export interface PublicSiteCounter {
  slug: string;
  label: string;
  value: number;
  suffix: string | null;
  iconKey: string | null;
  isAnimated: boolean;
}

/**
 * Sık sorulan sorular. `onlyHome` ana sayfa şeridi için seçilmişleri verir.
 * Uç yalnızca ONAYLI çeviriyle çözülebilen kayıtları döndürür; çözülemeyen
 * satır hiç gelmez, bu yüzden burada ayrıca ayıklama yapılmaz.
 */
export function getPublicFaq(
  lang: LocaleCode,
  onlyHome = false,
): Promise<PublicFaqItem[] | null> {
  return publicGet<PublicFaqItem[]>(
    `/api/public/faq?lang=${lang}${onlyHome ? "&onlyHome=true" : ""}`,
  );
}

export function getPublicFeatures(
  lang: LocaleCode,
  onlyHome = false,
): Promise<PublicSiteFeature[] | null> {
  return publicGet<PublicSiteFeature[]>(
    `/api/public/features?lang=${lang}${onlyHome ? "&onlyHome=true" : ""}`,
  );
}

export function getPublicCounters(lang: LocaleCode): Promise<PublicSiteCounter[] | null> {
  return publicGet<PublicSiteCounter[]>(`/api/public/counters?lang=${lang}`);
}

export interface PublicCatalogItem {
  slug: string;
  title: string;
  coverUrl: string;
  targetType: "File" | "Link";
  /** Dosya hedefinde uygulama ucu, bağlantı hedefinde dış adres. */
  targetUrl: string;
  fileSizeBytes: number | null;
  pageCount: number | null;
}

export interface PublicAlbumSummary {
  slug: string;
  title: string;
  coverUrl: string;
  photoCount: number;
}

export interface PublicAlbumPhoto {
  /** Büyük boyut — ışık kutusu. */
  url: string;
  altText: string | null;
  /** Küçük boyut — ızgara (önizleme yoksa url ile aynı). */
  thumbUrl: string;
}

export interface PublicAlbumDetail {
  slug: string;
  title: string;
  metaDescription: string | null;
  coverUrl: string;
  photos: PublicAlbumPhoto[];
}

export function getPublicCatalogs(lang: LocaleCode): Promise<PublicCatalogItem[] | null> {
  return publicGet<PublicCatalogItem[]>(`/api/public/catalogs?lang=${encodeURIComponent(lang)}`);
}

export function getPublicAlbums(
  lang: LocaleCode,
  onlyHome = false,
): Promise<PublicAlbumSummary[] | null> {
  return publicGet<PublicAlbumSummary[]>(
    `/api/public/albums?lang=${encodeURIComponent(lang)}${onlyHome ? "&onlyHome=true" : ""}`,
  );
}

export function getPublicAlbum(
  slug: string,
  lang: LocaleCode,
): Promise<PublicAlbumDetail | null> {
  return publicGet<PublicAlbumDetail>(
    `/api/public/albums/${encodeURIComponent(slug)}?lang=${encodeURIComponent(lang)}`,
  );
}

export interface PublicCookieConsent {
  isEnabled: boolean;
  policyPageSlug: string | null;
  retentionMonths: number;
}

/**
 * Çerez bandı ayarı. Uç yanıt vermezse `null` döner ve çağıran taraf
 * GÜVENLİ varsayıma düşer: bant açık, izleme kapalı.
 */
export function getPublicCookieConsent(): Promise<PublicCookieConsent | null> {
  return publicGet<PublicCookieConsent>("/api/public/cookie-consent");
}

/* ── Serbest içerik sayfaları (kasa: HTML-Sayfalar) ───────────────────── */

export interface PublicPage {
  slug: string;
  title: string;
  /** SUNUCUDA TEMİZLENMİŞ HTML — bkz. PageHtmlSanitizer. */
  body: string;
  metaDescription: string | null;
  excludeFromSearch: boolean;
  contentUpdatedAt: string | null;
  /** Dekoratif şerit görseli; CSS arka planı olarak basılır (kasa §9). */
  heroImageUrl: string | null;
}

export interface PublicPageSummary {
  slug: string;
  title: string;
}

/**
 * Sayfa getirme sonucu.
 *
 * `publicGet` her hatayı `null`'a indirger; burada bu YETMEZ, çünkü "sayfa
 * yok" ile "sayfa taşındı" ayrı davranışlar gerektiriyor (kasa §4.2: eski
 * adres yeni adrese YÖNLENMELİ, 404 vermemeli).
 */
export type PageResult =
  | { kind: "page"; page: PublicPage }
  | { kind: "moved"; slug: string }
  | { kind: "missing" };

export async function getPublicPage(slug: string, lang: LocaleCode): Promise<PageResult> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/public/pages/${encodeURIComponent(slug)}?lang=${lang}`,
      {
        headers: { Accept: "application/json", ...(await maintenanceBypassHeader()) },
        cache: "no-store",
      },
    );

    if (response.status === 301) {
      const moved = (await response.json()) as { movedTo?: string };
      return moved.movedTo ? { kind: "moved", slug: moved.movedTo } : { kind: "missing" };
    }

    if (!response.ok) return { kind: "missing" };

    return { kind: "page", page: (await response.json()) as PublicPage };
  } catch (error) {
    /*
     * Ağ hatası "sayfa yok" DEĞİLDİR ama ziyaretçiye gösterilebilecek başka
     * bir şey de yok. Günlüğe adresle birlikte yazılır ki backend kapalıyken
     * 404 sanılmasın.
     */
    const reason = error instanceof Error ? error.message : "bilinmeyen hata";
    console.warn(`[public-api] /api/public/pages/${slug} → ${reason}`);
    return { kind: "missing" };
  }
}

/** Yayındaki sayfaların listesi — menü kurmak için (kasa §8). */
export function getPublicPages(lang: LocaleCode): Promise<PublicPageSummary[] | null> {
  return publicGet<PublicPageSummary[]>(`/api/public/pages?lang=${lang}`);
}

/* ── Menüler (kasa: Header-Menu, Footer-Menu) ────────────────────────────── */

export interface PublicMenuItem {
  title: string;
  /** Başlık öğesi (footer sütun başlığı) ise null. */
  url: string | null;
  openInNewTab: boolean;
  isMegaMenu: boolean;
  children: PublicMenuItem[];
}

export interface PublicMenus {
  header: PublicMenuItem[];
  footer: PublicMenuItem[];
}

/**
 * İki menü TEK ÇAĞRIDA — kasa Footer-Menu §10. Sitenin her sayfası ikisini de
 * çiziyor; iki ayrı istek her sayfaya bir gidiş-dönüş daha eklerdi.
 *
 * Uç yanıt vermezse `null`: çağıran taraf koddaki yedek navigasyona düşer.
 * Menüsüz bir site gezilemez, bu yüzden burada "boş" kabul edilemez.
 */
export function getPublicMenus(lang: LocaleCode): Promise<PublicMenus | null> {
  return publicGet<PublicMenus>(`/api/public/menus?lang=${lang}`);
}

/* ── Videolar (kasa: Videolar) ───────────────────────────────────────────── */

export type VideoProvider = "YouTube" | "Vimeo";

/**
 * Kasa §8: HAM HTML DÖNMEZ — sağlayıcı + kimlik döner, oynatıcıyı istemci
 * kurar. Gömme adresi `lib/videoEmbed.ts` içinde üretiliyor.
 */
export interface PublicVideo {
  slug: string;
  title: string;
  summary: string | null;
  provider: VideoProvider;
  videoKey: string;
  thumbnailUrl: string;
  /** Oynatıcı yüklenmeden önce gösterilen "platformda aç" adresi (§4.5). */
  watchUrl: string;
  sortOrder: number;
}

export interface PublicVideoDetail extends Omit<PublicVideo, "sortOrder"> {
  metaDescription: string | null;
  viewCount: number;
  others: PublicVideo[];
}

export function getPublicVideos(
  lang: LocaleCode,
  onlyHome = false,
): Promise<PublicVideo[] | null> {
  return publicGet<PublicVideo[]>(`/api/public/videos?lang=${lang}&onlyHome=${onlyHome}`);
}

export function getPublicVideo(
  slug: string,
  lang: LocaleCode,
): Promise<PublicVideoDetail | null> {
  return publicGet<PublicVideoDetail>(
    `/api/public/videos/${encodeURIComponent(slug)}?lang=${lang}`,
  );
}

/* ── Bülten (kasa: E-Bulten) ─────────────────────────────────────────────── */

/**
 * Abonelik formu gösterilebilir mi.
 *
 * Çift onay (§4.1) doğrulama e-postası göndermeyi gerektiriyor; SMTP yoksa
 * form ziyaretçiye tutulamayacak bir söz verirdi. Uç yanıt vermezse
 * `false` varsayılır — görünmeyen bir form, çalışmayan bir formdan iyi.
 */
export async function getNewsletterAvailability(): Promise<boolean> {
  const result = await publicGet<{ isAvailable: boolean }>("/api/public/newsletter/status");
  return result?.isAvailable ?? false;
}

/* ── Ekip (kasa: Ekipler) ────────────────────────────────────────────────── */

export type PublicSocialPlatform =
  | "LinkedIn"
  | "Instagram"
  | "X"
  | "Facebook"
  | "YouTube";

export interface PublicTeamSocial {
  platform: PublicSocialPlatform;
  url: string;
}

/**
 * Kasa §8: bu sözleşmede E-POSTA VE TELEFON YOKTUR. Kişi başına iletişim
 * bilgisi yayınlamak spam toplayıcılarına doğrudan yem olur; firmanın
 * iletişim bilgisi zaten altbilgide duruyor. Backend DTO'sunda da o alanlar
 * bulunmuyor, yani yanlışlıkla sızmalarının bir yolu yok.
 */
export interface PublicTeamMember {
  fullName: string;
  jobTitle: string;
  biography: string | null;
  photoUrl: string | null;
  social: PublicTeamSocial[];
}

export function getPublicTeam(lang: LocaleCode): Promise<PublicTeamMember[] | null> {
  return publicGet<PublicTeamMember[]>(`/api/public/team?lang=${lang}`);
}

/* ── Belgeler (kasa: Belgeler) ───────────────────────────────────────────── */

/**
 * Yayın kuralı backend'de: aktif + müşteri tarafından yazılı beyan edilmiş +
 * taraması yüklenmiş. Kasa §8: küçük VE büyük adres birlikte döner; dil
 * parametresi yoktur. Adresler GÖRELİDİR — `assetUrl` ile çözülmeli.
 */
export interface PublicCertificate {
  id: number;
  name: string;
  standard: string | null;
  certificateNumber: string | null;
  issuingBody: string | null;
  validUntil: string | null;
  thumbnailUrl: string;
  fullUrl: string;
  fullWidth: number | null;
  fullHeight: number | null;
  documentUrl: string | null;
  sortOrder: number;
}

export function getPublicCertificates(): Promise<PublicCertificate[] | null> {
  return publicGet<PublicCertificate[]>("/api/public/certificates");
}

/* ── Sosyal medya (kasa: Sosyal-Medya) ───────────────────────────────────── */

/** Kasa §8: renk ve ikon DÖNMEZ; platform anahtarı yeterli. */
export interface PublicSocialAccount {
  platform: PublicSocialPlatform;
  url: string;
  sortOrder: number;
}

export function getPublicSocial(): Promise<PublicSocialAccount[] | null> {
  return publicGet<PublicSocialAccount[]>("/api/public/social");
}

/* ── Sayfa başlık şeritleri (kasa: Sayfa-Basliklari) ─────────────────────── */

export type PageHeaderKey =
  | "products"
  | "taskopru"
  | "about"
  | "quality"
  | "certificates"
  | "faq"
  | "catalogs"
  | "gallery"
  | "videos"
  | "contact"
  | "quote";

export type PageHeaderColor = "Canvas" | "Card" | "Subtle" | "SageDeep";

/** Renk DEĞERİ değil palet jetonu (kasa §4.3) — sınıfa `PageHeaderStrip` çevirir. */
export interface PublicPageHeader {
  key: PageHeaderKey;
  backgroundKind: "Color" | "Image";
  backgroundColor: PageHeaderColor;
  backgroundUrl: string | null;
  textTone: "Dark" | "Light";
  border: "None" | "Line" | "Gold";
  hasShadow: boolean;
  isFullWidth: boolean;
  paddingY: number | null;
}

export function getPublicPageHeaders(): Promise<PublicPageHeader[] | null> {
  return publicGet<PublicPageHeader[]>("/api/public/page-headers");
}

/* ── Pazarlama şeritleri (kasa: Markalar, Yorumlar, Tetikleyiciler) ──────── */

/** Dil parametresi yok: firma adı çevrilmez. `logoUrl` GÖRELİ — `assetUrl` ile çözülür. */
export interface PublicBrand {
  name: string;
  logoUrl: string;
  url: string | null;
}

export function getPublicBrands(): Promise<PublicBrand[] | null> {
  return publicGet<PublicBrand[]>("/api/public/brands");
}

/**
 * Metin ve unvan AYNI dilden (backend kuralı). Yıldız puanı yok (modül kararı);
 * kaynak ve tarih panel içi bilgi, burada dönmez.
 */
export interface PublicTestimonial {
  authorName: string;
  content: string;
  authorTitle: string | null;
  portraitUrl: string | null;
}

export function getPublicTestimonials(lang: LocaleCode): Promise<PublicTestimonial[] | null> {
  return publicGet<PublicTestimonial[]>(`/api/public/testimonials?lang=${encodeURIComponent(lang)}`);
}

/** Şu an etkin şeritler; konum başına en fazla bir kayıt. */
export interface PublicCallToAction {
  id: number;
  position: "Top" | "Bottom";
  text: string;
  /** Düğme metni ve adresi ya birlikte gelir ya hiç. */
  buttonText: string | null;
  buttonUrl: string | null;
  isDismissible: boolean;
  /** Kapatma hafızası anahtarına girer: metin/kayıt değişince şerit yeniden görünür. */
  version: string;
}

export function getPublicCallToActions(lang: LocaleCode): Promise<PublicCallToAction[] | null> {
  return publicGet<PublicCallToAction[]>(`/api/public/calltoactions?lang=${encodeURIComponent(lang)}`);
}

// ─────────────────────────── Ürün kategorileri ───────────────────────────

/** Kasa Urun-Kategorileri §8: ağaç, yalnızca aktif kategoriler (uç önbellekli). */
export interface PublicCategoryNode {
  slug: string;
  title: string;
  iconName: string | null;
  coverUrl: string | null;
  productCount: number;
  showOnHome: boolean;
  showAsGroup: boolean;
  children: PublicCategoryNode[];
}

export function getPublicCategories(lang: string): Promise<PublicCategoryNode[] | null> {
  return publicGet<PublicCategoryNode[]>(`/api/public/categories?lang=${encodeURIComponent(lang)}`);
}
