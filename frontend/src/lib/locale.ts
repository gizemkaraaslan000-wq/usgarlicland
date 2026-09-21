/**
 * Public sitenin dil katmanı.
 *
 * MİMARİ KARAR — dil neden query parametresinde?
 * Backend `?lang=xx` bekliyor (PublicCatalogController.ResolveLanguagesAsync) ve
 * bilinmeyen bir kodu HATA saymayıp varsayılana düşüyor. Ön yüz aynı davranışı
 * birebir taklit eder: `/urunler?lang=zz` 404 vermez, Türkçeye düşer.
 *
 * DÜRÜSTLÜK SINIRI — burada ne var, ne yok:
 *  • BURADA VAR: arayüz kabuğunun kendi etiketleri (menü, buton, sütun başlığı).
 *    Bunlar bizim yazdığımız arayüz metinleridir, müşteri verisi değildir.
 *  • BURADA YOK: ürün adları, sertifika bilgileri, coğrafi işaret kaydı, iletişim
 *    bilgileri. Bunların tek kaynağı API'dir ve yalnızca Approved çeviriler çıkar.
 *  • Anasayfadaki anlatı metni (üç kuşak, 200-220 dekar vb.) müşteri kataloğundan
 *    doğrulanmış TÜRKÇE metindir. Onaylı çevirisi henüz yok; bu yüzden TR dışı
 *    dillerde anlatı Türkçe gösterilir ve sayfanın başında bu AÇIKÇA söylenir
 *    (bkz. `t.fallbackNotice`). Uydurma çeviri üretilmez.
 */

export type LocaleCode = "tr" | "en" | "de" | "ar";

export interface Locale {
  code: LocaleCode;
  /** Dil seçicide gösterilen ISO kodu. Bayrak YOK — DESIGN_SYSTEM.md §10. */
  isoLabel: string;
  /** Kendi dilindeki adı — `title` ve `aria-label` için. */
  nativeName: string;
  isRtl: boolean;
  /** Intl için BCP-47 etiketi. */
  bcp47: string;
}

/** Backend ReferenceDataSeeder'daki dört aktif dille birebir aynı sıra. */
export const LOCALES: readonly Locale[] = [
  { code: "tr", isoLabel: "TR", nativeName: "Türkçe", isRtl: false, bcp47: "tr-TR" },
  { code: "en", isoLabel: "EN", nativeName: "English", isRtl: false, bcp47: "en-GB" },
  { code: "de", isoLabel: "DE", nativeName: "Deutsch", isRtl: false, bcp47: "de-DE" },
  { code: "ar", isoLabel: "AR", nativeName: "العربية", isRtl: true, bcp47: "ar" },
] as const;

export const DEFAULT_LOCALE: LocaleCode = "tr";

/** Proxy'nin sayfaya ilettiği istek yolu başlığı (dil parametresi hariç) — hreflang için. */
export const PUBLIC_PATH_HEADER = "x-public-path";

/** Proxy'nin doğruladığı dil kodu — layout searchParams alamadığı için. */
export const PUBLIC_LANG_HEADER = "x-public-lang";

/**
 * `searchParams.lang` değerini güvenli bir dil koduna çevirir.
 * Dizi gelirse (`?lang=tr&lang=en`) ilk değer alınır; tanınmayan kod varsayılana düşer.
 */
export function resolveLocale(raw: string | string[] | undefined): Locale {
  const first = Array.isArray(raw) ? raw[0] : raw;
  const code = first?.trim().toLowerCase();

  return (
    LOCALES.find((l) => l.code === code) ??
    LOCALES.find((l) => l.code === DEFAULT_LOCALE)!
  );
}

export function isRtl(code: LocaleCode): boolean {
  return LOCALES.find((l) => l.code === code)?.isRtl ?? false;
}

/**
 * Bir yola dil parametresini ekler.
 * Varsayılan dilde parametre YAZILMAZ — `/` temiz kalsın, kanonik URL bölünmesin.
 */
export function withLang(path: string, code: LocaleCode): string {
  if (code === DEFAULT_LOCALE) return path;

  const [base, hash] = path.split("#");
  const separator = base.includes("?") ? "&" : "?";
  return `${base}${separator}lang=${code}${hash ? `#${hash}` : ""}`;
}

