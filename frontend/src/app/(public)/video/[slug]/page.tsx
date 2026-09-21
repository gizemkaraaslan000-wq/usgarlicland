import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/public/PublicShell";
import { Breadcrumbs } from "@/components/public/Breadcrumbs";
import { VideoPlayer } from "@/components/public/VideoPlayer";
import { resolveLocale, withLang, type LocaleCode } from "@/lib/locale";
import { API_BASE_URL } from "@/lib/auth";
import { getPublicCookieConsent, getPublicVideo } from "@/lib/public-api";
import { getTranslations, translator } from "@/lib/translations";

/**
 * Video detayı — /video/[slug] (kasa: Videolar §7, §9).
 *
 * Yayınlanmamış video 404 döner (§14); uç zaten 404 veriyor, burada
 * `notFound()`'a çevriliyor.
 */

const loadVideo = cache((slug: string, lang: LocaleCode) => getPublicVideo(slug, lang));
const loadBundle = cache((lang: LocaleCode) => getTranslations(lang));

const BROWSER_API_ORIGIN = process.env.NEXT_PUBLIC_API_BASE_URL ?? API_BASE_URL;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const lang = resolveLocale(sp.lang).code;
  const video = await loadVideo(slug, lang);

  if (video === null) return { title: "US Garlic Land" };

  return {
    title: `${video.title} · US Garlic Land`,
    // Panelde girilmemişse UYDURULMAZ; alan boş kalır.
    description: video.metaDescription ?? undefined,
    openGraph: { images: [{ url: video.thumbnailUrl }] },
  };
}

export default async function VideoDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const lang = resolveLocale(sp.lang).code;

  const [video, bundle, consent] = await Promise.all([
    loadVideo(slug, lang),
    loadBundle(lang),
    getPublicCookieConsent(),
  ]);

  if (video === null) notFound();

  const tr = translator(bundle);
  const isConsentRequired = consent?.isEnabled ?? true;
  const retentionMonths = consent?.retentionMonths ?? 12;

  const playerTexts = {
    play: tr("videos.play", "Videoyu oynat"),
    consentNotice: tr(
      "videos.consentNotice",
      "Oynatıcı {provider} üzerinden yüklenir ve çerez yazar. Çerez tercihlerinde onay vermediğiniz için burada yüklenmiyor.",
    ).replace("{provider}", video.provider),
    openOnProvider: tr("videos.openOnProvider", "{provider} üzerinde aç"),
  };

  return (
    <PublicShell lang={lang}>
      {/*
        Video yapılandırılmış verisi — kasa §9: "arama sonuçlarında video
        küçük resmi göstermek değerlidir."

        SÜRE VE YÜKLEME TARİHİ YAZILMIYOR: ikisini de bilmiyoruz (platformdan
        çekmiyoruz) ve uydurma değer yapılandırılmış veride en kötü yerdedir —
        arama motoruna yanlış bilgi beyan etmek olurdu.
      */}
      <script
        type="application/ld+json"
        // Değerler JSON.stringify ile kaçışlanıyor; ham birleştirme yok.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "VideoObject",
            name: video.title,
            ...(video.summary ? { description: video.summary } : {}),
            thumbnailUrl: video.thumbnailUrl,
            embedUrl: video.watchUrl,
          }).replace(/</g, "\\u003c"),
        }}
      />

      <section className="bg-canvas px-6 pt-12 pb-8 md:pt-16">
        <div className="mx-auto max-w-[900px]">
          <Breadcrumbs
            lang={lang}
            label={tr("breadcrumb.label", "Sayfa yolu")}
            items={[
              { label: tr("videos.breadcrumb", "Video Galeri"), href: "/video-galeri" },
              { label: video.title, href: null },
            ]}
          />

          <h1 className="mt-6 max-w-[24ch] text-[32px] leading-[1.1] font-semibold text-text-main md:text-[44px]">
            <bdi>{video.title}</bdi>
          </h1>
        </div>
      </section>

      <section className="bg-canvas px-6 pb-12">
        <div className="mx-auto max-w-[900px]">
          <VideoPlayer
            video={video}
            apiOrigin={BROWSER_API_ORIGIN}
            isConsentRequired={isConsentRequired}
            retentionMonths={retentionMonths}
            texts={playerTexts}
          />

          {video.summary && (
            <p className="mt-6 max-w-[62ch] text-[16px] leading-7 text-text-muted">
              <bdi>{video.summary}</bdi>
            </p>
          )}
        </div>
      </section>

      {/* Kasa §7: "diğer videolar". Boşsa bölüm HİÇ ÇİZİLMEZ. */}
      {video.others.length > 0 && (
        <section className="bg-canvas px-6 pb-20 md:pb-24">
          <div className="mx-auto max-w-[900px] border-t border-border-light pt-10">
            <h2 className="text-[20px] font-semibold text-text-main">
              <bdi>{tr("videos.others", "Diğer videolar")}</bdi>
            </h2>

            <ul className="mt-6 grid gap-6 sm:grid-cols-2">
              {video.others.slice(0, 4).map((other) => (
                <li key={other.slug}>
                  <Link
                    href={withLang(`/video/${other.slug}`, lang)}
                    className="group block"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={other.thumbnailUrl}
                      alt=""
                      loading="lazy"
                      className="aspect-video w-full rounded-lg border border-border-light object-cover"
                    />
                    <span className="mt-3 block text-[15px] font-semibold text-text-main underline-offset-4 group-hover:underline">
                      <bdi>{other.title}</bdi>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </PublicShell>
  );
}
