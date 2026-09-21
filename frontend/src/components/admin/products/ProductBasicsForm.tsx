"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { PackagingFormat, SizeGrade } from "@/lib/api-types";
import { readProblem } from "../rfq/readProblem";

/**
 * Ürünün temel bilgileri — kasa Urunler §6 "eklemek, düzenlemek".
 *
 * Önceden bu sekme SALT OKUNURDU: alanlar düzenlenebilir görünüyor ama hiçbir
 * yere kaydedilmiyordu (ekranın kendi uyarısı: "girdiğiniz değerler sayfadan
 * ayrılınca kaybolur"). Artık PUT /api/products/{id} ile kaydediyor.
 *
 * ── EŞZAMANLILIK ─────────────────────────────────────────────────────────
 * Satır sürümü (rowVersion) GET'ten alınıp aynen geri gönderilir. İki operatör
 * aynı ürünü açıp kaydederse ikincisi 409 alır ve ekran bunu söyler — kör
 * üzerine yazma yok.
 *
 * ── KALİBRE YOK ──────────────────────────────────────────────────────────
 * Kalibre değerleri müşteri teyidi bekliyor (entity notu); bu formda
 * düzenlenmez, sayfada salt okunur not olarak kalır.
 */

export interface ProductBasics {
  id: number;
  sku: string;
  slug: string;
  categoryId: number;
  varietalSpecificationId: number | null;
  packagingFormat: PackagingFormat;
  sizeGrade: SizeGrade;
  bulbsPerPack: number | null;
  netWeightMinG: number | null;
  netWeightMaxG: number | null;
  weightTolerancePercent: number | null;
  harvestSeason: string | null;
  originText: string;
  sortOrder: number;
  /** Base64 — JSON'da byte[] böyle gelir ve böyle geri gider. */
  rowVersion: string | null;
}

const PACKAGING: { value: PackagingFormat; label: string }[] = [
  { value: "WithStalk", label: "Saplı" },
  { value: "Stemless", label: "Sapsız" },
  { value: "Peeled", label: "Soyulmuş" },
  { value: "Powder", label: "Toz" },
];

const SIZES: { value: SizeGrade; label: string }[] = [
  { value: "Large", label: "İri" },
  { value: "Medium", label: "Orta" },
  { value: "Small", label: "Küçük" },
  { value: "NotApplicable", label: "Uygulanmaz" },
];

const inputClass =
  "h-input w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:bg-surface-subtle disabled:text-text-muted";
const labelClass =
  "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted";

