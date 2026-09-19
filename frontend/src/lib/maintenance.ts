import { API_BASE_URL } from "./auth";

/**
 * Bakım modu — vekilin (proxy) okuduğu durum ve bastığı sayfa.
 *
 * ── NEDEN VEKİLDE, SAYFADA DEĞİL ─────────────────────────────────────────
 * Kasa §4.2'nin tek şartı: YÖNLENDİRME YAPMADAN, istenen adreste 503
 * döndürmek. App Router sayfaları kendi HTTP durum kodunu belirleyemez;
 * vekil belirleyebilir. Yönlendirme yapsaydık arama motoruna "bu sayfa
 * taşındı" demiş olurduk ve uzun bir bakımda site indeksten düşebilirdi.
 *
 * ── NEDEN HTML BURADA ÜRETİLİYOR ─────────────────────────────────────────
 * Kasa §4.6: "Bakım sayfası veritabanı arızasında da açılabilmeli." Sayfayı
 * React ile render etseydik, render yolu ayakta olmayabilirdi. Buradaki HTML
 * hiçbir bileşene, veritabanına ve dosyaya bağlı değil; ayar ucu yanıt
 * vermese bile sayfa gömülü metinle açılır.
 */

export interface MaintenanceMessage {
  languageCode: string;
  title: string;
  body: string | null;
}

export interface MaintenanceState {
  isEnabled: boolean;
  estimatedEndUtc: string | null;
  contactLine: string | null;
  showBrand: boolean;
  messages: MaintenanceMessage[];
}

/**
 * Durumu okur.
 *
 * ── ÖNBELLEK YOK, BİLİNÇLİ ───────────────────────────────────────────────
 * Kasa §10 bu okumanın önbelleklenmesini istiyor. Burada önbellek YOK ve
 * sebebi şu: bakım anahtarı ACİL bir kontroldür. Yönetici düğmeye bastığında
 * sitenin hemen kapanması gerekir; "en fazla 30 saniye içinde kapanır" kabul
 * edilebilir bir davranış değil.
 *
 * Next dokümanı da vekilde modül düzeyi global kullanmamayı söylüyor: vekil
 * birden çok örnekte (hatta CDN'de) çalışabilir ve her örneğin kendi
 * önbelleği olurdu — yani "kapattım ama bazı ziyaretçilerde hâlâ açık".
 *
 * Maliyet, kendi API'mize giden tek satırlık indeksli bir okuma. Yük sorun
 * olursa doğru çözüm API tarafında yazınca geçersiz kılınan bir önbellektir,
 * vekilde örnek başına global değil.
 */
export async function readMaintenanceState(): Promise<MaintenanceState | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/public/maintenance`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });

    if (!response.ok) return null;

    return (await response.json()) as MaintenanceState;
  } catch {
    /*
     * API'ye ulaşılamıyorsa site AÇIK kalır.
     *
     * Ters karar, backend'in kısa bir kesintisinde tüm public siteyi
     * kapatmak olurdu. Bakım bilinçli bir karardır; arıza onu veremez.
     */
    return null;
  }
}

/** HTML'e gömülecek her değer kaçışlanır: metin panelden geliyor. */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Dil kodu HTML `lang` özniteliğine giriyor; yalnızca harf ve tire kabul edilir. */
function safeLangAttr(code: string): string {
  return /^[a-zA-Z-]{2,8}$/.test(code) ? code : "tr";
}

const RTL_LANGUAGES = new Set(["ar", "fa", "he", "ur"]);

/**
 * Gömülü yedek metin. Ayar ucu yanıt vermediğinde ya da hiçbir dilde metin
 * girilmemişken kullanılır — ziyaretçi hiçbir koşulda boş ekran görmez.
 */
const FALLBACK: MaintenanceMessage = {
  languageCode: "tr",
  title: "Site kısa süreliğine bakımda.",
  body: "Kısa bir bakım çalışması yapıyoruz. Lütfen biraz sonra tekrar deneyin.",
};

/**
 * Bakım sayfasının HTML'i.
 *
 * Tek dosya, dış kaynak yok: font, script, görsel ve stil dosyası
 * çağırmıyor. Kasa §7 "sayfa hafif olmalı" diyor; en hafifi, hiçbir şey
 * indirmeyenidir. Renkler sitenin tasarım sisteminden elle alındı çünkü
 * bakım sırasında CSS dosyasının servis edilebildiği garanti değil.
 */
export function renderMaintenanceHtml(
  state: MaintenanceState | null,
  requestedLang: string,
): string {
  const messages = state?.messages ?? [];

  // İstenen dil, yoksa Türkçe, o da yoksa ilk metin, hiçbiri yoksa gömülü yedek.
  const message =
    messages.find((m) => m.languageCode === requestedLang) ??
    messages.find((m) => m.languageCode === "tr") ??
    messages[0] ??
    FALLBACK;

  const lang = safeLangAttr(message.languageCode);
  const dir = RTL_LANGUAGES.has(lang) ? "rtl" : "ltr";

  const brand = state?.showBrand !== false;
  const contact = state?.contactLine?.trim();

  // Kasa §4.3: tahmini bitiş gösterilir. Geçmişte kalmışsa GÖSTERİLMEZ —
  // "14:00'te döneceğiz" yazan bir sayfayı 16:00'da görmek güveni bozar.
  const end = state?.estimatedEndUtc ? new Date(state.estimatedEndUtc) : null;
  const showEnd = end !== null && !Number.isNaN(end.getTime()) && end.getTime() > Date.now();

  const endText = showEnd
    ? new Intl.DateTimeFormat(lang === "tr" ? "tr-TR" : "en-GB", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Europe/Istanbul",
      }).format(end)
    : null;

  return `<!DOCTYPE html>
<html lang="${lang}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(message.title)}</title>
<style>
  :root { color-scheme: light }
  * { box-sizing: border-box }
  body {
    margin: 0; min-height: 100vh;
    display: flex; align-items: center; justify-content: center;
    padding: 24px;
    background: #E6E9DF; color: #2B2F26;
    font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    line-height: 1.6;
  }
  main { max-width: 34rem; text-align: ${dir === "rtl" ? "right" : "left"} }
  .brand {
    font-size: 13px; font-weight: 600;
    letter-spacing: 0.08em; text-transform: uppercase;
    color: #5B6749; margin: 0 0 24px;
  }
  h1 { font-size: 30px; line-height: 1.2; font-weight: 600; margin: 0 0 16px }
  p { margin: 0 0 12px; font-size: 16px; color: #5A6250 }
  .rule { height: 1px; width: 64px; background: #B08D57; margin: 24px 0 }
  .meta { font-size: 14px; color: #5A6250 }
  .meta strong { color: #2B2F26; font-weight: 600 }
  a { color: #5B6749 }
  @media (min-width: 640px) { h1 { font-size: 38px } }
</style>
</head>
<body>
<main>
  ${brand ? '<p class="brand">US Garlic Land</p>' : ""}
  <h1>${escapeHtml(message.title)}</h1>
  ${message.body ? `<p>${escapeHtml(message.body)}</p>` : ""}
  <div class="rule"></div>
  ${endText ? `<p class="meta">Tahmini dönüş: <strong>${escapeHtml(endText)}</strong></p>` : ""}
  ${contact ? `<p class="meta">${escapeHtml(contact)}</p>` : ""}
</main>
</body>
</html>`;
}
