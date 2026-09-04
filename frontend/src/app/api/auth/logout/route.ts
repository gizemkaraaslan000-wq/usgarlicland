import { NextResponse, type NextRequest } from "next/server";
import {
  ACCESS_TOKEN_COOKIE,
  API_BASE_URL,
  REFRESH_TOKEN_COOKIE,
} from "@/lib/auth";

/**
 * Çıkış.
 *
 * Backend'e de haber verilir ki yenileme jetonu sunucuda iptal edilsin —
 * yalnızca çerezi silmek, çalınmış bir jetonu geçersiz kılmaz.
 * Backend'e ulaşılamasa bile çerezler temizlenir: kullanıcı her hâlükârda çıkmalı.
 */
export async function POST(request: NextRequest) {
  const accessToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;

  if (accessToken) {
    try {
      await fetch(`${API_BASE_URL}/api/auth/logout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ refreshToken }),
        cache: "no-store",
      });
    } catch {
      // Sunucuya ulaşılamadı: çerezler yine de temizlenir.
    }
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.delete(ACCESS_TOKEN_COOKIE);
  response.cookies.delete(REFRESH_TOKEN_COOKIE);

  return response;
}
