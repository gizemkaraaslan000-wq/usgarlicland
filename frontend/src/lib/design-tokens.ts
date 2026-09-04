/**
 * US GARLIC LAND — Tasarım token'larının TypeScript karşılığı.
 *
 * NOT: Token'ların TEK KAYNAĞI `src/app/globals.css` içindeki `@theme` bloğudur.
 * Tailwind CSS v4 CSS-first konfigürasyon kullandığı için `tailwind.config.ts`
 * üretilmez ve gerekmez.
 *
 * Bu dosya, Tailwind utility'sinin ulaşamadığı yerler içindir:
 *   • grafik/chart kütüphaneleri (Recharts, Chart.js)
 *   • canvas ve SVG'ye programatik renk verme
 *   • e-posta şablonları (inline stil zorunlu)
 *   • PDF üretimi
 *
 * Bir değer burada değişirse globals.css'te de değişmelidir.
 * Kaynak: _DOCS/DESIGN_SYSTEM.md
 */

export const colors = {
  canvas: "#DEE1D8",
  card: "#FFFFFF",

  sagePrimary: "#8E9A77",
  sageDark: "#707D5C",
  /** Birincil aksiyon rengi. #8E9A77 beyaz metinle 2.4:1 kontrast verir (WCAG altı); bu ton 7.1:1. */
  sageDeep: "#5B6749",
  sageSecondary: "#576243",
  sageHover: "#7C8968",

  goldAccent: "#8C8517",
  goldChampagne: "#F7E5A3",

  textMain: "#0F0F0F",
  textMuted: "#5A6250",

  borderLight: "#C3CBB8",
  rowRule: "#E4E8DC",
  surfaceSubtle: "#F1F3EC",
  clovePink: "#E8CFC9",
} as const;

/** Durum rozetleri: her zaman nokta + KELİME ile birlikte kullanılır, renk tek taşıyıcı değildir. */
export const statusColors = {
  info: { fg: "#2F5155", bg: "#E0EAEA" },
  warning: { fg: "#6B5510", bg: "#F6EDCF" },
  progress: { fg: "#4E6B43", bg: "#EAEEE3" },
  success: { fg: "#3D5535", bg: "#E3EBDB" },
  danger: { fg: "#7A3521", bg: "#F5E3DC" },
} as const;

export const radius = {
  default: 6,
  lg: 8,
  badge: 4,
} as const;

export const sizing = {
  sidebar: 264,
  sidebarCollapsed: 72,
  topbar: 56,
  actionBar: 56,
  rowCompact: 36,
  rowNormal: 44,
  rowComfortable: 56,
  inputAdmin: 40,
  inputPublic: 44,
  contentMaxWidth: 1440,
} as const;

export const breakpoints = {
  sm: 390,
  md: 900,
  lg: 1280,
  xl: 1440,
} as const;

/** Site içerik dilleri. Panelin kendi arayüz dilinden (TR/EN) ayrıdır. */
export const locales = [
  { code: "tr", nativeName: "Türkçe", dir: "ltr", isDefault: true },
  { code: "en", nativeName: "English", dir: "ltr", isDefault: false },
  { code: "de", nativeName: "Deutsch", dir: "ltr", isDefault: false },
  { code: "ar", nativeName: "العربية", dir: "rtl", isDefault: false },
] as const;

export type LocaleCode = (typeof locales)[number]["code"];
