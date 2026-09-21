"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Belge ızgarası ve ışık kutusu — kasa: Belgeler §4.3, §4.5, §7.
 *
 * ── NEDEN ALBÜM IŞIK KUTUSU DEĞİL ────────────────────────────────────────
 * Kasa §4.5: "Belgeler genelde A4 dikey; [[Markalar]] ile aynı bileşeni
 * paylaşma." Albüm ızgarası kare kırpar — bir sertifikayı kare kırpmak,
 * başlığını ve imzasını keser. Burada küçük resim 1:√2 (A4) oranında ve
 * KIRPILMADAN (object-contain) çiziliyor.
 *
 * ── OKUNABİLİRLİK (§4.3, §14) ────────────────────────────────────────────
 * Albüm ışık kutusu görseli ekrana SIĞDIRIR; bir A4 için bu, 900 px'lik
 * ekranda ~460 px genişlik demek — küçük puntolar okunmaz. Burada belge
 * pencere GENİŞLİĞİNE oturur ve pencere içinde dikey kaydırılır. Telefonda
 * bu da yetmeyebilir; "tam boyutta aç" orijinali yeni sekmede açar, orada
 * tarayıcının kendi yakınlaştırması çalışır.
 *
 * ── YÜKLEME (§7) ─────────────────────────────────────────────────────────
 * Küçük resimler `loading="lazy"`. Büyük görsel YALNIZCA açıldığında DOM'a
 * girer; sayfa yüklenirken indirilmez.
 *
 * Metinler sunucudan çevrilmiş olarak gelir (`labels`) — istemci bileşeni
 * çeviri paketini ikinci kez çekmesin.
 */

export interface CertificateView {
  id: number;
  name: string;
  standard: string | null;
  certificateNumber: string | null;
  issuingBody: string | null;
  /** Sunucuda dile göre biçimlenmiş tarih. */
  validUntil: string | null;
  thumbnailUrl: string;
  fullUrl: string;
  fullWidth: number | null;
  fullHeight: number | null;
  documentUrl: string | null;
}

export interface CertificateGalleryLabels {
  dialogTitle: string;
  close: string;
  previous: string;
  next: string;
  openFull: string;
  downloadPdf: string;
  number: string;
  issuer: string;
  validity: string;
}

