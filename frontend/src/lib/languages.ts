import { API_BASE_URL } from "./auth";
import { LOCALES, type Locale } from "./locale";

/**
 * Sitenin şu an AÇIK dilleri — kasa Diller §8: "Mobil/istemci desteklenen
 * dilleri buradan öğrenir; kendi listesini gömmez."
 *
 * ── İKİ LİSTENİN KESİŞİMİ ────────────────────────────────────────────────
 * `LOCALES` kodun DESTEKLEDİĞİ kapalı kümedir (arayüz kabuğunun sözlüğü bu
 * dört dil için var). API'deki liste, yöneticinin AÇIK tuttuğu dillerdir.
 * Sitede görünen = ikisinin kesişimi, API'nin sırasıyla. Panelden pasife
 * alınan dil dil seçiciden, hreflang'den ve site haritasından düşer.
 *
 * Uç yanıt vermezse koddaki tam liste kullanılır: dil seçicisiz bir site,
 * bir dilin gereksiz yere görünmesinden daha kötüdür.
 */

interface PublicLanguage {
  code: string;
  nativeName: string;
  isDefault: boolean;
  isRtl: boolean;
  sortOrder: number;
}

function intersect(api: PublicLanguage[]): Locale[] {
  const result: Locale[] = [];
  for (const language of api) {
    const locale = LOCALES.find((l) => l.code === language.code);
    // Ad panelden düzenlenebilir; API'deki ad esastır.
    if (locale) result.push({ ...locale, nativeName: language.nativeName });
  }
  return result.length > 0 ? result : [...LOCALES];
}

/** Sayfa render'ında kullanılır; Next veri önbelleği 60 sn tutar. */
export async function getActiveLocales(): Promise<Locale[]> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/public/languages`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 60 },
    });
    if (!response.ok) return [...LOCALES];
    return intersect((await response.json()) as PublicLanguage[]);
  } catch {
    return [...LOCALES];
  }
}

/*
 * Proxy için süreç içi önbellek. Proxy her public istekte çalışır; dil
 * listesini her seferinde API'ye sormak her sayfaya bir gidiş-dönüş eklerdi.
 * Pasife alınan dil en geç TTL kadar sonra yönlendirilmeye başlar.
 */
const PROXY_TTL_MS = 60_000;
let proxyCache: { at: number; codes: Set<string> } | null = null;

export async function activeLocaleCodesForProxy(): Promise<Set<string>> {
  if (proxyCache && Date.now() - proxyCache.at < PROXY_TTL_MS) return proxyCache.codes;

  let codes: Set<string>;
  try {
    const response = await fetch(`${API_BASE_URL}/api/public/languages`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    codes = response.ok
      ? new Set(intersect((await response.json()) as PublicLanguage[]).map((l) => l.code))
      : new Set(LOCALES.map((l) => l.code));
  } catch {
    codes = new Set(LOCALES.map((l) => l.code));
  }

  proxyCache = { at: Date.now(), codes };
  return codes;
}
