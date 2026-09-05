"use client";

import Link from "next/link";
import { useState } from "react";
import { chrome, withLang, type LocaleCode } from "@/lib/locale";
import { LanguageSwitcher } from "./LanguageSwitcher";

/**
 * Public site başlığı.
 *
 * İstemci bileşeni OLMASININ TEK SEBEBİ mobil menünün açılır durumudur; sayfa
 * verisi buraya hiç gelmez, yalnızca dil kodu prop olarak geçer.
 *
 * ⚠ `.admin-surface` sınıfı burada ASLA kullanılmaz — o sınıf h1-h4'ü Inter'a
 * çevirir; public sitenin başlıkları Fraunces olmalıdır (globals.css base katmanı).
 */

interface NavItem {
  key: string;
  label: string;
  /** Henüz yazılmamış sayfa: görünür ama tıklanamaz. */
  href: string | null;
}

/**
 * Menüdeki altı başlığın da sayfası artık yayında (Faz 6.5): Taşköprü Farkı,
 * Hikayemiz, Kalite ve İhracat ve İletişim bu turda yazıldı.
 *
 * `href: null` dalı SİLİNMEDİ: yasal sayfalar (KVKK, Gizlilik, Çerez) henüz
 * yazılmadı ve menüye girdiklerinde aynı davranış gerekecek — görünür ama
 * tıklanamaz, çünkü alıcıyı 404'e göndermek menüde sönük görünmekten kötüdür.
 */

export function SiteHeader({ lang }: { lang: LocaleCode }) {
  const [isOpen, setIsOpen] = useState(false);
  const t = chrome(lang);

  const nav: NavItem[] = [
    { key: "home", label: t.nav.home, href: withLang("/", lang) },
    { key: "products", label: t.nav.products, href: withLang("/products", lang) },
    { key: "difference", label: t.nav.difference, href: withLang("/taskopru", lang) },
    { key: "story", label: t.nav.story, href: withLang("/about", lang) },
    { key: "quality", label: t.nav.quality, href: withLang("/quality", lang) },
    { key: "contact", label: t.nav.contact, href: withLang("/contact", lang) },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border-light bg-card">
      <div className="mx-auto flex max-w-[1440px] items-center gap-4 px-6 py-3">
        {/* ── Marka ── */}
        <Link
          href={withLang("/", lang)}
          className="flex shrink-0 items-center gap-3"
          aria-label={`${t.brandLine} — ${t.brandPlace}`}
        >
          <Medallion />
          <span className="flex flex-col leading-tight">
            <span className="font-display text-[15px] font-semibold tracking-[0.08em] text-text-main">
              {t.brandLine}
            </span>
            <span className="text-[11px] tracking-[0.04em] text-text-muted">
              {t.brandPlace}
            </span>
          </span>
        </Link>

        {/* ── Masaüstü navigasyon ── */}
        <nav className="ms-auto hidden items-center gap-1 md:flex">
          {nav.map((item) =>
            item.href ? (
              <Link
                key={item.key}
                href={item.href}
                className="rounded px-3 py-2 text-[13px] text-text-main transition-colors duration-[120ms] ease-out hover:bg-surface-subtle"
              >
                {item.label}
              </Link>
            ) : (
              <span
                key={item.key}
                aria-disabled="true"
                title={t.soonLabel}
                className="cursor-default rounded px-3 py-2 text-[13px] text-text-muted"
              >
                {item.label}
              </span>
            ),
          )}
        </nav>

        {/* ── Sağ blok ── */}
        <div className="ms-auto flex items-center gap-3 md:ms-0">
          <LanguageSwitcher current={lang} label={t.languageLabel} className="hidden sm:flex" />

          {/* Altın OUTLINE buton, dolgu DEĞİL: sayfa içindeki birincil sage
              butonla yarışmasın. Faz 5'te /quote yayına alındı. */}
          <Link
            href={withLang("/quote", lang)}
            className="hidden rounded border border-gold-accent px-4 py-2 text-[13px] font-semibold text-gold-accent transition-colors duration-[120ms] ease-out hover:bg-gold-accent/10 md:inline-flex"
          >
            {t.requestQuote}
          </Link>

          <button
            type="button"
            onClick={() => setIsOpen((open) => !open)}
            aria-expanded={isOpen}
            aria-controls="public-mobile-nav"
            aria-label={isOpen ? t.closeMenu : t.openMenu}
            className="rounded border border-border-light p-2 text-text-main md:hidden"
          >
            <HamburgerIcon isOpen={isOpen} />
          </button>
        </div>
      </div>

      {/* ── Mobil panel ── */}
      {isOpen && (
        <div
          id="public-mobile-nav"
          className="border-t border-border-light bg-card px-6 py-4 md:hidden"
        >
          <nav className="flex flex-col">
            {nav.map((item) =>
              item.href ? (
                <Link
                  key={item.key}
                  href={item.href}
                  onClick={() => setIsOpen(false)}
                  className="border-b border-row-rule py-3 text-[14px] text-text-main"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  key={item.key}
                  aria-disabled="true"
                  className="cursor-default border-b border-row-rule py-3 text-[14px] text-text-muted"
                >
                  {item.label}
                </span>
              ),
            )}
          </nav>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <LanguageSwitcher current={lang} label={t.languageLabel} />
            <Link
              href={withLang("/quote", lang)}
              onClick={() => setIsOpen(false)}
              className="rounded border border-gold-accent px-4 py-2 text-[13px] font-semibold text-gold-accent"
            >
              {t.requestQuote}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

/**
 * Marka madalyonu — ince çizgili altın halka.
 *
 * Bilinçli olarak SOYUT: karikatür sarımsak ikonu ve maskot yasak
 * (DESIGN_SYSTEM.md §10). İç harfler monogramdır, illüstrasyon değil.
 */
function Medallion({ size = 40 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className="shrink-0"
    >
      <circle cx="24" cy="24" r="22.5" stroke="currentColor" strokeWidth="0.75" strokeDasharray="1 3" />
      <circle cx="24" cy="24" r="19" stroke="currentColor" strokeWidth="1" />
      <path d="M11 24h6M31 24h6" stroke="currentColor" strokeWidth="0.75" strokeLinecap="round" />
      <text
        x="24"
        y="27"
        textAnchor="middle"
        fill="currentColor"
        fontSize="9.5"
        fontWeight="600"
        letterSpacing="0.5"
        fontFamily="var(--font-plex-mono), ui-monospace, monospace"
      >
        UGL
      </text>
      <path
        d="M16 33.5c2.4 2 5 3 8 3s5.6-1 8-3"
        stroke="currentColor"
        strokeWidth="0.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

function HamburgerIcon({ isOpen }: { isOpen: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      {isOpen ? (
        <path d="M3 3l12 12M15 3L3 15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      ) : (
        <path d="M2 4.5h14M2 9h14M2 13.5h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      )}
    </svg>
  );
}
