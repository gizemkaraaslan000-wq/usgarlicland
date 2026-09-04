import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/public/PublicShell";
import { QuoteForm } from "@/components/public/QuoteForm";
import { chrome, resolveLocale, withLang } from "@/lib/locale";
import { getQuoteFormOptions } from "@/lib/public-api";
import { API_BASE_URL } from "@/lib/auth";

/**
 * Public teklif talebi (RFQ) sayfası — /quote
 *
 * Sunucu bileşeni: ülke, Incoterm ve ürün listelerini anonim public uçtan
 * çeker ve istemci formuna prop olarak indirir. Form kendi seçeneklerini
 * tarayıcıdan ÇEKMEZ — sayfa ilk boyamada dolu gelir, seçicilerde boş liste
 * flaşı olmaz.
 *
 * ⚠ Bu ağaçta `.admin-surface` sınıfı ASLA kullanılmaz: o sınıf h1–h4'ü
 * Inter'a çevirir, public sitenin başlıkları Fraunces olmalıdır.
 */

export const metadata: Metadata = {
  title: "Teklif Talebi · US Garlic Land",
  description:
    "Taşköprü coğrafi işaretli sarımsak için teklif talebi: firma bilgileri, ürün seçimi ve hedef liman.",
};

/**
 * TARAYICININ backend'e ulaşacağı adres.
 *
 * `API_BASE_URL` sunucudan sunucuya çağrılar içindir; dağıtımda backend'in iç
 * ağ adresi olabilir (örn. http://api:8080) ve tarayıcı oraya erişemez.
 *
 * Değişken adı ürün detay sayfasındaki belge indirme kökü ile AYNI
 * (`NEXT_PUBLIC_API_BASE_URL`): ikisi de "tarayıcının gördüğü backend"
 * sorusunu soruyor, iki ayrı ad iki ayrı yanlış yapılandırma demek olurdu.
 * Tanımlı değilse geliştirmedeki gibi ikisi aynı adrese düşer.
 */
const BROWSER_API_ORIGIN = process.env.NEXT_PUBLIC_API_BASE_URL ?? API_BASE_URL;

export default async function QuotePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const lang = resolveLocale(params.lang).code;
  const t = chrome(lang);

  // Ürün detayından gelindiyse o ürün işaretli açılır.
  const rawProduct = params.product;
  const preselectedSlug =
    (Array.isArray(rawProduct) ? rawProduct[0] : rawProduct)?.trim() || null;

  const options = await getQuoteFormOptions(lang);

  return (
    <PublicShell lang={lang}>
      <div className="bg-canvas">
        <div className="mx-auto max-w-[900px] px-6 py-16 md:py-24">
          {/* ── Başlık — Fraunces (globals.css h1–h4 kuralı) ── */}
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sage-deep">
            <bdi>US GARLIC LAND · Taşköprü</bdi>
          </p>

          <h1 className="mt-5 max-w-[18ch] text-[38px] leading-[1.08] font-semibold text-text-main md:text-[52px]">
            <bdi>Teklif talebi oluşturun.</bdi>
          </h1>

          <p className="mt-6 max-w-[62ch] text-[16px] leading-8 text-text-muted">
            <bdi>
              Aşağıdaki üç bölümü doldurun; talebiniz ihracat ekibimize referans
              numarasıyla birlikte iletilsin. Yıldızlı alanlar zorunludur.
            </bdi>
          </p>

          {/*
            TR dışı dillerde arayüz etiketleri Türkçe gösteriliyor. Bunu
            SÖYLEMEK gerekir — sessizce Türkçe form sunmak, alıcının yanlış
            alana yazmasına yol açar. Aynı uyarı diğer public sayfalarda da var.
          */}
          {lang !== "tr" ? (
            <p className="mt-6 rounded border border-status-info-fg/30 bg-status-info-bg p-4 text-[13px] leading-6 text-status-info-fg">
              <bdi>{t.fallbackNotice}</bdi>
            </p>
          ) : null}

          {options === null ? (
            <UnavailableBlock lang={lang} />
          ) : (
            <QuoteForm
              options={options}
              apiOrigin={BROWSER_API_ORIGIN}
              lang={lang}
              preselectedSlug={preselectedSlug}
            />
          )}
        </div>
      </div>
    </PublicShell>
  );
}

/**
 * Seçenekler gelmediyse form ÇİZİLMEZ.
 *
 * Ülke ve ürün listesi olmadan çizilen bir form, alıcının doldurup
 * gönderemediği bir formdur — boş bir seçici, kapalı bir kapıdan daha kötü
 * izlenim bırakır. "Veri gelmedi" durumu burada dürüstçe söylenir ve
 * katalog bağlantısı verilir.
 */
function UnavailableBlock({ lang }: { lang: "tr" | "en" | "de" | "ar" }) {
  return (
    <div className="mt-10 rounded-lg border border-border-light bg-card p-8">
      <h2 className="text-[22px] leading-7 font-semibold text-text-main">
        <bdi>Teklif formu şu anda görüntülenemiyor</bdi>
      </h2>
      <p className="mt-4 max-w-[62ch] text-[15px] leading-7 text-text-muted">
        <bdi>
          Form için gereken ülke ve ürün listeleri alınamadı. Lütfen birazdan
          tekrar deneyin; sorun sürerse sayfa altındaki iletişim bilgilerinden
          doğrudan bize ulaşabilirsiniz.
        </bdi>
      </p>
      <Link
        href={withLang("/products", lang)}
        className="mt-6 inline-flex h-input-public items-center rounded border border-border-light px-6 text-[14px] font-medium text-text-main transition-colors duration-[120ms] ease-out hover:bg-surface-subtle"
      >
        <bdi>Ürün kataloğuna gidin</bdi>
      </Link>
    </div>
  );
}
