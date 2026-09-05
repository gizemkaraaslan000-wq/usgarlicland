import { cache } from "react";
import { PublicShell } from "@/components/public/PublicShell";
import { resolveLocale, withLang } from "@/lib/locale";
import { API_BASE_URL } from "@/lib/auth";
import { assetUrl } from "@/lib/public-api";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ImagePlaceholder,
  bulbsPerPackText,
  netWeightText,
  packagingFormatLabel,
  productTitle,
  sizeGradeLabel,
  type PackagingFormat,
  type SizeGrade,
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
  const result = await loadProduct(slug, lang);

  if (result.state !== "ok") {
    return { title: "Ürün · US Garlic Land" };
  }

  return {
    title: `${productTitle(result.product)} · US Garlic Land`,
    description: `${result.product.originText} menşeli ${productTitle(
      result.product,
    )}. Ambalaj, çeşit özellikleri ve kalite belgeleri.`,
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
  const result = await loadProduct(slug, lang);

  if (result.state === "not-found") notFound();

  if (result.state === "error") {
    return (
      <PublicShell lang={lang}><div className="bg-canvas">
        <div className="mx-auto max-w-[1440px] px-6 py-24">
          <UnavailableBlock
            title="Ürün bilgileri şu anda görüntülenemiyor"
            body={`Veri alınamadı (${result.message}). Lütfen birazdan tekrar deneyin; sorun sürerse bizimle iletişime geçebilirsiniz.`}
          />
        </div>
      </div></PublicShell>
    );
  }

  const product = result.product;
  const title = productTitle(product);
  const isRtl = RTL_LANGS.has(lang);
  const [coverImage, ...otherImages] = product.imageUrls;

  const summaryRows: SpecRow[] = [
    ...maybeRow("Baş adedi", bulbsPerPackText(product.bulbsPerPack)),
    ...maybeRow(
      "Net ağırlık",
      netWeightText(product.netWeightMinG, product.netWeightMaxG),
    ),
    ...maybeRow("Ambalaj formatı", packagingFormatLabel(product.packagingFormat)),
    ...maybeRow("Boy sınıfı", sizeGradeLabel(product.sizeGrade)),
    ...maybeRow("Menşe", product.originText),
    ...maybeRow("Hasat dönemi", product.harvestSeason),
  ];

  return (
    <PublicShell lang={lang}><div>
      {/* ── Üst bölüm ─────────────────────────────────────────────────── */}
      <section className="bg-canvas">
        <div className="mx-auto max-w-[1440px] px-6 py-16 md:py-20">
          <nav aria-label="Sayfa yolu" className="text-[13px] text-text-muted">
            <Link
              href={`/products?lang=${lang}`}
              className="transition-colors duration-[120ms] ease-out hover:text-text-main"
            >
              Katalog
            </Link>
            <span className="mx-2 text-text-faint" aria-hidden="true">
              /
            </span>
            <span className="text-text-main">{title}</span>
          </nav>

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
                  <ImagePlaceholder />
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
                        alt={`${title} — ürün görseli`}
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
                {title}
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
                    Ürün adının bu dildeki onaylı çevirisi henüz yayınlanmadı.
                    Başlık, ambalaj formatı ve boy sınıfı alanlarından
                    kurulmuştur.
                  </bdi>
                </p>
              ) : null}

              <div className="mt-8">
                <SpecTable rows={summaryRows} />
              </div>

              {product.geographicalIndication ? (
                <GeographicalIndicationSeal
                  indication={product.geographicalIndication}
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
                  Bu ürün için teklif isteyin
                </Link>

                <p className="mt-3 text-start text-[12px] leading-5 text-text-muted">
                  {/*
                    Sınıf A — cümle sonu noktalaması. RTL kapta sondaki "."
                    satır başına kaçıyor; <bdi> cümleyi izole eder. QuoteForm
                    aynı cümleyi BidiText ile sarıyor, kalıp bilinçli aynı.
                  */}
                  <bdi>
                    Talebiniz ulaştığında ekranda bir referans numarası
                    göreceksiniz.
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
            Teknik dosya
          </h2>

          <p className="mt-4 max-w-2xl text-start text-[15px] leading-7 text-text-muted">
            {/*
              Sınıf A — iki cümlenin de sonundaki "." RTL kapta satır başına
              kayıyor. <bdi> paragrafı kendi yön hesabına kapatır; dir
              sabitlenmiyor ki çeviri geldiğinde metin RTL'ye kendiliğinden
              geçsin.
            */}
            <bdi>
              Yükleme bilgileri, kalite belgeleri ve doğrulanmış teknik iddialar.
              Doğrulanmamış hiçbir değer bu sayfada yayınlanmaz.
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
}: {
  indication: PublicGeographicalIndication;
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
        <p className="text-start text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
          Coğrafi İşaret · {indication.indicationType}
        </p>

        <p className="mt-2 text-start text-[15px] font-medium text-text-main">
          {indication.productName}
        </p>

        <p className="mt-2 text-start text-[13px] leading-6 text-text-muted">
          Tescil No {indication.registrationNumber} ·{" "}
          {formatDateTr(indication.registrationDate)} · {indication.province}
        </p>

        <p className="mt-1 text-start text-[12px] leading-5 text-text-muted">
          Tescil sahibi: {indication.applicant}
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
