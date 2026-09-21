"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PublicAlbumPhoto } from "@/lib/public-api";

/**
 * Albüm ızgarası ve ışık kutusu.
 *
 * ── NEDEN YERLİ <dialog> ─────────────────────────────────────────────────
 * Odak tuzağı, Esc ile kapanma ve arka planın erişilemez olması tarayıcının
 * kendi işi. Bir kütüphane eklemek ya da bunları elle yazmak, çözülmüş bir
 * problemi yeniden çözmek olurdu.
 *
 * ── TEK BOYUT, BİLİNÇLİ ──────────────────────────────────────────────────
 * Kasa §8 ızgara için küçük, ışık kutusu için büyük boyut istiyor. Projede
 * türetilmiş boyut üretimi YOK (§12 raporunda yazılı): aynı dosya her iki
 * yerde kullanılıyor. Izgara `loading="lazy"` ile tembel yüklüyor, yani
 * kasa §7'nin tembel yükleme şartı karşılanıyor; kazanılmayan tek şey bant
 * genişliği. Görsel işleme kütüphanesi eklendiğinde yalnızca `src` değişir.
 */
export function AlbumGallery({ photos, title }: { photos: PublicAlbumPhoto[]; title: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState<number | null>(null);

  const open = (i: number) => {
    setIndex(i);
    dialogRef.current?.showModal();
  };

  const close = () => {
    dialogRef.current?.close();
    setIndex(null);
  };

  /**
   * Dolanır: son fotoğraftan ileri ilkine döner. Uçta takılan bir ok,
   * kullanıcının "bozuldu mu?" diye düşünmesine yol açıyor.
   *
   * useCallback: aşağıdaki efektin bağımlılık listesine giriyor. Sarmalanmasaydı
   * her çizimde yeni bir işlev olur ve dinleyici boşuna sökülüp takılırdı.
   */
  const step = useCallback(
    (delta: number) => {
      setIndex((current) => (current === null ? null : (current + delta + photos.length) % photos.length));
    },
    [photos.length],
  );

  // Ok tuşlarıyla gezinme (kasa §7: ileri/geri gezinme). Esc'yi <dialog> kendi halleder.
  useEffect(() => {
    if (index === null) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") step(1);
      else if (event.key === "ArrowLeft") step(-1);
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, step]);

  const active = index === null ? null : photos[index];

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {photos.map((photo, i) => (
          <li key={`${photo.url}-${i}`}>
            <button
              type="button"
              onClick={() => open(i)}
              className="block w-full overflow-hidden rounded border border-border-light bg-surface-subtle transition-opacity duration-[120ms] hover:opacity-90 focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                // Kasa Foto-Galeri §8: ızgara küçük boyut, ışık kutusu büyük.
                src={photo.thumbUrl || photo.url}
                // Alt metin panelden gelir; yoksa görsel DEKORATİF sayılır ve
                // boş bırakılır. "Fotoğraf 3" gibi bir metin uydurmak, ekran
                // okuyucuya bilgi vermeden gürültü eklemek olurdu.
                alt={photo.altText ?? ""}
                loading="lazy"
                className="aspect-square w-full object-cover"
              />
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialogRef}
        onClose={() => setIndex(null)}
        aria-label={title}
        className="max-h-[92vh] max-w-[92vw] rounded-lg border border-border-light bg-card p-0 backdrop:bg-black/70"
      >
        {active && (
          <div className="flex flex-col">
            <div className="flex items-center justify-between gap-4 border-b border-border-light px-4 py-2.5">
              <p className="text-[12px] tabular-nums text-text-muted">
                {index! + 1} / {photos.length}
              </p>
              <button
                type="button"
                onClick={close}
                className="h-8 rounded border border-border-light px-3 text-[12px] text-text-main hover:bg-surface-subtle"
              >
                Kapat
              </button>
            </div>

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={active.url}
              alt={active.altText ?? ""}
              className="max-h-[72vh] w-auto max-w-full object-contain"
            />

            {photos.length > 1 && (
              <div className="flex items-center justify-between gap-4 border-t border-border-light px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => step(-1)}
                  className="h-9 rounded border border-border-light px-4 text-[13px] text-text-main hover:bg-surface-subtle"
                >
                  ← Önceki
                </button>

                {active.altText && (
                  <p className="min-w-0 flex-1 truncate text-center text-[12px] text-text-muted">
                    {active.altText}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => step(1)}
                  className="h-9 rounded border border-border-light px-4 text-[13px] text-text-main hover:bg-surface-subtle"
                >
                  Sonraki →
                </button>
              </div>
            )}
          </div>
        )}
      </dialog>
    </>
  );
}
