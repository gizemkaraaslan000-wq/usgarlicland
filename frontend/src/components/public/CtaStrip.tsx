"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { withLang, type LocaleCode } from "@/lib/locale";
import type { PublicCallToAction } from "@/lib/public-api";

/**
 * Duyuru şeridi — kasa: Tetikleyiciler.
 *
 * ── NORMAL AKIŞTA, SABİT DEĞİL (kasa §4.6) ───────────────────────────────
 * Şerit `sticky`/`fixed` DEĞİL: sayfayla birlikte kayar, hiçbir zaman
 * içeriği ya da odaklanan öğeyi örtmez (WCAG 2.4.11).
 *
 * ── İSTEMCİ BİLEŞENİ YALNIZCA KAPATMA İÇİN ───────────────────────────────
 * Sunucu şeridi GÖRÜNÜR basar (kapatılmamış ziyaretçide "önce yok, sonra
 * var" sıçraması olmaz). Kapatma hafızası tarayıcıdadır:
 * `cta-dismissed-<id>-<version>`. Sürüm kayıt/metin değişince değişir, yani
 * yeni duyuru, eskisini kapatmış ziyaretçiye de yeniden görünür.
 * localStorage erişilemezse (gizli pencere, engelli depolama) şerit yalnızca
 * bu sayfa görünümü için gizlenir.
 *
 * Renkler sabit tasarım jetonları; panelde renk alanı yok.
 */
export function CtaStrip({
  item,
  lang,
  closeLabel,
}: {
  item: PublicCallToAction;
  lang: LocaleCode;
  closeLabel: string;
}) {
  const storageKey = `cta-dismissed-${item.id}-${item.version}`;
  const [closed, setClosed] = useState(false);

  /*
   * useSyncExternalStore: sunucuda ve ilk hidrasyonda "kapatılmadı" (sunucu
   * anlık görüntüsü), ardından tarayıcı deposu okunur. Efekt içinde setState
   * yerine bu — React derleyicisi onu reddediyor ve hidrasyon uyuşmazlığı da
   * doğmuyor.
   */
  const dismissed = useSyncExternalStore(
    subscribeStorage,
    () => item.isDismissible && readFlag(storageKey),
    () => false,
  );

  if (closed || dismissed) return null;

  const href = item.buttonUrl
    ? item.buttonUrl.startsWith("/")
      ? withLang(item.buttonUrl, lang)
      : item.buttonUrl
    : null;
  const external = href !== null && !item.buttonUrl!.startsWith("/");

  function dismiss() {
    try {
      window.localStorage.setItem(storageKey, "1");
    } catch {
      // Depolama yok: yalnızca bu görünüm için gizlenir.
    }
    setClosed(true);
  }

  return (
    <aside
      aria-label={item.position === "Top" ? "Duyuru" : "Duyuru (alt)"}
      className="bg-sage-deep text-card"
    >
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-center gap-x-4 gap-y-2 px-6 py-2.5 text-center text-[13px] leading-5">
        <p className="min-w-0">
          <bdi>{item.text}</bdi>
        </p>

        {href && item.buttonText && (
          external ? (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 rounded border border-card/60 px-3 py-1 text-[12px] font-semibold transition-colors duration-[120ms] hover:bg-card hover:text-sage-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-card"
            >
              <bdi>{item.buttonText}</bdi>
            </a>
          ) : (
            <Link
              href={href}
              className="shrink-0 rounded border border-card/60 px-3 py-1 text-[12px] font-semibold transition-colors duration-[120ms] hover:bg-card hover:text-sage-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-card"
            >
              <bdi>{item.buttonText}</bdi>
            </Link>
          )
        )}

        {item.isDismissible && (
          <button
            type="button"
            onClick={dismiss}
            aria-label={closeLabel}
            title={closeLabel}
            className="flex size-7 shrink-0 items-center justify-center rounded transition-colors duration-[120ms] hover:bg-card/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-card"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        )}
      </div>
    </aside>
  );
}

function readFlag(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

/** Başka sekmede kapatılırsa bu sekmede de gizlensin. */
function subscribeStorage(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}
