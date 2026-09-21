"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ProductDeleteResult, ProductStatus } from "@/lib/api-types";
import { readProblem } from "../rfq/readProblem";

/**
 * Ürün ekranının alt aksiyon çubuğu — yayın durumu ve silme.
 *
 * Önceden "Yayınla" düğmesi süstü ("Yayınlama ucu bu turda bağlanmadı").
 * Artık POST /api/products/{id}/status: yayına alma anı ve kişisi kaydedilir.
 *
 * ── SİLME (kasa Urunler §4.9'un teklif karşılığı) ────────────────────────
 * Bir teklif talebinde geçen ürün SİLİNEMEZ, yalnızca arşivlenir. Düğme bu
 * durumda hiç "Sil" demiyor; nedenini söylüyor.
 */
export function ProductActions({
  productId,
  slug,
  status,
  quoteReferenceCount,
  canWrite,
  siteOrigin,
}: {
  productId: number;
  slug: string;
  status: ProductStatus;
  quoteReferenceCount: number;
  canWrite: boolean;
  /** Public sitenin kökü — "sitede gör" bağlantısı için. */
  siteOrigin: string;
}) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const disabled = busy || isRefreshing;

  async function setStatus(next: ProductStatus, okText: string) {
    setBusy(true);
    setMessage(null);

    try {
      const response = await fetch(`/api/backend/api/products/${productId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });

      if (!response.ok) {
        setMessage({ tone: "error", text: await readProblem(response) });
        return;
      }

      setMessage({ tone: "ok", text: okText });
      startRefresh(() => router.refresh());
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "İşlem başarısız." });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm(
      "Ürün silinecek. Sitedeki adresi ve ürün kodu bir daha kullanılamaz.\n\n"
        + "Yalnızca sitede görünmesin istiyorsanız \"Arşivle\" yeterli.",
    )) return;

    setBusy(true);
    setMessage(null);

    try {
      const response = await fetch(`/api/backend/api/products/${productId}`, { method: "DELETE" });

      if (!response.ok) {
        setMessage({ tone: "error", text: await readProblem(response) });
        return;
      }

      const result = (await response.json()) as ProductDeleteResult;
      const kept = result.imagesKept > 0 ? ` ${result.imagesKept} görsel başka yerde kullanıldığı için kitaplıkta kaldı.` : "";
      window.alert(`Ürün silindi.${kept}`);
      router.push("/admin/products");
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "Silinemedi." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <p
        role={message?.tone === "error" ? "alert" : "status"}
        className={`mr-2 max-w-[48ch] text-[12px] ${message?.tone === "error" ? "text-status-danger-fg" : "text-status-success-fg"}`}
      >
        {message?.text ?? (disabled ? "İşleniyor…" : "")}
      </p>

      {status === "Published" && (
        <a
          href={`${siteOrigin}/products/${encodeURIComponent(slug)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-8 items-center rounded px-3 text-[13px] text-sage-deep hover:bg-surface-subtle"
        >
          Sitede gör
        </a>
      )}

      {canWrite && (
        <>
          {quoteReferenceCount > 0 ? (
            <span
              title={`${quoteReferenceCount} teklif talebinde geçiyor — silinemez, arşivlenebilir.`}
              className="text-[11px] text-text-muted"
            >
              {quoteReferenceCount} talepte geçiyor · silinemez
            </span>
          ) : (
            <button type="button" disabled={disabled} onClick={remove}
              className="h-8 rounded border border-status-danger-fg/40 px-3 text-[13px] text-status-danger-fg hover:bg-status-danger-bg disabled:opacity-50">
              Sil
            </button>
          )}

          {status !== "Archived" && (
            <button type="button" disabled={disabled}
              onClick={() => setStatus("Archived", "Arşivlendi — sitede görünmüyor.")}
              className="h-8 rounded border border-border-light px-3 text-[13px] text-text-main hover:bg-surface-subtle disabled:opacity-50">
              Arşivle
            </button>
          )}

          {status === "Published" ? (
            <button type="button" disabled={disabled}
              onClick={() => setStatus("Draft", "Taslağa çekildi — sitede görünmüyor.")}
              className="h-8 rounded border border-border-light px-3 text-[13px] text-text-main hover:bg-surface-subtle disabled:opacity-50">
              Yayından kaldır
            </button>
          ) : (
            <button type="button" disabled={disabled}
              onClick={() => setStatus("Published", "Yayına alındı.")}
              className="h-8 rounded bg-sage-deep px-4 text-[13px] font-semibold text-white hover:bg-sage-secondary disabled:opacity-50">
              Yayınla
            </button>
          )}
        </>
      )}
    </div>
  );
}
