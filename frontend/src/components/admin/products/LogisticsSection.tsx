import type { MoqUnit, PalletType } from "@/lib/api-types";
import {
  DimensionField,
  Field,
  MissingDot,
  NumberInput,
  RangeField,
  SelectInput,
  TextInput,
  ToggleField,
  ValueUnitField,
  type SelectOption,
} from "./FormField";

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

const REQUIRED_LABELS: Record<(typeof REQUIRED_FIELDS)[number], string> = {
  cartonLengthCm: "Koli uzunluğu",
  cartonWidthCm: "Koli genişliği",
  cartonHeightCm: "Koli yüksekliği",
  cartonsPerPallet: "Palet başına karton",
  palletsPer20ft: "20ft konteynerde palet",
  palletsPer40ftHq: "40ft HQ'da palet",
  moqValue: "MOQ değeri",
  moqUnit: "MOQ birimi",
  leadTimeMinDays: "Tedarik süresi (asgari)",
};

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

const PALLET_TYPE_OPTIONS: SelectOption[] = [
  { value: "Euro1200x800", label: "Euro palet · 1200 × 800 mm" },
  { value: "Iso1200x1000", label: "ISO palet · 1200 × 1000 mm" },
];

const MOQ_UNIT_OPTIONS: SelectOption[] = [
  { value: "Kg", label: "kg" },
  { value: "MetricTon", label: "ton" },
  { value: "Carton", label: "koli" },
  { value: "Fcl", label: "konteyner" },
];

const CM_UNIT: SelectOption[] = [{ value: "cm", label: "cm" }];
const DAY_UNIT: SelectOption[] = [{ value: "gun", label: "gün" }];
const CELSIUS_UNIT: SelectOption[] = [{ value: "c", label: "°C" }];
const PERCENT_UNIT: SelectOption[] = [{ value: "pct", label: "%" }];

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

