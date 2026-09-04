import Script from "next/script";

/**
 * Google Analytics 4 (gtag.js).
 *
 * SUNUCU BİLEŞENİDİR — `"use client"` YOKTUR ve OLMAMALIDIR.
 * `next/script` kendi istemci sınırını kendi taşır (paketin ilk satırı
 * `'use client'`). Buraya direktif eklemek, sınırı gereksiz yere yukarı
 * taşıyıp layout'un font ve metadata kodunu da istemciye iter.
 *
 * ⚠ TEK İSTİSNA: `onLoad` / `onReady` / `onError` prop'larından biri
 * eklenirse bu dosya `"use client"` OLMAK ZORUNDA — fonksiyonlar RSC
 * sınırından serileştirilemez. GA için bu kancalara ihtiyaç yok.
 *
 * strategy="afterInteractive": Next dokümanı bu stratejinin iyi adayları
 * olarak birebir "Tag managers" ve "Analytics" diyor. `beforeInteractive`
 * yalnızca bot tespiti / çerez rızası gibi KRİTİK script'ler içindir ve
 * ölçümü render yoluna sokar. `worker` App Router'da çalışmaz.
 */

/*
 * `process.env.NEXT_PUBLIC_GA_ID` DÜZ yazılmalıdır — Next bu ifadeyi derleme
 * anında sabit metinle değiştirir. Şu iki biçim İNLİNE EDİLMEZ ve sessizce
 * undefined döner:
 *     const k = "NEXT_PUBLIC_GA_ID"; process.env[k]      ✗
 *     const env = process.env; env.NEXT_PUBLIC_GA_ID     ✗
 */
const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_ID;

export function GoogleAnalytics() {
  /*
   * Değişken tanımsızsa HİÇBİR ŞEY basılmaz.
   * Bu koruma silinirse `?id=undefined` ile ölü bir istek atılır ve
   * geliştirme ortamı GA hesabını kirletir. Üretim derlemesinde sabit
   * undefined olduğu için bu dal tamamen atılır (dead-code elimination).
   */
  if (!GA_MEASUREMENT_ID) return null;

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
