import { NextResponse, type NextRequest } from "next/server";
import {
  ACCESS_TOKEN_COOKIE,
  ADMIN_ROOT,
  API_BASE_URL,
  DASHBOARD_PATH,
  LOGIN_PATH,
  REFRESH_TOKEN_COOKIE,
  isTokenExpired,
} from "@/lib/auth";
import { readMaintenanceState, renderMaintenanceHtml } from "@/lib/maintenance";
import { activeLocaleCodesForProxy } from "@/lib/languages";
import { DEFAULT_LOCALE, PUBLIC_LANG_HEADER, PUBLIC_PATH_HEADER } from "@/lib/locale";

/**
 * Panel kapısı (Next.js 16 "proxy" kuralı — eski adıyla middleware).
 *
 * Dosya adı bilinçli olarak proxy.ts: middleware.ts Next.js 16'da kullanımdan
 * kaldırıldı. Mekanizma birebir aynı, yalnızca dosya ve export adı değişti.
 * Yeni bir projede kullanımdan kalkmış kuralla başlamak, ilk minör sürümde
 * göç borcu yaratırdı.
 *
 * İki iş yapar:
 *  1. /admin/* altındaki her sayfa için geçerli bir erişim jetonu şart koşar;
 *     yoksa /admin/login'e yönlendirir ve gelinen adresi ?next= ile taşır.
 *  2. Erişim jetonunun süresi dolmuşsa yenileme jetonuyla sessizce tazeler.
 *     Yenileme burada yapılır çünkü sunucu bileşenleri render sırasında
 *     çerez YAZAMAZ; middleware yazabilir.
 *
 * BU BİR GÜVENLİK SINIRI DEĞİLDİR — kullanıcı deneyimi katmanıdır.
 * Jetonun imzası burada doğrulanmaz (imzalama anahtarı frontend'de bulunmaz
 * ve bulunmamalıdır). Gerçek sınır API'dir: her uç [Authorize] altındadır ve
 * global FallbackPolicy sayesinde işaretlenmeyi unutan uç bile kimlik ister.
 * Buradaki kontrol yalnızca "kullanıcıyı boş ekrana düşürme" içindir.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  /*
   * BAKIM KAPISI — yalnızca public yollar.
   *
   * Panel yolları buraya hiç girmez: kasa Bakim-Modu §4.1, yönetici siteyi
   * kapatıp panelde çalışmaya devam edebilmeli.
   */
  if (!pathname.startsWith(ADMIN_ROOT)) {
    const languageRedirect = await languageGate(request);
    if (languageRedirect) return languageRedirect;

    return maintenanceGate(request);
  }

  const accessToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;

  const isLoginPage = pathname === LOGIN_PATH;
  const hasValidAccess = Boolean(accessToken) && !isTokenExpired(accessToken!);

  // Girişli kullanıcı login sayfasına gelirse panele geri gönderilir.
  if (isLoginPage) {
    return hasValidAccess
      ? NextResponse.redirect(new URL(DASHBOARD_PATH, request.url))
      : NextResponse.next();
  }

  if (hasValidAccess) return NextResponse.next();

  // Erişim jetonu yok/süresi dolmuş ama yenileme jetonu varsa sessizce tazele.
  if (refreshToken) {
    const refreshed = await tryRefresh(refreshToken);

    if (refreshed) {
      const response = NextResponse.next();
      applyAuthCookies(response, refreshed, request);
      return response;
    }
  }

  return redirectToLogin(request, pathname + search);
}

/**
 * Public yüzeyin bakım kapısı — kasa: Bakim-Modu §4.2, §4.4.
 *
 * ── YÖNLENDİRME YOK ──────────────────────────────────────────────────────
 * İstenen adreste 503 ile bakım içeriği döner. Yönlendirme yapsaydık arama
 * motoruna "sayfa taşındı" demiş olurduk; uzun bir bakımda tüm sayfalar
 * indeksten düşebilirdi. Bu, kasanın bu modüldeki en önemli maddesi.
 *
 * ── YÖNETİCİ SİTEYİ GÖREBİLİR (§4.4) ─────────────────────────────────────
 * Oturum çerezi olan istek kapıdan geçer; yönetici bakım sırasında yaptığı
 * değişikliğin doğru göründüğünü kontrol edebilir. Kasa iki yol sunuyor
 * (IP istisnası / oturum) ve oturumu "daha pratik" buluyor.
 *
 * ⚠ Buradaki çerez kontrolü bir GÜVENLİK SINIRI DEĞİLDİR: jetonun imzası
 * doğrulanmıyor. En kötü ihtimalle eski bir çerezi olan biri bakım sırasında
 * siteyi görür. Bu bir veri sızıntısı değil; sınır yine API'dedir.
 */
async function maintenanceGate(request: NextRequest) {
  const state = await readMaintenanceState();

  // Ayar okunamadı ya da bakım kapalı: site normal çalışır.
  if (state === null || !state.isEnabled) return nextWithPublicPath(request);

  const hasSession = Boolean(request.cookies.get(ACCESS_TOKEN_COOKIE)?.value);
  if (hasSession) return nextWithPublicPath(request);

  const requestedLang = request.nextUrl.searchParams.get("lang") ?? "tr";
  const html = renderMaintenanceHtml(state, requestedLang);

  const headers = new Headers({
    "Content-Type": "text/html; charset=utf-8",
    // Kasa §9: bakım sayfası indekslenmemeli. 503 zaten "geçici" der ama
    // başlık açık olsun; 200 ile dönen bir bakım sayfası indekslenir ve
    // sitenin arama sonucundaki özeti "bakımdayız" olur.
    "X-Robots-Tag": "noindex",
    // Bakım sayfası ARA KATMANLARDA SAKLANMAMALI: bakım bitince CDN'den
    // servis edilmeye devam ederse site kapalı görünmeye devam eder.
    "Cache-Control": "no-store, must-revalidate",
  });

  // Kasa §4.2: "Mümkünse Retry-After başlığı da eklenir." Tahmini bitiş
  // geçmişteyse yazılmaz — geçmiş bir tarih "hemen tekrar dene" demektir.
  const end = state.estimatedEndUtc ? new Date(state.estimatedEndUtc) : null;
  if (end !== null && !Number.isNaN(end.getTime()) && end.getTime() > Date.now()) {
    headers.set("Retry-After", String(Math.ceil((end.getTime() - Date.now()) / 1000)));
  }

  return new NextResponse(html, { status: 503, headers });
}

