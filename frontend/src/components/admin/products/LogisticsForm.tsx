"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { MoqUnit, PalletType } from "@/lib/api-types";
import { readProblem } from "../rfq/readProblem";
import { SaveBar } from "./ProductBasicsForm";
import type { ProductLogistics } from "./LogisticsSection";

/**
 * Lojistik ve ihracat — kaydeden form (PUT /api/products/{id}/logistics).
 *
 * Önceden bu sekme YALNIZCA GÖRÜNTÜLÜYORDU (LogisticsSection): panelin
 * "varlık sebebi" dediği veri — koli, palet, MOQ, tedarik süresi — hiçbir
 * yerden girilemiyordu. Arka uç baştan beri hazırdı.
 *
 * ── TAMLIK SUNUCUDA ──────────────────────────────────────────────────────
 * "Dokuz alan tamam mı" bayrağı istemciden GÖNDERİLMEZ; sunucu her kayıtta
 * yeniden hesaplar ve konteyner özetini ancak tamamsa üretir. Bu form yalnızca
 * hangi alanların eksik olduğunu gösterir.
 *
 * ── EŞZAMANLILIK ─────────────────────────────────────────────────────────
 * Satır sürümü geri gönderilir; araya başka bir kayıt girdiyse 409.
 *
 * Koli malzemesi de burada: Ambalaj sekmesindeki "ambalaj tipi" aynı alanın
 * görüntüsüydü; tek alanı iki yerde düzenlettirmemek için yazma yeri burası.
 */

const PALLETS: { value: PalletType; label: string }[] = [
  { value: "Euro1200x800", label: "Euro palet · 1200 × 800 mm" },
  { value: "Iso1200x1000", label: "ISO palet · 1200 × 1000 mm" },
];

const MOQ_UNITS: { value: MoqUnit; label: string }[] = [
  { value: "Kg", label: "kg" },
  { value: "MetricTon", label: "ton" },
  { value: "Carton", label: "koli" },
  { value: "Fcl", label: "konteyner" },
];

const inputClass =
  "h-input w-full rounded border bg-card px-3 text-[13px] text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:bg-surface-subtle disabled:text-text-muted";
const labelClass =
  "mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted";

type FieldKey =
  | "cartonLengthCm" | "cartonWidthCm" | "cartonHeightCm" | "cartonMaterial"
  | "unitsPerCarton" | "cartonGrossWeightKg" | "cartonsPerPallet" | "palletType"
  | "palletsPer20ft" | "palletsPer40ftHq" | "maxPayloadKg20ft" | "maxPayloadKg40ftHq"
  | "moqValue" | "moqUnit" | "storageTempMinC" | "storageTempMaxC"
  | "storageHumidityMinPct" | "storageHumidityMaxPct" | "leadTimeMinDays" | "leadTimeMaxDays";

/** Sunucunun "tamam" saydığı dokuz alan (ProductLogisticsCompleteness ile aynı küme). */
const REQUIRED: ReadonlySet<FieldKey> = new Set([
  "cartonLengthCm", "cartonWidthCm", "cartonHeightCm", "cartonsPerPallet",
  "palletsPer20ft", "palletsPer40ftHq", "moqValue", "moqUnit", "leadTimeMinDays",
]);

const TEXT_FIELDS: ReadonlySet<FieldKey> = new Set(["cartonMaterial", "palletType", "moqUnit"]);
const INT_FIELDS: ReadonlySet<FieldKey> = new Set([
  "unitsPerCarton", "cartonsPerPallet", "palletsPer20ft", "palletsPer40ftHq",
  "storageHumidityMinPct", "storageHumidityMaxPct", "leadTimeMinDays", "leadTimeMaxDays",
]);

