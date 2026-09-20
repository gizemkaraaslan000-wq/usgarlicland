import { NextResponse, type NextRequest } from "next/server";
import { apiGet } from "@/lib/api";
import type { PageDetail } from "@/lib/api-types";

/**
 * Serbest sayfanın önizlemesi — kasa: HTML-Sayfalar §6 ("Sayfayı ön yüzde
 * önizlemek").
 *
 * ── NEDEN AYRI ADRES ─────────────────────────────────────────────────────
 * Public sayfa yalnızca YAYINDAKİ kayıtları gösterir (§8: yayınlanmamış sayfa
 * 404). Taslak bir sayfayı yayına almadan görmenin başka yolu yok — ve yasal
 * bir metni görmeden yayına almak istenmez.
 *
 * ── NEDEN PANELİN DOM'UNA BASILMIYOR ─────────────────────────────────────
 * Gövde HTML. Panelin kendi sayfasına gömmek, panelde XSS açardı. Burada
 * basılan gövde SUNUCUDA TEMİZLENMİŞ olandır (kaydedilmiş hâli), ayrı bir
 * belge olarak döner ve panelin JavaScript'iyle aynı bağlamı paylaşmaz.
 *
 * ── /admin ALTINDA ───────────────────────────────────────────────────────
 * Oturum kapısı buraya da uygulanır; taslak metin oturumsuz görülemez.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const result = await apiGet<PageDetail>(`/api/pages/${id}`);

  if (!result.ok) {
    return new NextResponse(shell("Sayfa okunamadı", `<p>${escapeHtml(result.error)}</p>`), {
      status: result.status === 404 ? 404 : 502,
      headers: htmlHeaders(),
    });
  }

  const wanted = request.nextUrl.searchParams.get("lang");
  const texts = result.data.texts;

  // İstenen dil, yoksa gövdesi dolu ilk dil, o da yoksa ilk satır.
  const text =
    texts.find((t) => t.languageCode === wanted) ??
    texts.find((t) => t.body.trim().length > 0) ??
    texts[0];

  if (!text || text.body.trim().length === 0) {
    return new NextResponse(
      shell(
        result.data.internalName,
        "<p>Bu sayfanın hiçbir dilde içeriği girilmemiş. Önizlenecek bir şey yok.</p>",
      ),
      { headers: htmlHeaders() },
    );
  }

  const switcher = texts
    .map((t) => {
      const filled = t.body.trim().length > 0;
      const label = `${t.languageCode.toUpperCase()}${filled ? "" : " (boş)"}`;
      return t.languageCode === text.languageCode
        ? `<strong>${escapeHtml(label)}</strong>`
        : `<a href="?lang=${encodeURIComponent(t.languageCode)}">${escapeHtml(label)}</a>`;
    })
    .join(" · ");

  return new NextResponse(
    shell(
      text.title || result.data.internalName,
      `<h1>${escapeHtml(text.title || result.data.internalName)}</h1>${text.body}`,
      switcher,
      result.data.status !== "Published",
    ),
    { headers: htmlHeaders() },
  );
}

function htmlHeaders() {
  return {
    "Content-Type": "text/html; charset=utf-8",
    // Taslak metin arama motoruna gitmemeli; sayfa zaten /admin altında ve
    // robots.txt orayı kapatıyor, bu üçüncü kilit.
    "X-Robots-Tag": "noindex, nofollow",
    "Cache-Control": "no-store",
  };
}

/**
 * Önizleme kabuğu. Public sayfanın `.page-prose` kuralları burada ELLE
 * tekrarlanıyor: önizleme, sitenin CSS paketini yüklemeden açılmalı ki
 * kaydedilen metin her koşulda görülebilsin.
 */
function shell(title: string, content: string, switcher = "", isDraft = false): string {
  return `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Önizleme · ${escapeHtml(title)}</title>
<style>
  :root { color-scheme: light }
  * { box-sizing: border-box }
  body {
    margin: 0; padding: 32px 24px 64px;
    background: #f4f6f0; color: #5a6250;
    font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    font-size: 16px; line-height: 1.75;
  }
  .wrap { max-width: 760px; margin: 0 auto }
  .bar {
    margin: 0 0 24px; padding: 8px 12px;
    background: #fff; border: 1px solid #c3cbb8; border-radius: 4px;
    font-size: 12px; color: #5a6250;
  }
  .bar a { color: #5b6749 }
  .draft {
    margin: 0 0 16px; padding: 8px 12px; border-radius: 4px;
    background: #f6efd8; border: 1px solid rgba(140,133,23,.4);
    color: #6b6412; font-size: 12px;
  }
  h1 { color: #2b2f26; font-size: 34px; line-height: 1.12; font-weight: 600; margin: 0 0 24px }
  h2, h3, h4 { color: #2b2f26; font-weight: 600; line-height: 1.25; margin: 2em 0 .75em }
  h2 { font-size: 24px } h3 { font-size: 19px } h4 { font-size: 16px }
  p { margin: 0 0 1.25em }
  strong, b { color: #2b2f26; font-weight: 600 }
  ul, ol { margin: 0 0 1.25em; padding-inline-start: 1.5em }
  li { margin: .35em 0 }
  a { color: #5b6749 }
  blockquote { margin: 1.5em 0; padding-inline-start: 1.25em; border-inline-start: 2px solid #8c8517; color: #2b2f26 }
  hr { margin: 2.5em 0; border: 0; border-top: 1px solid #c3cbb8 }
  table { display: block; overflow-x: auto; max-width: 100%; border-collapse: collapse; margin: 0 0 1.5em; font-size: 14px }
  th, td { border: 1px solid #c3cbb8; padding: 8px 12px; text-align: start; vertical-align: top }
  th { color: #2b2f26; font-weight: 600 }
</style>
</head>
<body>
<div class="wrap">
  <p class="bar">Önizleme — kaydedilmiş içerik${switcher ? ` · ${switcher}` : ""}</p>
  ${isDraft ? '<p class="draft">Bu sayfa yayında değil; ziyaretçiler göremiyor.</p>' : ""}
  ${content}
</div>
</body>
</html>`;
}

/** Başlık ve hata metni kaçışlanır; gövde zaten sunucuda temizlenmiş HTML. */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
