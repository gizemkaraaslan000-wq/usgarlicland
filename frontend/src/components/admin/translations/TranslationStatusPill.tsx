import type { TranslationModule, TranslationStatus } from "@/lib/api-types";

/**
 * Çeviri ekranının ORTAK SÖZLÜĞÜ ve durum rozeti.
 *
 * Etiket haritaları burada duruyor çünkü aynı kelimeler dört yerde birden
 * geçiyor (kapsama kartı, filtre menüleri, dize kartı, boş durum). Tek kaynak
 * olmazsa aynı durum bir ekranda "Güncel değil", diğerinde "Eski" olur ve
 * operatör iki farklı şey olduğunu sanır.
 *
 * Geometri StatusPill ile birebir aynı (DESIGN_SYSTEM.md §5.1): 22px yükseklik,
 * radius 4 — ASLA 999px. Renk tek taşıyıcı değildir: her rozet 6px nokta +
 * KELİME gösterir.
 */

const STATUS_STYLES: Record<
  TranslationStatus,
  { label: string; fg: string; bg: string; border?: string }
> = {
  // Eksik bilinçli olarak RENKSİZ: çevrilmemiş bir dize bir "durum" değil,
  // sadece bir boşluktur. Renk vermek onu diğerleriyle yarıştırırdı.
  Missing: { label: "Eksik", fg: "#5A6250", bg: "#FFFFFF", border: "#C3CBB8" },
  Draft: { label: "Taslak", fg: "#2F5155", bg: "#E0EAEA" },
  NeedsReview: { label: "İnceleme bekliyor", fg: "#6B5510", bg: "#F6EDCF" },
  Outdated: { label: "Güncel değil", fg: "#7A3521", bg: "#F5E3DC" },
  Approved: { label: "Onaylandı", fg: "#3D5535", bg: "#E3EBDB" },
};

export const TRANSLATION_STATUS_ORDER: TranslationStatus[] = [
  "Missing",
  "Draft",
  "NeedsReview",
  "Outdated",
  "Approved",
];

export function translationStatusLabel(status: TranslationStatus): string {
  return STATUS_STYLES[status]?.label ?? status;
}

export function TranslationStatusPill({ status }: { status: TranslationStatus }) {
  const style = STATUS_STYLES[status] ?? {
    label: status,
    fg: "#5A6250",
    bg: "#EEF0EA",
  };

  return (
    <span
      className="inline-flex h-[22px] shrink-0 items-center gap-1.5 rounded-badge px-2 text-[11px] font-semibold"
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

/**
 * Makine çevirisi işareti.
 *
 * Ayrı bir rozet, durumun İÇİNE karıştırılmıyor: "Taslak + makine" ile
 * "Taslak + insan" arasındaki fark, çevirmenin sıradaki işini seçerken
 * bakacağı ilk şeydir. Tek bir birleşik etikete sıkıştırılırsa kaybolur.
 */
export function MachineTranslatedPill() {
  return (
    <span
      className="inline-flex h-[22px] shrink-0 items-center gap-1.5 rounded-badge border border-border-light px-2 text-[11px] font-semibold text-text-muted"
      title="Makine önerisi kabul edilmiş, insan doğrulaması yapılmamış"
    >
      <span aria-hidden className="size-1.5 rounded-full bg-[#9AA48C]" />
      Doğrulanmadı
    </span>
  );
}

/**
 * RTL rozeti — panelin tek clove-pink kullanımı (DESIGN_SYSTEM.md §2).
 * 18px: durum rozetinden (22px) bilinçli olarak küçük; bu bir durum değil,
 * alanın yönünü söyleyen teknik bir not.
 */
export function RtlBadge({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex h-[18px] shrink-0 items-center rounded-badge bg-clove-pink px-1.5 font-mono text-[10px] font-semibold leading-none text-text-main ${className}`}
      title="Bu dil sağdan sola yazılır"
    >
      RTL
    </span>
  );
}

// ─────────────────────────── Modül etiketleri ───────────────────────────

export const MODULE_LABEL_TR: Record<TranslationModule, string> = {
  Common: "Ortak",
  Marketing: "Pazarlama",
  ProductCatalog: "Ürün kataloğu",
  ProformaLogistics: "Proforma ve lojistik",
};

export const TRANSLATION_MODULE_ORDER: TranslationModule[] = [
  "Common",
  "Marketing",
  "ProductCatalog",
  "ProformaLogistics",
];

// ─────────────────────────── Dil etiketleri ───────────────────────────

/**
 * Dillerin TÜRKÇE adları.
 *
 * Backend nativeName ("العربية") ve englishName ("Arabic") döndürüyor; panelin
 * arayüz dili Türkçe olduğu için burada üçüncü bir ad gerekiyor. Haritada
 * olmayan bir dil eklenirse nativeName'e düşülür — uydurma bir ad üretilmez.
 */
const LANGUAGE_LABEL_TR: Record<string, string> = {
  tr: "Türkçe",
  en: "İngilizce",
  de: "Almanca",
  ar: "Arapça",
};

export function languageLabelTr(code: string, fallback: string): string {
  return LANGUAGE_LABEL_TR[code.toLowerCase()] ?? fallback;
}

/** "AR (Arapça)" — kolon etiketlerinde ve seçim menülerinde kullanılan biçim. */
export function languageDisplay(code: string, fallback: string): string {
  return `${code.toUpperCase()} (${languageLabelTr(code, fallback)})`;
}
