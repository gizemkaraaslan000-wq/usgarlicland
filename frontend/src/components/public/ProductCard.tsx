import Link from "next/link";
import { formatRangeTr, formatValueTr } from "./SpecTable";

/**
 * ProductCard — public katalog kartı.
 *
 * Sunucu bileşenidir; içinde durum yok, etkileşim yok.
 *
 * TASARIM: bg-card + 1px border-border-light, radius 8, GÖLGE YOK.
 * Başlık Fraunces (globals.css h1–h4 kuralı). Bu ağaçta .admin-surface
 * sınıfı ASLA bulunmamalı — o sınıf başlıkları Inter'a çevirir.
 */

/* ── API sözleşmesi ───────────────────────────────────────────────────────
 * Kaynak: USGarlicLand.Application/PublicCatalog/Dtos/PublicCatalogDtos.cs
 *
 * Tipler bilinçli olarak burada duruyor, lib/api-types.ts'te değil:
 * o dosya admin sözleşmesini taşıyor ve public tarafın ayrı bir sözleşmesi
 * var (backend'de de öyle). Public tipler lib/public-api.ts birleştiğinde
 * oraya taşınacak.
 * ---------------------------------------------------------------------- */

export type PackagingFormat = "WithStalk" | "Stemless" | "Peeled" | "Powder";
export type SizeGrade = "Large" | "Medium" | "Small" | "NotApplicable";

export interface PublicProductListItem {
  slug: string;
  sku: string;
  categorySlug: string;
  packagingFormat: PackagingFormat;
  sizeGrade: SizeGrade;
  bulbsPerPack: number | null;
  netWeightMinG: number | null;
  netWeightMaxG: number | null;
  originText: string;
  /** Onaylı çeviri yoksa null gelir — sunucu Türkçe bir ad UYDURMAZ. */
  name: string | null;
  /** "translation" · "fallback" · "none" */
  nameSource: string;
  coverImageUrl: string | null;
}

/* ── Enum → Türkçe etiket ─────────────────────────────────────────────────
 * Bunlar ÇEVİRİ DEĞİL, enum sözlüğüdür: sabit sayıda teknik terimin
 * müşterinin kendi katalog diliyle karşılığı. Ürüne özgü hiçbir iddia
 * içermez; yalnızca API'nin döndürdüğü enum değerini okunur hâle getirir.
 * Diğer diller i18n fazında bu sözlüğün karşılıklarını alacak.
 * ---------------------------------------------------------------------- */

const PACKAGING_FORMAT_LABEL: Record<PackagingFormat, string> = {
  WithStalk: "Saplı Sarımsak",
  Stemless: "Sapsız Fileli Sarımsak",
  Peeled: "Soyulmuş Sarımsak",
  Powder: "Sarımsak Tozu",
};

const SIZE_GRADE_LABEL: Record<SizeGrade, string> = {
  Large: "Büyük",
  Medium: "Orta",
  Small: "Küçük",
  NotApplicable: "",
};

export function packagingFormatLabel(format: PackagingFormat): string {
  return PACKAGING_FORMAT_LABEL[format] ?? format;
}

export function sizeGradeLabel(grade: SizeGrade): string {
  return SIZE_GRADE_LABEL[grade] ?? "";
}

/**
 * name === null (nameSource "none") durumunda gösterilecek etiket.
 *
 * Bu bir çeviri DEĞİLDİR: yapısal alanlardan (packagingFormat + sizeGrade)
 * kurulmuş bir tanımdır. Ürünün çevirisi yayınlanmadığında kart başlıksız
 * kalmasın diye vardır; ürüne dair yeni bir bilgi iddia etmez.
 */
export function buildStructuralLabel(product: {
  packagingFormat: PackagingFormat;
  sizeGrade: SizeGrade;
}): string {
  const base = packagingFormatLabel(product.packagingFormat);
  const grade = sizeGradeLabel(product.sizeGrade);
  return grade ? `${base} — ${grade}` : base;
}

/** Kartta ve detayda gösterilecek başlık. */
export function productTitle(product: {
  name: string | null;
  packagingFormat: PackagingFormat;
  sizeGrade: SizeGrade;
}): string {
  const name = product.name?.trim();
  return name && name.length > 0 ? name : buildStructuralLabel(product);
}

/** "10 baş" — değer yoksa null. */
export function bulbsPerPackText(value: number | null): string | null {
  return formatValueTr(value, "baş");
}

/** "400–500 g" — iki uç da yoksa null. */
export function netWeightText(
  minG: number | null,
  maxG: number | null,
): string | null {
  return formatRangeTr(minG, maxG, "g");
}

/* ── Bileşen ──────────────────────────────────────────────────────────── */

