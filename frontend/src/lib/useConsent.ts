"use client";

import { useCallback, useSyncExternalStore } from "react";
import { CONSENT_EVENT, readConsent, type ConsentDecision } from "./cookieConsent";

/**
 * Çerez kararını okuyan kanca.
 *
 * ── NEDEN useSyncExternalStore ───────────────────────────────────────────
 * Karar React'ın dışında yaşıyor: tarayıcı depolamasında. Bunu `useEffect`
 * içinde `setState` ile okumak React derleyicisinin "efekt içinde doğrudan
 * setState" kuralına takılıyor ve haklı olarak takılıyor — ilk çizimden sonra
 * ikinci bir çizim tetiklemek, dış kaynaklı durum için yanlış araç.
 *
 * `useSyncExternalStore` tam bu iş için var: abone ol, anlık görüntüyü oku,
 * sunucuda farklı bir görüntü ver. Sunucu görüntüsü HER ZAMAN `null` çünkü
 * sunucu ziyaretçinin kararını bilemez; bant ve izleyiciler bu yüzden
 * sunucuda hiç basılmaz ve hidrasyon uyuşmazlığı doğmaz.
 *
 * ── İKİ OLAY BİRDEN ──────────────────────────────────────────────────────
 * `storage` olayı BAŞKA sekmelerden gelir; aynı sekmedeki değişikliği
 * duyurmaz. Kendi olayımız (CONSENT_EVENT) aynı sekme için. İkisine birden
 * abone olunca "bir sekmede kabul et, diğerinde bant kaybolsun" da çalışır.
 */
export function useConsent(retentionMonths: number): ConsentDecision {
  const subscribe = useCallback((onChange: () => void) => {
    window.addEventListener(CONSENT_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(CONSENT_EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);

  // İlkel değer döner (string ya da null), bu yüzden referans kararlılığı
  // sorunu yok: React aynı değeri gördüğünde yeniden çizmez.
  const getSnapshot = useCallback(() => readConsent(retentionMonths), [retentionMonths]);

  // Sunucu ve ilk çizim: karar bilinmiyor.
  const getServerSnapshot = useCallback(() => null, []);

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
