import type { MoqUnit, PalletType } from "@/lib/api-types";

/**
 * Lojistik ve ihracat bölümü — bu ekranın varlık sebebi.
 *
 * Müşteride bu verinin HİÇBİRİ yok; panel tam olarak bunları toplamak için
 * yazıldı. Bu yüzden bölüm "dolu bir formun boş hâli" gibi değil, açıkça
 * TOPLANACAK bir liste gibi görünür: kesikli kenarlık + etiket yanında ochre
 * nokta + başlıkta sayaç.
 *
 * KRİTİK KURAL: dokuz zorunlu alan dolmadan konteyner/tonaj sayısı GÖSTERİLMEZ.
 * Eksik veriden üretilen bir yükleme tahmini sahada navlun hatasına dönüşür.
 * Backend zaten containerSummary=null döndürüyor; burada ona güvenilir, ayrıca
 * bir tahmin hesaplanmaz.
 */

/** Backend: ContainerSummaryDto. */
export interface ContainerSummary {
  cartonsPer20ft: number;
  cartonsPer40ftHq: number;
  unitsPer20ft: number | null;
  unitsPer40ftHq: number | null;
  grossWeightKg20ft: number | null;
  grossWeightKg40ftHq: number | null;
}

/** Backend: ProductLogisticsDto. Tüm alanlar nullable — yarım kayıt geçerli bir durumdur. */
export interface ProductLogistics {
  productId: number;
  cartonLengthCm: number | null;
  cartonWidthCm: number | null;
  cartonHeightCm: number | null;
  cartonMaterial: string | null;
  unitsPerCarton: number | null;
  cartonGrossWeightKg: number | null;
  cartonsPerPallet: number | null;
  palletType: PalletType | null;
  palletsPer20ft: number | null;
  palletsPer40ftHq: number | null;
  maxPayloadKg20ft: number | null;
  maxPayloadKg40ftHq: number | null;
  moqValue: number | null;
  moqUnit: MoqUnit | null;
  storageTempMinC: number | null;
  storageTempMaxC: number | null;
  storageHumidityMinPct: number | null;
  storageHumidityMaxPct: number | null;
  requiresReefer: boolean;
  leadTimeMinDays: number | null;
  leadTimeMaxDays: number | null;
  defaultPortId: number | null;
  defaultPortName: string | null;
  isComplete: boolean;
  missingFields: string[];
  containerSummary: ContainerSummary | null;
  updatedAt: string | null;
  /** Eşzamanlılık jetonu (base64) — kaydederken aynen geri gönderilir. */
  rowVersion?: string | null;
}

/** Backend: ProductHsCodeDto. */
export interface ProductHsCode {
  id: number;
  code: string;
  codeSystem: string;
  countryId: number | null;
  countryIsoAlpha2: string | null;
  regionCode: string | null;
  dutyRatePercent: number | null;
  note: string | null;
  isVerified: boolean;
}

/**
 * Doluluk hesabının TEK kaynağı backend'dedir (ProductLogisticsCompleteness).
 * Buradaki liste yalnızca aynı dokuz alanın Türkçe etiketidir; sayaç bu
 * alanların gerçek değerlerinden sayılır, elle bir sabit yazılmaz.
 */
const REQUIRED_FIELDS = [
  "cartonLengthCm",
  "cartonWidthCm",
  "cartonHeightCm",
  "cartonsPerPallet",
  "palletsPer20ft",
  "palletsPer40ftHq",
  "moqValue",
  "moqUnit",
  "leadTimeMinDays",
] as const;


export const REQUIRED_LOGISTICS_FIELD_COUNT = REQUIRED_FIELDS.length;

/** Dokuz alandan kaçının boş olduğu. Lojistik satırı hiç yoksa hepsi eksiktir. */
export function countMissingLogisticsFields(
  logistics: ProductLogistics | null,
): number {
  if (!logistics) return REQUIRED_LOGISTICS_FIELD_COUNT;

  return REQUIRED_FIELDS.filter((field) => {
    const value = logistics[field];
    return value === null || value === undefined;
  }).length;
}




