import { PageHeaderStrip } from "@/components/public/PageHeaderStrip";
import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/public/PublicShell";
import { FaqAccordion, FaqStructuredData } from "@/components/public/FaqAccordion";
import { chrome, resolveLocale, withLang, type LocaleCode } from "@/lib/locale";
import { getPublicFaq } from "@/lib/public-api";
import { getTranslations, hasUntranslatedPrefix, translator } from "@/lib/translations";

/**
 * Sık Sorulan Sorular — /sss (kasa: SSS modülü).
 *
 * Sunucu bileşeni, hiç JavaScript göndermez. Akordeon yerel `details`
 * öğesiyle kurulu (gerekçe FaqAccordion'da).
 *
 * ⚠ SORULAR ÇEVİRİ SİSTEMİNDEN GELİR, koddan değil. Uç yalnızca yayında olan
 * ve istenen dilde ONAYLI çevirisi bulunan soruları döndürür; çevirisi
 * olmayan Türkçeye düşer. Hiç soru yoksa sayfa "içerik yok" demez, sayfanın
 * kendisi bir yönlendirmeye dönüşür (kasa §3: boş durumda alan gizlenir).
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
    title: tr("faq.meta.title", "Sık Sorulan Sorular · US Garlic Land"),
    description: tr(
      "faq.meta.description",
      "Asgari sipariş miktarı, sevkiyat belgeleri, numune ve ödeme koşulları hakkında sık sorulan sorular.",
    ),
  };
}

type Tr = (key: string, kodIcindekiTurkce: string) => string;

export default async function FaqPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const lang = resolveLocale(params.lang).code;
  const t = chrome(lang);

  const [items, bundle] = await Promise.all([getPublicFaq(lang), loadBundle(lang)]);
  const tr = translator(bundle);

  return (
    <PublicShell lang={lang}>
      {hasUntranslatedPrefix(bundle, "faq.") && (
        <p className="border-b border-border-light bg-surface-subtle px-6 py-2 text-center text-[12px] text-text-muted">
          <bdi>{t.fallbackNotice}</bdi>
        </p>
      )}

      <PageHeaderStrip pageKey="faq" className="bg-canvas px-6 pt-16 pb-12 md:pt-20 md:pb-16">
        <div className="mx-auto max-w-[900px]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sage-deep">
            <bdi>{tr("faq.intro.eyebrow", "US GARLIC LAND · Sık Sorulan Sorular")}</bdi>
          </p>

          <h1 className="mt-5 max-w-[20ch] text-[38px] leading-[1.08] font-semibold text-text-main md:text-[52px]">
            <bdi>{tr("faq.intro.heading", "Alıcıların en çok sorduğu şeyler.")}</bdi>
          </h1>

          <p className="mt-6 max-w-[62ch] text-[16px] leading-7 text-text-muted">
            <bdi>
              {tr(
                "faq.intro.body",
                "Sipariş miktarı, belgeler, numune ve ödeme koşulları hakkında en sık gelen sorular ve cevapları. Aradığınızı bulamazsanız bize yazın.",
              )}
            </bdi>
          </p>
        </div>
      </PageHeaderStrip>

      <section className="bg-canvas px-6 pb-20 md:pb-24">
        <div className="mx-auto max-w-[900px]">
          {items === null ? (
            <LoadFailure tr={tr} />
          ) : items.length === 0 ? (
            <EmptyState tr={tr} />
          ) : (
            <>
              <FaqAccordion items={items} />
              <FaqStructuredData items={items} />
            </>
          )}

          {/* Kapanış: cevabı bulunamayan alıcı boşlukta kalmasın. */}
          <div className="mt-12 flex flex-col gap-6 rounded-lg border border-gold-accent bg-card p-8 md:flex-row md:items-end md:justify-between md:p-10">
            <div>
              <h2 className="max-w-[24ch] text-[22px] leading-tight font-semibold text-text-main md:text-[26px]">
                <bdi>{tr("faq.closing.heading", "Sorunuzun cevabı burada yok mu?")}</bdi>
              </h2>
              <p className="mt-3 max-w-[56ch] text-[15px] leading-7 text-text-muted">
                <bdi>
                  {tr(
                    "faq.closing.body",
                    "Miktar ve hedef liman içeren talepler için teklif formu daha hızlı sonuç verir; diğer her şey için iletişim formunu kullanın.",
                  )}
                </bdi>
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap gap-3">
              <Link
                href={withLang("/quote", lang)}
                className="inline-flex h-input-public items-center rounded bg-sage-deep px-6 text-[14px] font-semibold text-card transition-colors duration-[120ms] ease-out hover:bg-sage-secondary"
              >
                <bdi>{t.requestQuote}</bdi>
              </Link>
              <Link
                href={withLang("/contact", lang)}
                className="inline-flex h-input-public items-center rounded border border-border-light px-6 text-[14px] font-semibold text-text-main transition-colors duration-[120ms] ease-out hover:bg-surface-subtle"
              >
                <bdi>{tr("faq.closing.contact", "İletişim")}</bdi>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}

/** Uç yanıt vermedi. Boş listeyle KARIŞTIRILMAZ: biri arıza, diğeri içerik durumu. */
function LoadFailure({ tr }: { tr: Tr }) {
  return (
    <p className="rounded border border-status-warning-fg/30 bg-status-warning-bg p-5 text-[14px] leading-6 text-status-warning-fg">
      <bdi>
        {tr(
          "faq.error.unavailable",
          "Sorular şu anda yüklenemiyor. Sayfayı birazdan yeniden açmayı deneyin; acele bir konu varsa doğrudan bize yazabilirsiniz.",
        )}
      </bdi>
    </p>
  );
}

function EmptyState({ tr }: { tr: Tr }) {
  return (
    <p className="rounded border border-border-light bg-card p-5 text-[14px] leading-6 text-text-muted">
      <bdi>
        {tr(
          "faq.empty",
          "Bu dilde henüz yayımlanmış soru yok. Sorularınızı iletişim formundan iletebilirsiniz.",
        )}
      </bdi>
    </p>
  );
}
