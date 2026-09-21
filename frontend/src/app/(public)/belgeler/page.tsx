import { PageHeaderStrip } from "@/components/public/PageHeaderStrip";
import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/public/PublicShell";
import { CertificateGallery } from "@/components/public/CertificateGallery";
import { chrome, resolveLocale, withLang, type LocaleCode } from "@/lib/locale";
import { getPublicCertificates } from "@/lib/public-api";
import {
  CERTIFICATE_LABEL_KEYS,
  certificateLabels,
  toCertificateViews,
} from "@/lib/certificates";
import { getTranslations, hasUntranslated, translator } from "@/lib/translations";

/**
 * Belgeler — /belgeler (kasa: Belgeler §9'daki URL).
 *
 * Yayındaki TÜM belgeler (§7 "Liste"). Ana sayfa şeridi ve /quality aynı
 * galeriyi kullanır; tek fark şeridin sayı sınırı ve ayrıntı göstermemesi.
 *
 * ── İNDEKSLENİR ──────────────────────────────────────────────────────────
 * Kasa §9: "Belgeler güven unsuru olduğundan sayfanın indekslenmesi
 * istenir." Sitemap'in STATIC_ROUTES listesinde.
 *
 * ── BOŞ DURUM ────────────────────────────────────────────────────────────
 * Ana sayfa ve /quality'de alan GİZLENİR (§3). Bu sayfa ise adresle doğrudan
 * açılabilir; burada boş bir ızgara yerine dürüst bir satır çıkar. Belge adı
 * ya da numarası UYDURULMAZ.
 */

const loadBundle = cache((lang: LocaleCode) => getTranslations(lang));

const PAGE_KEYS = [
  "certificates.meta.title",
  "certificates.meta.description",
  "certificates.intro.eyebrow",
  "certificates.intro.heading",
  "certificates.intro.body",
  "quality.certificates.empty",
  ...CERTIFICATE_LABEL_KEYS,
];

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const lang = resolveLocale((await searchParams).lang).code;
  const tr = translator(await loadBundle(lang));

  return {
    title: tr("certificates.meta.title", "Belgeler · US Garlic Land"),
    description: tr(
      "certificates.meta.description",
      "US Garlic Land'in kalite ve gıda güvenliği belgeleri: taramaları yüklenmiş, doğrulanabilir kayıtlar.",
    ),
  };
}

export default async function CertificatesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const lang = resolveLocale((await searchParams).lang).code;
  const t = chrome(lang);

  const [list, bundle] = await Promise.all([getPublicCertificates(), loadBundle(lang)]);
  const tr = translator(bundle);
  const certificates = toCertificateViews(list ?? [], lang);

  return (
    <PublicShell lang={lang}>
      {hasUntranslated(bundle, PAGE_KEYS) && (
        <p className="border-b border-border-light bg-surface-subtle px-6 py-2 text-center text-[12px] text-text-muted">
          <bdi>{t.fallbackNotice}</bdi>
        </p>
      )}

      <PageHeaderStrip pageKey="certificates" className="bg-canvas px-6 pt-16 pb-12 md:pt-20">
        <div className="mx-auto max-w-[1440px]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sage-deep">
            <bdi>{tr("certificates.intro.eyebrow", "US GARLIC LAND · Belgeler")}</bdi>
          </p>

          <h1 className="mt-5 max-w-[20ch] text-[38px] leading-[1.08] font-semibold text-text-main md:text-[52px]">
            <bdi>{tr("certificates.intro.heading", "Belgesi olan iddialar.")}</bdi>
          </h1>

          <p className="mt-6 max-w-[62ch] text-[16px] leading-7 text-text-muted">
            <bdi>
              {tr(
                "certificates.intro.body",
                "Burada yalnızca taraması elimizde olan belgeler yer alır. Belgeye tıklayarak okunabilir boyutta açabilir, varsa PDF hâlini indirebilirsiniz.",
              )}
            </bdi>
          </p>
        </div>
      </PageHeaderStrip>

      <section className="bg-canvas px-6 pb-20 md:pb-24">
        <div className="mx-auto max-w-[1440px]">
          {certificates.length === 0 ? (
            <p className="rounded border border-dashed border-border-light bg-surface-subtle px-6 py-12 text-center text-[14px] leading-7 text-text-muted">
              <bdi>
                {tr(
                  "quality.certificates.empty",
                  "Yayınlanabilir belge kaydı şu anda görüntülenemiyor. Belgelerin güncel hâli talep üzerine, teklif yazışması sırasında paylaşılır.",
                )}
              </bdi>
            </p>
          ) : (
            <CertificateGallery certificates={certificates} labels={certificateLabels(tr)} />
          )}

          <div className="mt-12 flex flex-wrap items-center gap-3 border-t border-border-light pt-8">
            <Link
              href={withLang("/quote", lang)}
              className="inline-flex h-input-public items-center rounded bg-sage-deep px-5 text-[14px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary"
            >
              <bdi>{t.requestQuote}</bdi>
            </Link>
            <Link
              href={withLang("/quality", lang)}
              className="inline-flex h-input-public items-center rounded border border-border-light px-5 text-[14px] font-semibold text-text-main transition-colors duration-[120ms] hover:bg-surface-subtle"
            >
              <bdi>{t.nav.quality}</bdi>
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
