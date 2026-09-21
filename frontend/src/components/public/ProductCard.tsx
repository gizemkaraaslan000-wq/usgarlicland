import Link from "next/link";
import { withLang, type LocaleCode } from "@/lib/locale";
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
  /** Kısa özet (kasa "spot"); onaylı çeviri yoksa null ve kartta çizilmez. */
  summary?: string | null;
}

/* ── Çeviri okuyucusu ─────────────────────────────────────────────────────
 * Bu dosya İSTEMCİ bileşenlerinden de içe aktarılıyor (QuoteForm "use client"
 * → buildStructuralLabel, netWeightText). Bu yüzden burada getTranslations
 * ÇAĞRILMAZ: paket sunucuda çekilir, okuyucu buraya PROP/ARGÜMAN olarak iner.
 *
 * `tr` argümanı İSTEĞE BAĞLIDIR ve verilmezse koddaki Türkçeye düşer. Bu,
 * imzayı geriye dönük uyumlu tutar: mevcut çağıranlar (QuoteForm) tek
 * argümanla çağırmaya devam eder ve derleme kırılmaz.
 * ---------------------------------------------------------------------- */

/** `translator()` çıktısı: (anahtar, koddaki Türkçe) → gösterilecek metin. */
export type Tr = (key: string, kodIcindekiTurkce: string) => string;

/** Paket/okuyucu yoksa koddaki Türkçe basılır — ekrana asla boş dize düşmez. */
const trFallback: Tr = (_key, kodIcindekiTurkce) => kodIcindekiTurkce;

/* ── Enum → etiket sözlüğü ────────────────────────────────────────────────
 * Bunlar ürüne özgü iddia DEĞİL, sabit sayıda teknik terimdir: API'nin
 * döndürdüğü enum değerini okunur hâle getirirler.
 *
 * Her girdi bir ÇEVİRİ ANAHTARI + koddaki Türkçe karşılığı taşır. Türkçe
 * dizeyi burada tutmanın sebebi çeviri sunucusu düştüğünde etiketin yine de
 * basılabilmesidir (lib/translations.ts → üç kademeli düşüş).
 * Karşılıklar: backend TranslationSeedCatalog.cs → products.format.* / products.size.*
 * ---------------------------------------------------------------------- */

interface LabelEntry {
  key: string;
  tr: string;
}

const PACKAGING_FORMAT_LABEL: Record<PackagingFormat, LabelEntry> = {
  WithStalk: { key: "products.format.withStalk", tr: "Saplı Sarımsak" },
  Stemless: { key: "products.format.stemless", tr: "Sapsız Fileli Sarımsak" },
  Peeled: { key: "products.format.peeled", tr: "Soyulmuş Sarımsak" },
  Powder: { key: "products.format.powder", tr: "Sarımsak Tozu" },
};

/**
 * NotApplicable'ın anahtarı YOKTUR: o değerde etiket hiç basılmaz. Boş bir
 * çeviri anahtarı açmak, çevirmene doldurulacak bir şey varmış gibi görünürdü.
 */
const SIZE_GRADE_LABEL: Record<SizeGrade, LabelEntry | null> = {
  Large: { key: "products.size.large", tr: "Büyük" },
  Medium: { key: "products.size.medium", tr: "Orta" },
  Small: { key: "products.size.small", tr: "Küçük" },
  NotApplicable: null,
};

export function packagingFormatLabel(
  format: PackagingFormat,
  tr: Tr = trFallback,
): string {
  const entry = PACKAGING_FORMAT_LABEL[format];
  // Sözlükte olmayan bir enum değeri gelirse ham değer basılır: uydurma bir
  // etiket üretmektense alıcıya API'nin söylediği şeyi göstermek dürüsttür.
  return entry ? tr(entry.key, entry.tr) : format;
}

export function sizeGradeLabel(
  grade: SizeGrade,
  tr: Tr = trFallback,
): string {
  const entry = SIZE_GRADE_LABEL[grade];
  return entry ? tr(entry.key, entry.tr) : "";
}

/**
 * name === null (nameSource "none") durumunda gösterilecek etiket.
 *
 * Bu bir çeviri DEĞİLDİR: yapısal alanlardan (packagingFormat + sizeGrade)
 * kurulmuş bir tanımdır. Ürünün çevirisi yayınlanmadığında kart başlıksız
 * kalmasın diye vardır; ürüne dair yeni bir bilgi iddia etmez.
 */
export function buildStructuralLabel(
  product: {
    packagingFormat: PackagingFormat;
    sizeGrade: SizeGrade;
  },
  tr: Tr = trFallback,
): string {
  const base = packagingFormatLabel(product.packagingFormat, tr);
  const grade = sizeGradeLabel(product.sizeGrade, tr);
  return grade ? `${base} — ${grade}` : base;
}

