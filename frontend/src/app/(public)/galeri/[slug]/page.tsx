import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/public/PublicShell";
import { AlbumGallery } from "@/components/public/Lightbox";
import { Breadcrumbs } from "@/components/public/Breadcrumbs";
import { chrome, resolveLocale, withLang, type LocaleCode } from "@/lib/locale";
import { assetUrl, getPublicAlbum } from "@/lib/public-api";
import { getTranslations, translator } from "@/lib/translations";

/**
 * Albüm detayı — /galeri/[slug] (kasa: Foto-Galeri §9'daki URL).
 *
 * Uç yayınlanmamış ya da boş albüm için 404 döner (kasa §8); burada o
 * `notFound()`'a çevriliyor. Işık kutusu istemci bileşeni, ızgara sunucuda.
 */

const loadAlbum = cache((slug: string, lang: LocaleCode) => getPublicAlbum(slug, lang));
const loadBundle = cache((lang: LocaleCode) => getTranslations(lang));

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const lang = resolveLocale(sp.lang).code;
  const album = await loadAlbum(slug, lang);

  if (album === null) return { title: "US Garlic Land" };

  return {
    title: `${album.title} · US Garlic Land`,
    // Meta açıklama panelde girilmemişse UYDURULMAZ; alan boş kalır.
    description: album.metaDescription ?? undefined,
    openGraph: { images: [{ url: assetUrl(album.coverUrl) }] },
  };
}

export default async function AlbumPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const lang = resolveLocale(sp.lang).code;
  const t = chrome(lang);

  const [album, bundle] = await Promise.all([loadAlbum(slug, lang), loadBundle(lang)]);

  // Yayınlanmamış, boş ya da hiç olmayan albüm: hepsi 404. Ziyaretçiye
  // "bu albüm taslak" demek, olmayan içeriğin varlığını sızdırmak olurdu.
  if (album === null) notFound();

  const tr = translator(bundle);

  return (
    <PublicShell lang={lang}>
      <section className="bg-canvas px-6 pt-12 pb-8 md:pt-16">
        <div className="mx-auto max-w-[1440px]">
          {/*
            Geri bağlantısı yerine KIRINTI (kasa: Sayfa-Basliklari §1, §4.4).
            "← Tüm albümler" nereden gelindiğini söylüyordu, nerede
            olunduğunu değil; kırıntı ikisini birden söyler ve ürün detayıyla
            aynı yapıyı kullanır.
          */}
          <Breadcrumbs
            lang={lang}
            label={tr("breadcrumb.label", "Sayfa yolu")}
            items={[
              { label: tr("gallery.back", "Tüm albümler"), href: "/foto-galeri" },
              { label: album.title, href: null },
            ]}
          />

          <h1 className="mt-6 max-w-[24ch] text-[32px] leading-[1.1] font-semibold text-text-main md:text-[44px]">
            <bdi>{album.title}</bdi>
          </h1>

          {album.metaDescription && (
            <p className="mt-4 max-w-[62ch] text-[16px] leading-7 text-text-muted">
              <bdi>{album.metaDescription}</bdi>
            </p>
          )}

          <p className="mt-4 text-[12px] text-text-muted">
            <bdi>
              {album.photos.length} {tr("gallery.card.photos", "fotoğraf")}
            </bdi>
          </p>
        </div>
      </section>

      <section className="bg-canvas px-6 pb-20 md:pb-24">
        <div className="mx-auto max-w-[1440px]">
          <AlbumGallery photos={album.photos} title={album.title} />
        </div>
      </section>

      <section className="bg-canvas px-6 pb-20">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-3 border-t border-border-light pt-8">
          <p className="text-[14px] text-text-muted">
            <bdi>{tr("gallery.closing.body", "Tesisimizi yerinde görmek ister misiniz?")}</bdi>
          </p>
          <Link
            href={withLang("/contact", lang)}
            className="inline-flex h-input-public items-center rounded bg-sage-deep px-5 text-[14px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary"
          >
            <bdi>{t.nav.contact}</bdi>
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}