// ─────────────────────────── Arayüz kabuğu sözlüğü ───────────────────────────

export interface ChromeStrings {
  brandLine: string;
  brandPlace: string;
  nav: {
    home: string;
    products: string;
    difference: string;
    story: string;
    quality: string;
    contact: string;
    faq: string;
    catalog: string;
    gallery: string;
  };
  requestQuote: string;
  viewProducts: string;
  openMenu: string;
  closeMenu: string;
  languageLabel: string;
  footer: {
    contact: string;
    sitemap: string;
    language: string;
    email: string;
    phone: string;
    /** Sosyal hesaplar bölümünün başlığı (kasa Sosyal-Medya). */
    social: string;
    /**
     * Kasa Sosyal-Medya §4.6: ikon tek başına anlam taşımaz; ekran okuyucu
     * için açıklama. `{platform}` platform adıyla değiştirilir.
     */
    socialAria: string;
    /** Firma verisi API'den gelmediğinde gösterilen dürüst satır. */
    contactUnavailable: string;
    rights: string;
    cookiePreferences: string;
    /**
     * Altbilgideki coğrafi işaret şeridinin tek etiketi ("Tescil No 135").
     *
     * NEDEN BURADA, ÇEVİRİ TABLOSUNDA DEĞİL: SiteFooter çeviri paketini
     * ÇEKMİYOR, yalnızca bu sözlüğü kullanıyor. Etiket JSX içine sabit
     * yazılmıştı ve dört dilde de Türkçe basılıyordu — aynı sayfada tescil
     * kartı "Registration No. 135" derken altbilgi "Tescil No 135" diyordu.
     */
    registrationNo: string;
  };
  /** TR dışı dillerde anlatı metninin Türkçe gösterildiğini söyleyen satır. */
  fallbackNotice: string;
  /** Serbest sayfalardaki "son güncelleme" etiketi (kasa: HTML-Sayfalar §2). */
  lastUpdated: string;
  /** Kırıntı navigasyonunun aria-label'ı (kasa: Sayfa-Basliklari §1). */
  breadcrumbLabel: string;
  soonLabel: string;
}

const TR: ChromeStrings = {
  brandLine: "US GARLIC LAND",
  brandPlace: "Taşköprü, Türkiye",
  nav: {
    home: "Ana Sayfa",
    products: "Ürünler",
    difference: "Taşköprü Farkı",
    story: "Hikayemiz",
    quality: "Kalite ve İhracat",
    contact: "İletişim",
    faq: "Sık Sorulan Sorular",
    catalog: "E-Katalog",
    gallery: "Foto Galeri",
  },
  requestQuote: "Teklif İsteyin",
  viewProducts: "Ürünleri İnceleyin",
  openMenu: "Menüyü aç",
  closeMenu: "Menüyü kapat",
  languageLabel: "Dil",
  footer: {
    contact: "İletişim",
    sitemap: "Site Haritası",
    language: "Dil",
    email: "E-posta",
    phone: "Telefon",
    social: "Sosyal medya",
    socialAria: "{platform} sayfamız (yeni sekmede açılır)",
    contactUnavailable: "İletişim bilgileri şu anda görüntülenemiyor.",
    rights: "Tüm hakları saklıdır.",
    cookiePreferences: "Çerez Tercihleri",
    registrationNo: "Tescil No",
  },
  fallbackNotice:
    "Bu sayfanın anlatı metninin onaylı çevirisi henüz yayınlanmadı. İçerik Türkçe gösteriliyor.",
  lastUpdated: "Son güncelleme:",
  breadcrumbLabel: "Sayfa yolu",
  soonLabel: "yakında",
};

