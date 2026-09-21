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
  "api/contactmessages",
  "api/users",
  "api/showcase",
  "api/library",
  "api/cookieconsent",
  "api/maintenance",
  "api/pages",
  "api/menus",
  "api/videos",
  "api/newsletter",
  "api/categories",
  "api/team",
  "api/certificates",
  "api/socialaccounts",
  "api/pageheaders",
  // Pazarlama şeritleri (kasa: Markalar, Yorumlar, Tetikleyiciler).
  "api/brands",
  "api/testimonials",
  "api/calltoactions",
  // Site Ayarları (kasa Site-Ayarlari): künye + dil metinleri, SMTP testi.
  "api/settings",
  "api/system/smtp-test",
  // Kendi şifresini değiştirme (kasa Yöneticiler §4.5); diğer auth uçları
  // (login/refresh/logout) kendi Next rotalarından geçer, çerez orada yazılır.
  "api/auth/change-password",
];

function isAllowed(path: string): boolean {
  return ALLOWED_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
}

/**
 * Yol parçalarını ÇÖZÜP doğrular ve güvenli bir yol döndürür; şüpheli her
 * girdide `null` verir.
 *
 * NEDEN GEREKLİ — ayrıştırıcı farkı (parser differential):
 * Beyaz liste kontrolü daha önce ham parçalar üzerinde yapılıyordu. Yüzde
 * kodlanmış bir ayraç (`%2f`) bu kontrolden GEÇİYOR — çünkü dize hâlâ
 * "api/products/..." ile başlıyor gibi görünüyor — ama giden istekte backend
 * onu çözüp `..` geçişini uyguluyordu. Ölçülen sonuç:
 *
 *     /api/backend/api/auth/me                  -> 403  (doğru)
 *     /api/backend/api/products/..%2fauth%2fme  -> 200  (BEYAZ LİSTE AŞILDI)
 *     /api/backend/api/products/..%2f..%2fhealth-> 200  (API önekinin dışına çıktı)
 *
 * Yetki yükseltmesi değildi (backend kendi [Authorize] politikalarını
 * uygulamaya devam ediyor) ama vekilin TEK amacı olan "yalnızca bu uçlar
 * tarayıcıya açık" sınırı tamamen delinmişti.
 *
 * Kural: her parça tek seferde çözülür; çözülmüş hâlde ayraç, `.` veya `..`
 * içeren ya da boş kalan hiçbir parça kabul edilmez. Gerçek yollar
 * ("api/products/3/documents", "api/translations/12/ar") bu kuralın tamamen
 * içindedir.
 */
function safePath(segments: string[]): { decoded: string; encoded: string } | null {
  const parts: string[] = [];

  for (const raw of segments) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(raw);
    } catch {
      return null; // bozuk yüzde kodlaması
    }

    // Çözülmüş parçada ayraç varsa, gizlenmiş bir yol geçişidir.
    if (decoded.includes("/") || decoded.includes("\\")) return null;
    if (decoded === "" || decoded === "." || decoded === "..") return null;

    // Boş bayt ve diğer denetim karakterleri.
    for (let i = 0; i < decoded.length; i++) {
      const c = decoded.charCodeAt(i);
      if (c < 0x20 || c === 0x7f) return null;
    }

    parts.push(decoded);
  }

  if (parts.length === 0) return null;

  return {
    // Beyaz liste bunu görür.
    decoded: parts.join("/"),
    // Giden istek bunu kullanır; her parça yeniden kodlandığı için
    // backend'in göreceği yol beyaz listenin denetlediğiyle AYNIDIR.
    encoded: parts.map(encodeURIComponent).join("/"),
  };
}

async function forward(request: NextRequest, pathSegments: string[]) {
  const parsed = safePath(pathSegments);

  // Beyaz liste ÇÖZÜLMÜŞ yolu denetler, istek KODLANMIŞ yolu kullanır.
  // İkisi aynı parçalardan üretildiği için aralarında fark kalmaz.
  if (parsed === null || !isAllowed(parsed.decoded)) {
    return NextResponse.json(
      { error: "Bu yol vekil üzerinden çağrılamaz." },
      { status: 403 },
    );
  }

  const token = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;

  if (!token) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  const url = `${API_BASE_URL}/${parsed.encoded}${request.nextUrl.search}`;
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

    /*
     * GÖVDESİ OLMAYAN DURUM KODLARI.
     *
     * Fetch standardı bu kodlarla gövde taşınmasını yasaklar; sıfır uzunlukta
     * bir ArrayBuffer bile "gövde" sayılır ve Response kurucusu atar:
     *   "Response constructor: Invalid response status code 204"
     *
     * Hata catch bloğuna düşüyor ve istemciye 503 "API'ye ulaşılamadı" olarak
     * dönüyordu — yani BAŞARILI bir silme, ulaşılamayan sunucu gibi görünüyordu
     * (medya silme ve alt metin yazma uçlarının ikisi de 204 döner; ölçüldü).
     *
     * 304 de listede: ETag ile koşullu istek yapan çeviri paketi ucu bunu
     * döndürebilir.
     */
    const NULL_BODY_STATUSES = new Set([101, 103, 204, 205, 304]);
    const isNullBody = NULL_BODY_STATUSES.has(response.status);

    const responseBody = isNullBody ? null : await response.arrayBuffer();

    const responseHeaders = new Headers();

    // Gövde yoksa Content-Type da yazılmaz: boş bir yanıtı "application/json"
    // diye etiketlemek, istemciyi olmayan bir gövdeyi ayrıştırmaya davet eder.
    if (!isNullBody) {
      responseHeaders.set(
        "Content-Type",
        response.headers.get("content-type") ?? "application/json",
      );
    }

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
