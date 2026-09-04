import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, API_BASE_URL } from "./auth";

/**
 * Sunucu bileşenleri için API istemcisi.
 *
 * Jeton httpOnly çerezden okunur ve Authorization başlığına konur; tarayıcı
 * JavaScript'i jetonu hiç görmez.
 *
 * Jeton yenileme burada YAPILMAZ — sunucu bileşeni render sırasında çerez
 * yazamaz (Next.js kısıtı). Yenileme middleware'de yapılır: istek sayfaya
 * ulaşmadan önce jeton tazelenir. Buraya süresi dolmuş jeton gelmemelidir;
 * yine de gelirse 401 yakalanır ve çağıran taraf boş durumu gösterir.
 */

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: string };

export async function apiGet<T>(
  path: string,
  init?: { revalidate?: number },
): Promise<ApiResult<T>> {
  const store = await cookies();
  const token = store.get(ACCESS_TOKEN_COOKIE)?.value;

  if (!token) {
    return { ok: false, status: 401, error: "Oturum bulunamadı." };
  }

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      // Panel verisi canlı olmalı: teklif talebi listesi önbelleğe alınmaz.
      cache: "no-store",
      ...(init?.revalidate !== undefined
        ? { next: { revalidate: init.revalidate } }
        : {}),
    });

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        error: await readError(response),
      };
    }

    return { ok: true, data: (await response.json()) as T };
  } catch (error) {
    // Backend ayakta değilse panel çökmemeli; çağıran taraf bunu ekranda gösterir.
    return {
      ok: false,
      status: 0,
      error:
        error instanceof Error
          ? `API'ye ulaşılamadı: ${error.message}`
          : "API'ye ulaşılamadı.",
    };
  }
}

async function readError(response: Response): Promise<string> {
  try {
    const problem = (await response.json()) as {
      detail?: string;
      title?: string;
    };
    return problem.detail ?? problem.title ?? `HTTP ${response.status}`;
  } catch {
    return `HTTP ${response.status}`;
  }
}
