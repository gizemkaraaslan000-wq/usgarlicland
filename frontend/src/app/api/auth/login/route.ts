import { NextResponse, type NextRequest } from "next/server";
import {
  ACCESS_TOKEN_COOKIE,
  API_BASE_URL,
  REFRESH_TOKEN_COOKIE,
} from "@/lib/auth";
import type { TokenResponse } from "@/lib/api-types";

/**
 * Giriş vekili (proxy).
 *
 * Backend jetonları yanıt GÖVDESİNDE döndürüyor. Tarayıcı bu yanıtı doğrudan
 * alsaydı jeton JavaScript'e düşerdi. Bunun yerine istek buradan geçer:
 * sunucu backend'i çağırır, jetonları httpOnly çereze yazar ve tarayıcıya
 * yalnızca kullanıcı bilgisini döndürür.
 *
 * Hata mesajları backend'den olduğu gibi taşınır — "hesap kilitli" ile
 * "şifre hatalı" ayrımını kullanıcının görmesi gerekiyor.
 */
export async function POST(request: NextRequest) {
  let body: { email?: string; password?: string };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Geçersiz istek gövdesi." },
      { status: 400 },
    );
  }

  let backendResponse: Response;

  try {
    backendResponse = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: body.email, password: body.password }),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json(
      { error: "Sunucuya ulaşılamadı. Backend çalışıyor mu?" },
      { status: 503 },
    );
  }

  if (!backendResponse.ok) {
    const problem = (await backendResponse.json().catch(() => null)) as {
      detail?: string;
      title?: string;
    } | null;

    return NextResponse.json(
      { error: problem?.detail ?? problem?.title ?? "Giriş başarısız." },
      { status: backendResponse.status },
    );
  }

  const tokens = (await backendResponse.json()) as TokenResponse;

  const response = NextResponse.json({ user: tokens.user });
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

  return response;
}