function toInt(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

function toDecimal(value: string): number | null {
  const trimmed = value.trim().replace(",", ".");
  if (trimmed === "") return null;
  const parsed = Number.parseFloat(trimmed);
  return Number.isNaN(parsed) ? null : parsed;
}

export function ProductBasicsForm({
  product,
  categories,
  varietals,
  canWrite,
}: {
  product: ProductBasics;
  categories: { id: number; label: string }[];
  varietals: { id: number; name: string }[];
  canWrite: boolean;
}) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const [sku, setSku] = useState(product.sku);
  const [slug, setSlug] = useState(product.slug);
  const [categoryId, setCategoryId] = useState(product.categoryId);
  const [varietalId, setVarietalId] = useState(product.varietalSpecificationId ?? varietals[0]?.id ?? 0);
  const [packaging, setPackaging] = useState(product.packagingFormat);
  const [size, setSize] = useState(product.sizeGrade);
  const [bulbs, setBulbs] = useState(product.bulbsPerPack?.toString() ?? "");
  const [weightMin, setWeightMin] = useState(product.netWeightMinG?.toString() ?? "");
  const [weightMax, setWeightMax] = useState(product.netWeightMaxG?.toString() ?? "");
  const [tolerance, setTolerance] = useState(product.weightTolerancePercent?.toString() ?? "");
  const [harvest, setHarvest] = useState(product.harvestSeason ?? "");
  const [origin, setOrigin] = useState(product.originText);
  const [sortOrder, setSortOrder] = useState(String(product.sortOrder));

  const disabled = busy || isRefreshing || !canWrite;
  const slugChanged = slug.trim() !== product.slug;

  async function save() {
    setBusy(true);
    setMessage(null);

    try {
      const response = await fetch(`/api/backend/api/products/${product.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sku: sku.trim(),
          slug: slug.trim(),
          categoryId,
          varietalSpecificationId: varietalId,
          packagingFormat: packaging,
          sizeGrade: size,
          bulbsPerPack: toInt(bulbs),
          netWeightMinG: toInt(weightMin),
          netWeightMaxG: toInt(weightMax),
          weightTolerancePercent: toDecimal(tolerance),
          harvestSeason: harvest.trim() || null,
          originText: origin.trim(),
          sortOrder: toInt(sortOrder) ?? 0,
          rowVersion: product.rowVersion,
        }),
      });

      if (!response.ok) {
        setMessage({ tone: "error", text: await readProblem(response) });
        return;
      }

      setMessage({ tone: "ok", text: "Kaydedildi" });
      startRefresh(() => router.refresh());
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? `Kaydedilemedi: ${e.message}` : "Kaydedilemedi." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div>
          <label htmlFor="basic-sku" className={labelClass}>Ürün kodu (SKU)</label>
          <input id="basic-sku" value={sku} maxLength={50} disabled={disabled}
            onChange={(e) => setSku(e.target.value)} className={`${inputClass} font-mono`} />
          <p className="mt-1 text-[11px] text-text-muted">Benzersiz; silinmiş ürünlerin kodları da yeniden kullanılamaz.</p>
        </div>

        <div>
          <label htmlFor="basic-slug" className={labelClass}>Adres (slug)</label>
          <input id="basic-slug" value={slug} maxLength={150} disabled={disabled}
            onChange={(e) => setSlug(e.target.value)} className={`${inputClass} font-mono`} />
          {slugChanged ? (
            <p className="mt-1 text-[11px] font-medium text-status-warning-fg">
              Adres değişince eski bağlantı (/products/{product.slug}) çalışmaz hâle gelir.
            </p>
          ) : (
            <p className="mt-1 text-[11px] text-text-muted">Sitedeki adres: /products/{product.slug}</p>
          )}
        </div>

        <div>
          <label htmlFor="basic-category" className={labelClass}>Kategori</label>
          <select id="basic-category" value={categoryId} disabled={disabled}
            onChange={(e) => setCategoryId(Number(e.target.value))} className={inputClass}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="basic-varietal" className={labelClass}>Çeşit</label>
          <select id="basic-varietal" value={varietalId} disabled={disabled}
            onChange={(e) => setVarietalId(Number(e.target.value))} className={inputClass}>
            {varietals.map((v) => (
              <option key={v.id} value={v.id}>{v.name}</option>
            ))}
          </select>
          <p className="mt-1 text-[11px] text-text-muted">Çeşit özellikleri çeşide aittir; ürün yalnızca bağlanır.</p>
        </div>

        <fieldset>
          <legend className={labelClass}>Format</legend>
          <div className="flex flex-wrap gap-2">
            {PACKAGING.map((p) => (
              <label key={p.value} className={`flex cursor-pointer items-center gap-2 rounded border px-3 py-1.5 text-[12px] ${packaging === p.value ? "border-sage-deep bg-card font-semibold" : "border-border-light bg-card"}`}>
                <input type="radio" name="basic-packaging" className="sr-only" checked={packaging === p.value}
                  disabled={disabled} onChange={() => setPackaging(p.value)} />
                {p.label}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className={labelClass}>Boy</legend>
          <div className="flex flex-wrap gap-2">
            {SIZES.map((s) => (
              <label key={s.value} className={`flex cursor-pointer items-center gap-2 rounded border px-3 py-1.5 text-[12px] ${size === s.value ? "border-sage-deep bg-card font-semibold" : "border-border-light bg-card"}`}>
                <input type="radio" name="basic-size" className="sr-only" checked={size === s.value}
                  disabled={disabled} onChange={() => setSize(s.value)} />
                {s.label}
              </label>
            ))}
          </div>
          {size === "NotApplicable" && (
            <p className="mt-1 text-[11px] text-text-muted">Toz ve soyulmuş üründe boy sınıfı uygulanmaz.</p>
          )}
        </fieldset>

        <div>
          <label htmlFor="basic-bulbs" className={labelClass}>File başına baş adedi</label>
          <input id="basic-bulbs" inputMode="numeric" value={bulbs} disabled={disabled}
            onChange={(e) => setBulbs(e.target.value)} className={`${inputClass} text-right tabular-nums`} />
          <p className="mt-1 text-[11px] text-text-muted">Toz ve soyulmuş üründe boş bırakın.</p>
        </div>

        <div>
          <span className={labelClass}>Net ağırlık (g)</span>
          <div className="flex items-center gap-2">
            <input aria-label="Asgari net ağırlık" inputMode="numeric" placeholder="asgari" value={weightMin}
              disabled={disabled} onChange={(e) => setWeightMin(e.target.value)} className={`${inputClass} text-right tabular-nums`} />
            <span aria-hidden className="text-text-muted">–</span>
            <input aria-label="Azami net ağırlık" inputMode="numeric" placeholder="azami" value={weightMax}
              disabled={disabled} onChange={(e) => setWeightMax(e.target.value)} className={`${inputClass} text-right tabular-nums`} />
          </div>
        </div>

        <div>
          <label htmlFor="basic-tolerance" className={labelClass}>Ağırlık toleransı (%)</label>
          <input id="basic-tolerance" inputMode="decimal" value={tolerance} disabled={disabled}
            onChange={(e) => setTolerance(e.target.value)} className={`${inputClass} text-right tabular-nums`} />
        </div>

        <div>
          <label htmlFor="basic-harvest" className={labelClass}>Hasat sezonu</label>
          <input id="basic-harvest" value={harvest} maxLength={80} placeholder="örn. Temmuz – Ağustos"
            disabled={disabled} onChange={(e) => setHarvest(e.target.value)} className={inputClass} />
        </div>

        <div>
          <label htmlFor="basic-origin" className={labelClass}>Menşe</label>
          <input id="basic-origin" value={origin} maxLength={150} disabled={disabled}
            onChange={(e) => setOrigin(e.target.value)} className={inputClass} />
        </div>

        <div>
          <label htmlFor="basic-sort" className={labelClass}>Katalog sırası</label>
          <input id="basic-sort" inputMode="numeric" value={sortOrder} disabled={disabled}
            onChange={(e) => setSortOrder(e.target.value)} className={`${inputClass} text-right tabular-nums`} />
          <p className="mt-1 text-[11px] text-text-muted">Küçük sayı önce gelir.</p>
        </div>
      </div>

      <SaveBar
        canWrite={canWrite}
        busy={busy || isRefreshing}
        message={message}
        onSave={save}
        disabled={sku.trim() === "" || slug.trim() === "" || origin.trim() === ""}
      />
    </div>
  );
}

/** Sekme altındaki kaydet çubuğu — ürün sekmelerinin ortak kalıbı. */
export function SaveBar({
  canWrite,
  busy,
  message,
  onSave,
  disabled = false,
  label = "Kaydet",
}: {
  canWrite: boolean;
  busy: boolean;
  message: { tone: "ok" | "error"; text: string } | null;
  onSave: () => void;
  disabled?: boolean;
  label?: string;
}) {
  if (!canWrite) {
    return (
      <p className="rounded border border-border-light bg-surface-subtle px-4 py-2.5 text-[12px] text-text-muted">
        Ürün kayıtlarını yalnızca <span className="font-medium text-text-main">Yönetici</span>,{" "}
        <span className="font-medium text-text-main">Kalite/Lojistik</span> ve{" "}
        <span className="font-medium text-text-main">İçerik Editörü</span> değiştirebilir.
      </p>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-3 border-t border-row-rule pt-4">
      <p
        role={message?.tone === "error" ? "alert" : "status"}
        className={`mr-auto text-[12px] ${message?.tone === "error" ? "text-status-danger-fg" : "text-status-success-fg"}`}
      >
        {message?.text ?? (busy ? "Kaydediliyor…" : " ")}
      </p>
      <button
        type="button"
        onClick={onSave}
        disabled={busy || disabled}
        className="h-9 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50"
      >
        {label}
      </button>
    </div>
  );
}
