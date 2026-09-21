import { cache } from "react";
import { PublicShell } from "@/components/public/PublicShell";
import { Breadcrumbs } from "@/components/public/Breadcrumbs";
import {
  giTypeLabel,
  resolveLocale,
  withLang,
  type LocaleCode,
} from "@/lib/locale";
import { API_BASE_URL } from "@/lib/auth";
import { assetUrl } from "@/lib/public-api";
import { getTranslations, translator } from "@/lib/translations";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import {
  ImagePlaceholder,
  bulbsPerPackText,
  netWeightText,
  packagingFormatLabel,
  productTitle,
  sizeGradeLabel,
  type PackagingFormat,
  type SizeGrade,
  type Tr,
} from "@/components/public/ProductCard";
import {
  ProductTabs,
  UnavailableBlock,
  type PublicClaim,
  type PublicDocument,
  type PublicHsCode,
  type PublicLogistics,
  type PublicVarietalSpec,
} from "@/components/public/ProductTabs";
import { SpecTable, maybeRow, type SpecRow } from "@/components/public/SpecTable";

/**
 * Public ürün detayı — /products/[slug]
 *
 * Sunucu bileşeni; anonim public API'yi doğrudan çağırır (jeton yok, çerez yok).
 * Sekmeler istemci bileşenine veri PROP olarak geçer — ikinci bir istek atılmaz.
 *
 * ⚠ .admin-surface bu ağaçta ASLA kullanılmaz (başlıkları Inter'a çevirir).
 */

/* ── API sözleşmesi (PublicCatalogDtos.cs) ───────────────────────────── */

interface PublicGeographicalIndication {
  productName: string;
  /** Serbest metin, veritabanında Türkçe: "Menşe Adı". */
  indicationType: string;
  fileNumber: string;
  applicationDate: string;
  registrationNumber: string;
  registrationDate: string;
  productGroup: string;
  province: string;
  applicant: string;
}

interface PublicProductDetail {
  slug: string;
  sku: string;
  categorySlug: string;
  packagingFormat: PackagingFormat;
  sizeGrade: SizeGrade;
  bulbsPerPack: number | null;
  netWeightMinG: number | null;
  netWeightMaxG: number | null;
  originText: string;
  harvestSeason: string | null;
  name: string | null;
  nameSource: string;
  imageUrls: string[];
  varietalSpecification: PublicVarietalSpec;
  logistics: PublicLogistics;
  claims: PublicClaim[];
  hsCodes: PublicHsCode[];
  documents: PublicDocument[];
  geographicalIndication: PublicGeographicalIndication | null;
  /** Kısa özet, açıklama (düz metin), arama sonucu metni — onaylı çeviri yoksa null. */
  summary: string | null;
  description: string | null;
  metaDescription: string | null;
}

/* ── Geçici yerel veri çekme ──────────────────────────────────────────────
 * NOT: lib/public-api.ts paralel bir görevde yazılıyor. Çakışmamak için
 * yardımcı şimdilik burada; o dosya birleştiğinde bu blok oraya taşınacak.
 * ---------------------------------------------------------------------- */

/**
 * Sunucudan sunucuya çağrı — iç ağ adresi olabilir.
 * Değer TEK KAYNAKTAN gelir; gerekçe için bkz. products/page.tsx.
 */
const API_ORIGIN = API_BASE_URL;

/**
 * Belge indirme bağlantısı TARAYICIDAN açılır, bu yüzden dışarıdan
 * erişilebilir bir kök gerekir. Ayarlanmamışsa API_ORIGIN'e düşer
 * (geliştirmede ikisi de localhost:5199).
 */
const DOWNLOAD_ORIGIN =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? API_ORIGIN;

const RTL_LANGS = new Set(["ar"]);


type DetailResult =
  | { state: "ok"; product: PublicProductDetail }
  | { state: "not-found" }
  | { state: "moved"; slug: string }
  | { state: "error"; message: string };

/**
 * react cache(): generateMetadata ve sayfa gövdesi aynı istekte aynı veriyi
 * ister. cache() olmadan public API iki kez çağrılırdı.
 *
 * 404 ile "API'ye ulaşılamadı" AYRI tutulur: backend kapalıyken alıcıya
 * "böyle bir ürün yok" demek yanlış bilgidir.
 */
