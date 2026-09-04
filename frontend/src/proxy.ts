import { NextResponse, type NextRequest } from "next/server";
import {
  ACCESS_TOKEN_COOKIE,
  API_BASE_URL,
  DASHBOARD_PATH,
  LOGIN_PATH,
  REFRESH_TOKEN_COOKIE,
  isTokenExpired,
} from "@/lib/auth";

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
  // Yalnızca panel yolları. Statik dosyalar, Next.js iç yolları ve
  // /api/auth/* (giriş akışının kendisi) kapsam dışıdır.
  matcher: ["/admin/:path*"],
};