function initial(logistics: ProductLogistics | null): Record<FieldKey, string> {
  const pick = (v: string | number | null | undefined) => (v === null || v === undefined ? "" : String(v));
  const l = logistics;
  return {
    cartonLengthCm: pick(l?.cartonLengthCm), cartonWidthCm: pick(l?.cartonWidthCm),
    cartonHeightCm: pick(l?.cartonHeightCm), cartonMaterial: pick(l?.cartonMaterial),
    unitsPerCarton: pick(l?.unitsPerCarton), cartonGrossWeightKg: pick(l?.cartonGrossWeightKg),
    cartonsPerPallet: pick(l?.cartonsPerPallet), palletType: pick(l?.palletType),
    palletsPer20ft: pick(l?.palletsPer20ft), palletsPer40ftHq: pick(l?.palletsPer40ftHq),
    maxPayloadKg20ft: pick(l?.maxPayloadKg20ft), maxPayloadKg40ftHq: pick(l?.maxPayloadKg40ftHq),
    moqValue: pick(l?.moqValue), moqUnit: pick(l?.moqUnit),
    storageTempMinC: pick(l?.storageTempMinC), storageTempMaxC: pick(l?.storageTempMaxC),
    storageHumidityMinPct: pick(l?.storageHumidityMinPct), storageHumidityMaxPct: pick(l?.storageHumidityMaxPct),
    leadTimeMinDays: pick(l?.leadTimeMinDays), leadTimeMaxDays: pick(l?.leadTimeMaxDays),
  };
}

/** "10,5" ve "1.000" gibi Türkçe yazımları sayıya çevirir; geçersizse NaN. */
function parseNumber(raw: string, integer: boolean): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  /*
   * Türkçe yazım: "1.000" BİN, "10,5" on buçuk. Virgül varsa noktalar binlik
   * ayraçtır. Virgül yoksa ve nokta tam üçlü gruplar ayırıyorsa ("1.000",
   * "12.500") yine binliktir — yoksa MOQ "1.000" sessizce 1 kaydedilirdi.
   * Diğer durumda nokta ondalıktır ("10.5").
   */
  const normalized = trimmed.includes(",")
    ? trimmed.replace(/\./g, "").replace(",", ".")
    : /^-?\d{1,3}(\.\d{3})+$/.test(trimmed)
      ? trimmed.replace(/\./g, "")
      : trimmed;
  const value = integer ? Number.parseInt(normalized, 10) : Number.parseFloat(normalized);
  return Number.isNaN(value) || !/^-?[\d.]+$/.test(normalized) ? Number.NaN : value;
}

