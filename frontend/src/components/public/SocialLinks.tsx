import { siFacebook, siInstagram, siX, siYoutube } from "simple-icons";
import { chrome, type LocaleCode } from "@/lib/locale";
import type { PublicSocialAccount, PublicSocialPlatform } from "@/lib/public-api";

/**
 * Firma sosyal hesapları — kasa: Sosyal-Medya §4.1, §4.3, §4.6, §7.
 *
 * ── İKON PLATFORMDAN TÜRETİLİR ───────────────────────────────────────────
 * Operatör ikon seçmez; platform anahtarı ikonu belirler. Yollar simple-icons
 * paketinden (CC0, resmi marka yolları — kullanıcı kararı 21.09.2026).
 * Renk `currentColor`: sitenin tasarımına uyar; X'in siyah logosu koyu
 * altbilgide kaybolmaz.
 *
 * ── LINKEDIN ─────────────────────────────────────────────────────────────
 * simple-icons LinkedIn'i markanın talebiyle paketten çıkardı. Logoyu elle
 * yeniden çizmek yanlış olurdu; LinkedIn kaydı platform ADIYLA gösterilir.
 *
 * ── SUNUCU BİLEŞENİ ──────────────────────────────────────────────────────
 * "use client" YOK: ikon paketi tarayıcı paketine girmesin. Başlık bir
 * istemci bileşeni olduğu için bu bileşen PublicShell'de çizilip başlığa
 * hazır öğe olarak geçiyor.
 *
 * Hiç hesap yoksa HİÇBİR ŞEY çizilmez (§3 boş durum).
 */

const ICONS: Partial<Record<PublicSocialPlatform, { path: string }>> = {
  Instagram: siInstagram,
  X: siX,
  Facebook: siFacebook,
  YouTube: siYoutube,
};

export function SocialLinks({
  accounts,
  lang,
  size = 18,
  className = "",
}: {
  accounts: PublicSocialAccount[] | null;
  lang: LocaleCode;
  size?: number;
  className?: string;
}) {
  if (!accounts || accounts.length === 0) return null;

  const t = chrome(lang);

  return (
    <ul className={`flex flex-wrap items-center gap-1 ${className}`}>
      {accounts.map((account) => {
        const icon = ICONS[account.platform];
        const label = t.footer.socialAria.replace("{platform}", account.platform);

        return (
          <li key={account.platform}>
            <a
              href={account.url}
              // §4.3: yeni sekme + noopener (hedef sayfa window.opener ile bu
              // sekmeyi yönlendiremesin).
              target="_blank"
              rel="noopener noreferrer"
              aria-label={label}
              title={account.platform}
              className="inline-flex min-h-8 min-w-8 items-center justify-center rounded px-1.5 opacity-80 transition-opacity duration-[120ms] hover:opacity-100 focus-visible:outline-2 focus-visible:outline-current focus-visible:outline-offset-2"
            >
              {icon ? (
                <svg
                  width={size}
                  height={size}
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                  focusable="false"
                >
                  <path d={icon.path} />
                </svg>
              ) : (
                <span aria-hidden="true" className="text-[12px] font-semibold">
                  {account.platform}
                </span>
              )}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
