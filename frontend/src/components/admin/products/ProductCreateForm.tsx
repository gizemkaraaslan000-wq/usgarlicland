"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { PackagingFormat, SizeGrade } from "@/lib/api-types";
import { readProblem } from "../rfq/readProblem";

/**
 * Yeni ürün — kasa Urunler §6 "eklemek".
 *
 * Ürün her zaman TASLAK doğar (arka uç kuralı) ve boş bir lojistik satırıyla
 * açılır. Kayıttan sonra doğrudan Metinler sekmesine gidilir: adsız bir ürün
 * sitede yapısal etiketle görünür, ilk yapılacak iş adını yazmaktır.
 */

const inputClass =
  "h-input w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2";
const labelClass =
  "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted";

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

/** Türkçe karakterleri sadeleştirip adres üretir; operatör değiştirebilir. */
function toSlug(value: string): string {
  const map: Record<string, string> = { ç: "c", ğ: "g", ı: "i", İ: "i", ö: "o", ş: "s", ü: "u" };
  return value
    .toLocaleLowerCase("tr-TR")
    .replace(/[çğıİöşü]/g, (c) => map[c] ?? c)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function ProductCreateForm({
  categories,
  varietals,
}: {
  categories: { id: number; label: string }[];
  varietals: { id: number; name: string }[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [sku, setSku] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? 0);
  const [varietalId, setVarietalId] = useState(varietals[0]?.id ?? 0);
  const [packaging, setPackaging] = useState<PackagingFormat>("Stemless");
  const [size, setSize] = useState<SizeGrade>("Large");
  const [origin, setOrigin] = useState("Taşköprü / Kastamonu, Türkiye");

  const effectiveSlug = slugTouched ? slug : toSlug(sku);
  const canSave = sku.trim() !== "" && effectiveSlug !== "" && categoryId > 0 && varietalId > 0;

  async function create() {
    setBusy(true);
    setError(null);

    try {
      const response = await fetch("/api/backend/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sku: sku.trim(),
          slug: effectiveSlug,
          categoryId,
          varietalSpecificationId: varietalId,
          packagingFormat: packaging,
          sizeGrade: size,
          bulbsPerPack: null,
          netWeightMinG: null,
          netWeightMaxG: null,
          originText: origin.trim(),
          sortOrder: 0,
        }),
      });

      if (!response.ok) {
        setError(await readProblem(response));
        return;
      }

      const created = (await response.json()) as { id: number };
      router.push(`/admin/products/${created.id}?bolum=metinler`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Oluşturulamadı.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded border border-border-light bg-card p-6">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div>
          <label htmlFor="new-sku" className={labelClass}>Ürün kodu (SKU)</label>
          <input id="new-sku" value={sku} maxLength={50} disabled={busy} placeholder="UGL-NB-L-10"
            onChange={(e) => setSku(e.target.value)} className={`${inputClass} font-mono`} />
        </div>

        <div>
          <label htmlFor="new-slug" className={labelClass}>Adres (slug)</label>
          <input id="new-slug" value={effectiveSlug} maxLength={150} disabled={busy}
            onChange={(e) => { setSlug(e.target.value); setSlugTouched(true); }}
            className={`${inputClass} font-mono`} />
          <p className="mt-1 text-[11px] text-text-muted">Sitede /products/{effectiveSlug || "…"}</p>
        </div>

        <div>
          <label htmlFor="new-category" className={labelClass}>Kategori</label>
          <select id="new-category" value={categoryId} disabled={busy}
            onChange={(e) => setCategoryId(Number(e.target.value))} className={inputClass}>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </div>

        <div>
          <label htmlFor="new-varietal" className={labelClass}>Çeşit</label>
          <select id="new-varietal" value={varietalId} disabled={busy}
            onChange={(e) => setVarietalId(Number(e.target.value))} className={inputClass}>
            {varietals.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
        </div>

        <div>
          <label htmlFor="new-packaging" className={labelClass}>Format</label>
          <select id="new-packaging" value={packaging} disabled={busy}
            onChange={(e) => setPackaging(e.target.value as PackagingFormat)} className={inputClass}>
            {PACKAGING.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </div>

        <div>
          <label htmlFor="new-size" className={labelClass}>Boy</label>
          <select id="new-size" value={size} disabled={busy}
            onChange={(e) => setSize(e.target.value as SizeGrade)} className={inputClass}>
            {SIZES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>

        <div className="md:col-span-2">
          <label htmlFor="new-origin" className={labelClass}>Menşe</label>
          <input id="new-origin" value={origin} maxLength={150} disabled={busy}
            onChange={(e) => setOrigin(e.target.value)} className={inputClass} />
        </div>
      </div>

      <p className="mt-5 rounded border border-border-light bg-surface-subtle px-4 py-2.5 text-[12px] text-text-muted">
        Ürün <span className="font-medium text-text-main">taslak</span> olarak oluşur ve sitede
        görünmez. Kayıttan sonra ad, görsel ve belgeleri ekleyip yayına alabilirsiniz.
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
        {error && <p role="alert" className="mr-auto text-[12px] text-status-danger-fg">{error}</p>}
        <button type="button" disabled={busy || !canSave} onClick={create}
          className="h-9 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50">
          Taslak oluştur
        </button>
      </div>
    </section>
  );
}