export function LogisticsForm({
  productId,
  logistics,
  canWrite,
}: {
  productId: number;
  logistics: (ProductLogistics & { rowVersion?: string | null }) | null;
  canWrite: boolean;
}) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [values, setValues] = useState(() => initial(logistics));
  const [reefer, setReefer] = useState(logistics?.requiresReefer ?? false);

  const disabled = busy || isRefreshing || !canWrite;

  const invalid = (Object.keys(values) as FieldKey[]).filter(
    (k) => !TEXT_FIELDS.has(k) && Number.isNaN(parseNumber(values[k], INT_FIELDS.has(k)) ?? 0),
  );
  const missing = [...REQUIRED].filter((k) => values[k].trim() === "");

  function field(key: FieldKey, label: string, opts: { placeholder?: string; suffix?: string; note?: string } = {}) {
    const isRequired = REQUIRED.has(key);
    const isMissing = isRequired && values[key].trim() === "";
    const isInvalid = invalid.includes(key);

    return (
      <div>
        <label htmlFor={`lg-${key}`} className={labelClass}>
          {isMissing && <span aria-hidden className="size-1.5 rounded-full bg-status-warning-fg" />}
          {label}
          {isRequired && <span className="font-normal normal-case tracking-normal">(zorunlu)</span>}
        </label>
        <div className="flex items-center gap-2">
          <input
            id={`lg-${key}`}
            inputMode={INT_FIELDS.has(key) ? "numeric" : "decimal"}
            value={values[key]}
            placeholder={opts.placeholder}
            disabled={disabled}
            aria-invalid={isInvalid || undefined}
            onChange={(e) => setValues({ ...values, [key]: e.target.value })}
            className={`${inputClass} text-right tabular-nums ${
              isInvalid ? "border-status-danger-fg" : isMissing ? "border-dashed border-status-warning-fg/60" : "border-border-light"
            }`}
          />
          {opts.suffix && <span className="w-10 shrink-0 text-[12px] text-text-muted">{opts.suffix}</span>}
        </div>
        {isInvalid ? (
          <p className="mt-1 text-[11px] text-status-danger-fg">Sayı olmalı{INT_FIELDS.has(key) ? " (tam sayı)" : ""}.</p>
        ) : opts.note ? (
          <p className="mt-1 text-[11px] text-text-muted">{opts.note}</p>
        ) : null}
      </div>
    );
  }

  async function save() {
    setBusy(true);
    setMessage(null);

    const num = (k: FieldKey) => parseNumber(values[k], INT_FIELDS.has(k));
    const text = (k: FieldKey) => values[k].trim() || null;

    try {
      const response = await fetch(`/api/backend/api/products/${productId}/logistics`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rowVersion: logistics?.rowVersion ?? null,
          cartonLengthCm: num("cartonLengthCm"), cartonWidthCm: num("cartonWidthCm"),
          cartonHeightCm: num("cartonHeightCm"), cartonMaterial: text("cartonMaterial"),
          unitsPerCarton: num("unitsPerCarton"), cartonGrossWeightKg: num("cartonGrossWeightKg"),
          cartonsPerPallet: num("cartonsPerPallet"), palletType: text("palletType"),
          palletsPer20ft: num("palletsPer20ft"), palletsPer40ftHq: num("palletsPer40ftHq"),
          maxPayloadKg20ft: num("maxPayloadKg20ft"), maxPayloadKg40ftHq: num("maxPayloadKg40ftHq"),
          moqValue: num("moqValue"), moqUnit: text("moqUnit"),
          storageTempMinC: num("storageTempMinC"), storageTempMaxC: num("storageTempMaxC"),
          storageHumidityMinPct: num("storageHumidityMinPct"), storageHumidityMaxPct: num("storageHumidityMaxPct"),
          requiresReefer: reefer,
          leadTimeMinDays: num("leadTimeMinDays"), leadTimeMaxDays: num("leadTimeMaxDays"),
          // Varsayılan liman: liman listesi ucu yok; mevcut değer korunur.
          defaultPortId: logistics?.defaultPortId ?? null,
        }),
      });

      if (!response.ok) {
        setMessage({ tone: "error", text: await readProblem(response) });
        return;
      }

      setMessage({
        tone: "ok",
        text: missing.length === 0
          ? "Kaydedildi — dokuz alan tamam, konteyner özeti hesaplandı."
          : `Kaydedildi — ${missing.length} zorunlu alan hâlâ boş.`,
      });
      startRefresh(() => router.refresh());
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? `Kaydedilemedi: ${e.message}` : "Kaydedilemedi." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {missing.length > 0 && (
        <p className="rounded border border-status-warning-bg bg-status-warning-bg px-3 py-2 text-[12px] text-status-warning-fg">
          Kesikli kenarlıklı alanlar henüz toplanmamış. Konteyner yükleme özeti ve sitede
          lojistik tablosu dokuz zorunlu alanın hepsi dolunca açılır — eksik veriden yükleme
          tahmini üretilmez.
        </p>
      )}

      <section>
        <h3 className="text-[13px] font-semibold text-text-main">Koli</h3>
        <div className="mt-3 grid grid-cols-1 gap-5 md:grid-cols-3">
          {field("cartonLengthCm", "Uzunluk", { suffix: "cm", placeholder: "40" })}
          {field("cartonWidthCm", "Genişlik", { suffix: "cm", placeholder: "30" })}
          {field("cartonHeightCm", "Yükseklik", { suffix: "cm", placeholder: "18" })}
          {field("unitsPerCarton", "Koli başına ürün", { placeholder: "12", note: "Girilirse konteyner başına adet hesaplanır." })}
          {field("cartonGrossWeightKg", "Koli brüt ağırlığı", { suffix: "kg", placeholder: "10,5", note: "Girilirse konteyner tonajı hesaplanır." })}
          <div>
            <label htmlFor="lg-cartonMaterial" className={labelClass}>Koli / ambalaj malzemesi</label>
            <input id="lg-cartonMaterial" value={values.cartonMaterial} maxLength={150} disabled={disabled}
              placeholder="örn. file torba, oluklu mukavva koli"
              onChange={(e) => setValues({ ...values, cartonMaterial: e.target.value })}
              className={`${inputClass} border-border-light`} />
          </div>
        </div>
      </section>

      <section className="border-t border-row-rule pt-5">
        <h3 className="text-[13px] font-semibold text-text-main">Palet ve konteyner</h3>
        <div className="mt-3 grid grid-cols-1 gap-5 md:grid-cols-3">
          {field("cartonsPerPallet", "Palet başına koli", { placeholder: "80" })}
          <div>
            <label htmlFor="lg-palletType" className={labelClass}>Palet tipi</label>
            <select id="lg-palletType" value={values.palletType} disabled={disabled}
              onChange={(e) => setValues({ ...values, palletType: e.target.value })}
              className={`${inputClass} border-border-light`}>
              <option value="">— seçilmedi —</option>
              {PALLETS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </div>
          <div />
          {field("palletsPer20ft", "20ft konteynerde palet", { placeholder: "10" })}
          {field("palletsPer40ftHq", "40ft HQ'da palet", { placeholder: "20" })}
          <div />
          {field("maxPayloadKg20ft", "20ft azami yük", { suffix: "kg" })}
          {field("maxPayloadKg40ftHq", "40ft HQ azami yük", { suffix: "kg" })}
        </div>
      </section>

      <section className="border-t border-row-rule pt-5">
        <h3 className="text-[13px] font-semibold text-text-main">Sipariş ve tedarik</h3>
        <div className="mt-3 grid grid-cols-1 gap-5 md:grid-cols-3">
          {field("moqValue", "Asgari sipariş (MOQ)", { placeholder: "1.000" })}
          <div>
            <label htmlFor="lg-moqUnit" className={labelClass}>
              {values.moqUnit === "" && <span aria-hidden className="size-1.5 rounded-full bg-status-warning-fg" />}
              MOQ birimi <span className="font-normal normal-case tracking-normal">(zorunlu)</span>
            </label>
            <select id="lg-moqUnit" value={values.moqUnit} disabled={disabled}
              onChange={(e) => setValues({ ...values, moqUnit: e.target.value })}
              className={`${inputClass} ${values.moqUnit === "" ? "border-dashed border-status-warning-fg/60" : "border-border-light"}`}>
              <option value="">— seçilmedi —</option>
              {MOQ_UNITS.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
            </select>
            <p className="mt-1 text-[11px] text-text-muted">Birimsiz bir sayı teklifte anlam taşımaz.</p>
          </div>
          <div />
          {field("leadTimeMinDays", "Tedarik süresi (asgari)", { suffix: "gün", note: "Sipariş onayından yüklemeye hazır olana kadar." })}
          {field("leadTimeMaxDays", "Tedarik süresi (azami)", { suffix: "gün" })}
        </div>
      </section>

      <section className="border-t border-row-rule pt-5">
        <h3 className="text-[13px] font-semibold text-text-main">Depolama ve soğuk zincir</h3>
        <div className="mt-3 grid grid-cols-1 gap-5 md:grid-cols-3">
          {field("storageTempMinC", "Sıcaklık (asgari)", { suffix: "°C" })}
          {field("storageTempMaxC", "Sıcaklık (azami)", { suffix: "°C" })}
          <label className="flex items-start gap-2.5 pt-6 text-[13px] text-text-main">
            <input type="checkbox" checked={reefer} disabled={disabled}
              onChange={(e) => setReefer(e.target.checked)} className="mt-0.5 size-4 accent-sage-deep" />
            <span>
              Reefer gerektirir
              <span className="mt-0.5 block text-[11px] text-text-muted">Soğutmalı konteyner zorunluluğu.</span>
            </span>
          </label>
          {field("storageHumidityMinPct", "Bağıl nem (asgari)", { suffix: "%" })}
          {field("storageHumidityMaxPct", "Bağıl nem (azami)", { suffix: "%" })}
        </div>
      </section>

      {logistics?.defaultPortName && (
        <p className="text-[11px] text-text-muted">
          Varsayılan yükleme limanı: <span className="font-medium text-text-main">{logistics.defaultPortName}</span>{" "}
          (panelden değiştirilemiyor — liman listesi ucu yok; kayıt korunur).
        </p>
      )}

      <SaveBar
        canWrite={canWrite}
        busy={busy || isRefreshing}
        message={message}
        onSave={save}
        disabled={invalid.length > 0}
        label="Lojistiği kaydet"
      />
    </div>
  );
}
