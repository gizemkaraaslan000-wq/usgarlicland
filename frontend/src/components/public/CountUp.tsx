"use client";

import { useEffect, useRef, useState } from "react";
import { formatCounterValue } from "@/lib/counterFormat";
import type { LocaleCode } from "@/lib/locale";

/**
 * Sayaç animasyonu — kasa Sayaçlar §4.6, §14.
 *
 *  • Sunucu SON DEĞERİ basar: JavaScript kapalıyken de rakam görünür.
 *  • Animasyon yalnızca öğe görünür olduğunda başlar (IntersectionObserver).
 *    Sayfa açıldığında zaten görünürse animasyon YAPILMAZ: görünen rakamı
 *    sıfıra çekip yeniden saymak titreme olurdu.
 *  • Hareket azaltma tercihinde ve "animasyon kapalı" (yıl) kayıtlarda çalışmaz.
 *  • Ekran okuyucu yalnızca son değeri duyar: sayan kısım aria-hidden,
 *    son değer sr-only.
 */
export function CountUp({
  value,
  suffix,
  animated,
  lang,
}: {
  value: number;
  suffix: string | null;
  animated: boolean;
  lang: LocaleCode;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(value);
  const final = `${formatCounterValue(value, animated, lang)}${suffix ?? ""}`;

  useEffect(() => {
    const el = ref.current;
    if (!el || !animated || value <= 0) return;
    if (typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) return; // zaten görünür

    setShown(0);
    let frame = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        const start = performance.now();
        const duration = 1200;
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 3);
          setShown(Math.round(value * eased));
          if (t < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value, animated]);

  return (
    <span ref={ref}>
      <span aria-hidden="true">
        {formatCounterValue(shown, animated, lang)}
        {suffix}
      </span>
      <span className="sr-only">{final}</span>
    </span>
  );
}
