"use client";

import Script from "next/script";
import { useConsent } from "@/lib/useConsent";

/**
 * Google Analytics 4 (gtag.js) — RIZAYA BAĞLI.
 *
 * ── ÖNCEDEN KOŞULSUZ YÜKLENİYORDU ────────────────────────────────────────
 * Bu bileşen sunucuda çiziliyor ve ölçüm kimliği tanımlıysa script'i her
 * ziyaretçiye gönderiyordu. Yani ziyaretçi hiçbir şey onaylamadan analitik
 * çerezi alıyordu. Kasa (Cerez-Bandi §4.1, §4.2) bunu modülün tek amacının
 * kaybı sayıyor: "bant, hiçbir şeyi engellemiyor."
 *
 * Artık istemci bileşeni ve TEK bir kapıya bakıyor: karar "accepted" değilse
 * hiçbir şey basılmaz. Reddedildiğinde de, karar verilmediğinde de aynı
 * davranış — beklemek onay sayılmaz.
 *
 * ── AYAR KAPALIYSA İZLEME DE KAPALI ──────────────────────────────────────
 * Bant panelden kapatılabiliyor. Kapalıyken analitiği çalıştırmak, rıza
 * sormadan izlemenin kestirme yolu olurdu; `isEnabled=false` iken script
 * yüklenmez (bkz. PublicShell).
 *
 * ── `NEXT_PUBLIC_GA_ID` DÜZ YAZILMALIDIR ─────────────────────────────────
 * Next bu ifadeyi derleme anında değiştirir:
 *     process.env.NEXT_PUBLIC_GA_ID                        ✓
 *     const k = "NEXT_PUBLIC_GA_ID"; process.env[k]        ✗
 *     const env = process.env; env.NEXT_PUBLIC_GA_ID       ✗
 */
const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_ID;

export function GoogleAnalytics({
  isConsentRequired,
  retentionMonths,
}: {
  /** Bant kapalıysa false; o durumda izleme de açılmaz. */
  isConsentRequired: boolean;
  retentionMonths: number;
}) {
  // Sunucuda ve ilk çizimde null döner: script sunucu HTML.ine HİÇ girmez.
  const accepted = useConsent(retentionMonths) === "accepted";

  // Ölçüm kimliği yoksa yüklenecek bir şey de yok.
  if (!GA_MEASUREMENT_ID) return null;
  if (!isConsentRequired) return null;
  if (!accepted) return null;

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
        strategy="afterInteractive"
      />
      {/* Satır içi script'lerde `id` ZORUNLUDUR: Next script'i bu kimlikle
          izler ve iki kez enjekte etmesini engeller. */}
      <Script id="ga-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', '${GA_MEASUREMENT_ID}');
        `}
      </Script>
    </>
  );
}
