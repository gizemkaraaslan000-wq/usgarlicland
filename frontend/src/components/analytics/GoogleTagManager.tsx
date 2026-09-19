"use client";

import Script from "next/script";
import { useConsent } from "@/lib/useConsent";

/**
 * Google Tag Manager.
 *
 * RIZAYA BAĞLI istemci bileşeni; gerekçe GoogleAnalytics.tsx başlığında.
 * Onay verilmeden GTM yüklenmez — GTM içinden hangi etiketin çalışacağı
 * panelden görünmediği için burada engellemek daha da önemli.
 *
 * ⚠ ÇİFT SAYIM UYARISI — İKİSİNİ BİRDEN AÇMAYIN.
 * GTM kuruluysa Google Analytics'i GTM arayüzünden etiket olarak
 * yapılandırın ve `NEXT_PUBLIC_GA_ID` değişkenini HİÇ TANIMLAMAYIN.
 * İki değişken birden tanımlanırsa aynı sayfa görüntülenmesi hem doğrudan
 * gtag'den hem GTM'in içindeki GA etiketinden gider ve tüm metrikler
 * ikiye katlanır. Her bileşen kendi değişkenine bakıp bağımsız karar
 * verdiği için hangisini istiyorsanız YALNIZCA onun değişkenini tanımlayın.
 */

const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID;

export function GoogleTagManagerScript({
  isConsentRequired,
  retentionMonths,
}: {
  isConsentRequired: boolean;
  retentionMonths: number;
}) {
  // Sunucuda ve ilk çizimde null döner: script sunucu HTML.ine HİÇ girmez.
  const accepted = useConsent(retentionMonths) === "accepted";

  if (!GTM_ID) return null;
  if (!isConsentRequired) return null;
  if (!accepted) return null;

  return (
    <Script id="gtm-init" strategy="afterInteractive">
      {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${GTM_ID}');`}
    </Script>
  );
}

/**
 * JavaScript kapalı ziyaretçiler için GTM yedeği.
 *
 * ── ARTIK HİÇ BASILMIYOR ─────────────────────────────────────────────────
 * Bu yedek, JavaScript çalışmayan tarayıcıda GTM'i bir iframe ile yüklüyordu.
 * Rıza kapısı kurulduktan sonra bu yol SAVUNULAMAZ hâle geldi: rıza tarayıcı
 * depolamasında tutuluyor ve JavaScript olmadan okunamıyor, yani noscript
 * yedeği tanım gereği "onay alınmadan izleme" demek.
 *
 * Kasa (Cerez-Bandi §4.2) zorunlu olmayan çerezlerin onay öncesinde
 * yüklenmemesini istiyor; burada tek doğru davranış yedeği hiç basmamak.
 * İşlev kaybı: JavaScript kapalı ziyaretçiler ölçülemez. Bu zaten çok küçük
 * bir kesim ve rıza da veremeyecekleri için sayılmamaları doğru sonuç.
 *
 * Bileşen SİLİNMEDİ: layout'tan çağrısı kaldırıldı ve burada neden
 * kullanılmadığı yazılı kaldı, aksi halde biri "eksik kalmış" diye geri ekler.
 */
export function GoogleTagManagerNoScript() {
  return null;
}
