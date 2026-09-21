import type { MetadataRoute } from "next";
import { API_BASE_URL } from "./auth";
import { DEFAULT_LOCALE, withLang, type Locale } from "./locale";
import { getActiveLocales } from "./languages";

/**
 * Site haritası — kasa: Sitemap.
 *
 * ── MODÜL KURULMADI, YERLEŞİK DESTEK KULLANILDI ──────────────────────────
 * Kasa §15 "Atla": "Hedef teknolojinin yerleşik desteği varken bu modülü
 * kurmak." §13 de açıkça Next.js için `sitemap.ts` diyor. Bu yüzden kaynak
 * projedeki `sitemap` tablosu (elle yazılan 4 bağlantı) ve `sitemap_ayar`
 * tablosu KURULMADI. Harita, yayındaki kayıtlardan üretiliyor (§4.1).
 *
 * Elle bağlantı ekleme yeteneği de kurulmadı: kasa onu "istisnalar için"
 * tutuyor (harici barındırılan bir sayfa gibi) ve bu sitede öyle bir sayfa
 * yok. Gerekirse `STATIC_ROUTES` listesine bir satırdır.
 *
 * ── YAYIN ADRESİ ORTAMDAN GELİR ──────────────────────────────────────────
 * `sitemap.xml` MUTLAK adres ister. Sitenin yayın adresi henüz belli değil,
 * bu yüzden `SITE_URL` tanımlı değilse harita BOŞ döner ve `robots.txt`
 * haritayı işaret etmez. Uydurma bir alan adı yazmak, var olmayan sayfaları
 * arama motoruna bildirmek olurdu.
 */

