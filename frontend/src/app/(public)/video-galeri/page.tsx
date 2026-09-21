import { PageHeaderStrip } from "@/components/public/PageHeaderStrip";
import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/public/PublicShell";
import { VideoPlayer } from "@/components/public/VideoPlayer";
import { chrome, resolveLocale, withLang, type LocaleCode } from "@/lib/locale";
import { API_BASE_URL } from "@/lib/auth";
import { getPublicCookieConsent, getPublicVideos, type PublicVideo } from "@/lib/public-api";
import { getTranslations, translator } from "@/lib/translations";

/**
 * Video galerisi — /video-galeri (kasa: Videolar §9'daki URL).
 *
 * ── OYNATICI IZGARADA DA TIKLAMAYLA YÜKLENİR ─────────────────────────────
 * Kasa §10: "bir sayfada 9 video varsa sayfa kullanılamaz hâle gelir."
 * Izgaradaki her kart yalnızca küçük resim; `<iframe>` ancak tıklanınca
 * DOM'a girer ve o da tek bir karta.
 */

const loadVideos = cache((lang: LocaleCode) => getPublicVideos(lang));
const loadBundle = cache((lang: LocaleCode) => getTranslations(lang));

/** Sayaç bildirimi istemciden gider; ziyaretçinin oturumu yok (bkz. VideoPlayer). */
const BROWSER_API_ORIGIN = process.env.NEXT_PUBLIC_API_BASE_URL ?? API_BASE_URL;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const lang = resolveLocale((await searchParams).lang).code;
  const tr = translator(await loadBundle(lang));

  return {
    title: tr("videos.meta.title", "Video Galeri · US Garlic Land"),
    description: tr(
      "videos.meta.description",
      "Taşköprü'deki üretim, hasat ve paketleme süreçlerinden videolar.",
    ),
  };
}

export default async function VideoGalleryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const lang = resolveLocale((await searchParams).lang).code;
  const t = chrome(lang);

  const [videos, bundle, consent] = await Promise.all([
    loadVideos(lang),
    loadBundle(lang),
    getPublicCookieConsent(),
  ]);

  const tr = translator(bundle);

  return (
    <PublicShell lang={lang}>
      <PageHeaderStrip pageKey="videos" className="bg-canvas px-6 pt-16 pb-12 md:pt-20">
        <div className="mx-auto max-w-[1440px]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sage-deep">
            <bdi>{tr("videos.intro.eyebrow", "US GARLIC LAND · Video Galeri")}</bdi>
          </p>

          <h1 className="mt-5 max-w-[20ch] text-[38px] leading-[1.08] font-semibold text-text-main md:text-[52px]">
            <bdi>{tr("videos.intro.heading", "Tarladan konteynere, kendi gözünüzle.")}</bdi>
          </h1>

          <p className="mt-6 max-w-[62ch] text-[16px] leading-7 text-text-muted">
            <bdi>
              {tr(
                "videos.intro.body",
                "Hasat, kurutma, ayıklama ve paketleme adımlarını videolarla izleyin. Tesisimizi yerinde görmek isterseniz bize yazın.",
              )}
            </bdi>
          </p>
        </div>
      </PageHeaderStrip>

      <section className="bg-canvas px-6 pb-20 md:pb-24">
        <div className="mx-auto max-w-[1440px]">
          {videos === null || videos.length === 0 ? (
            /*
             * Boş durum SAHTE İÇERİKLE DOLDURULMAZ (kasa: projede yerleşik
             * kural). Video yoksa bölüm bir yönlendirmeye dönüşür.
             */
            <p className="rounded border border-border-light bg-surface-subtle px-6 py-12 text-center text-[14px] leading-7 text-text-muted">
              <bdi>
                {tr(
                  "videos.empty",
                  "Henüz video yayınlanmadı. Üretim sürecimizi görmek isterseniz foto galerimize göz atabilir ya da bize yazabilirsiniz.",
                )}
              </bdi>
            </p>
          ) : (
            <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {videos.map((video) => (
                <li key={video.slug}>
                  <VideoCard
                    video={video}
                    lang={lang}
                    tr={tr}
                    apiOrigin={BROWSER_API_ORIGIN}
                    isConsentRequired={consent?.isEnabled ?? true}
                    retentionMonths={consent?.retentionMonths ?? 12}
                  />
                </li>
              ))}
            </ul>
          )}

          <div className="mt-12 flex flex-wrap items-center gap-3 border-t border-border-light pt-8">
            <p className="text-[14px] text-text-muted">
              <bdi>{tr("videos.closing.body", "Tesisimizi yerinde görmek ister misiniz?")}</bdi>
            </p>
            <Link
              href={withLang("/contact", lang)}
              className="inline-flex h-input-public items-center rounded bg-sage-deep px-5 text-[14px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary"
            >
              <bdi>{t.nav.contact}</bdi>
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}

function VideoCard({
  video,
  lang,
  tr,
  apiOrigin,
  isConsentRequired,
  retentionMonths,
}: {
  video: PublicVideo;
  lang: LocaleCode;
  tr: (key: string, fallback: string) => string;
  apiOrigin: string;
  isConsentRequired: boolean;
  retentionMonths: number;
}) {
  return (
    <article>
      <VideoPlayer
        video={video}
        apiOrigin={apiOrigin}
        isConsentRequired={isConsentRequired}
        retentionMonths={retentionMonths}
        texts={{
          play: tr("videos.play", "Videoyu oynat"),
          consentNotice: tr(
            "videos.consentNotice",
            "Oynatıcı {provider} üzerinden yüklenir ve çerez yazar. Çerez tercihlerinde onay vermediğiniz için burada yüklenmiyor.",
          ).replace("{provider}", video.provider),
          openOnProvider: tr("videos.openOnProvider", "{provider} üzerinde aç"),
        }}
      />

      <h2 className="mt-4 text-[17px] leading-[1.3] font-semibold text-text-main">
        <Link
          href={withLang(`/video/${video.slug}`, lang)}
          className="underline-offset-4 hover:underline"
        >
          <bdi>{video.title}</bdi>
        </Link>
      </h2>

      {video.summary && (
        <p className="mt-2 text-[14px] leading-6 text-text-muted">
          <bdi>{video.summary}</bdi>
        </p>
      )}
    </article>
  );
}