/**
 * Dil kapısı — kasa Diller §4.1: `aktif = gelen ∈ DESTEKLENEN ? gelen : VARSAYILAN`.
 *
 * Sayfalar bilinmeyen kodu zaten varsayılana düşürüyordu; ama PASİFE ALINMIŞ
 * bir dil (`?lang=de`, panelden kapatılmış) kabuğu Almanca, içeriği Türkçe
 * gösteriyordu. Kapalı kümenin dışındaki her değer burada varsayılan dilin
 * adresine YÖNLENDİRİLİR — aynı sayfaya, dil parametresi olmadan.
 *
 * `?lang=tr` da parametresiz adrese gider: varsayılan dilin tek adresi olsun,
 * kanonik URL bölünmesin. 307 (geçici): pasif dil yeniden açılabilir.
 */
async function languageGate(request: NextRequest): Promise<NextResponse | null> {
  const values = request.nextUrl.searchParams.getAll("lang");
  if (values.length === 0) return null;

  const code = values[0].trim().toLowerCase();
  const active = await activeLocaleCodesForProxy();

  const isCanonical = values.length === 1 && values[0] === code;
  if (isCanonical && code !== DEFAULT_LOCALE && active.has(code)) return null;

  const url = request.nextUrl.clone();
  url.searchParams.delete("lang");
  if (code !== DEFAULT_LOCALE && active.has(code)) url.searchParams.set("lang", code);

  return NextResponse.redirect(url, 307);
}

/**
 * Sayfaya kendi adresini (dil parametresi hariç) iletir: PublicShell bununla
 * `hreflang` bağlantılarını kurar (kasa Diller §9). Layout ve sunucu
 * bileşenleri istek yolunu başka türlü bilemiyor.
 */
function nextWithPublicPath(request: NextRequest) {
  const params = new URLSearchParams(request.nextUrl.searchParams);
  params.delete("lang");
  const query = params.toString();

  const headers = new Headers(request.headers);
  headers.set(PUBLIC_PATH_HEADER, request.nextUrl.pathname + (query ? `?${query}` : ""));
  // languageGate'ten geçtiyse ?lang= zaten açık ve kanonik bir koddur.
  headers.set(PUBLIC_LANG_HEADER, request.nextUrl.searchParams.get("lang") ?? DEFAULT_LOCALE);

  return NextResponse.next({ request: { headers } });
}

interface RefreshedTokens {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
}

async function tryRefresh(refreshToken: string): Promise<RefreshedTokens | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
      cache: "no-store",
    });

    if (!response.ok) return null;

    return (await response.json()) as RefreshedTokens;
  } catch {
    // Backend ayakta değilse yenileme başarısızdır; kullanıcı login'e düşer.
    return null;
  }
}

function applyAuthCookies(
  response: NextResponse,
  tokens: RefreshedTokens,
  request: NextRequest,
) {
  const secure = request.nextUrl.protocol === "https:";

  response.cookies.set(ACCESS_TOKEN_COOKIE, tokens.accessToken, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    expires: new Date(tokens.accessTokenExpiresAt),
  });

  response.cookies.set(REFRESH_TOKEN_COOKIE, tokens.refreshToken, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    expires: new Date(tokens.refreshTokenExpiresAt),
  });
}

function redirectToLogin(request: NextRequest, attempted: string) {
  const url = new URL(LOGIN_PATH, request.url);

  // Girişten sonra kullanıcı gitmek istediği yere döner.
  // Yalnızca kendi sitemizdeki göreli yollar taşınır — açık yönlendirme (open
  // redirect) açığı bırakmamak için mutlak URL kabul edilmez.
  if (attempted.startsWith("/") && !attempted.startsWith("//")) {
    url.searchParams.set("next", attempted);
  }

  const response = NextResponse.redirect(url);

  // Geçersiz jetonlar temizlenir; aksi halde her istekte yenileme denenir.
  response.cookies.delete(ACCESS_TOKEN_COOKIE);
  response.cookies.delete(REFRESH_TOKEN_COOKIE);

  return response;
}

export const config = {
  /*
   * İKİ İŞ, İKİ KAPSAM:
   *  • /admin/*    → oturum kapısı (eskiden beri)
   *  • geri kalanı → bakım kapısı (yeni)
   *
   * Negatif eşleme şunları dışarıda bırakır:
   *  • _next/ ve favicon  → statik varlıklar; kapıdan geçirmek her CSS ve JS
   *    isteğine bir API çağrısı eklerdi.
   *  • api/  → BFF vekili panelin YAZMA yoludur ve bakımda da çalışmalıdır.
   *    Public API zaten backend tarafında kapanıyor (MaintenanceGateMiddleware).
   *  • uploads/  → medya dosyaları; panel bakım sırasında görsel yükleyebilmeli.
   *  • robots.txt  → arama motoru bakımda da okuyabilmeli.
   */
  matcher: ["/((?!api/|_next/|favicon.ico|robots.txt|uploads/).*)"],
};
