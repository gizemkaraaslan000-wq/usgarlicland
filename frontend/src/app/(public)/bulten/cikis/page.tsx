import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/public/PublicShell";
import { NewsletterTokenAction } from "@/components/public/NewsletterTokenAction";
import { chrome, resolveLocale, withLang } from "@/lib/locale";
import { API_BASE_URL } from "@/lib/auth";
import { getTranslations, translator } from "@/lib/translations";

/**
 * Bülten cikis sayfası — kasa: E-Bulten §7, §9.
 *
 * Kasa §9: "Doğrulama ve çıkış sayfaları İNDEKSLENMEMELİ." Bunlar tek
 * kullanımlık belirteçle açılan işlem sayfaları; arama sonucunda görünmeleri
 * hem anlamsız hem de belirteci sızdırır.
 */
export const metadata: Metadata = {
  title: "Bülten aboneliğinden çıkış · US Garlic Land",
  robots: { index: false, follow: false },
};

const BROWSER_API_ORIGIN = process.env.NEXT_PUBLIC_API_BASE_URL ?? API_BASE_URL;

export default async function NewsletterPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const lang = resolveLocale(params.lang).code;
  const t = chrome(lang);
  const tr = translator(await getTranslations(lang));

  const raw = params.token;
  const token = typeof raw === "string" && raw.length > 0 ? raw : null;

  return (
    <PublicShell lang={lang}>
      <section className="bg-canvas px-6 pt-16 pb-20 md:pt-20 md:pb-24">
        <div className="mx-auto max-w-[760px]">
          <h1 className="max-w-[24ch] text-[32px] leading-[1.12] font-semibold text-text-main md:text-[42px]">
            <bdi>{tr("newsletter.cikis.heading", "Aboneliğiniz kaldırılıyor…")}</bdi>
          </h1>

          <NewsletterTokenAction
            endpoint="unsubscribe"
            token={token}
            apiOrigin={BROWSER_API_ORIGIN}
            texts={{
              pending: tr("newsletter.cikis.pending", "İşleminiz yapılıyor…"),
              success: tr("newsletter.cikis.success", "İşlem tamamlandı."),
              failure: tr(
                "newsletter.cikis.failure",
                "Bağlantı geçersiz ya da süresi dolmuş. Yeniden deneyebilirsiniz.",
              ),
            }}
          />

          <div aria-hidden="true" className="mt-10 h-px w-16 bg-gold-accent" />

          <Link
            href={withLang("/", lang)}
            className="mt-8 inline-flex h-input-public items-center rounded bg-sage-deep px-5 text-[14px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary"
          >
            <bdi>{t.nav.home}</bdi>
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}
