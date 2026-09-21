"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ProductTextItem } from "@/lib/api-types";
import { readProblem } from "../rfq/readProblem";
import { SaveBar } from "./ProductBasicsForm";

/**
 * Ürün metinleri — kasa Urunler §11: baslik, spot, icerik, metaAciklama dile
 * bağlı; iş verisi (kod, ağırlık, görsel) değil.
 *
 * Önceden bu metinlerin panelde yazılacağı yer YOKTU: 7 üründen 6'sı adsızdı
 * ve sitede yapısal etiketle çıkıyordu. Yazılanlar varlığa bağlı çeviri
 * anahtarlarına gider; aynı satırlar Çeviriler ekranında da görünür.
 *
 * Açıklama DÜZ METİN (kullanıcı kararı): paragraflar boş satırla ayrılır,
 * HTML yazılamaz — dört dilde çevirmenin etiketlerle uğraşmaması için.
 */

const inputClass =
  "w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:bg-surface-subtle disabled:text-text-muted";
const labelClass =
  "mb-1.5 flex items-baseline justify-between text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted";

export function ProductTextsForm({
  productId,
  texts,
  canWrite,
}: {
  productId: number;
  texts: ProductTextItem[];
  canWrite: boolean;
}) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [rows, setRows] = useState(() =>
    texts.map((t) => ({
      ...t,
      name: t.name ?? "",
      summary: t.summary ?? "",
      description: t.description ?? "",
      metaDescription: t.metaDescription ?? "",
    })),
  );

  const disabled = busy || isRefreshing || !canWrite;

  function update(index: number, field: "name" | "summary" | "description" | "metaDescription", value: string) {
    setRows(rows.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  }

  async function save() {
    setBusy(true);
    setMessage(null);

    try {
      const response = await fetch(`/api/backend/api/products/${productId}/texts`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          texts: rows.map((r) => ({
            languageId: r.languageId,
            name: r.name.trim() || null,
            summary: r.summary.trim() || null,
            description: r.description.trim() || null,
            metaDescription: r.metaDescription.trim() || null,
          })),
        }),
      });

      if (!response.ok) {
        setMessage({ tone: "error", text: await readProblem(response) });
        return;
      }

      setMessage({ tone: "ok", text: "Kaydedildi — sitede hemen görünür." });
      startRefresh(() => router.refresh());
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? `Kaydedilemedi: ${e.message}` : "Kaydedilemedi." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <p className="rounded border border-border-light bg-surface-subtle px-4 py-2.5 text-[12px] leading-6 text-text-muted">
        Ad girilmeyen dilde sitede ürün, formatından ve boyundan kurulan bir etiketle
        görünür (ör. &ldquo;Sapsız fileli, büyük boy&rdquo;). Özet ve açıklama boşsa o bölüm
        sitede hiç çizilmez.
      </p>

      {rows.map((row, index) => (
        <section key={row.languageId} className="rounded border border-border-light p-4">
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.08em] text-text-main">
            {row.languageName}
          </h3>

          <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label htmlFor={`name-${row.languageId}`} className={labelClass}>
                <span>Ürün adı</span>
                <span className="font-normal normal-case tracking-normal">{row.name.length}/200</span>
              </label>
              <input id={`name-${row.languageId}`} value={row.name} maxLength={200} disabled={disabled}
                dir={row.isRtl ? "rtl" : "ltr"} onChange={(e) => update(index, "name", e.target.value)}
                className={`${inputClass} h-input`} />
            </div>

            <div>
              <label htmlFor={`meta-${row.languageId}`} className={labelClass}>
                <span>Arama sonucu açıklaması</span>
                <span className="font-normal normal-case tracking-normal">{row.metaDescription.length}/300</span>
              </label>
              <input id={`meta-${row.languageId}`} value={row.metaDescription} maxLength={300} disabled={disabled}
                dir={row.isRtl ? "rtl" : "ltr"} onChange={(e) => update(index, "metaDescription", e.target.value)}
                className={`${inputClass} h-input`} />
            </div>

            <div className="md:col-span-2">
              <label htmlFor={`summary-${row.languageId}`} className={labelClass}>
                <span>Kısa özet (katalog kartında)</span>
                <span className="font-normal normal-case tracking-normal">{row.summary.length}/400</span>
              </label>
              <textarea id={`summary-${row.languageId}`} rows={2} value={row.summary} maxLength={400} disabled={disabled}
                dir={row.isRtl ? "rtl" : "ltr"} onChange={(e) => update(index, "summary", e.target.value)}
                className={`${inputClass} py-2 leading-6`} />
            </div>

            <div className="md:col-span-2">
              <label htmlFor={`desc-${row.languageId}`} className={labelClass}>
                <span>Ürün açıklaması (düz metin; paragraf için boş satır)</span>
                <span className="font-normal normal-case tracking-normal">{row.description.length}/4000</span>
              </label>
              <textarea id={`desc-${row.languageId}`} rows={6} value={row.description} maxLength={4000} disabled={disabled}
                dir={row.isRtl ? "rtl" : "ltr"} onChange={(e) => update(index, "description", e.target.value)}
                className={`${inputClass} py-2 leading-6`} />
            </div>
          </div>
        </section>
      ))}

      <SaveBar canWrite={canWrite} busy={busy || isRefreshing} message={message} onSave={save} label="Metinleri kaydet" />
    </div>
  );
}