/** Yayın adresi. Sondaki eğik çizgi temizlenir; geçersizse `null`. */
export function siteUrl(): string | null {
  const raw = process.env.SITE_URL?.trim();
  if (!raw) return null;

  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

/**
 * Koddaki sabit public sayfalar.
 *
 * `/admin/*` ve `/api/*` burada HİÇ YOK — kasa §4.2: panel ve uygulama
 * yolları haritaya girmez. Liste elle tutuluyor çünkü rota dosyalarını
 * çalışma zamanında taramanın güvenilir bir yolu yok; yeni bir public sayfa
 * eklendiğinde buraya bir satır eklenmeli.
 *
 * `section`: sayfanın tarihini hangi içerikten alacağı. Yoksa `lastModified`
 * HİÇ YAZILMAZ — kasa §4.3, bugünün tarihini uydurmaktansa alanı boş bırak.
 *
 * ⚠ Sitenin sabit sayfaları ÜÇ yerde sayılı: burası,
 * Application/Content/ReservedSlugs.cs (serbest sayfa bu adresleri alamaz) ve
 * Application/Content/MenuRoutes.cs (menü hedefi). Yeni bir sabit sayfa
 * eklendiğinde üçüne de eklenmeli.
 */
const STATIC_ROUTES: { path: string; section?: SectionKey | "all" }[] = [
  { path: "/", section: "all" },
  { path: "/products", section: "products" },
  { path: "/foto-galeri", section: "albums" },
  { path: "/video-galeri", section: "videos" },
  { path: "/sss", section: "faq" },
  { path: "/e-katalog", section: "catalogs" },
  { path: "/about" },
  { path: "/quality" },
  // Kasa Belgeler §9: güven unsuru, indekslenmesi istenir. Tarih kaynağı yok;
  // lastModified uydurulmaz.
  { path: "/belgeler" },
  { path: "/taskopru" },
  { path: "/contact" },
  // Teklif formu: sepet/ödeme değil, alıcının girdiği bir iniş sayfası.
  // Kasa §4.2'nin dışladığı "üyelik/sepet/ödeme" sınıfına girmiyor.
  { path: "/quote" },
];

type SectionKey = "products" | "albums" | "faq" | "catalogs" | "videos";

interface SitemapEntry {
  slug: string;
  lastModified: string;
}

interface SitemapData {
  products: SitemapEntry[];
  albums: SitemapEntry[];
  /** Serbest içerik sayfaları; `ExcludeFromSearch` olanlar backend'de eleniyor. */
  pages: SitemapEntry[];
  videos: SitemapEntry[];
  sections: Record<SectionKey, string | null>;
}

/**
 * Harita verisi. Ulaşılamazsa `null` — çağıran taraf yalnızca sabit
 * sayfalarla devam eder (bkz. `buildSitemap`).
 */
async function readSitemapData(): Promise<SitemapData | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/public/sitemap`, {
      headers: { Accept: "application/json" },
      // Kasa §10: "Arama motorları haritayı sık çekmez; agresif önbellek
      // güvenlidir." Saatlik yenileme, her istekte tüm katalogu saymaktan
      // kurtarır ve yeni içeriğin haritaya girmesi için en fazla bir saat
      // bekletir.
      next: { revalidate: 3600 },
    });

    if (!response.ok) return null;

    return (await response.json()) as SitemapData;
  } catch {
    return null;
  }
}

/**
 * Bir adresin dört dildeki karşılığı.
 *
 * Dil bu sitede YOL PARÇASI DEĞİL, sorgu parametresi (`?lang=en`) — mevcut
 * yapı bu. Varsayılan dil (tr) parametresiz adrestedir, bu yüzden `x-default`
 * da oraya bakar.
 */
function alternates(path: string, locales: readonly Locale[]): Record<string, string> | undefined {
  const base = siteUrl();
  if (base === null) return undefined;

  const languages: Record<string, string> = {};

  // hreflang DİL kodudur ("en"); "en-GB" yalnızca İngiltere'yi hedeflerdi.
  // Yalnızca AÇIK diller (kasa Diller §9) — pasif dil haritada da yok.
  for (const locale of locales) {
    languages[locale.code] = `${base}${withLang(path, locale.code)}`;
  }

  languages["x-default"] = `${base}${withLang(path, DEFAULT_LOCALE)}`;

  return languages;
}

/** `lastModified` yalnızca GERÇEK bir tarih varsa yazılır (kasa §4.3). */
function entry(
  path: string,
  lastModified: string | null,
  locales: readonly Locale[],
): MetadataRoute.Sitemap[number] {
  const base = siteUrl()!;

  return {
    url: `${base}${path}`,
    ...(lastModified ? { lastModified: new Date(lastModified) } : {}),
    alternates: { languages: alternates(path, locales) },
  };
}

/**
 * Haritanın tamamı.
 *
 * `changeFrequency` ve `priority` BİLİNÇLİ OLARAK YAZILMIYOR. Google ikisini
 * de yok sayıyor; yazmak, panelde yönetilesi gelen ama hiçbir şeye etki
 * etmeyen iki ayar alanı doğururdu (kasa §2'deki `sitemap_ayar` tablosunun
 * kurulmamasının da sebebi bu).
 */
export async function buildSitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();

  if (base === null) {
    console.warn(
      "[sitemap] SITE_URL tanımlı değil; harita BOŞ döndü. " +
        "Yayın adresini .env.local içine SITE_URL=https://... olarak ekleyin.",
    );
    return [];
  }

  const [data, locales] = await Promise.all([readSitemapData(), getActiveLocales()]);
  const e = (path: string, lastModified: string | null) => entry(path, lastModified, locales);

  if (data === null) {
    /*
     * API ulaşılamıyor: sabit sayfalarla devam edilir.
     *
     * Boş harita döndürmek arama motoruna "bu sitede sayfa yok" der ve
     * mevcut adreslerin indeksten düşmesine yol açabilir. Sabit sayfalar
     * koddan biliniyor ve GERÇEKTEN var; eksik olan yalnızca ürün ve albüm
     * adresleri. Yarım ama doğru bir harita, boş bir haritadan iyidir.
     */
    console.warn("[sitemap] Harita verisi okunamadı; yalnızca sabit sayfalar yazıldı.");
    return STATIC_ROUTES.map((route) => e(route.path, null));
  }

  const sectionDate = (key: SectionKey | "all" | undefined): string | null => {
    if (key === undefined) return null;
    if (key !== "all") return data.sections[key];

    // Ana sayfa bütün şeritleri gösteriyor: en yeni içeriğin tarihi, ana
    // sayfanın da gerçekten değiştiği tarihtir.
    const all = Object.values(data.sections).filter((d): d is string => d !== null);
    return all.length === 0 ? null : all.reduce((a, b) => (a > b ? a : b));
  };

  return [
    ...STATIC_ROUTES.map((route) => e(route.path, sectionDate(route.section))),
    ...data.products.map((p) => e(`/products/${p.slug}`, p.lastModified)),
    ...data.albums.map((a) => e(`/galeri/${a.slug}`, a.lastModified)),
    // Serbest sayfalar sitenin KÖKÜNDE: /gizlilik, /kvkk … Adres deseni
    // kasa HTML-Sayfalar §9'un tercih ettiği temiz desen.
    ...data.pages.map((p) => e(`/${p.slug}`, p.lastModified)),
    ...data.videos.map((v) => e(`/video/${v.slug}`, v.lastModified)),
  ];
}

/**
 * Panelin gösterdiği özet — kasa §6: "Panelde en değerli bilgi URL sayısıdır.
 * 4 URL gören yönetici bir şeylerin eksik olduğunu anlar."
 */
export interface SitemapSummary {
  siteUrl: string | null;
  totalUrls: number;
  staticCount: number;
  productCount: number;
  albumCount: number;
  pageCount: number;
  videoCount: number;
  /** Veri ucuna ulaşılamadı; sayılar eksik. */
  degraded: boolean;
}

export async function readSitemapSummary(): Promise<SitemapSummary> {
  const base = siteUrl();
  const data = await readSitemapData();

  return {
    siteUrl: base,
    staticCount: STATIC_ROUTES.length,
    productCount: data?.products.length ?? 0,
    albumCount: data?.albums.length ?? 0,
    pageCount: data?.pages.length ?? 0,
    videoCount: data?.videos.length ?? 0,
    totalUrls:
      base === null
        ? 0
        : STATIC_ROUTES.length +
          (data?.products.length ?? 0) +
          (data?.albums.length ?? 0) +
          (data?.pages.length ?? 0) +
          (data?.videos.length ?? 0),
    degraded: data === null,
  };
}
