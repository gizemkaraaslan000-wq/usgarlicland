import Link from "next/link";
import { withLang, type LocaleCode } from "@/lib/locale";

/**
 * Sayfa yolu (kırıntı navigasyonu) — kasa: Sayfa-Basliklari §1, §4.4.
 *
 * ── VERİTABANINDAN GELMİYOR, BİLİNÇLİ ────────────────────────────────────
 * Kasa §4.4 net: "Kırıntı navigasyonu KODDAN üretilir, veritabanından değil.
 * Rota hiyerarşisi zaten kodda; oradan türetilir." Bir ayar tablosuna
 * yazılsaydı rota değiştiğinde kırıntı sessizce yanlış kalırdı.
 *
 * ── SON HALKA BAĞLANTI DEĞİLDİR ──────────────────────────────────────────
 * Bulunulan sayfaya giden bir bağlantı, ekran okuyucuya "buraya git" der ama
 * hiçbir yere gitmez. Son halka düz metin ve `aria-current="page"` taşır.
 *
 * ── <bdi> ───────────────────────────────────────────────────────────────
 * Başlık panelden gelir ve Arapça sayfada Latin harfli bir ürün adı
 * bulunabilir; `<bdi>` her halkayı kendi yön hesabına kapatır, yoksa ayraçlar
 * satırın yanlış ucuna kayar.
 */

export interface Crumb {
  label: string;
  /** Son halkada `null` — bulunulan sayfa bağlantı DEĞİLDİR. */
  href: string | null;
}

export function Breadcrumbs({
  lang,
  items,
  label,
  className,
}: {
  lang: LocaleCode;
  items: Crumb[];
  /** `aria-label`; çeviriden gelir ("Sayfa yolu"). */
  label: string;
  className?: string;
}) {
  if (items.length === 0) return null;

  return (
    <nav aria-label={label} className={className ?? "text-[13px] text-text-muted"}>
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;

          return (
            <li key={`${item.href ?? "current"}-${item.label}`} className="flex items-center gap-2">
              {item.href && !isLast ? (
                <Link
                  href={withLang(item.href, lang)}
                  className="transition-colors duration-[120ms] ease-out hover:text-text-main"
                >
                  <bdi>{item.label}</bdi>
                </Link>
              ) : (
                <span aria-current={isLast ? "page" : undefined} className="text-text-main">
                  <bdi>{item.label}</bdi>
                </span>
              )}

              {/* Ayraç DEKORATİF: ekran okuyucu listeyi zaten liste olarak okur. */}
              {!isLast && (
                <span aria-hidden="true" className="text-text-faint">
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
