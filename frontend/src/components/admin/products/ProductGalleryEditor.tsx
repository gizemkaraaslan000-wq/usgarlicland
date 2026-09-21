"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ProductMediaEntry } from "@/lib/api-types";
import { assetUrl } from "@/lib/public-api";
import { MediaPicker } from "../library/MediaPicker";
import { readProblem } from "../rfq/readProblem";

/**
 * Ürün galerisi — kasa Urunler §6 "çoklu görsel yüklemek ve sıralamak".
 *
 * Arka uç (PUT /api/products/{id}/media) baştan beri vardı: tam liste alır,
 * ürün başına tek kapak garantisi veritabanında. Eksik olan panel ekranıydı —
 * hiçbir üründe görsel yoktu.
 *
 * Her işlem (ekle, sırala, kapak yap, çıkar) TAM LİSTEYİ hemen kaydeder;
 * ayrı bir "kaydet" düğmesi yok. Arka ucun sözleşmesi zaten "listeyi şu hâle
 * getir"; yarım kalmış bir yerel düzen tutmak, operatörün kaydetmeyi unutup
 * galerinin sitede eski kalması demek olurdu.
 *
 * Sürükle-bırak yerine düğme (diğer modüllerle aynı gerekçe).
 */
export function ProductGalleryEditor({
  productId,
  media,
  canWrite,
}: {
  productId: number;
  media: ProductMediaEntry[];
  canWrite: boolean;
}) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [pickerValue, setPickerValue] = useState<number | null>(null);

  const disabled = busy || isRefreshing || !canWrite;

  async function commit(next: { mediaAssetId: number; isCover: boolean }[], okText: string) {
    setBusy(true);
    setMessage(null);

    // Kapak yoksa ilk görsel kapak olur: kapaksız galeri katalog kartını boş bırakır.
    const withCover = next.length > 0 && !next.some((i) => i.isCover)
      ? next.map((i, index) => ({ ...i, isCover: index === 0 }))
      : next;

    try {
      const response = await fetch(`/api/backend/api/products/${productId}/media`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: withCover.map((i, index) => ({
            mediaAssetId: i.mediaAssetId,
            sortOrder: index + 1,
            isCover: i.isCover,
          })),
        }),
      });

      if (!response.ok) {
        setMessage({ tone: "error", text: await readProblem(response) });
        return;
      }

      setMessage({ tone: "ok", text: okText });
      startRefresh(() => router.refresh());
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? `Kaydedilemedi: ${e.message}` : "Kaydedilemedi." });
    } finally {
      setBusy(false);
      setPickerValue(null);
    }
  }

  const current = media.map((m) => ({ mediaAssetId: m.mediaAssetId, isCover: m.isCover }));

  function add(id: number | null) {
    setPickerValue(id);
    if (id === null) return;

    if (current.some((m) => m.mediaAssetId === id)) {
      setMessage({ tone: "error", text: "Bu görsel galeride zaten var." });
      setPickerValue(null);
      return;
    }

    void commit([...current, { mediaAssetId: id, isCover: false }], "Görsel eklendi");
  }

  function move(index: number, delta: number) {
    const next = [...current];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    void commit(next, "Sıra kaydedildi");
  }

  return (
    <div className="space-y-4">
      <p className="rounded border border-border-light bg-surface-subtle px-4 py-2.5 text-[12px] leading-6 text-text-muted">
        <span className="font-medium text-text-main">Kapak</span> görseli katalog kartında ve ürün
        sayfasının başında görünür. Kartta görselin küçük boyutu kullanılır (yüklemede otomatik
        üretilir). Galeriden çıkarılan görsel medya kitaplığında kalır.
      </p>

      {media.length === 0 ? (
        <p className="rounded border border-dashed border-border-light px-6 py-10 text-center text-[13px] text-text-muted">
          Bu ürünün görseli yok — sitede görsel alanı yer tutucuyla çizilir.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {media.map((item, index) => (
            <li key={item.mediaAssetId} className="flex flex-col rounded border border-border-light bg-card p-2">
              {item.previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={assetUrl(item.previewUrl)} alt="" loading="lazy"
                  className="aspect-square w-full rounded bg-surface-subtle object-cover" />
              ) : (
                <span className="flex aspect-square w-full items-center justify-center rounded bg-surface-subtle text-[11px] text-text-muted">
                  önizleme yok
                </span>
              )}

              <div className="mt-2 flex items-center gap-1">
                {item.isCover ? (
                  <span className="rounded-badge bg-status-success-bg px-1.5 py-0.5 text-[10px] font-semibold text-status-success-fg">
                    kapak
                  </span>
                ) : (
                  <button type="button" disabled={disabled}
                    onClick={() => commit(current.map((m) => ({ ...m, isCover: m.mediaAssetId === item.mediaAssetId })), "Kapak değişti")}
                    className="h-7 rounded border border-border-light px-2 text-[11px] text-text-main hover:bg-surface-subtle disabled:opacity-50">
                    Kapak yap
                  </button>
                )}

                <span className="flex-1" />

                <button type="button" title="Önce" aria-label="Önce" disabled={disabled || index === 0}
                  onClick={() => move(index, -1)}
                  className="h-7 w-7 rounded border border-border-light text-[12px] hover:bg-surface-subtle disabled:opacity-40">
                  <span aria-hidden>←</span>
                </button>
                <button type="button" title="Sonra" aria-label="Sonra" disabled={disabled || index === media.length - 1}
                  onClick={() => move(index, 1)}
                  className="h-7 w-7 rounded border border-border-light text-[12px] hover:bg-surface-subtle disabled:opacity-40">
                  <span aria-hidden>→</span>
                </button>
                <button type="button" disabled={disabled}
                  onClick={() => commit(current.filter((m) => m.mediaAssetId !== item.mediaAssetId), "Galeriden çıkarıldı")}
                  className="h-7 rounded border border-status-danger-fg/40 px-2 text-[11px] text-status-danger-fg hover:bg-status-danger-bg disabled:opacity-50">
                  Çıkar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {canWrite ? (
        <div className="max-w-md">
          <MediaPicker kind="Image" label="Galeriye görsel ekle" value={pickerValue} disabled={disabled} onChange={add} />
        </div>
      ) : (
        <p className="text-[12px] text-text-muted">Galeriyi yalnızca ürün yazma yetkisi olan roller değiştirebilir.</p>
      )}

      <p role={message?.tone === "error" ? "alert" : "status"}
        className={`text-[12px] ${message?.tone === "error" ? "text-status-danger-fg" : "text-status-success-fg"}`}>
        {message?.text ?? (busy || isRefreshing ? "Kaydediliyor…" : " ")}
      </p>
    </div>
  );
}
