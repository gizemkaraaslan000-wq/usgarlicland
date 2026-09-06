"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { MediaAssetListItem } from "@/lib/api-types";

/**
 * Izgaranın tek kartı.
 *
 * ── ÖNİZLEME NEDEN VEKİLDEN GEÇİYOR ──────────────────────────────────────
 * Kaynak her zaman `/api/backend/api/media/{id}/content`. Public dosyaların
 * doğrudan statik adresi de var (publicUrl) ama iki yol kullanmak, private bir
 * dosyanın kartı sessizce kırık çıktığında bunun fark edilmemesi demekti.
 * Vekil yolu ikisinde de çalışır ve jetonu httpOnly çerezden alır — kartın
 * içinde jeton taşımaya gerek kalmaz.
 *
 * ── SİLME ONAY İSTER ─────────────────────────────────────────────────────
 * Tek tıklamayla dosya silinmez. Kullanımdaki dosya zaten 409 döner ve
 * backend'in mesajı NEREDE kullanıldığını yazar; o mesaj olduğu gibi gösterilir
 * — "silinemedi" demek operatöre yapacak bir iş bırakmaz.
 */

interface Props {
  asset: MediaAssetListItem;
}

const numberFormat = new Intl.NumberFormat("tr-TR");

export function MediaCard({ asset }: Props) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const contentHref = `/api/backend/api/media/${asset.id}/content`;
  const isImage = asset.mediaType === "Image";

  async function remove() {
    setBusy(true);
    setError(null);

    try {
      const response = await fetch(`/api/backend/api/media/${asset.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        setError(await readProblem(response));
        setBusy(false);
        setConfirming(false);
        return;
      }

      // Izgara sunucu bileşeni; silinen kartın kaybolması için yeniden çalışmalı.
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error ? `Silinemedi: ${caught.message}` : "Silinemedi.",
      );
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <article className="flex flex-col overflow-hidden rounded border border-border-light bg-card">
      {/* ── Önizleme ── */}
      <a
        href={contentHref}
        target="_blank"
        rel="noreferrer"
        className="relative block aspect-[4/3] overflow-hidden bg-surface-subtle focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-[-2px]"
        title={`${asset.originalFileName} — yeni sekmede aç`}
      >
        {isImage ? (
          /*
            next/image KULLANILMIYOR: kaynak kimlik doğrulaması gerektiren bir
            vekil yolu ve optimizasyon sunucusu o çereze sahip değil. Düz <img>
            ile tarayıcı isteği kendi oturumuyla yapar.
            loading="lazy" bilinçli: bir sayfada 25 kart var.
          */
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={contentHref}
            alt={asset.originalFileName}
            loading="lazy"
            className="size-full object-cover"
          />
        ) : (
          <span className="flex size-full flex-col items-center justify-center gap-2 text-text-faint">
            <PdfIcon />
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em]">
              {asset.mediaType === "Pdf" ? "PDF" : "Belge"}
            </span>
          </span>
        )}

        {!asset.isUsed && (
          <span className="absolute left-2 top-2 rounded-badge border border-border-light bg-card/95 px-2 py-0.5 text-[10px] font-semibold text-text-muted">
            kullanılmıyor
          </span>
        )}
      </a>

      {/* ── Künye ── */}
      <div className="flex min-w-0 flex-1 flex-col gap-2 border-t border-border-light p-4">
        <p
          className="truncate text-[13px] font-medium text-text-main"
          title={asset.originalFileName}
        >
          {asset.originalFileName}
        </p>

        <p className="text-[11px] tabular-nums text-text-muted">
          {formatBytes(asset.fileSizeBytes)}
          {asset.width !== null && asset.height !== null && (
            <>
              {" · "}
              {numberFormat.format(asset.width)}×{numberFormat.format(asset.height)}
            </>
          )}
          {asset.pageCount !== null && ` · ${numberFormat.format(asset.pageCount)} sayfa`}
        </p>

        <p className="text-[11px] text-text-muted">
          {formatDate(asset.createdAt)}
          {asset.uploadedByUserFullName && ` · ${asset.uploadedByUserFullName}`}
        </p>

        {asset.tags.length > 0 && (
          <ul className="flex flex-wrap gap-1">
            {asset.tags.map((tag) => (
              <li
                key={tag}
                className="rounded-badge bg-surface-subtle px-1.5 py-0.5 text-[10px] text-text-muted"
              >
                {tag}
              </li>
            ))}
          </ul>
        )}

        {error && (
          <p
            role="alert"
            className="rounded border border-border-light bg-surface-subtle p-2 text-[11px] leading-5 text-status-danger-fg"
          >
            {error}
          </p>
        )}

        {/* ── Eylemler ── */}
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <a
            href={contentHref}
            target="_blank"
            rel="noreferrer"
            className="rounded px-2 py-1 text-[12px] font-medium text-sage-deep transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2"
          >
            Aç
          </a>

          {confirming ? (
            <span className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setConfirming(false)}
                disabled={busy}
                className="rounded px-2 py-1 text-[12px] text-text-muted transition-colors hover:text-text-main disabled:opacity-50"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={() => void remove()}
                disabled={busy}
                className="rounded bg-status-danger-fg px-2.5 py-1 text-[12px] font-semibold text-card transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {busy ? "Siliniyor…" : "Sil"}
              </button>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setConfirming(true);
              }}
              className="rounded px-2 py-1 text-[12px] text-text-muted transition-colors hover:text-status-danger-fg focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2"
            >
              Sil
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function PdfIcon() {
  return (
    <svg
      viewBox="0 0 40 40"
      aria-hidden
      className="size-10"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.25}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M23 5H12a2 2 0 0 0-2 2v26a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V12z" />
      <path d="M23 5v7h7" />
    </svg>
  );
}

async function readProblem(response: Response): Promise<string> {
  try {
    const problem = (await response.json()) as {
      detail?: string;
      title?: string;
      errors?: Record<string, string[]>;
    };

    const fieldErrors = Object.values(problem.errors ?? {}).flat();
    if (fieldErrors.length > 0) return fieldErrors.join(" ");

    return problem.detail ?? problem.title ?? `Sunucu ${response.status} döndürdü.`;
  } catch {
    return `Sunucu ${response.status} döndürdü.`;
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

/** ISO damgayı gg.aa.yyyy'ye çevirir. Ayrıştırılamayan değer OLDUĞU GİBİ döner. */
function formatDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;

  const [, y, m, d] = match;
  return `${d}.${m}.${y}`;
}
