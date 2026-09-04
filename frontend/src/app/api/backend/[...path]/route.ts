import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_TOKEN_COOKIE, API_BASE_URL } from "@/lib/auth";

/**
 * BFF (Backend For Frontend) vekili.
 *
 * NEDEN VAR: jetonlar httpOnly çerezde. İstemci bileşenleri (form kaydetme,
 * dosya yükleme) jetona erişemez, dolayısıyla backend'i doğrudan çağıramaz.
 * İstek buradan geçer: sunucu çerezden jetonu okur, Authorization başlığına
 * koyar ve backend'e iletir.
 *
 * GÜVENLİK SINIRI DEĞİLDİR: bu vekil yalnızca jetonu taşır, yetki kararı
 * VERMEZ. Her uç backend'de [Authorize] altındadır ve global FallbackPolicy
 * sayesinde işaretlenmeyi unutan uç bile kimlik ister. Buradaki tek kontrol,
 * oturumu olmayan isteği erkenden reddetmek.
 *
 * Yol beyaz listesi bilinçli: vekilin "her şeyi ilet" olması, ileride
 * backend'e eklenecek bir ucun farkında olmadan tarayıcıya açılması demektir.
 */

/** Vekilin taşımasına izin verilen backend yolları. */
const ALLOWED_PREFIXES = [
  "api/products",
  "api/translations",
  "api/languages",
  "api/media",
  "api/quoterequests",
];

function isAllowed(path: string): boolean {
  return ALLOWED_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
}

async function forward(request: NextRequest, pathSegments: string[]) {
  const path = pathSegments.join("/");

  if (!isAllowed(path)) {
    return NextResponse.json(
      { error: "Bu yol vekil üzerinden çağrılamaz." },
      { status: 403 },
    );
  }

  const token = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;

  if (!token) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  const url = `${API_BASE_URL}/${path}${request.nextUrl.search}`;
  const headers = new Headers();
  headers.set("Authorization", `Bearer ${token}`);

  // Content-Type olduğu gibi taşınır: multipart/form-data'nın boundary'si
  // burada yeniden üretilemez, istemcininki korunmalıdır.
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("Content-Type", contentType);

  const hasBody = request.method !== "GET" && request.method !== "HEAD";

  try {
    const response = await fetch(url, {
      method: request.method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      cache: "no-store",
    });

    const responseBody = await response.arrayBuffer();

    const responseHeaders = new Headers({
      "Content-Type": response.headers.get("content-type") ?? "application/json",
    });

    /*
     * Backend'in anlam taşıyan başlıkları istemciye TAŞINIR.
     * Bunlar düşürülürse çağıran taraf bilgiyi kaybeder ve tahmin yürütmek
     * zorunda kalır: örneğin X-Outdated-Translations olmadan çeviri ekranı
     * "kaç dil etkilendi" sorusunu yanıtlayamaz.
     *
     * Beyaz liste bilinçli: Set-Cookie gibi başlıkların vekil üzerinden
     * geçmesi istenmez — oturum yönetimi yalnızca /api/auth/* akışına aittir.
     */
    const FORWARDED_HEADERS = [
      "x-outdated-translations",
      "x-duplicate-media-id",
      "x-claim-verification-reset",
      "content-disposition",
      "etag",
    ];

    for (const name of FORWARDED_HEADERS) {
      const value = response.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }

    return new NextResponse(responseBody, {
      status: response.status,
      headers: responseHeaders,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? `API'ye ulaşılamadı: ${error.message}`
            : "API'ye ulaşılamadı.",
      },
      { status: 503 },
    );
  }
}

type Context = { params: Promise<{ path: string[] }> };

export async function GET(request: NextRequest, context: Context) {
  return forward(request, (await context.params).path);
}

export async function POST(request: NextRequest, context: Context) {
  return forward(request, (await context.params).path);
}

export async function PUT(request: NextRequest, context: Context) {
  return forward(request, (await context.params).path);
}

export async function PATCH(request: NextRequest, context: Context) {
  return forward(request, (await context.params).path);
}

export async function DELETE(request: NextRequest, context: Context) {
  return forward(request, (await context.params).path);
}
