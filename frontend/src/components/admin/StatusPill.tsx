import type { QuoteRequestStatus } from "@/lib/api-types";

/**
 * Durum rozeti.
 *
 * Geometri DESIGN_SYSTEM.md §5.1'den: 22px yükseklik, radius 4 — ASLA 999px.
 * Tam yuvarlak kapsül, panelin satın alınmış bir şablon gibi görünmesinin
 * tek en büyük sebebidir.
 *
 * Renk hiçbir zaman TEK taşıyıcı değildir: her rozet 6px nokta + KELİME
 * gösterir. Renk körü bir operatör de durumu okuyabilmelidir.
 */

const STATUS_STYLES: Record<
  QuoteRequestStatus,
  { label: string; fg: string; bg: string; border?: string }
> = {
  New: { label: "Yeni", fg: "#2F5155", bg: "#E0EAEA" },
  UnderReview: { label: "İnceleniyor", fg: "#4E6B43", bg: "#EAEEE3" },
  OnHold: { label: "Beklemede", fg: "#6B5510", bg: "#F6EDCF" },
  // Numune yolda: bilinçli olarak renksiz — henüz bir sonuç yok, sadece transit.
  SampleSent: {
    label: "Numune gönderildi",
    fg: "#5A6250",
    bg: "#FFFFFF",
    border: "#C3CBB8",
  },
  Quoted: { label: "Teklif verildi", fg: "#5A6647", bg: "#EAEEE3" },
  Won: { label: "Kazanıldı", fg: "#3D5535", bg: "#E3EBDB" },
  Lost: { label: "Kaybedildi", fg: "#7A3521", bg: "#F5E3DC" },
  Irrelevant: { label: "İlgisiz", fg: "#5A6250", bg: "#EEF0EA" },
};

export function StatusPill({ status }: { status: QuoteRequestStatus }) {
  const style = STATUS_STYLES[status] ?? {
    label: status,
    fg: "#5A6250",
    bg: "#EEF0EA",
  };

  return (
    <span
      className="inline-flex h-[22px] items-center gap-1.5 rounded-badge px-2 text-[11px] font-semibold"
      style={{
        color: style.fg,
        backgroundColor: style.bg,
        border: style.border ? `1px solid ${style.border}` : undefined,
      }}
    >
      <span
        aria-hidden
        className="size-1.5 rounded-full"
        style={{ backgroundColor: style.fg }}
      />
      {style.label}
    </span>
  );
}

export function statusLabel(status: QuoteRequestStatus): string {
  return STATUS_STYLES[status]?.label ?? status;
}
