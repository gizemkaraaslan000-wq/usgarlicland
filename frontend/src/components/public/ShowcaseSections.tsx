import Link from "next/link";
import { Icon } from "@/components/icons/IconSet";
import { formatCounterValue } from "@/lib/counterFormat";
import { withLang, type LocaleCode } from "@/lib/locale";
import {
  assetUrl,
  type PublicAlbumSummary,
  type PublicFaqItem,
  type PublicSiteCounter,
  type PublicSiteFeature,
} from "@/lib/public-api";

/**
 * Ana sayfadaki vitrin blokları: özellik kartları, rakam şeridi, SSS özeti.
 *
 * ÜÇÜ DE SUNUCU BİLEŞENİDİR ve hiç JavaScript göndermez.
 *
 * ── BOŞ DURUM: BÖLÜM HİÇ BASILMAZ ────────────────────────────────────────
 * Kasa üç notta da aynı şeyi söylüyor (SSS §3, Sayaçlar §3, Özellikler §3):
 * yayında kayıt yoksa bölüm gizlenir. Başlığı basıp altını boş bırakmak,
 * sayfada sebebi anlaşılmayan bir delik açar.
 */

type Tr = (key: string, kodIcindekiTurkce: string) => string;

/* ── Özellikler (Neden biz) ───────────────────────────────────────────── */

