import type { ContactMessageStatus, ContactSubject } from "@/lib/api-types";

/**
 * Mesaj durumu rozeti. Geometri StatusPill ile aynı (22px, radius 4, nokta +
 * kelime) — renk tek taşıyıcı değildir.
 */
const STATUS_STYLES: Record<
  ContactMessageStatus,
  { label: string; fg: string; bg: string; border?: string }
> = {
  New: { label: "Yeni", fg: "#2F5155", bg: "#E0EAEA" },
  Read: { label: "Okundu", fg: "#5A6250", bg: "#FFFFFF", border: "#C3CBB8" },
  Replied: { label: "Yanıtlandı", fg: "#3D5535", bg: "#E3EBDB" },
  Spam: { label: "Spam", fg: "#7A3521", bg: "#F5E3DC" },
};

export const MESSAGE_STATUS_ORDER: ContactMessageStatus[] = ["New", "Read", "Replied", "Spam"];

export function messageStatusLabel(status: ContactMessageStatus): string {
  return STATUS_STYLES[status]?.label ?? status;
}

export function MessageStatusPill({ status }: { status: ContactMessageStatus }) {
  const style = STATUS_STYLES[status] ?? { label: status, fg: "#5A6250", bg: "#EEF0EA" };

  return (
    <span
      className="inline-flex h-[22px] items-center gap-1.5 rounded-badge px-2 text-[11px] font-semibold"
      style={{
        color: style.fg,
        backgroundColor: style.bg,
        border: style.border ? `1px solid ${style.border}` : undefined,
      }}
    >
      <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: style.fg }} />
      {style.label}
    </span>
  );
}

/** Konu etiketleri — public formdaki dört seçeneğin panel karşılığı. */
export const SUBJECT_LABEL: Record<ContactSubject, string> = {
  WholesaleExport: "Toptan satış ve ihracat",
  SpecsAndReports: "Spesifikasyon ve analiz raporları",
  FacilityVisitSample: "Tesis ziyareti ve numune",
  Other: "Diğer",
};

export const SUBJECT_ORDER: ContactSubject[] = [
  "WholesaleExport",
  "SpecsAndReports",
  "FacilityVisitSample",
  "Other",
];

export function subjectLabel(subject: ContactSubject): string {
  return SUBJECT_LABEL[subject] ?? subject;
}
