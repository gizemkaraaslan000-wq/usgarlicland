"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { withLang, type Locale, type LocaleCode } from "@/lib/locale";

/**
 * Dil seçici — ISO kod chip'leri.
 *
 * BAYRAK EMOJİSİ YOK (DESIGN_SYSTEM.md §10): bayrak dili değil ülkeyi gösterir
 * (Almanca yalnız Almanya'da, Arapça yalnız bir ülkede konuşulmaz) ve Windows'ta
 * bayrak emojileri render edilmez. ISO kodu hem tarafsız hem her platformda aynı.
 *
 * Neden `useSearchParams` kullanılmıyor: bu bileşen statik kabukta da render
 * edilebilsin diye. Mevcut dil zaten sunucudan prop olarak geliyor, dolayısıyla
 * hedef adres için yalnızca yol (`usePathname`) yeterli. Diğer query
 * parametreleri (ileride filtreler) korunmak istenirse buraya bilinçli olarak
 * eklenmeli — sessizce taşımak, dil değişiminde beklenmedik durum sızdırır.
 */
export function LanguageSwitcher({
  locales,
  current,
  className = "",
  label,
}: {
  /** Açık diller, panelin sırasıyla (kasa Diller §7). */
  locales: readonly Locale[];
  current: LocaleCode;
  className?: string;
  label: string;
}) {
  const pathname = usePathname();

  return (
    <nav aria-label={label} className={`flex items-center gap-1 ${className}`}>
      {locales.map((locale) => {
        const isActive = locale.code === current;

        return (
          <Link
            key={locale.code}
            href={withLang(pathname || "/", locale.code)}
            hrefLang={locale.code}
            lang={locale.code}
            aria-current={isActive ? "true" : undefined}
            title={locale.nativeName}
            className={[
              "rounded-badge px-2 py-1 text-[11px] font-semibold tracking-[0.06em]",
              "transition-colors duration-[120ms] ease-out",
              isActive
                ? "bg-sage-deep text-card"
                : "border border-border-light bg-card text-text-muted hover:bg-surface-subtle hover:text-text-main",
            ].join(" ")}
          >
            {locale.isoLabel}
          </Link>
        );
      })}
    </nav>
  );
}