export function FeatureGrid({ items, tr }: { items: PublicSiteFeature[]; tr: Tr }) {
  if (items.length === 0) return null;

  return (
    <section className="bg-card px-6 py-16 md:py-20">
      <div className="mx-auto max-w-[1440px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
          <bdi>{tr("features.eyebrow", "Neden US Garlic Land")}</bdi>
        </p>
        <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />

        {/*
          Izgara 3'lü (kasa §4.3): 4 madde masaüstünde 3+1 değil, 2x2 ya da 4'lü
          dizilsin diye lg'de 4 sütuna çıkıyor. Kayıt sayısı ne olursa olsun
          kartlar eşit genişlikte kalır, "2 boş" görüntüsü oluşmaz.
        */}
        <ul className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item) => (
            <li key={item.slug}>
              <span className="inline-flex text-sage-deep">
                <Icon name={item.iconKey} className="size-7" />
              </span>
              <h3 className="mt-4 text-[17px] leading-snug font-semibold text-text-main">
                <bdi>{item.title}</bdi>
              </h3>
              {item.summary && (
                <p className="mt-2 text-[14px] leading-6 text-text-muted">
                  <bdi>{item.summary}</bdi>
                </p>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ── Sayaçlar ─────────────────────────────────────────────────────────── */

/**
 * Rakam şeridi.
 *
 * ── ANİMASYON YOK, BİLİNÇLİ ──────────────────────────────────────────────
 * Kasa §4.6 ve §14 animasyon için üç şart koyuyor: görünürlükte başlamalı,
 * hareket azaltma tercihinde çalışmamalı, ekran okuyucu ara değerleri
 * okumamalı. Üçü de istemci tarafı iş demek.
 *
 * Kasa §9 ve §14'ün asıl şartı ise şu: "Rakam JavaScript kapalıyken de
 * görünmeli." Rakamı sunucuda basıp animasyonu hiç kurmamak bu şartı
 * karşılıyor, diğer üçünü konusuz bırakıyor ve sayfaya tek satır JavaScript
 * eklemiyor. `isAnimated` alanı yine de saklanıyor: biçimlendirmeyi o
 * belirliyor (yıl gruplanmaz) ve animasyon eklenirse kontrol hazır.
 */
export function CounterStrip({
  items,
  lang,
  tr,
}: {
  items: PublicSiteCounter[];
  lang: LocaleCode;
  tr: Tr;
}) {
  if (items.length === 0) return null;

  return (
    <section className="bg-sage-dark px-6 py-14 md:py-16">
      <div className="mx-auto max-w-[1440px]">
        <h2 className="sr-only">{tr("counters.heading", "Rakamlarla US Garlic Land")}</h2>

        <dl className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item) => (
            <div key={item.slug}>
              {item.iconKey && (
                <span className="inline-flex text-[#D5DCC8]">
                  <Icon name={item.iconKey} className="size-6" />
                </span>
              )}
              <dd className="mt-3 text-[36px] leading-none font-semibold tabular-nums text-white md:text-[42px]">
                <bdi dir="ltr">
                  {formatCounterValue(item.value, item.isAnimated, lang)}
                  {item.suffix}
                </bdi>
              </dd>
              <dt className="mt-2 text-[14px] leading-6 text-[#D5DCC8]">
                <bdi>{item.label}</bdi>
              </dt>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/* ── SSS özeti ────────────────────────────────────────────────────────── */

/**
 * Ana sayfadaki soru şeridi: yalnızca "ana sayfada göster" işaretli sorular.
 * Cevaplar burada açılmaz, tam listeye götürür — ana sayfa bir SSS sayfası
 * değildir (kasa §7: vitrin seçili soruları gösterir).
 */
export function FaqTeaser({
  items,
  lang,
  tr,
}: {
  items: PublicFaqItem[];
  lang: LocaleCode;
  tr: Tr;
}) {
  if (items.length === 0) return null;

  return (
    <section className="bg-canvas px-6 py-16 md:py-20">
      <div className="mx-auto max-w-[1440px]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
              <bdi>{tr("faq.teaser.eyebrow", "Sık Sorulan Sorular")}</bdi>
            </p>
            <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />
            <h2 className="mt-6 max-w-[24ch] text-[26px] leading-tight font-semibold text-text-main md:text-[32px]">
              <bdi>{tr("faq.teaser.heading", "Alıcıların en çok sorduğu şeyler.")}</bdi>
            </h2>
          </div>

          <Link
            href={withLang("/sss", lang)}
            className="text-[14px] font-medium text-sage-deep underline-offset-4 hover:underline"
          >
            <bdi>{tr("faq.teaser.all", "Tüm soruları görün")}</bdi>
          </Link>
        </div>

        {/*
          Her madde kendi çapasına gider (#soru-<slug>): alıcı ana sayfadan
          tıkladığı sorunun cevabını açık bulur (kasa §4.5).
        */}
        <ul className="mt-8 divide-y divide-border-light border-y border-border-light">
          {items.map((item) => (
            <li key={item.slug}>
              <Link
                href={`${withLang("/sss", lang)}#soru-${item.slug}`}
                className="flex items-start justify-between gap-4 py-4 text-[16px] text-text-main transition-colors duration-[120ms] hover:text-sage-deep"
              >
                <bdi>{item.question}</bdi>
                <span aria-hidden="true" className="mt-1 shrink-0 text-sage-deep">
                  <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ── Foto galeri vitrini ──────────────────────────────────────────────── */

/**
 * Kasa Foto-Galeri §7 "Vitrin": `anaSayfadaGoster` işaretli albümler.
 * Uç ve bayrak vardı ama ana sayfa hiç çağırmıyordu; panelde "ana sayfada
 * göster" işaretlemek hiçbir şey yapmıyordu. Boşsa bölüm basılmaz.
 */
export function AlbumTeaser({
  albums,
  lang,
  tr,
}: {
  albums: PublicAlbumSummary[];
  lang: LocaleCode;
  tr: Tr;
}) {
  if (albums.length === 0) return null;

  return (
    <section className="bg-card px-6 py-16 md:py-20">
      <div className="mx-auto max-w-[1440px]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
              <bdi>{tr("gallery.teaser.eyebrow", "Foto Galeri")}</bdi>
            </p>
            <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />
            <h2 className="mt-6 max-w-[24ch] text-[26px] leading-tight font-semibold text-text-main md:text-[32px]">
              <bdi>{tr("gallery.teaser.heading", "Tarladan konteynere.")}</bdi>
            </h2>
          </div>

          <Link
            href={withLang("/foto-galeri", lang)}
            className="text-[14px] font-medium text-sage-deep underline-offset-4 hover:underline"
          >
            <bdi>{tr("gallery.teaser.all", "Tüm albümler")}</bdi>
          </Link>
        </div>

        <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {albums.map((album) => (
            <li key={album.slug}>
              <Link
                href={withLang(`/galeri/${album.slug}`, lang)}
                className="group block overflow-hidden rounded-lg border border-border-light bg-canvas"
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
                <p className="px-5 py-4 text-[16px] font-medium text-text-main group-hover:text-sage-deep">
                  <bdi>{album.title}</bdi>
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
