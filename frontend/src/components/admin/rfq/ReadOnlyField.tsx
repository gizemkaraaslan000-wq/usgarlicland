import type { ReactNode } from "react";

/**
 * Teklif talebinin MÜŞTERİ BEYANI alanları için gösterim primitifleri.
 *
 * NEDEN INPUT DEĞİL: PUT /api/quoterequests/{id} gövdesi yalnızca dört CRM
 * alanı alır (durum, atama, tahmini değer, iç not). Firma unvanını, hacmi veya
 * Incoterm'i operatör değiştiremez — talebi alıcı doldurdu, sonradan
 * düzeltilmesi kaydın delil değerini bozar.
 *
 * Bu alanları düzenlenebilir görünen bir <input> içinde göstermek, kaydetmeyen
 * sessiz bir kontrol yaratırdı (DESIGN_SYSTEM.md yasağı). Bu yüzden kilitli
 * kaynak kolonuyla aynı dili konuşurlar: gri zemin, kenarlık, yazı imleci yok.
 *
 * Etiket HER ZAMAN değerin ÜSTÜNDE ve 11px büyük harf — placeholder etiketin
 * yerini tutmaz.
 */

export function ReadOnlyField({
  label,
  children,
  note,
  mono,
  className = "",
}: {
  label: string;
  children: ReactNode;
  /** Değerin altındaki küçük açıklama — kaynağı veya kısıtı anlatır. */
  note?: string;
  mono?: boolean;
  className?: string;
}) {
  return (
    <div className={className}>
      <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
        {label}
      </span>

      <div
        className={[
          "flex min-h-input items-center gap-2 rounded border border-border-light",
          "bg-surface-subtle px-3 py-2 text-[13px] leading-5 text-text-main",
          mono ? "font-mono" : "",
        ].join(" ")}
      >
        {children}
      </div>

      {note && <p className="mt-1 text-[11px] text-text-muted">{note}</p>}
    </div>
  );
}

/**
 * Arkasında veri olmayan alanın tek işareti: em-dash, faint.
 * Sıfır ile karışmasın diye asla "0" yazılmaz; title neden boş olduğunu söyler.
 */
export function EmptyText({ hint }: { hint?: string }) {
  return (
    <span className="text-text-faint" title={hint}>
      —
    </span>
  );
}

/** Ülke kodu chip'i — bayrak EMOJİ DEĞİL, ISO kodu ince kenarlıklı kutuda. */
export function IsoChip({ code }: { code: string }) {
  return (
    <span className="rounded-[2px] border border-border-light bg-card px-1 py-px font-mono text-[10px] uppercase text-text-muted">
      {code}
    </span>
  );
}

/**
 * Evet/hayır rozeti (katalog ve numune bayrakları).
 * Renk tek taşıyıcı değil: 6px nokta + KELİME. "Hayır" renksizdir — talep
 * edilmemiş olmak bir hata değil, bir bilgidir.
 */
export function BooleanBadge({
  value,
  yesLabel = "Evet",
  noLabel = "Hayır",
}: {
  value: boolean;
  yesLabel?: string;
  noLabel?: string;
}) {
  if (value) {
    return (
      <span className="inline-flex h-[22px] items-center gap-1.5 rounded-badge bg-status-success-bg px-2 text-[11px] font-semibold text-status-success-fg">
        <span aria-hidden className="size-1.5 rounded-full bg-status-success-fg" />
        {yesLabel}
      </span>
    );
  }

  return (
    <span className="inline-flex h-[22px] items-center gap-1.5 rounded-badge border border-border-light bg-card px-2 text-[11px] font-semibold text-text-muted">
      <span aria-hidden className="size-1.5 rounded-full border border-border-light" />
      {noLabel}
    </span>
  );
}