const loadProduct = cache(
  async (slug: string, lang: string): Promise<DetailResult> => {
    try {
      const response = await fetch(
        `${API_ORIGIN}/api/public/products/${encodeURIComponent(
          slug,
        )}?lang=${encodeURIComponent(lang)}`,
        { cache: "no-store", headers: { Accept: "application/json" } },
      );

      if (response.status === 404) return { state: "not-found" };
      // Eski adres: arka uç yeni slug'ı söyler, sayfa kalıcı yönlendirir.
      if (response.status === 301) {
        const moved = (await response.json()) as { movedTo?: string };
        return moved.movedTo ? { state: "moved", slug: moved.movedTo } : { state: "not-found" };
      }
      if (!response.ok) {
        return { state: "error", message: `HTTP ${response.status}` };
      }

      const product = (await response.json()) as PublicProductDetail;

      // Görseller GÖRELİ gelir; tarayıcı kökenine çevrilmezse 404 olurlar.
      // Gerekçe: lib/public-api.ts → assetUrl.
      return {
        state: "ok",
        product: { ...product, imageUrls: product.imageUrls.map(assetUrl) },
      };
    } catch (error) {
      return {
        state: "error",
        message: error instanceof Error ? error.message : "API'ye ulaşılamadı.",
      };
    }
  },
);

/**
 * Çeviri paketi de aynı gerekçeyle cache'lenir: `generateMetadata` ve sayfa
 * gövdesi aynı istekte aynı paketi ister, cache() olmadan
 * `/api/public/translations/{lang}` iki kez çağrılırdı.
 */
const loadBundle = cache((lang: LocaleCode) => getTranslations(lang));

/**
 * Yer tutucu doldurucu: "{title} — ürün görseli" → "Saplı Sarımsak — ürün görseli".
 *
 * Çeviri okuyucusu düz dize döndürür; şablon dizeleri anahtarın İÇİNDE
 * durur ki çevirmen sözcük sırasını dile göre değiştirebilsin (Arapçada
 * menşe ile ad yer değiştirir). Değerler ADA GÖRE yerleştirilir, sıraya
 * göre değil — çeviri sırayı bozarsa bile doğru değer doğru yere gider.
 */
function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    Object.prototype.hasOwnProperty.call(values, name) ? values[name] : whole,
  );
}

/* ── Metadata ─────────────────────────────────────────────────────────── */

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const { slug } = await params;
  const lang = resolveLocale((await searchParams).lang).code;
  const [result, bundle] = await Promise.all([
    loadProduct(slug, lang),
    loadBundle(lang),
  ]);
  const tr = translator(bundle);

  if (result.state !== "ok") {
    return {
      title: tr("products.detail.meta.fallbackTitle", "Ürün · US Garlic Land"),
    };
  }

  // Ürün adı ve menşe SUNUCUDAN gelir; yalnızca çevresindeki cümle çevrilir.
  const title = productTitle(result.product, tr);

  return {
    title: `${title} · US Garlic Land`,
    // Panelden yazılmış arama sonucu metni varsa o; yoksa kalıp cümle.
    description: result.product.metaDescription ?? fill(
      tr(
        "products.detail.meta.description",
        "{origin} menşeli {title}. Ambalaj, çeşit özellikleri ve kalite belgeleri.",
      ),
      { origin: result.product.originText, title },
    ),
  };
}

/* ── Sayfa ────────────────────────────────────────────────────────────── */

