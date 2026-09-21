import { PageHeaderStrip } from "@/components/public/PageHeaderStrip";
import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/public/PublicShell";
import { chrome, resolveLocale, withLang, type LocaleCode } from "@/lib/locale";
import { assetUrl, getPublicAlbums } from "@/lib/public-api";
import { getTranslations, hasUntranslatedPrefix, translator } from "@/lib/translations";

/**
 * Foto Galeri — /foto-galeri (kasa: Foto-Galeri §9'daki URL).
 *
 * Albüm kartları. Uç BOŞ ALBÜM DÖNDÜRMEZ, bu yüzden burada ayrıca ayıklama
 * yok: ziyaretçi hiçbir zaman içi boş bir karta tıklamaz.
 */

const loadBundle = cache((lang: LocaleCode) => getTranslations(lang));

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const lang = resolveLocale((await searchParams).lang).code;
  const tr = translator(await loadBundle(lang));

  return {
    title: tr("gallery.meta.title", "Foto Galeri · US Garlic Land"),
    description: tr(
      "gallery.meta.description",
      "Taşköprü tarlalarımızdan, hasattan, depolama ve paketleme tesisimizden fotoğraflar.",
    ),
  };
}

export default async function GalleryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const lang = resolveLocale(params.lang).code;
  const t = chrome(lang);

  const [albums, bundle] = await Promise.all([getPublicAlbums(lang), loadBundle(lang)]);
  const tr = translator(bundle);

  return (
    <PublicShell lang={lang}>
      {hasUntranslatedPrefix(bundle, "gallery.") && (
        <p className="border-b border-border-light bg-surface-subtle px-6 py-2 text-center text-[12px] text-text-muted">
          <bdi>{t.fallbackNotice}</bdi>
        </p>
      )}

      <PageHeaderStrip pageKey="gallery" className="bg-canvas px-6 pt-16 pb-12 md:pt-20 md:pb-16">
        <div className="mx-auto max-w-[1440px]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sage-deep">
            <bdi>{tr("gallery.intro.eyebrow", "US GARLIC LAND · Foto Galeri")}</bdi>
          </p>

          <h1 className="mt-5 max-w-[20ch] text-[38px] leading-[1.08] font-semibold text-text-main md:text-[52px]">
            <bdi>{tr("gallery.intro.heading", "Tarladan konteynere.")}</bdi>
          </h1>

          <p className="mt-6 max-w-[62ch] text-[16px] leading-7 text-text-muted">
            <bdi>
              {tr(
                "gallery.intro.body",
                "Üretim alanlarımızdan, hasattan, depolama ve paketleme aşamalarından fotoğraflar. Tesis ziyareti için iletişim formundan yazabilirsiniz.",
              )}
            </bdi>
          </p>
        </div>
      </PageHeaderStrip>

      <section className="bg-canvas px-6 pb-20 md:pb-24">
        <div className="mx-auto max-w-[1440px]">
          {albums === null ? (
            <p className="rounded border border-status-warning-fg/30 bg-status-warning-bg p-5 text-[14px] leading-6 text-status-warning-fg">
              <bdi>
                {tr("gallery.error.unavailable", "Albümler şu anda yüklenemiyor. Sayfayı birazdan yeniden açmayı deneyin.")}
              </bdi>
            </p>
          ) : albums.length === 0 ? (
            <p className="rounded border border-border-light bg-card p-5 text-[14px] leading-6 text-text-muted">
              <bdi>{tr("gallery.empty", "Bu dilde yayımlanmış albüm yok.")}</bdi>
            </p>
          ) : (
            <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {albums.map((album) => (
                <li key={album.slug}>
                  <Link
                    href={withLang(`/galeri/${album.slug}`, lang)}
                    className="group block overflow-hidden rounded-lg border border-border-light bg-card"
                  >
                    <div className="aspect-[4/3] border-b border-border-light bg-surface-subtle">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={assetUrl(album.coverUrl)}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover transition-opacity duration-[120ms] group-hover:opacity-90"
                      />
                    </div>
                    <div className="p-5">
                      <h2 className="text-[17px] leading-snug font-semibold text-text-main">
                        <bdi>{album.title}</bdi>
                      </h2>
                      <p className="mt-1 text-[12px] text-text-muted">
                        <bdi>
                          {album.photoCount} {tr("gallery.card.photos", "fotoğraf")}
                        </bdi>
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </PublicShell>
  );
}
