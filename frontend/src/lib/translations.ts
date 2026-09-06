import { API_BASE_URL } from "./auth";
import type { LocaleCode } from "./locale";

/**
 * Public sitenin çeviri katmanı.
 *
 * ── MİMARİ: ÜÇ KADEMELİ DÜŞÜŞ ────────────────────────────────────────────
 *
 *   1. İstenen dilde ONAYLI çeviri varsa o gösterilir.
 *   2. Yoksa backend varsayılan dile (Türkçe) düşer ve anahtarı
 *      `fallbackKeys` içinde BİLDİRİR — sayfa bunu okuyucuya söyleyebilir.
 *   3. Paket hiç alınamazsa (API kapalı) koddaki Türkçe metin kullanılır.
 *
 * Üçüncü kademe bilinçlidir: çeviri sunucusu düştü diye alıcıya BOŞ bir
 * sayfa göstermek kabul edilemez. Bu yüzden çağıran taraf her `t()`
 * çağrısında Türkçe metni de verir; o metin hem son çare hem de anahtarın
 * ne anlama geldiğinin kod içindeki belgesidir.
 *
 * ── NEDEN ADMIN PAKETİ DEĞİL ─────────────────────────────────────────────
 * `/api/translations/bundle/{lang}` panel ucudur ve [Authorize] altındadır;
 * ziyaretçide jeton yoktur. Public site `/api/public/translations/{lang}`
 * kullanır: o uç yalnızca ONAYLI çevirileri döndürür, taslak/inceleme
 * bekleyen metinler canlı siteye sızmaz.
 */

/** Kaynak: USGarlicLand.Application/Localization/Dtos/TranslationDtos.cs */
export interface TranslationBundle {
  languageCode: string;
  isRtl: boolean;
  fallbackLanguageCode: string;
  values: Record<string, string>;
  /** İstenen dilde KARŞILIĞI OLMAYAN, varsayılana düşen anahtarlar. */
  fallbackKeys: string[];
  generatedAt: string;
  version: string;
}

/**
 * Çeviri paketini çeker. Hata durumunda `null` döner — fırlatmaz.
 *
 * `cache: "no-store"`: çevirmen panelden bir dizeyi onayladığında site bir
 * sonraki istekte güncel olmalı. Paket küçük (birkaç KB) ve ETag'li.
 */
export async function getTranslations(
  lang: LocaleCode,
): Promise<TranslationBundle | null> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/public/translations/${encodeURIComponent(lang)}`,
      { cache: "no-store", headers: { Accept: "application/json" } },
    );

    if (!response.ok) {
      console.warn(
        `[translations] ${API_BASE_URL}/api/public/translations/${lang} → HTTP ${response.status}`,
      );
      return null;
    }

    return (await response.json()) as TranslationBundle;
  } catch (error) {
    const reason = error instanceof Error ? error.message : "bilinmeyen hata";
    console.warn(
      `[translations] ${API_BASE_URL}/api/public/translations/${lang} → ${reason}` +
        (reason === "fetch failed"
          ? " — backend bu adreste çalışıyor mu? (API_BASE_URL)"
          : ""),
    );
    return null;
  }
}

/**
 * Çeviri okuyucusu.
 *
 * Kullanım:
 *   const t = translator(bundle);
 *   t("home.hero.headline", "Taşköprü toprağında üç kuşak.")
 *
 * İkinci argüman ZORUNLUDUR: paket alınamadığında basılacak metin odur.
 * Böylece hiçbir koşulda ekrana boş dize ya da ham anahtar adı düşmez.
 */
export function translator(bundle: TranslationBundle | null) {
  return (key: string, kodIcindekiTurkce: string): string =>
    bundle?.values[key]?.trim() || kodIcindekiTurkce;
}

/**
 * İstenen dilde çevirisi olmayan anahtar VAR MI?
 *
 * Sayfa bunu kullanarak "bu sayfanın bir kısmı henüz çevrilmedi" uyarısını
 * yalnızca GERÇEKTEN eksik olduğunda gösterir. Önceden uyarı, dil Türkçe
 * değilse KOŞULSUZ gösteriliyordu; çeviriler tamamlandığında da ekranda
 * kalırdı ve yanlış bilgi verirdi.
 */
export function hasUntranslated(
  bundle: TranslationBundle | null,
  keys: string[],
): boolean {
  if (bundle === null) return true; // paket yok → metin kesin Türkçe
  if (bundle.languageCode === bundle.fallbackLanguageCode) return false;
  return keys.some((key) => bundle.fallbackKeys.includes(key));
}

/**
 * Aynı soru, ama anahtarları TEK TEK saymak yerine bir ad alanı öneki ile.
 *
 * NE ZAMAN BU, NE ZAMAN `hasUntranslated`:
 * Açık liste, sayfanın anahtarları birden çok ad alanına dağılmışsa gerekir
 * (anasayfa hem `home.*` hem başka anahtar kullanıyor). Teklif formunda ise
 * ad alanı sayfayla birebir örtüşüyor — 63 anahtarın tamamı `quote.` ile
 * başlıyor. Bunları elle listelemek, her yeni alan eklendiğinde güncellenmesi
 * unutulacak ikinci bir liste yaratırdı; unutulduğunda uyarı sessizce yanlış
 * çalışır (eksik çeviri olduğu hâlde görünmez).
 */
export function hasUntranslatedPrefix(
  bundle: TranslationBundle | null,
  prefix: string,
): boolean {
  if (bundle === null) return true;
  if (bundle.languageCode === bundle.fallbackLanguageCode) return false;
  return bundle.fallbackKeys.some((key) => key.startsWith(prefix));
}
