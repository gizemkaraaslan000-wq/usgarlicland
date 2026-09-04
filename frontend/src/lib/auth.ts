/**
 * Oturum yönetimi.
 *
 * MİMARİ KARAR — jeton nerede duruyor:
 * Erişim ve yenileme jetonları httpOnly çerezde tutulur, localStorage'da DEĞİL.
 *
 * Gerekçe:
 *  • localStorage'daki jeton, sayfadaki herhangi bir XSS ile okunabilir.
 *    httpOnly çerez JavaScript'e görünmez.
 *  • Next.js middleware yalnızca çerez okuyabilir; localStorage'a erişimi yoktur.
 *    Sunucu tarafı yönlendirme (Görev 3) ancak çerezle mümkündür.
 *  • Sunucu bileşenleri çerezi okuyup API'ye doğrudan gidebilir; jeton hiçbir
 *    zaman tarayıcı JavaScript'ine düşmez.
 *
 * Backend jetonu gövdede döndürdüğü için araya bir Route Handler konur
 * (/api/auth/login): backend'i çağırır, dönen jetonları httpOnly çereze yazar.
 */

export const ACCESS_TOKEN_COOKIE = "usgl_at";
export const REFRESH_TOKEN_COOKIE = "usgl_rt";

/** Panelin kimlik gerektiren kök yolu. */
export const ADMIN_ROOT = "/admin";
export const LOGIN_PATH = "/admin/login";
export const DASHBOARD_PATH = "/admin/dashboard";

export const API_BASE_URL =
  process.env.API_BASE_URL ?? "http://localhost:5199";

interface JwtPayload {
  exp?: number;
  sub?: string;
  [key: string]: unknown;
}

/**
 * JWT'nin payload'ını çözer.
 *
 * DİKKAT: bu bir DOĞRULAMA DEĞİLDİR — imza kontrol edilmez.
 * Amaç yalnızca "süresi dolmuş mu" sorusunu ucuza yanıtlamaktır, böylece
 * her istekte backend'e gitmeden yönlendirme kararı verilebilir.
 *
 * Gerçek güvenlik sınırı API'dir: jetonun imzası, süresi ve rolü orada
 * doğrulanır. Buradaki kontrol yalnızca kullanıcı deneyimi içindir —
 * sahte bir jeton bu kontrolü geçse bile API 401 döner.
 */
export function decodeJwtPayload(token: string): JwtPayload | null {
  try {
    const [, payload] = token.split(".");
    if (!payload) return null;

    // base64url -> base64
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(
      normalized.length + ((4 - (normalized.length % 4)) % 4),
      "=",
    );

    const json = atob(padded);
    return JSON.parse(json) as JwtPayload;
  } catch {
    return null;
  }
}

/** Jetonun süresi dolmuş mu. Saat kayması için küçük bir pay bırakılır. */
export function isTokenExpired(token: string, skewSeconds = 10): boolean {
  const payload = decodeJwtPayload(token);
  if (!payload?.exp) return true;

  const nowSeconds = Math.floor(Date.now() / 1000);
  return payload.exp - skewSeconds <= nowSeconds;
}
