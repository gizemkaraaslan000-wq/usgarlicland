import { PageHeaderStrip } from "@/components/public/PageHeaderStrip";
import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/public/PublicShell";
import { QuoteForm } from "@/components/public/QuoteForm";
import {
  chrome,
  resolveLocale,
  withLang,
  type LocaleCode,
} from "@/lib/locale";
import { getQuoteFormOptions } from "@/lib/public-api";
import {
  getTranslations,
  hasUntranslatedPrefix,
  translator,
} from "@/lib/translations";
import { API_BASE_URL } from "@/lib/auth";

/**
 * Public teklif talebi (RFQ) sayfası — /quote
 *
 * Sunucu bileşeni: ülke, Incoterm ve ürün listelerini anonim public uçtan
 * çeker ve istemci formuna prop olarak indirir. Form kendi seçeneklerini
 * tarayıcıdan ÇEKMEZ — sayfa ilk boyamada dolu gelir, seçicilerde boş liste
 * flaşı olmaz.
 *
 * ── ÇEVİRİ: PAKETİ SAYFA ÇEKER, FORM ÇEKMEZ ──────────────────────────────
 * Çeviri paketi burada, sunucuda alınır. `QuoteForm` bir İSTEMCİ bileşenidir
 * ve `getTranslations` ÇAĞIRMAZ — paket ona prop olarak iner.
 *
 * `translator()` çıktısı (yani `tr` fonksiyonunun kendisi) forma verilemez:
 * sınırı yalnızca serileşebilir veri geçer, bir fonksiyon prop'u ATARDI
 * (next/dist/docs/01-app/02-guides/server-and-client-boundary.md → "Crossing
 * the boundary"). Bu yüzden forma paketin KENDİSİ (düz JSON) veriliyor ve
 * `tr` orada aynı `translator()` ile kuruluyor: düşüş kuralı tek yerde kalır.
 *
 * ⚠ Bu ağaçta `.admin-surface` sınıfı ASLA kullanılmaz: o sınıf h1–h4'ü
 * Inter'a çevirir, public sitenin başlıkları Fraunces olmalıdır.
 */

/**
 * react cache(): `generateMetadata` ve sayfa gövdesi aynı istekte aynı paketi
 * ister. cache() olmadan çeviri ucu iki kez çağrılırdı (paket `no-store`, yani
 * fetch belleklemesine güvenilemez).
 */
const loadBundle = cache((lang: LocaleCode) => getTranslations(lang));

