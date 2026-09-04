import Link from "next/link";

export interface Crumb {
  label: string;
  href?: string;
}

/**
 * Kırıntı yolu. Son öğe her zaman mevcut sayfadır ve bağlantı taşımaz.
 * Ayraç olarak "/" kullanılır — Stitch referansındaki chevron ikonu yerine,
 * ikon bağımlılığı getirmemek için.
 */
export function Breadcrumb({ crumbs }: { crumbs: Crumb[] }) {
  if (crumbs.length === 0) return null;

  return (
    <nav aria-label="Konum" className="text-[12px] leading-none text-text-muted">
      <ol className="flex items-center gap-1.5">
        {crumbs.map((crumb, index) => {
          const isLast = index === crumbs.length - 1;

          return (
            <li key={`${crumb.label}-${index}`} className="flex items-center gap-1.5">
              {crumb.href && !isLast ? (
                <Link
                  href={crumb.href}
                  className="transition-colors hover:text-text-main"
                >
                  {crumb.label}
                </Link>
              ) : (
                <span aria-current={isLast ? "page" : undefined}>
                  {crumb.label}
                </span>
              )}

              {!isLast && (
                <span aria-hidden className="text-border-light">
                  /
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