const EN: ChromeStrings = {
  brandLine: "US GARLIC LAND",
  brandPlace: "Taşköprü, Türkiye",
  nav: {
    home: "Home",
    products: "Products",
    difference: "The Taşköprü Difference",
    story: "Our Story",
    quality: "Quality & Export",
    contact: "Contact",
    faq: "FAQ",
    catalog: "Catalogues",
    gallery: "Photo Gallery",
  },
  requestQuote: "Request a Quote",
  viewProducts: "View Products",
  openMenu: "Open menu",
  closeMenu: "Close menu",
  languageLabel: "Language",
  footer: {
    contact: "Contact",
    sitemap: "Site Map",
    language: "Language",
    email: "E-mail",
    phone: "Phone",
    social: "Social media",
    socialAria: "Our {platform} page (opens in a new tab)",
    contactUnavailable: "Contact details are not available right now.",
    rights: "All rights reserved.",
    registrationNo: "Registration No.",
    cookiePreferences: "Cookie Preferences",
  },
  fallbackNotice:
    "An approved translation of this page's narrative text has not been published yet. The content is shown in Turkish.",
  lastUpdated: "Last updated:",
  breadcrumbLabel: "Breadcrumb",
  soonLabel: "soon",
};

const DE: ChromeStrings = {
  brandLine: "US GARLIC LAND",
  brandPlace: "Taşköprü, Türkei",
  nav: {
    home: "Startseite",
    products: "Produkte",
    difference: "Der Taşköprü-Unterschied",
    story: "Unsere Geschichte",
    quality: "Qualität und Export",
    contact: "Kontakt",
    faq: "Häufige Fragen",
    catalog: "Kataloge",
    gallery: "Fotogalerie",
  },
  requestQuote: "Angebot anfordern",
  viewProducts: "Produkte ansehen",
  openMenu: "Menü öffnen",
  closeMenu: "Menü schließen",
  languageLabel: "Sprache",
  footer: {
    contact: "Kontakt",
    sitemap: "Sitemap",
    language: "Sprache",
    email: "E-Mail",
    phone: "Telefon",
    social: "Soziale Medien",
    socialAria: "Unsere {platform}-Seite (öffnet in neuem Tab)",
    contactUnavailable: "Kontaktdaten sind derzeit nicht verfügbar.",
    rights: "Alle Rechte vorbehalten.",
    registrationNo: "Registriernummer",
    cookiePreferences: "Cookie-Einstellungen",
  },
  fallbackNotice:
    "Eine freigegebene Übersetzung des Fließtextes dieser Seite ist noch nicht veröffentlicht. Der Inhalt wird auf Türkisch angezeigt.",
  lastUpdated: "Zuletzt aktualisiert:",
  breadcrumbLabel: "Brotkrumen-Navigation",
  soonLabel: "bald",
};

const AR: ChromeStrings = {
  brandLine: "US GARLIC LAND",
  brandPlace: "طاشكوپرو، تركيا",
  nav: {
    home: "الصفحة الرئيسية",
    products: "المنتجات",
    difference: "ما يميّز طاشكوپرو",
    story: "قصتنا",
    quality: "الجودة والتصدير",
    contact: "اتصل بنا",
    faq: "الأسئلة الشائعة",
    catalog: "الكتالوجات",
    gallery: "معرض الصور",
  },
  requestQuote: "اطلب عرض سعر",
  viewProducts: "تصفح المنتجات",
  openMenu: "فتح القائمة",
  closeMenu: "إغلاق القائمة",
  languageLabel: "اللغة",
  footer: {
    contact: "اتصل بنا",
    sitemap: "خريطة الموقع",
    language: "اللغة",
    email: "البريد الإلكتروني",
    phone: "الهاتف",
    social: "وسائل التواصل الاجتماعي",
    socialAria: "صفحتنا على {platform} (تفتح في علامة تبويب جديدة)",
    contactUnavailable: "بيانات الاتصال غير متاحة حاليًا.",
    rights: "جميع الحقوق محفوظة.",
    registrationNo: "رقم التسجيل",
    cookiePreferences: "تفضيلات ملفات تعريف الارتباط",
  },
  fallbackNotice:
    "لم تُنشر بعد ترجمة معتمدة للنص السردي في هذه الصفحة. يُعرض المحتوى باللغة التركية.",
  lastUpdated: "آخر تحديث:",
  breadcrumbLabel: "مسار التنقل",
  soonLabel: "قريبًا",
};

const CHROME: Record<LocaleCode, ChromeStrings> = { tr: TR, en: EN, de: DE, ar: AR };

export function chrome(code: LocaleCode): ChromeStrings {
  return CHROME[code] ?? TR;
}

// ──────────────────── Coğrafi işaret türü ────────────────────

