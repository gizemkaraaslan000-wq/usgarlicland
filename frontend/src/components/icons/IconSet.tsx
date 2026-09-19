/**
 * Kapalı ikon kümesi.
 *
 * Kasa bunu beş ayrı modülde tekrar tekrar istiyor (Özellikler §4.2,
 * Sayaçlar §12, Bilgi-Kutuları §4.3, Hizmetler, Ekipler): ikon SERBEST METİN
 * OLMAMALI, kapalı bir kümeden anahtar olarak seçilmeli. Kasanın kendi sözü:
 * "tek bir ikon seçici bileşeni beş modülü birden çözer".
 *
 * ── NEDEN KÜTÜPHANE DEĞİL ────────────────────────────────────────────────
 * Projede ikon kütüphanesi yok; mevcut ikonlar satır içi SVG. Bir paket
 * eklemek 1500 ikon getirip bunlardan 8'ini kullanmak olurdu. Küme burada
 * elle tutuluyor ve yeni ikon eklemek tek satır.
 *
 * ── BİLİNMEYEN ANAHTAR KART BOZMAZ ───────────────────────────────────────
 * Kasa §4.2: "Bilinmeyen anahtar gelirse varsayılan ikon kullanılır."
 * Veritabanındaki bir anahtar kümeden çıkarılırsa ekran çökmez, nötr bir
 * ikon basar.
 *
 * Tüm yollar `currentColor` kullanır: rengi çağıran belirler, ikon değil.
 */

export const ICON_KEYS = [
  "certificate",
  "leaf",
  "shield",
  "truck",
  "globe",
  "box",
  "calendar",
  "users",
  "clock",
  "check",
] as const;

export type IconKey = (typeof ICON_KEYS)[number];

/** Panelde seçiciyi etiketlemek için. */
export const ICON_LABEL: Record<IconKey, string> = {
  certificate: "Sertifika",
  leaf: "Yaprak",
  shield: "Kalkan",
  truck: "Kamyon",
  globe: "Küre",
  box: "Kutu",
  calendar: "Takvim",
  users: "Ekip",
  clock: "Saat",
  check: "Onay",
};

const PATHS: Record<IconKey, React.ReactNode> = {
  certificate: (
    <>
      <circle cx="12" cy="9" r="5" />
      <path d="M9 13.5 8 21l4-2 4 2-1-7.5" />
    </>
  ),
  leaf: (
    <>
      <path d="M4 20c0-8 5-13 16-14 0 11-5 15-12 15H4z" />
      <path d="M4 20c4-4 8-6 12-7" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z" />
      <path d="M9 12l2 2 4-4" />
    </>
  ),
  truck: (
    <>
      <path d="M3 7h11v9H3z" />
      <path d="M14 10h4l3 3v3h-7z" />
      <circle cx="7" cy="18" r="2" />
      <circle cx="17" cy="18" r="2" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3c2.5 2.5 3.8 5.6 3.8 9S14.5 18.5 12 21c-2.5-2.5-3.8-5.6-3.8-9S9.5 5.5 12 3z" />
    </>
  ),
  box: (
    <>
      <path d="M12 3l8 4v10l-8 4-8-4V7z" />
      <path d="M4 7l8 4 8-4M12 11v10" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 20c0-3.3 2.7-5 6-5s6 1.7 6 5" />
      <path d="M16 6.5a3 3 0 010 5.8M17 15c2.5.4 4 2.1 4 5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  check: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12.5l2.5 2.5L16 9.5" />
    </>
  ),
};

export function isIconKey(value: string | null | undefined): value is IconKey {
  return value !== null && value !== undefined && (ICON_KEYS as readonly string[]).includes(value);
}

/**
 * `aria-hidden`: ikon her zaman bir başlığın yanında durur ve tek başına
 * anlam taşımaz. Ekran okuyucuya iki kez aynı şeyi söyletmeyiz.
 */
export function Icon({
  name,
  className = "size-6",
}: {
  name: string | null | undefined;
  className?: string;
}) {
  const key: IconKey = isIconKey(name) ? name : "check";

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {PATHS[key]}
    </svg>
  );
}
