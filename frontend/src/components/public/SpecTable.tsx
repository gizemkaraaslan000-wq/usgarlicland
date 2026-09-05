import type { ReactNode } from "react";

/**
 * SpecTable — public sitenin tek teknik veri tablosu.
 *
 * İki kolonlu bir tanım listesidir (<dl>), gerçek <table> değil: veriler
 * "etiket → değer" çiftleri, satırlar arası ilişki yok. Semantik olarak doğru
 * olan yapı budur ve dar ekranda tek kolona düşerken yatay kaydırma gerekmez.
 *
 * Kurallar:
 *  • Ayraç yalnızca 1px row-rule; zebra şerit, gri başlık bandı, gölge YOK.
 *  • Hizalama mantıksal (text-start) — Arapça'da tablo kendiliğinden yansır.
 *  • Değerler tabular; globals.css base katmanı bunu zaten global veriyor.
 *  • rows boşsa bileşen null döner. "Veri yok" metnini ÇAĞIRAN yazar, çünkü
 *    doğru cümle bağlama göre değişir (lojistik / belge / iddia).
 *
 * Bu dosya sunucu ve istemci bileşenlerinin ikisinden de kullanılır; içinde
 * tarayıcıya veya sunucuya özgü hiçbir şey yoktur.
 */

export interface SpecRow {
  label: string;
  value: ReactNode;
  /** Değerin altına düşen ince açıklama satırı. */
  note?: string;
}

export function SpecTable({
  rows,
  caption,
}: {
  rows: SpecRow[];
  /** Tablonun üstünde duran küçük başlık. Fraunces DEĞİL — bu bir veri etiketi. */
  caption?: string;
}) {
  if (rows.length === 0) return null;

  return (
    <div>
      {caption ? (
        <p className="mb-3 text-start text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
          <bdi>{caption}</bdi>
        </p>
      ) : null}

      <dl className="border-t border-row-rule">
        {rows.map((row) => (
          <div
            key={row.label}
            className="grid gap-1 border-b border-row-rule py-3 md:grid-cols-[minmax(0,15rem)_1fr] md:gap-8"
          >
            {/*
              Etiket de <bdi> ile izole edilir. Değerin aksine dir
              SABİTLENMEZ: etiket çevrilebilir bir arayüz metnidir ("Baş adedi"
              / "Bulb count" / "عدد الرؤوس"), yönü dile göre değişmelidir.
              <bdi> zaten dir="auto" demektir — Türkçe kalırsa LTR, Arapça
              gelirse RTL çözülür ve sondaki noktalama satır başına kaçmaz.
            */}
            <dt className="text-start text-[13px] leading-5 text-text-muted">
              <bdi>{row.label}</bdi>
            </dt>
            {/*
              ⚠ BIDI İZOLASYONU — <bdi> burada zorunlu.

              Değerler Latin rakam + Türkçe/Latin birim karışımıdır
              ("400–500 g", "10 baş", "25–70 mm"). RTL bir kapta bunlar
              Unicode bidi algoritmasıyla YENİDEN SIRALANIR ve "400–500 g"
              ekrana "g 500–400" olarak düşer: aralık ters çevrilmiş görünür.
              Bu kozmetik bir kusur değil, ALICIYA YANLIŞ BİLGİdir.

              <bdi> içeriği kendi yön hesabına kapatır; dışarıdaki RTL akış
              hücrenin yerleşimini belirlemeye devam eder ama değerin İÇİ
              bozulmaz. dir="ltr" ile birlikte kullanılıyor çünkü içerik
              her zaman Latin — Arapça çeviri gelse bile sayı ve birim Latin kalır.
            */}
            <dd className="text-start text-[14px] leading-6 text-text-main">
              <bdi dir="ltr">{row.value}</bdi>
              {row.note ? (
                /* Açıklama satırı bir CÜMLEdir; dir sabitlenmez, <bdi> onu
                   kendi yön hesabına kapatır (sınıf A — cümle noktalaması). */
                <span className="mt-1 block text-[12px] leading-5 text-text-muted">
                  <bdi>{row.note}</bdi>
                </span>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/* ── Biçimlendirme yardımcıları ───────────────────────────────────────────
 * Katalog ve ürün detayı aynı sayı biçimini paylaşmalı, bu yüzden burada
 * tek yerde duruyorlar. ProductCard ve ProductTabs buradan içe aktarır.
 * ---------------------------------------------------------------------- */

/** Türkçe sayı biçimi: binlik ayracı nokta, ondalık ayracı virgül. */
const integerFormat = new Intl.NumberFormat("tr-TR", {
  maximumFractionDigits: 0,
});

const decimalFormat = new Intl.NumberFormat("tr-TR", {
  maximumFractionDigits: 2,
});

export function formatNumberTr(value: number, allowDecimals = false): string {
  return allowDecimals
    ? decimalFormat.format(value)
    : integerFormat.format(value);
}

/**
 * "25–70 mm" · "25 mm" · null
 *
 * Ayraç EN DASH (U+2013), tire değil — aralık işareti tipografik olarak budur.
 * İki uç da yoksa null döner ve satır hiç kurulmaz: eksik veriyi "0" ya da
 * "—" ile doldurmak alıcıya yanlış bilgi vermektir.
 */
export function formatRangeTr(
  min: number | null | undefined,
  max: number | null | undefined,
  unit?: string,
  allowDecimals = false,
): string | null {
  const suffix = unit ? ` ${unit}` : "";

  if (min != null && max != null) {
    if (min === max) return `${formatNumberTr(min, allowDecimals)}${suffix}`;
    return `${formatNumberTr(min, allowDecimals)}–${formatNumberTr(
      max,
      allowDecimals,
    )}${suffix}`;
  }

  if (min != null) return `${formatNumberTr(min, allowDecimals)}${suffix}`;
  if (max != null) return `${formatNumberTr(max, allowDecimals)}${suffix}`;

  return null;
}

/** Tek değer + birim. Değer yoksa null. */
export function formatValueTr(
  value: number | null | undefined,
  unit?: string,
  allowDecimals = false,
): string | null {
  if (value == null) return null;
  return `${formatNumberTr(value, allowDecimals)}${unit ? ` ${unit}` : ""}`;
}

/**
 * Satır kurucu: değer null/boş ise satır ÜRETİLMEZ.
 * Çağıran taraf `rows.push(...maybeRow(...))` yazarak eksik alanları
 * sessizce atlar — tabloda boş hücre kalmaz.
 */
export function maybeRow(
  label: string,
  value: string | null | undefined,
  note?: string | null,
): SpecRow[] {
  if (value == null || value.trim() === "") return [];
  return [{ label, value, ...(note ? { note } : {}) }];
}
