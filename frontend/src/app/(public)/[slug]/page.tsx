import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { PublicShell } from "@/components/public/PublicShell";
import { Breadcrumbs } from "@/components/public/Breadcrumbs";
import { chrome, resolveLocale, withLang, type LocaleCode } from "@/lib/locale";
import { assetUrl, getPublicPage, type PublicPage } from "@/lib/public-api";

/**
 * Serbest içerik sayfası — kasa: HTML-Sayfalar.
 *
 * ── ADRES `/<slug>`, `/sayfa/<slug>` DEĞİL ───────────────────────────────
 * Kasa §9 iki deseni de sayıp "ikincisi daha temizdir ama rezerve adres
 * kontrolünü zorunlu kılar" diyor. Kontrol backend'de var
 * (Application/Content/ReservedSlugs.cs), bu yüzden temiz desen seçildi.
 *
 * Next sabit segmentleri dinamik olana TERCİH EDER: `/products`, `/about`,
 * `/admin` kendi dosyalarına gider, buraya düşmez. Yine de rezerve liste
 * gerekli — orada bir sayfa açılırsa hiç görünmeyeceği için içerikçi
 * "kaydettim ama açılmıyor" derdi.
 *
 * ── ESKİ ADRES 301 İLE YENİYE GİDER (§4.2) ───────────────────────────────
 * Yasal sayfanın adresi e-postalarda ve sözleşmelerde geçer; slug değişince
 * 404 vermek o bağlantıların hepsini kırardı.
 *
 * ── GÖVDE `dangerouslySetInnerHTML` İLE BASILIR ──────────────────────────
 * Tek güvence sunucudaki temizleyicidir (PageHtmlSanitizer): script, style,
 * iframe ve `style`/`class`/`id` öznitelikleri veritabanına HİÇ girmez.
 * Burada ikinci bir temizlik yapılmıyor çünkü istemci tarafı temizleme,
 * sunucudaki listenin gevşetildiği gün sessizce yanlış güven verirdi.
 */

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const lang = resolveLocale((await searchParams).lang).code;
  const result = await getPublicPage((await params).slug, lang);

  if (result.kind !== "page") return {};

  const { page } = result;

  return {
    title: `${page.title} · US Garlic Land`,
    ...(page.metaDescription ? { description: page.metaDescription } : {}),
    // Kasa §2 "aramaMotoruDisinda": teşekkür/ara sayfalar indekslenmemeli.
    ...(page.excludeFromSearch ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function FreeFormPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const lang = resolveLocale(query.lang).code;

  const result = await getPublicPage(slug, lang);

  if (result.kind === "moved") {
    // Dil parametresi korunur: eski adrese İngilizce gelen ziyaretçi yeni
    // adreste de İngilizce görmeli.
    permanentRedirect(withLang(`/${result.slug}`, lang));
  }

  if (result.kind === "missing") notFound();

  return (
    <PublicShell lang={lang}>
      <Article page={result.page} lang={lang} />
    </PublicShell>
  );
}

function Article({ page, lang }: { page: PublicPage; lang: LocaleCode }) {
  const t = chrome(lang);
  const hero = page.heroImageUrl ? assetUrl(page.heroImageUrl) : null;

  return (
    <article className="bg-canvas pb-20 md:pb-24">
      {/*
        ── Başlık şeridi (kasa: Sayfa-Basliklari) ──
        Görsel seçilmişse koyu bir şerit, seçilmemişse sayfanın normal
        zemini. İkisi de aynı bileşende; ayrı bir "varsayılan şerit" dalı
        yazmak §4.2'nin ("anahtar bulunamazsa varsayılanla render et")
        karşılığıdır ama burada koşul görselin varlığı.

        Görsel `<img>` DEĞİL, CSS arka planı — kasa §9: şerit görseli
        dekoratiftir, `alt` metni yoktur ve içerik akışına girmez.
      */}
      <header
        className={
          hero
            ? "relative isolate overflow-hidden bg-sage-dark px-6 pt-16 pb-14 md:pt-20 md:pb-16"
            : "px-6 pt-16 md:pt-20"
        }
      >
        {hero && (
          <>
            <div
              aria-hidden="true"
              className="absolute inset-0 -z-10 bg-cover bg-center"
              style={{ backgroundImage: `url(${JSON.stringify(hero)})` }}
            />
            {/*
              Okunabilirlik perdesi. Görsel panelden geliyor ve açık da
              koyu da olabilir; perde olmadan başlığın kontrastı garanti
              edilemez (DESIGN_SYSTEM: metin kontrastı rastlantıya
              bırakılmaz).
            */}
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-sage-dark/70" />
          </>
        )}

        <div className="mx-auto max-w-[760px]">
          {/* Kasa: Sayfa-Basliklari §1 — iç sayfanın tepesinde sayfa yolu. */}
          <Breadcrumbs
            lang={lang}
            label={t.breadcrumbLabel}
            items={[
              { label: t.nav.home, href: "/" },
              { label: page.title, href: null },
            ]}
            className={`mb-8 text-[13px] ${hero ? "text-canvas/75" : "text-text-muted"}`}
          />

          <h1
            className={`max-w-[24ch] text-[34px] leading-[1.12] font-semibold md:text-[46px] ${
              hero ? "text-canvas" : "text-text-main"
            }`}
          >
            <bdi>{page.title}</bdi>
          </h1>

          {/*
            Kasa §2: "yasal metinlerde 'son güncelleme' göstermek gerekir."
            Tarih yoksa satır HİÇ ÇİZİLMEZ — uydurma bir tarih, hukuki bir
            metinde en kötü yalandır.
          */}
          {page.contentUpdatedAt && (
            <p className={`mt-4 text-[13px] ${hero ? "text-canvas/75" : "text-text-muted"}`}>
              {t.lastUpdated}{" "}
              <time dateTime={page.contentUpdatedAt}>
                {formatDate(page.contentUpdatedAt, lang)}
              </time>
            </p>
          )}

          {!hero && <div aria-hidden="true" className="mt-8 h-px w-16 bg-gold-accent" />}
        </div>
      </header>

      <div className="mx-auto max-w-[760px] px-6">
        <div
          className="page-prose mt-10"
          // Güvence sunucudaki temizleyici; bkz. dosya başı.
          dangerouslySetInnerHTML={{ __html: page.body }}
        />
      </div>
    </article>
  );
}

/** Ayrıştırılamayan damga OLDUĞU GİBİ döner; tarih uydurulmaz. */
function formatDate(iso: string, lang: LocaleCode): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  return new Intl.DateTimeFormat(lang === "tr" ? "tr-TR" : lang, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Istanbul",
  }).format(date);
}
