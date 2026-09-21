import { PageHeaderStrip } from "@/components/public/PageHeaderStrip";
import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/public/PublicShell";
import { chrome, resolveLocale, withLang, type LocaleCode } from "@/lib/locale";
import { assetUrl, getPublicCatalogs, type PublicCatalogItem } from "@/lib/public-api";
import { getTranslations, hasUntranslatedPrefix, translator } from "@/lib/translations";

/**
 * E-Katalog — /e-katalog (kasa: Kataloglar modülü, §9'daki URL).
 *
 * Kapak ızgarası. Ana sayfa vitrini YOK: kasa §7, katalog aranarak bulunan
 * bir içeriktir, ana sayfada yeri yoktur.
 *
 * İki hedef tipi tek düğmeye iner: uç `targetUrl` alanını her iki tip için de
 * tam adres olarak döndürüyor, bu sayfa ayrım yapmak zorunda kalmıyor. Tek
 * fark davranışta: dış bağlantı yeni sekmede ve `rel="noopener"` ile açılır
 * (kasa §4.2), dosya aynı sekmede görüntülenir.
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
    title: tr("catalog.meta.title", "E-Katalog · US Garlic Land"),
    description: tr(
      "catalog.meta.description",
      "Ürün kataloglarımızı ve tanıtım dosyalarımızı indirin.",
    ),
  };
}

type Tr = (key: string, kodIcindekiTurkce: string) => string;

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const lang = resolveLocale(params.lang).code;
  const t = chrome(lang);

  const [items, bundle] = await Promise.all([getPublicCatalogs(lang), loadBundle(lang)]);
  const tr = translator(bundle);

  return (
    <PublicShell lang={lang}>
      {hasUntranslatedPrefix(bundle, "catalog.") && (
        <p className="border-b border-border-light bg-surface-subtle px-6 py-2 text-center text-[12px] text-text-muted">
          <bdi>{t.fallbackNotice}</bdi>
        </p>
      )}

      <PageHeaderStrip pageKey="catalogs" className="bg-canvas px-6 pt-16 pb-12 md:pt-20 md:pb-16">
        <div className="mx-auto max-w-[1440px]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sage-deep">
            <bdi>{tr("catalog.intro.eyebrow", "US GARLIC LAND · E-Katalog")}</bdi>
          </p>

          <h1 className="mt-5 max-w-[20ch] text-[38px] leading-[1.08] font-semibold text-text-main md:text-[52px]">
            <bdi>{tr("catalog.intro.heading", "Kataloglar ve dosyalar.")}</bdi>
          </h1>

          <p className="mt-6 max-w-[62ch] text-[16px] leading-7 text-text-muted">
            <bdi>
              {tr(
                "catalog.intro.body",
                "Ürün kataloğumuz, ambalaj föyümüz ve tanıtım dosyalarımız burada. Fiyat için teklif formunu kullanın; fiyatlar sevkiyat koşullarına göre değişir.",
              )}
            </bdi>
          </p>
        </div>
      </PageHeaderStrip>

      <section className="bg-canvas px-6 pb-20 md:pb-24">
        <div className="mx-auto max-w-[1440px]">
          {items === null ? (
            <Notice tone="warning">
              {tr(
                "catalog.error.unavailable",
                "Kataloglar şu anda yüklenemiyor. Sayfayı birazdan yeniden açmayı deneyin.",
              )}
            </Notice>
          ) : items.length === 0 ? (
            <Notice tone="muted">
              {tr(
                "catalog.empty",
                "Bu dilde yayımlanmış katalog yok. Teklif formundan katalog talep edebilirsiniz.",
              )}
            </Notice>
          ) : (
            <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item) => (
                <CatalogCard key={item.slug} item={item} tr={tr} lang={lang} />
              ))}
            </ul>
          )}

          <div className="mt-12 flex flex-wrap items-center gap-3 border-t border-border-light pt-8">
            <p className="text-[14px] text-text-muted">
              <bdi>{tr("catalog.closing.body", "Aradığınız dosya burada yoksa bize yazın.")}</bdi>
            </p>
            <Link
              href={withLang("/contact", lang)}
              className="inline-flex h-input-public items-center rounded border border-border-light px-5 text-[14px] font-semibold text-text-main transition-colors duration-[120ms] hover:bg-surface-subtle"
            >
              <bdi>{tr("catalog.closing.contact", "İletişim")}</bdi>
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}

function CatalogCard({ item, tr, lang }: { item: PublicCatalogItem; tr: Tr; lang: LocaleCode }) {
  const isLink = item.targetType === "Link";
  const href = isLink ? item.targetUrl : assetUrl(item.targetUrl);

  return (
    <li className="flex flex-col overflow-hidden rounded-lg border border-border-light bg-card">
      <div className="aspect-[3/4] border-b border-border-light bg-surface-subtle">
        {/*
          next/image kullanılmıyor: görseller backend depo alanından mutlak URL
          olarak geliyor. Aynı gerekçe ProductCard'da yazılı.
          Kasa §7: kapak görselleri TEMBEL yüklenir.
        */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={assetUrl(item.coverUrl)}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover"
        />
      </div>

      <div className="flex flex-1 flex-col p-6">
        <h2 className="text-[17px] leading-snug font-semibold text-text-main">
          <bdi>{item.title}</bdi>
        </h2>

        {/*
          Kasa §8 mobil notu: "dosya boyutu önceden gösterilmeli — kullanıcı
          mobil veriyle 40 MB indirmek istemeyebilir." Bağlantı hedefinde boyut
          bilinmez, o yüzden satır sadece dosya hedefinde çıkar.
        */}
        <p className="mt-2 text-[12px] text-text-muted">
          {isLink ? (
            <bdi>{tr("catalog.card.external", "Dış bağlantı")}</bdi>
          ) : (
            <bdi>
              PDF
              {item.fileSizeBytes !== null && ` · ${formatBytes(item.fileSizeBytes, lang)}`}
              {item.pageCount !== null &&
                ` · ${item.pageCount} ${tr("catalog.card.pages", "sayfa")}`}
            </bdi>
          )}
        </p>

        <a
          href={href}
          // Kasa §4.2: dış bağlantı yeni sekmede ve noopener ile.
          {...(isLink ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          className="mt-5 inline-flex h-input-public items-center justify-center rounded bg-sage-deep px-5 text-[14px] font-semibold text-card transition-colors duration-[120ms] ease-out hover:bg-sage-secondary"
        >
          <bdi>
            {isLink
              ? tr("catalog.card.open", "Bağlantıyı açın")
              : tr("catalog.card.view", "Kataloğu görüntüleyin")}
          </bdi>
        </a>
      </div>
    </li>
  );
}

/** Boyutu okunur birime çevirir; ondalık ayracı sitenin diline göre (TR 2,4 · EN 2.4). */
function formatBytes(bytes: number, lang: LocaleCode): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${new Intl.NumberFormat(lang, { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(kb / 1024)} MB`;
}

function Notice({ tone, children }: { tone: "warning" | "muted"; children: React.ReactNode }) {
  const className =
    tone === "warning"
      ? "rounded border border-status-warning-fg/30 bg-status-warning-bg p-5 text-status-warning-fg"
      : "rounded border border-border-light bg-card p-5 text-text-muted";

  return (
    <p className={`${className} text-[14px] leading-6`}>
      <bdi>{children}</bdi>
    </p>
  );
}