export function ProductCard({
  product,
  lang,
}: {
  product: PublicProductListItem;
  lang: string;
}) {
  const title = productTitle(product);
  const bulbs = bulbsPerPackText(product.bulbsPerPack);
  const weight = netWeightText(product.netWeightMinG, product.netWeightMaxG);

  // Müşteri "iki veri satırı" istedi. Baş adedi ve net ağırlık yoksa kart
  // veri satırsız kalmasın diye menşe metnine düşülür — bu alan API'de
  // her zaman dolu.
  const facts: { label: string; value: string }[] = [];
  if (bulbs) facts.push({ label: "Baş adedi", value: bulbs });
  if (weight) facts.push({ label: "Net ağırlık", value: weight });
  if (facts.length === 0) {
    facts.push({ label: "Menşe", value: product.originText });
  }

  return (
    <article className="flex flex-col overflow-hidden rounded-lg border border-border-light bg-card">
      <div className="aspect-square border-b border-border-light bg-surface-subtle">
        {product.coverImageUrl ? (
          /*
           * next/image kullanılmıyor: görseller backend depo alanından mutlak
           * URL olarak geliyor ve next.config'e remotePatterns eklemek bu
           * görevin dosya kapsamı dışında. Basit <img> doğru davranışı verir.
           */
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.coverImageUrl}
            alt={title}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : (
          <ImagePlaceholder />
        )}
      </div>

      <div className="flex flex-1 flex-col p-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-text-muted">
          {product.sku}
        </p>

        {/* Fraunces — globals.css h1–h4 kuralı. Sınıfla ezilmiyor. */}
        <h3 className="mt-2 text-[21px] leading-7 font-semibold text-text-main">
          {title}
        </h3>

        {product.name === null ? (
          <p className="mt-2 text-[12px] leading-5 text-text-muted">
            {/*
              <bdi> (sınıf A): cümle Türkçe ama kap dir="rtl" olduğu için
              bidi algoritması sondaki noktayı satırın BAŞINA atıyor.
              İzolasyon cümlenin kendi yönünü korur. dir SABİTLENMEZ —
              <bdi> zaten dir="auto" demektir; metin Arapçaya çevrildiğinde
              aynı sarmalayıcı onu kendiliğinden RTL çözer.
            */}
            <bdi>
              Ürün adı bu dilde henüz yayınlanmadı; başlık ambalaj ve boy
              bilgisinden kurulmuştur.
            </bdi>
          </p>
        ) : null}

        <dl className="mt-5 space-y-2">
          {facts.map((fact) => (
            <div
              key={fact.label}
              className="flex items-baseline justify-between gap-4 text-[13px]"
            >
              <dt className="text-start text-text-muted">{fact.label}</dt>
              {/*
                <bdi dir="ltr">: değer Latin rakam + birim karışımı
                ("400–500 g"). RTL kapta bidi algoritması bunu "g 500–400"
                olarak ters çevirir ve aralık YANLIŞ okunur. İzolasyon,
                hücrenin RTL yerleşimini bozmadan değerin iç sırasını korur.
                Aynı gerekçe SpecTable'da da uygulandı.
              */}
              <dd className="text-end font-medium text-text-main">
                <bdi dir="ltr">{fact.value}</bdi>
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-6 flex-1" />

        <div className="border-t border-border-light pt-4">
          <Link
            href={`/products/${product.slug}?lang=${lang}`}
            className="inline-flex items-center gap-2 text-[14px] font-medium text-sage-deep transition-colors duration-[120ms] ease-out hover:text-sage-secondary"
          >
            Detayları görün
            {/* Ok işareti dekoratif; ekran okuyucuya "Detayları görün" yeter. */}
            <span aria-hidden="true" className="rtl:-scale-x-100">
              →
            </span>
          </Link>
        </div>
      </div>
    </article>
  );
}

/**
 * Görsel yer tutucu.
 *
 * İnce çizgili geometrik bir çerçeve — maskot, illüstrasyon ya da internetten
 * çekilmiş stok fotoğraf YOK. Ürünün görseli yayınlanmadığında dürüst olan
 * şey, boş bir alan olduğunu söylemektir.
 */
export function ImagePlaceholder({ label = "Görsel yüklenmedi" }: { label?: string }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 text-text-faint">
      <svg
        viewBox="0 0 48 48"
        role="img"
        aria-label={label}
        className="h-12 w-12"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinecap="square"
      >
        <rect x="4.5" y="8.5" width="39" height="31" />
        <path d="M4.5 31.5 16 21l9 8.5 7-6 11.5 10" />
        <circle cx="32.5" cy="17.5" r="3" />
      </svg>
      <span className="text-[11px] uppercase tracking-[0.08em]">{label}</span>
    </div>
  );
}
