/**
 * Çerez rızası: saklama ve okuma.
 *
 * ── TEK DOĞRULUK KAYNAĞI ─────────────────────────────────────────────────
 * Hem bandı çizen bileşen hem analitik kapısı buradan okur. İki yerde ayrı
 * yazılsaydı biri "onaylı" derken diğeri "onaysız" diyebilirdi ve izleme
 * sessizce açık kalırdı — bu modülün tek amacının kaybolması demek.
 *
 * ── ÇEREZ DEĞİL, localStorage ────────────────────────────────────────────
 * Tercihin kendisi bir çerezde tutulsaydı, "çerez istemiyorum" diyen
 * kullanıcıya çerez yazmış olurduk. localStorage sunucuya gönderilmez ve
 * yalnızca bu tarayıcıda durur.
 *
 * ── SÜRE DOLAR ───────────────────────────────────────────────────────────
 * Kasa §4.3: saklama süresi makul olmalı, sonsuz değil. Süre sunucudan gelir
 * (varsayılan 12 ay); dolduğunda kayıt yok sayılır ve yeniden sorulur.
 */

const STORAGE_KEY = "usgl_cookie_consent";

/** Şema sürümü. Anlam değişirse artırılır ve eski kayıtlar yok sayılır. */
const SCHEMA_VERSION = 1;

export type ConsentStatus = "accepted" | "rejected";

/** `null` = henüz karar verilmedi ya da kayıt geçersiz/süresi dolmuş. */
export type ConsentDecision = ConsentStatus | null;

interface StoredConsent {
  v: number;
  status: ConsentStatus;
  at: number;
}

/**
 * Kayıtlı tercihi okur.
 *
 * Her okuma try/catch içinde: gizli sekmede, depolama kapalıyken veya kota
 * dolduğunda erişim ATAR. Hata durumunda "karar verilmedi" döner — yani
 * izleme çalışmaz. Güvenli taraf budur.
 */
export function readConsent(retentionMonths = 12): ConsentDecision {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<StoredConsent>;

    if (parsed.v !== SCHEMA_VERSION) return null;
    if (parsed.status !== "accepted" && parsed.status !== "rejected") return null;
    if (typeof parsed.at !== "number" || !Number.isFinite(parsed.at)) return null;

    // Süre dolmuş mu? Ay uzunluğu takvimden alınır; 30 gün varsayımı şubatta
    // ve 31 günlük aylarda kayar.
    const expiry = new Date(parsed.at);
    expiry.setMonth(expiry.getMonth() + retentionMonths);
    if (Date.now() > expiry.getTime()) return null;

    return parsed.status;
  } catch {
    return null;
  }
}

/** Tercihi yazar. Depolama erişilemezse sessizce başarısız olur ve bant tekrar çıkar. */
export function writeConsent(status: ConsentStatus): void {
  if (typeof window === "undefined") return;

  try {
    const payload: StoredConsent = { v: SCHEMA_VERSION, status, at: Date.now() };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    /* gizli sekme ya da kapalı depolama: karar bu oturumda geçerli kalır */
  }
}

/** Kararı siler. "Çerez Tercihleri" bağlantısı bunu çağırır (kasa §4.4). */
export function clearConsent(): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* yok sayılır */
  }
}

/**
 * Karar değiştiğinde aynı sayfadaki diğer bileşenlere haber verir.
 *
 * `storage` olayı YETMEZ: tarayıcı onu yalnızca BAŞKA sekmelere gönderir,
 * yazan sekmenin kendisi duymaz. Bant "kabul et" dediğinde analitik kapısının
 * aynı sayfada açılması gerekiyor, bu yüzden kendi olayımız var.
 */
export const CONSENT_EVENT = "usgl:cookie-consent";

export function notifyConsentChanged(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(CONSENT_EVENT));
}