const numberFormat = new Intl.NumberFormat("tr-TR");
const decimalFormat = new Intl.NumberFormat("tr-TR", {
  maximumFractionDigits: 1,
});

/**
 * Türkçe sayı eki. "9 alanın 9'u boş" cümlesinde ek sayının okunuşuna göre
 * değişir; sabit bir "'si" yazmak metni bozar.
 */
const NUMBER_SUFFIX: Record<string, string> = {
  "0": "ı",
  "1": "i",
  "2": "si",
  "3": "ü",
  "4": "ü",
  "5": "i",
  "6": "sı",
  "7": "si",
  "8": "i",
  "9": "u",
};

function withSuffix(value: number): string {
  const digit = String(value).slice(-1);
  return `${value}'${NUMBER_SUFFIX[digit] ?? "i"}`;
}

/**
 * Türetilmiş konteyner yükleme özeti — SALT OKUNUR, değerler sunucudan.
 * Dokuz zorunlu alan dolmadan sunucu özeti hiç üretmez (containerSummary null);
 * eksik veriden yükleme tahmini gösterilmez.
 *
 * Alanların DÜZENLENDİĞİ yer LogisticsForm. Bu dosyadaki eski görüntüleme
 * formu kaldırıldı: aynı alanlar iki bileşende durunca biri kaydediyor,
 * öteki süs oluyordu.
 */
export function ContainerSummaryCard({ logistics }: { logistics: ProductLogistics | null }) {
  const missingCount = countMissingLogisticsFields(logistics);
  const summary = logistics?.containerSummary ?? null;

  return (
    <div
      className="rounded border p-5"
      style={{ backgroundColor: "var(--color-inherited-bg)", borderColor: "#C3CBB8" }}
    >
      <h3 className="text-[13px] font-semibold text-text-main">Konteyner yükleme özeti</h3>

      {summary === null ? (
        <p className="mt-2 max-w-2xl text-[13px] text-text-muted">
          Konteyner yükleme özeti, {REQUIRED_LOGISTICS_FIELD_COUNT} zorunlu alan doldurulup
          kaydedildiğinde otomatik hesaplanacak. Şu an {withSuffix(missingCount)} boş — eksik
          veriden konteyner ya da tonaj sayısı üretilmez.
        </p>
      ) : (
        <>
          <p className="mt-1 text-[12px] text-text-muted">
            Değerler kayıtlı lojistik alanlarından türetilir, ayrıca girilmez.
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 md:grid-cols-3 xl:grid-cols-6">
            <SummaryCell term="20ft · karton" value={numberFormat.format(summary.cartonsPer20ft)} />
            <SummaryCell term="40ft HQ · karton" value={numberFormat.format(summary.cartonsPer40ftHq)} />
            <SummaryCell term="20ft · adet"
              value={summary.unitsPer20ft === null ? null : numberFormat.format(summary.unitsPer20ft)}
              hint="Koli başına ürün girilmedi" />
            <SummaryCell term="40ft HQ · adet"
              value={summary.unitsPer40ftHq === null ? null : numberFormat.format(summary.unitsPer40ftHq)}
              hint="Koli başına ürün girilmedi" />
            <SummaryCell term="20ft · brüt kg"
              value={summary.grossWeightKg20ft === null ? null : decimalFormat.format(summary.grossWeightKg20ft)}
              hint="Koli brüt ağırlığı girilmedi" />
            <SummaryCell term="40ft HQ · brüt kg"
              value={summary.grossWeightKg40ftHq === null ? null : decimalFormat.format(summary.grossWeightKg40ftHq)}
              hint="Koli brüt ağırlığı girilmedi" />
          </dl>
        </>
      )}
    </div>
  );
}

function SummaryCell({
  term,
  value,
  hint,
}: {
  term: string;
  value: string | null;
  hint?: string;
}) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
        {term}
      </dt>
      <dd
        className={[
          "mt-1 text-[20px] font-semibold tabular-nums leading-7",
          value === null ? "text-text-faint" : "text-text-main",
        ].join(" ")}
        title={value === null ? hint : undefined}
      >
        {value ?? "—"}
      </dd>
    </div>
  );
}