export default async function ProductDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const lang = resolveLocale((await searchParams).lang).code;

  // Ürün verisi ve çeviri paketi BİRBİRİNİ BEKLEMEZ.
  const [result, bundle] = await Promise.all([
    loadProduct(slug, lang),
    loadBundle(lang),
  ]);

  /*
   * Çeviri okuyucusu. İkinci argüman koddaki Türkçe metindir: paket
   * alınamazsa (API kapalı) ekrana o basılır — sayfa hiçbir koşulda boş
   * kalmaz. Ayrıntı: lib/translations.ts
   */
  const tr = translator(bundle);

  if (result.state === "not-found") notFound();
  if (result.state === "moved") permanentRedirect(withLang(`/products/${result.slug}`, lang));

  if (result.state === "error") {
    return (
      <PublicShell lang={lang}><div className="bg-canvas">
        <div className="mx-auto max-w-[1440px] px-6 py-24">
          <UnavailableBlock
            title={tr(
              "products.detail.error.heading",
              "Ürün bilgileri şu anda görüntülenemiyor",
            )}
            body={fill(
              tr(
                "products.detail.error.body",
                "Veri alınamadı ({reason}). Lütfen birazdan tekrar deneyin; sorun sürerse bizimle iletişime geçebilirsiniz.",
              ),
              { reason: result.message },
            )}
          />
        </div>
      </div></PublicShell>
    );
  }

  const product = result.product;
  const title = productTitle(product, tr);
  const isRtl = RTL_LANGS.has(lang);
  const [coverImage, ...otherImages] = product.imageUrls;

  /*
   * Satır ETİKETLERİ arayüz metnidir ve çevrilir; DEĞERLER ya sunucudan
   * gelir (menşe, hasat dönemi) ya da enum sözlüğünden çözülür.
   */
  const summaryRows: SpecRow[] = [
    ...maybeRow(
      tr("products.field.bulbsPerPack", "Baş adedi"),
      bulbsPerPackText(product.bulbsPerPack, tr),
    ),
    ...maybeRow(
      tr("products.field.netWeight", "Net ağırlık"),
      netWeightText(product.netWeightMinG, product.netWeightMaxG),
    ),
    ...maybeRow(
      tr("products.field.packagingFormat", "Ambalaj formatı"),
      packagingFormatLabel(product.packagingFormat, tr),
    ),
    ...maybeRow(
      tr("products.field.sizeGrade", "Boy sınıfı"),
      sizeGradeLabel(product.sizeGrade, tr),
    ),
    ...maybeRow(tr("products.field.origin", "Menşe"), product.originText),
    ...maybeRow(
      tr("products.field.harvestSeason", "Hasat dönemi"),
      product.harvestSeason,
    ),
  ];

  return (
    <PublicShell lang={lang}><div>
      {/* ── Üst bölüm ─────────────────────────────────────────────────── */}
      <section className="bg-canvas">
        <div className="mx-auto max-w-[1440px] px-6 py-16 md:py-20">
          {/*
            Elle yazılmış kırıntı yerine ORTAK bileşen (kasa:
            Sayfa-Basliklari §4.4). Sitedeki tek kırıntı buydu ve `<nav>`
            içinde liste yoktu; diğer detay sayfalarında ise hiç yoktu.
            Tek bileşen, üç sayfada aynı yapı ve aynı erişilebilirlik.
          */}
          <Breadcrumbs
            lang={lang}
            label={tr("breadcrumb.label", "Sayfa yolu")}
            items={[
              { label: tr("products.detail.breadcrumb.catalog", "Katalog"), href: "/products" },
              { label: title, href: null },
            ]}
          />

          <div className="mt-10 grid gap-12 lg:grid-cols-2 lg:gap-16">
            {/* Görsel alanı */}
            <div>
              <div className="aspect-square overflow-hidden rounded-lg border border-border-light bg-surface-subtle">
                {coverImage ? (
                  /* next/image kullanılmıyor — bkz. ProductCard içindeki not. */
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={coverImage}
                    alt={title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <ImagePlaceholder tr={tr} />
                )}
              </div>

              {otherImages.length > 0 ? (
                <ul className="mt-4 grid grid-cols-4 gap-4">
                  {otherImages.map((url) => (
                    <li
                      key={url}
                      className="aspect-square overflow-hidden rounded border border-border-light bg-surface-subtle"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={url}
                        alt={fill(
                          tr(
                            "products.detail.gallery.imageAlt",
                            "{title} — ürün görseli",
                          ),
                          { title },
                        )}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

            {/* Künye */}
            <div>
              <p className="text-start font-mono text-[11px] uppercase tracking-[0.08em] text-text-muted">
                {product.sku}
              </p>

              {/* Fraunces — public başlık kuralı. */}
              <h1 className="mt-4 text-start text-[34px] leading-[42px] font-semibold text-text-main md:text-[44px] md:leading-[54px]">
                {/* Başlık sunucudan gelen ad ya da yapısal etiket; <bdi> onu
                    kendi yön hesabına kapatır (kap Arapçada RTL). */}
                <bdi>{title}</bdi>
              </h1>

              {product.name === null ? (
                <p className="mt-4 max-w-xl text-start text-[13px] leading-6 text-text-muted">
                  {/*
                    Sınıf A — cümle sonu noktalaması. Kap RTL (lang=ar) ama
                    cümle Türkçe; bidi algoritması sondaki "." nokta nötr
                    olduğu için onu satırın BAŞINA atıyor. <bdi> metni kendi
                    yön hesabına kapatır. dir SABİTLENMİYOR: <bdi> zaten
                    dir="auto" demektir, metin Arapçaya çevrildiğinde aynı
                    sarmalayıcı onu kendiliğinden RTL çözer.
                  */}
                  <bdi>
                    {tr(
                      "products.detail.untranslatedName",
                      "Ürün adının bu dildeki onaylı çevirisi henüz yayınlanmadı. Başlık, ambalaj formatı ve boy sınıfı alanlarından kurulmuştur.",
                    )}
                  </bdi>
                </p>
              ) : null}

              {/* Kısa özet — panelde Metinler sekmesinden; yoksa çizilmez. */}
              {product.summary ? (
                <p className="mt-4 max-w-xl text-start text-[16px] leading-7 text-text-muted">
                  <bdi>{product.summary}</bdi>
                </p>
              ) : null}

              <div className="mt-8">
                <SpecTable rows={summaryRows} />
              </div>

              {/*
                Ürün açıklaması — DÜZ METİN (kullanıcı kararı): paragraflar boş
                satırla ayrılır, HTML olarak basılmaz (React metni kaçışlar).
                Boşsa bölüm hiç çizilmez.
              */}
              {product.description ? (
                <div className="mt-8 max-w-xl space-y-4 text-start text-[15px] leading-7 text-text-main">
                  {product.description
                    .split(/\n\s*\n/)
                    .map((paragraph) => paragraph.trim())
                    .filter(Boolean)
                    .map((paragraph, index) => (
                      <p key={index} className="whitespace-pre-line">
                        <bdi>{paragraph}</bdi>
                      </p>
                    ))}
                </div>
              ) : null}

              {product.geographicalIndication ? (
                <GeographicalIndicationSeal
                  indication={product.geographicalIndication}
                  tr={tr}
                  lang={lang}
                />
              ) : null}

              <div className="mt-10">
                {/*
                 * `product` parametresi formda o ürünü İŞARETLİ açar (bkz.
                 * QuoteForm.preselectedSlug). Slug bilinmiyorsa form boş
                 * seçimle açılır — hatalı bir ürün seçilmiş gibi görünmez.
                 */}
                <Link
                  href={withLang(`/quote?product=${product.slug}`, lang)}
                  className="inline-flex h-input-public items-center rounded bg-sage-deep px-6 text-[15px] font-medium text-card transition-colors duration-[120ms] ease-out hover:bg-sage-secondary"
                >
                  <bdi>
                    {tr("products.detail.cta.quote", "Bu ürün için teklif isteyin")}
                  </bdi>
                </Link>

                <p className="mt-3 text-start text-[12px] leading-5 text-text-muted">
                  {/*
                    Sınıf A — cümle sonu noktalaması. RTL kapta sondaki "."
                    satır başına kaçıyor; <bdi> cümleyi izole eder. QuoteForm
                    aynı cümleyi BidiText ile sarıyor, kalıp bilinçli aynı.
                  */}
                  <bdi>
                    {tr(
                      "products.detail.cta.note",
                      "Talebiniz ulaştığında ekranda bir referans numarası göreceksiniz.",
                    )}
                  </bdi>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Sekmeler ──────────────────────────────────────────────────── */}
      <section className="bg-card">
        <div className="mx-auto max-w-[1440px] px-6 py-20 md:py-24">
          <h2 className="text-start text-[26px] leading-9 font-semibold text-text-main md:text-[32px] md:leading-10">
            <bdi>{tr("products.detail.tech.heading", "Teknik dosya")}</bdi>
          </h2>

          <p className="mt-4 max-w-2xl text-start text-[15px] leading-7 text-text-muted">
            {/*
              Sınıf A — iki cümlenin de sonundaki "." RTL kapta satır başına
              kayıyor. <bdi> paragrafı kendi yön hesabına kapatır; dir
              sabitlenmiyor ki çeviri geldiğinde metin RTL'ye kendiliğinden
              geçsin.
            */}
            <bdi>
              {tr(
                "products.detail.tech.intro",
                "Yükleme bilgileri, kalite belgeleri ve doğrulanmış teknik iddialar. Doğrulanmamış hiçbir değer bu sayfada yayınlanmaz.",
              )}
            </bdi>
          </p>

          <div className="mt-10 h-px w-24 bg-gold-accent" />

          <div className="mt-12">
            <ProductTabs
              spec={product.varietalSpecification}
              logistics={product.logistics}
              claims={product.claims}
              documents={product.documents}
              hsCodes={product.hsCodes}
              downloadOrigin={DOWNLOAD_ORIGIN}
              isRtl={isRtl}
            />
          </div>
        </div>
      </section>
    </div></PublicShell>
  );
}

/**
 * Coğrafi işaret mührü.
 *
 * Altın YALNIZCA ince kenarlık ve mühür çizgisi olarak kullanılır — dolgu
 * değil. Değerler tescil kaydından birebir gelir; metin eklenmez.
 */
function GeographicalIndicationSeal({
  indication,
  tr,
  lang,
}: {
  indication: PublicGeographicalIndication;
  tr: Tr;
  /** Tescil TÜRÜ okuyucunun diline çevrilir; gerekçe locale.ts → giTypeLabel. */
  lang: LocaleCode;
}) {
  return (
    <div className="mt-8 flex gap-4 rounded border border-gold-accent p-5">
      <svg
        viewBox="0 0 32 32"
        aria-hidden="true"
        className="mt-0.5 h-8 w-8 shrink-0 text-gold-accent"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
      >
        <circle cx="16" cy="16" r="12" />
        <circle cx="16" cy="16" r="8.5" />
        <path d="M11.5 16.2l3.2 3.2 6-6.4" strokeLinecap="square" />
      </svg>

      <div>
        {/*
          Etiketler arayüz metnidir ve çevrilir. Tescil türü, ürün adı, numara,
          tarih, il ve tescil sahibi TESCİL KAYDINDAN birebir gelir; çeviri
          anahtarına çevrilmez ve metin eklenmez.
        */}
        <p className="text-start text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
          <bdi>{tr("products.detail.gi.eyebrow", "Coğrafi İşaret")}</bdi> ·{" "}
          <bdi>{giTypeLabel(indication.indicationType, lang)}</bdi>
        </p>

        <p className="mt-2 text-start text-[15px] font-medium text-text-main">
          <bdi>{indication.productName}</bdi>
        </p>

        <p className="mt-2 text-start text-[13px] leading-6 text-text-muted">
          <bdi>{tr("products.detail.gi.registrationNo", "Tescil No")}</bdi>{" "}
          {/* Numara ve tarih Latin rakamdır: dir="ltr" ile sabitlenir ki RTL
              kapta "15.06.2010" ters okunmasın. */}
          <bdi dir="ltr">{indication.registrationNumber}</bdi> ·{" "}
          <bdi dir="ltr">{formatDateTr(indication.registrationDate)}</bdi> ·{" "}
          <bdi>{indication.province}</bdi>
        </p>

        <p className="mt-1 text-start text-[12px] leading-5 text-text-muted">
          <bdi>{tr("products.detail.gi.holder", "Tescil sahibi:")}</bdi>{" "}
          <bdi>{indication.applicant}</bdi>
        </p>
      </div>
    </div>
  );
}

/**
 * "2010-06-15" → "15.06.2010"
 *
 * Date nesnesi kullanılmıyor: backend DateOnly gönderiyor, saat dilimi yok.
 * new Date() ile ayrıştırmak sunucu saat dilimine göre bir gün kaydırabilir.
 */
function formatDateTr(isoDate: string): string {
  const [year, month, day] = isoDate.split("T")[0].split("-");
  if (!year || !month || !day) return isoDate;
  return `${day}.${month}.${year}`;
}