/**
 * Tescil TÜRÜNÜ okuyucunun diline çevirir.
 *
 * ── NEDEN BU DEĞER ÇEVRİLİYOR, DİĞER TESCİL ALANLARI ÇEVRİLMİYOR ─────────
 * Kartın kuralı şudur ve değişmedi: tescil NUMARASI, TARİHİ, İLİ ve BAŞVURU
 * SAHİBİ olduğu gibi basılır — bunlar kaydın kendisidir, çevrilirse resmî bir
 * belge elle yeniden yazılmış olur.
 *
 * `IndicationType` bu alanlardan AYRILIR: bir kayıt değeri değil, Türk coğrafi
 * işaret mevzuatının iki değerli DENETİMLİ SÖZLÜĞÜNDEN bir kategori terimidir
 * (Menşe Adı / Mahreç İşareti). Bunu çevirmek kaydı çarpıtmaz; tam tersine
 * resmî bir belge çevirisinin yapacağı şeydir. Üç dayanak:
 *   • Alanın kendi tanımı İngilizce karşılığını zaten yazıyor:
 *     Domain/Entities/Catalog.cs → `IndicationType ... // "Menşe Adı" / Designation of Origin`
 *   • Anasayfanın İngilizce gövde metni kavramı zaten "a designation of
 *     origin" diye çeviriyor (home.gi.body1) — site terimi çevrilemez bir
 *     özel ad SAYMIYOR.
 *   • Değerin dört kullanım yerinden ikisi tescil kartının İÇİNDE bile değil:
 *     hero künye panelinin versal üst etiketi ve altbilgi rozet şeridi. Orada
 *     kardeşi olan bütün etiketler çevriliyor.
 *
 * ── TANINMAYAN DEĞER OLDUĞU GİBİ GEÇER ──────────────────────────────────
 * Eşleşme bulunamazsa ham değer döner. Mevzuat bir gün üçüncü bir tür
 * tanımlarsa ekranda Türkçesi görünür — yanlış bir çeviri değil, çevrilmemiş
 * bir terim. Sessizce boş bırakmak ya da tahmin yürütmek kabul edilemez.
 */
const GI_TYPE_LABELS: Record<string, Partial<Record<LocaleCode, string>>> = {
  "Menşe Adı": {
    en: "Designation of Origin",
    de: "Ursprungsbezeichnung",
    ar: "تسمية المنشأ",
  },
  "Mahreç İşareti": {
    en: "Geographical Indication",
    de: "Geografische Angabe",
    ar: "مؤشر جغرافي",
  },
};

export function giTypeLabel(
  rawValue: string | null | undefined,
  code: LocaleCode,
): string {
  if (!rawValue) return "";
  if (code === DEFAULT_LOCALE) return rawValue;

  return GI_TYPE_LABELS[rawValue.trim()]?.[code] ?? rawValue;
}

// ─────────────────────────── Biçimlendiriciler ───────────────────────────

/**
 * Türkçe sayı formatı (DESIGN_SYSTEM.md §4.3): binlik nokta, ondalık virgül.
 * Diğer diller kendi Intl kuralını kullanır; rakamlar dört dilde de Batı Arapça
 * (0-9) kalır — `ar` yerine `ar-u-nu-latn`.
 */
export function formatNumber(value: number, code: LocaleCode): string {
  const tag = code === "ar" ? "ar-u-nu-latn" : bcp47Of(code);
  return new Intl.NumberFormat(tag).format(value);
}

/**
 * API'den gelen `DateOnly` ("2010-06-15") değerini biçimler.
 * Ayrıştırılamayan bir değer OLDUĞU GİBİ gösterilir — tarih uydurulmaz.
 */
export function formatDateOnly(iso: string | null | undefined, code: LocaleCode): string | null {
  if (!iso) return null;

  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;

  const [, y, m, d] = match;
  // Türkçe kural: gg.aa.yyyy. Diğer diller kendi Intl kalıbını kullanır.
  if (code === "tr") return `${d}.${m}.${y}`;

  const tag = code === "ar" ? "ar-u-nu-latn" : bcp47Of(code);
  return new Intl.DateTimeFormat(tag, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(Number(y), Number(m) - 1, Number(d)));
}

function bcp47Of(code: LocaleCode): string {
  return LOCALES.find((l) => l.code === code)?.bcp47 ?? "tr-TR";
}