/** Kartta ve detayda gösterilecek başlık. */
export function productTitle(
  product: {
    name: string | null;
    packagingFormat: PackagingFormat;
    sizeGrade: SizeGrade;
  },
  tr: Tr = trFallback,
): string {
  /*
   * `name` SUNUCUDAN gelir ve zaten kendi çeviri yolundan geçmiştir
   * (PublicCatalogController). Çeviri anahtarına ÇEVRİLMEZ; yalnızca ad
   * yayınlanmamışsa yapısal etiket kurulur ve o etiket çevrilir.
   */
  const name = product.name?.trim();
  return name && name.length > 0 ? name : buildStructuralLabel(product, tr);
}

/** "10 baş" — değer yoksa null. Birim sözlükte: baş → bulb → رأس. */
export function bulbsPerPackText(
  value: number | null,
  tr: Tr = trFallback,
): string | null {
  return formatValueTr(value, tr("products.unit.bulb", "baş"));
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
  tr = trFallback,
}: {
  product: PublicProductListItem;
  lang: string;
  /**
   * Çeviri okuyucusu. Paketi ÇAĞIRAN sayfa çeker (sunucuda) ve buraya prop
   * olarak indirir; bu bileşen kendi başına getTranslations çağırmaz.
   */
  tr?: Tr;
}) {
  const title = productTitle(product, tr);
  const bulbs = bulbsPerPackText(product.bulbsPerPack, tr);
  const weight = netWeightText(product.netWeightMinG, product.netWeightMaxG);

  // Müşteri "iki veri satırı" istedi. Baş adedi ve net ağırlık yoksa kart
  // veri satırsız kalmasın diye menşe metnine düşülür — bu alan API'de
  // her zaman dolu.
  const facts: { label: string; value: string }[] = [];
  if (bulbs) {
    facts.push({ label: tr("products.field.bulbsPerPack", "Baş adedi"), value: bulbs });
  }
  if (weight) {
    facts.push({ label: tr("products.field.netWeight", "Net ağırlık"), value: weight });
  }
  if (facts.length === 0) {
    // Menşe DEĞERİ sunucudan gelir ve çevrilmez; yalnızca etiketi çevrilir.
    facts.push({
      label: tr("products.field.origin", "Menşe"),
      value: product.originText,
    });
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
          <ImagePlaceholder tr={tr} />
        )}
      </div>

      <div className="flex flex-1 flex-col p-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-text-muted">
          {product.sku}
        </p>

        {/* Fraunces — globals.css h1–h4 kuralı. Sınıfla ezilmiyor. */}
        <h3 className="mt-2 text-[21px] leading-7 font-semibold text-text-main">
          {/*
            <bdi>: başlık ya sunucudan gelen ürün adı ya da yapısal etikettir;
            ikisi de dile göre yön değiştirebilir. İzolasyon, kap RTL iken
            Latin başlığın (ve tersinin) kendi yönünü korumasını sağlar.
          */}
          <bdi>{title}</bdi>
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
              {tr(
                "products.card.untranslatedName",
                "Ürün adı bu dilde henüz yayınlanmadı; başlık ambalaj ve boy bilgisinden kurulmuştur.",
              )}
            </bdi>
          </p>
        ) : null}

        {product.summary ? (
          <p className="mt-2 text-[13px] leading-6 text-text-muted">
            <bdi>{product.summary}</bdi>
          </p>
        ) : null}

        <dl className="mt-5 space-y-2">
          {facts.map((fact) => (
            <div
              key={fact.label}
              className="flex items-baseline justify-between gap-4 text-[13px]"
            >
              {/* Etiket çevrilebilir bir arayüz metnidir; <bdi> onu kendi yön
                  hesabına kapatır (kap RTL, etiket Türkçe/Latin olabilir). */}
              <dt className="text-start text-text-muted">
                <bdi>{fact.label}</bdi>
              </dt>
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
            href={withLang(`/products/${product.slug}`, lang as LocaleCode)}
            className="inline-flex items-center gap-2 text-[14px] font-medium text-sage-deep transition-colors duration-[120ms] ease-out hover:text-sage-secondary"
          >
            <bdi>{tr("products.card.detailsLink", "Detayları görün")}</bdi>
            {/* Ok işareti dekoratif; ekran okuyucuya bağlantı metni yeter. */}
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
export function ImagePlaceholder({
  label,
  tr = trFallback,
}: {
  /** Çağıran özel bir etiket verirse o kullanılır; verilmezse çeviriden gelir. */
  label?: string;
  tr?: Tr;
}) {
  const text = label ?? tr("products.card.imageMissing", "Görsel yüklenmedi");

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 text-text-faint">
      <svg
        viewBox="0 0 48 48"
        role="img"
        aria-label={text}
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
      <span className="text-[11px] uppercase tracking-[0.08em]">
        <bdi>{text}</bdi>
      </span>
    </div>
  );
}