/**
 * Sekme başlığı ve arama sonucu açıklaması da ziyaretçinin GÖRDÜĞÜ metindir.
 * Sabit `metadata` yerine `generateMetadata`: site İngilizce gezilirken
 * sekmede Türkçe başlık duruyordu.
 */
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const lang = resolveLocale((await searchParams).lang).code;
  const tr = translator(await loadBundle(lang));

  return {
    title: tr("quote.meta.title", "Teklif Talebi · US Garlic Land"),
    description: tr(
      "quote.meta.description",
      "Taşköprü coğrafi işaretli sarımsak için teklif talebi: firma bilgileri, ürün seçimi ve hedef liman.",
    ),
  };
}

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

  // Form seçenekleri ve çeviri paketi BİRBİRİNİ BEKLEMEZ.
  const [options, bundle] = await Promise.all([
    getQuoteFormOptions(lang),
    loadBundle(lang),
  ]);

  /*
   * Çeviri okuyucusu. İkinci argüman koddaki Türkçe metindir: paket
   * alınamazsa (API kapalı) ekrana o basılır — form hiçbir koşulda etiketsiz
   * kalmaz. Ayrıntı: lib/translations.ts
   */
  const tr = translator(bundle);

  return (
    <PublicShell lang={lang}>
      {/*
        Başlık kendi şeridinde (kasa Sayfa-Basliklari): önceden form ile aynı
        kapsayıcıdaydı; şerit zemini değişince formun da boyanmaması için ayrıldı.
      */}
      <PageHeaderStrip pageKey="quote" className="bg-canvas px-6 pt-16 pb-8 md:pt-24 md:pb-10">
        <div className="mx-auto max-w-[900px]">
          {/* ── Başlık — Fraunces (globals.css h1–h4 kuralı) ── */}
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sage-deep">
            <bdi>US GARLIC LAND · Taşköprü</bdi>
          </p>

          <h1 className="mt-5 max-w-[18ch] text-[38px] leading-[1.08] font-semibold text-text-main md:text-[52px]">
            <bdi>{tr("quote.hero.heading", "Teklif talebi oluşturun.")}</bdi>
          </h1>

          <p className="mt-6 max-w-[62ch] text-[16px] leading-8 text-text-muted">
            <bdi>
              {tr(
                "quote.hero.body",
                "Aşağıdaki üç bölümü doldurun; talebiniz ihracat ekibimize referans numarasıyla birlikte iletilsin. Yıldızlı alanlar zorunludur.",
              )}
            </bdi>
          </p>
        </div>
      </PageHeaderStrip>

      <div className="bg-canvas">
        <div className="mx-auto max-w-[900px] px-6 pb-16 md:pb-24">

          {/*
            Eksik çeviri uyarısı KOŞULLU.

            Buradaki koşul "dil Türkçe değilse" idi ve bu, çeviriler
            onaylandıktan sonra YANLIŞ bilgi vermeye başlıyordu: form İngilizce
            geldiği hâlde ekranın başında "içerik Türkçe gösteriliyor" yazıyordu.
            Diğer altı public sayfa çoktan `fallbackKeys`e bakıyordu; bu sayfa
            geride kalmıştı. Artık o da backend'in bildirdiği listeye bakıyor:
            gerçekten çevrilmemiş bir anahtar varsa uyarı çıkar, hepsi
            çevrildiyse kendiliğinden kaybolur.
          */}
          {hasUntranslatedPrefix(bundle, "quote.") && (
            <p className="mt-6 rounded border border-status-info-fg/30 bg-status-info-bg p-4 text-[13px] leading-6 text-status-info-fg">
              <bdi>{t.fallbackNotice}</bdi>
            </p>
          )}

          {options === null ? (
            <UnavailableBlock lang={lang} tr={tr} />
          ) : (
            <QuoteForm
              options={options}
              apiOrigin={BROWSER_API_ORIGIN}
              lang={lang}
              preselectedSlug={preselectedSlug}
              bundle={bundle}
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
function UnavailableBlock({
  lang,
  tr,
}: {
  lang: "tr" | "en" | "de" | "ar";
  tr: Tr;
}) {
  return (
    <div className="mt-10 rounded-lg border border-border-light bg-card p-8">
      <h2 className="text-[22px] leading-7 font-semibold text-text-main">
        <bdi>
          {tr("quote.unavailable.heading", "Teklif formu şu anda görüntülenemiyor")}
        </bdi>
      </h2>
      <p className="mt-4 max-w-[62ch] text-[15px] leading-7 text-text-muted">
        <bdi>
          {tr(
            "quote.unavailable.body",
            "Form için gereken ülke ve ürün listeleri alınamadı. Lütfen birazdan tekrar deneyin; sorun sürerse sayfa altındaki iletişim bilgilerinden doğrudan bize ulaşabilirsiniz.",
          )}
        </bdi>
      </p>
      <Link
        href={withLang("/products", lang)}
        className="mt-6 inline-flex h-input-public items-center rounded border border-border-light px-6 text-[14px] font-medium text-text-main transition-colors duration-[120ms] ease-out hover:bg-surface-subtle"
      >
        <bdi>{tr("quote.unavailable.cta", "Ürün kataloğuna gidin")}</bdi>
      </Link>
    </div>
  );
}

/** `translator()` çıktısı: (anahtar, koddaki Türkçe) → gösterilecek metin. */
type Tr = (key: string, kodIcindekiTurkce: string) => string;