export function LogisticsSection({
  logistics,
  hsCodes,
}: {
  logistics: ProductLogistics | null;
  hsCodes: ProductHsCode[];
}) {
  const missingCount = countMissingLogisticsFields(logistics);
  const missingNames = logistics
    ? REQUIRED_FIELDS.filter(
        (field) => logistics[field] === null || logistics[field] === undefined,
      )
    : [...REQUIRED_FIELDS];

  const isMissing = (field: (typeof REQUIRED_FIELDS)[number]) =>
    missingNames.includes(field);

  const primaryHsCode = hsCodes[0] ?? null;
  const summary = logistics?.containerSummary ?? null;

  return (
    <div className="space-y-6">
      {missingCount > 0 && (
        <p className="rounded border border-status-warning-bg bg-status-warning-bg px-3 py-2 text-[12px] text-status-warning-fg">
          Kesikli kenarlıklı alanlar hatalı değil, henüz toplanmamış.
          Konteyner yükleme özeti bu {REQUIRED_LOGISTICS_FIELD_COUNT} alan
          tamamlanınca açılır.
        </p>
      )}

      {/* ── Koli ── */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <DimensionField
          label="Koli ölçüleri"
          id="logistics-carton"
          length={logistics?.cartonLengthCm ?? null}
          width={logistics?.cartonWidthCm ?? null}
          height={logistics?.cartonHeightCm ?? null}
          unitOptions={CM_UNIT}
          placeholder="örn. 40 × 30 × 18"
          missing={
            isMissing("cartonLengthCm") ||
            isMissing("cartonWidthCm") ||
            isMissing("cartonHeightCm")
          }
          note="Uzunluk × genişlik × yükseklik. Üçü de dolmadan palet hesabı yapılamaz."
          className="md:col-span-2"
        />

        <Field
          label="Koli başına ürün"
          htmlFor="logistics-unitsPerCarton"
          note="Zorunlu dokuzun içinde değil; girilirse konteyner başına adet de hesaplanır."
        >
          <NumberInput
            id="logistics-unitsPerCarton"
            value={logistics?.unitsPerCarton ?? null}
            placeholder="örn. 12"
          />
        </Field>

        <Field
          label="Palet başına karton"
          htmlFor="logistics-cartonsPerPallet"
          missing={isMissing("cartonsPerPallet")}
        >
          <NumberInput
            id="logistics-cartonsPerPallet"
            value={logistics?.cartonsPerPallet ?? null}
            placeholder="örn. 80"
          />
        </Field>

        <Field
          label="Palet tipi"
          htmlFor="logistics-palletType"
          note="Zorunlu dokuzun içinde değil, ancak konteyner planı için gerekir."
        >
          <SelectInput
            id="logistics-palletType"
            value={logistics?.palletType ?? null}
            options={PALLET_TYPE_OPTIONS}
            emptyLabel="Palet tipi seçilmedi"
          />
        </Field>

        <Field
          label="Koli brüt ağırlığı"
          htmlFor="logistics-cartonGrossWeightKg"
          note="Girilirse konteyner brüt tonajı hesaplanabilir."
        >
          <div className="flex items-center">
            <NumberInput
              id="logistics-cartonGrossWeightKg"
              value={logistics?.cartonGrossWeightKg ?? null}
              placeholder="örn. 10,5"
            />
            <div className="ml-2 w-[72px] shrink-0">
              <SelectInput
                id="logistics-cartonGrossWeightKg-unit"
                value="kg"
                options={[{ value: "kg", label: "kg" }]}
                emptyLabel="—"
                ariaLabel="Koli brüt ağırlığı — birim"
                className="px-2"
              />
            </div>
          </div>
        </Field>

        <Field
          label="20ft konteynerde palet"
          htmlFor="logistics-palletsPer20ft"
          missing={isMissing("palletsPer20ft")}
        >
          <NumberInput
            id="logistics-palletsPer20ft"
            value={logistics?.palletsPer20ft ?? null}
            placeholder="örn. 10"
          />
        </Field>

        <Field
          label="40ft HQ'da palet"
          htmlFor="logistics-palletsPer40ftHq"
          missing={isMissing("palletsPer40ftHq")}
        >
          <NumberInput
            id="logistics-palletsPer40ftHq"
            value={logistics?.palletsPer40ftHq ?? null}
            placeholder="örn. 20"
          />
        </Field>

        <ValueUnitField
          label="Asgari sipariş miktarı (MOQ)"
          id="logistics-moq"
          value={logistics?.moqValue ?? null}
          unitValue={logistics?.moqUnit ?? null}
          unitOptions={MOQ_UNIT_OPTIONS}
          placeholder="örn. 1.000"
          missing={isMissing("moqValue") || isMissing("moqUnit")}
          note="Değer ve birim birlikte zorunlu — birimsiz bir sayı teklifte anlam taşımaz."
        />

        <Field
          label="GTİP / HS kodu"
          htmlFor="logistics-hsCode"
          missing={primaryHsCode === null}
          note={
            hsCodes.length > 1
              ? `Bu üründe ${numberFormat.format(hsCodes.length)} kod tanımlı; ilki gösteriliyor.`
              : "Gümrük tarife pozisyonu. Ülke bazlı ek kodlar ayrı kayıt olarak tutulur."
          }
        >
          <TextInput
            id="logistics-hsCode"
            value={primaryHsCode?.code ?? null}
            placeholder="örn. 0703.20.00.00.00"
            mono
          />
        </Field>

        <RangeField
          label="Tedarik süresi"
          id="logistics-leadTime"
          min={logistics?.leadTimeMinDays ?? null}
          max={logistics?.leadTimeMaxDays ?? null}
          unitOptions={DAY_UNIT}
          placeholderMin="asgari"
          placeholderMax="azami"
          missing={isMissing("leadTimeMinDays")}
          note="Sipariş onayından yükleme hazır olana kadar geçen süre."
        />
      </div>

      {/* ── Depolama ── */}
      <div className="border-t border-row-rule pt-5">
        <h3 className="text-[13px] font-semibold text-text-main">
          Depolama ve soğuk zincir
        </h3>
        <p className="mt-0.5 text-[12px] text-text-muted">
          Zorunlu dokuzun dışında; alıcı teknik şartnamesinde sorulur.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-3">
          <RangeField
            label="Depolama sıcaklığı"
            id="logistics-temp"
            min={logistics?.storageTempMinC ?? null}
            max={logistics?.storageTempMaxC ?? null}
            unitOptions={CELSIUS_UNIT}
            placeholderMin="asgari"
            placeholderMax="azami"
          />

          <RangeField
            label="Bağıl nem"
            id="logistics-humidity"
            min={logistics?.storageHumidityMinPct ?? null}
            max={logistics?.storageHumidityMaxPct ?? null}
            unitOptions={PERCENT_UNIT}
            placeholderMin="asgari"
            placeholderMax="azami"
          />

          <ToggleField
            label="Reefer gerektirir"
            id="logistics-requiresReefer"
            checked={logistics?.requiresReefer ?? false}
            description="Soğutmalı konteyner zorunluluğu."
          />
        </div>
      </div>

      {/* ── Eksik alan dökümü ── */}
      {missingCount > 0 && (
        <div className="rounded border border-border-light bg-surface-subtle p-4">
          <p className="flex items-center gap-2 text-[12px] font-semibold text-text-main">
            <MissingDot />
            Bekleyen zorunlu alanlar
          </p>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            {missingNames.map((field) => (
              <li key={field} className="text-[12px] text-text-muted">
                {REQUIRED_LABELS[field]}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* ── Türetilmiş konteyner özeti ── */}
      <div
        className="rounded border p-5"
        style={{ backgroundColor: "var(--color-inherited-bg)", borderColor: "#C3CBB8" }}
      >
        <h3 className="text-[13px] font-semibold text-text-main">
          Konteyner yükleme özeti
        </h3>

        {summary === null ? (
          <p className="mt-2 max-w-2xl text-[13px] text-text-muted">
            Konteyner yükleme özeti, yukarıdaki{" "}
            {REQUIRED_LOGISTICS_FIELD_COUNT} alan doldurulduğunda otomatik
            hesaplanacak. Şu an {withSuffix(missingCount)} boş — eksik veriden
            konteyner ya da tonaj sayısı üretilmez.
          </p>
        ) : (
          <>
            <p className="mt-1 text-[12px] text-text-muted">
              Değerler girilen lojistik alanlarından türetilir, ayrıca
              girilmez.
            </p>

            <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 md:grid-cols-3 xl:grid-cols-6">
              <SummaryCell
                term="20ft · karton"
                value={numberFormat.format(summary.cartonsPer20ft)}
              />
              <SummaryCell
                term="40ft HQ · karton"
                value={numberFormat.format(summary.cartonsPer40ftHq)}
              />
              <SummaryCell
                term="20ft · adet"
                value={
                  summary.unitsPer20ft === null
                    ? null
                    : numberFormat.format(summary.unitsPer20ft)
                }
                hint="Koli başına ürün girilmedi"
              />
              <SummaryCell
                term="40ft HQ · adet"
                value={
                  summary.unitsPer40ftHq === null
                    ? null
                    : numberFormat.format(summary.unitsPer40ftHq)
                }
                hint="Koli başına ürün girilmedi"
              />
              <SummaryCell
                term="20ft · brüt kg"
                value={
                  summary.grossWeightKg20ft === null
                    ? null
                    : decimalFormat.format(summary.grossWeightKg20ft)
                }
                hint="Koli brüt ağırlığı girilmedi"
              />
              <SummaryCell
                term="40ft HQ · brüt kg"
                value={
                  summary.grossWeightKg40ftHq === null
                    ? null
                    : decimalFormat.format(summary.grossWeightKg40ftHq)
                }
                hint="Koli brüt ağırlığı girilmedi"
              />
            </dl>
          </>
        )}
      </div>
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