export function CertificateGallery({
  certificates,
  labels,
  variant = "grid",
}: {
  certificates: CertificateView[];
  labels: CertificateGalleryLabels;
  /** "strip": ana sayfa şeridi, yalnızca görsel + ad. "grid": ayrıntılı liste. */
  variant?: "grid" | "strip";
}) {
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

  // Dolanır: sondan ileri ilkine döner (albümle aynı gerekçe).
  const step = useCallback(
    (delta: number) => {
      setIndex((current) =>
        current === null ? null : (current + delta + certificates.length) % certificates.length,
      );
    },
    [certificates.length],
  );

  useEffect(() => {
    if (index === null) return;

    const onKey = (event: KeyboardEvent) => {
      // RTL'de oklar ters okunur: sağ ok "önceki" demektir.
      const rtl = document.documentElement.dir === "rtl";
      if (event.key === "ArrowRight") step(rtl ? -1 : 1);
      else if (event.key === "ArrowLeft") step(rtl ? 1 : -1);
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, step]);

  const active = index === null ? null : certificates[index];

  return (
    <>
      <ul
        className={
          variant === "strip"
            ? "grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5"
            : "grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        }
      >
        {certificates.map((certificate, i) => (
          <li key={certificate.id} className="flex flex-col">
            <button
              type="button"
              onClick={() => open(i)}
              className="group block w-full rounded border border-border-light bg-card p-3 transition-colors duration-[120ms] hover:border-sage-deep/50 focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2"
            >
              <span className="sr-only">
                <bdi>{certificate.name}</bdi> — {labels.dialogTitle}
              </span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={certificate.thumbnailUrl}
                // §9: alt metin belgenin adıdır.
                alt={certificate.name}
                loading="lazy"
                className="aspect-[1/1.414] w-full bg-surface-subtle object-contain"
              />
            </button>

            <p className="mt-3 text-[14px] font-semibold text-text-main">
              <bdi>{certificate.name}</bdi>
            </p>

            {certificate.standard && (
              <p className="mt-0.5 text-[12px] text-text-muted">
                <bdi>{certificate.standard}</bdi>
              </p>
            )}

            {variant === "grid" && (
              <dl className="mt-3 space-y-1.5 text-[12px] leading-5">
                <Row label={labels.number} value={certificate.certificateNumber} mono />
                <Row label={labels.issuer} value={certificate.issuingBody} />
                <Row label={labels.validity} value={certificate.validUntil} mono />
              </dl>
            )}
          </li>
        ))}
      </ul>

      <dialog
        ref={dialogRef}
        onClose={() => setIndex(null)}
        aria-label={labels.dialogTitle}
        className="m-auto h-[94vh] w-[min(1000px,96vw)] max-w-none rounded-lg border border-border-light bg-card p-0 backdrop:bg-black/70"
      >
        {active && (
          <div className="flex h-full flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-light px-4 py-2.5">
              <p className="min-w-0 flex-1 truncate text-[13px] font-semibold text-text-main">
                <bdi>{active.name}</bdi>
                <span className="ms-2 text-[12px] font-normal tabular-nums text-text-muted">
                  {index! + 1} / {certificates.length}
                </span>
              </p>

              <span className="flex flex-wrap items-center gap-2">
                <a
                  href={active.fullUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center rounded border border-border-light px-3 text-[12px] text-text-main hover:bg-surface-subtle"
                >
                  {labels.openFull}
                </a>

                {active.documentUrl && (
                  <a
                    href={active.documentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-8 items-center rounded border border-border-light px-3 text-[12px] text-text-main hover:bg-surface-subtle"
                  >
                    {labels.downloadPdf}
                  </a>
                )}

                <button
                  type="button"
                  onClick={close}
                  className="h-8 rounded bg-sage-deep px-3 text-[12px] font-semibold text-card hover:bg-sage-secondary"
                >
                  {labels.close}
                </button>
              </span>
            </div>

            {/* Belge genişliğe oturur, pencere İÇİNDE kaydırılır. */}
            <div className="min-h-0 flex-1 overflow-y-auto bg-surface-subtle">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                key={active.id}
                src={active.fullUrl}
                alt={active.name}
                width={active.fullWidth ?? undefined}
                height={active.fullHeight ?? undefined}
                className="mx-auto block h-auto w-full max-w-[1000px]"
              />
            </div>

            {certificates.length > 1 && (
              <div className="flex items-center justify-between gap-4 border-t border-border-light px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => step(-1)}
                  className="h-9 rounded border border-border-light px-4 text-[13px] text-text-main hover:bg-surface-subtle"
                >
                  <span aria-hidden className="rtl:hidden">← </span>
                  <span aria-hidden className="hidden rtl:inline">→ </span>
                  {labels.previous}
                </button>

                <button
                  type="button"
                  onClick={() => step(1)}
                  className="h-9 rounded border border-border-light px-4 text-[13px] text-text-main hover:bg-surface-subtle"
                >
                  {labels.next}
                  <span aria-hidden className="rtl:hidden"> →</span>
                  <span aria-hidden className="hidden rtl:inline"> ←</span>
                </button>
              </div>
            )}
          </div>
        )}
      </dialog>
    </>
  );
}

function Row({ label, value, mono = false }: { label: string; value: string | null; mono?: boolean }) {
  // Alan boşsa satır HİÇ çizilmez — "—" bile yazılmaz, çünkü o da bir iddiadır.
  if (!value) return null;

  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
      <dt className="text-[11px] uppercase tracking-[0.06em] text-text-muted">
        <bdi>{label}</bdi>
      </dt>
      <dd className={`text-end text-text-main ${mono ? "font-mono" : "font-medium"}`}>
        {mono ? <bdi dir="ltr">{value}</bdi> : <bdi>{value}</bdi>}
      </dd>
    </div>
  );
}
