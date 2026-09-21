"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { chrome, withLang, type Locale, type LocaleCode } from "@/lib/locale";
import type { PublicMenuItem } from "@/lib/public-api";
import { LanguageSwitcher } from "./LanguageSwitcher";

/**
 * Public site başlığı.
 *
 * İstemci bileşeni; iki sebebi var: mobil menünün açılır durumu ve aktif
 * bağlantı vurgusu (`usePathname`). Sayfa verisi buraya hiç gelmez, yalnızca
 * dil kodu prop olarak geçer.
 *
 * ⚠ `.admin-surface` sınıfı burada ASLA kullanılmaz — o sınıf h1-h4'ü Inter'a
 * çevirir; public sitenin başlıkları Fraunces olmalıdır (globals.css base katmanı).
 */

interface NavItem {
  key: string;
  label: string;
  /** Henüz yazılmamış sayfa: görünür ama tıklanamaz. */
  href: string | null;
  /**
   * Karşılaştırma için ÇIPLAK yol — `href` ile aynı şey DEĞİLDİR.
   *
   * `href` dil parametresini taşır (`/products?lang=de`), `usePathname()` ise
   * yalnızca yolu döndürür (`/products`); ikisini doğrudan karşılaştırmak
   * Türkçe dışındaki her dilde vurguyu sessizce kapatırdı.
   */
  path: string | null;
}

/**
 * Bağlantı bulunulan sayfayı mı gösteriyor?
 *
 * Ana sayfa TAM eşleşme ister: `/` öneki her yolu yakalar ve menünün tamamı
 * aynı anda vurgulanırdı. Diğerlerinde ÖNEK eşleşmesi doğrudur — ürün detayına
 * inildiğinde (`/products/sapli-sarimsak`) "Ürünler" vurgulu kalmalı, aksi
 * halde alıcı menüde nerede olduğunu kaybeder.
 *
 * `/productsXYZ` gibi bir yolun `/products`'ı yakalamaması için sınır kontrolü
 * ayraçla yapılır (`startsWith(path + "/")`), salt önekle değil.
 */
function isCurrentPath(pathname: string, path: string): boolean {
  if (path === "/") return pathname === "/";
  return pathname === path || pathname.startsWith(`${path}/`);
}

/**
 * Menüdeki altı başlığın da sayfası artık yayında (Faz 6.5): Taşköprü Farkı,
 * Hikayemiz, Kalite ve İhracat ve İletişim bu turda yazıldı.
 *
 * `href: null` dalı SİLİNMEDİ: yasal sayfalar (KVKK, Gizlilik, Çerez) henüz
 * yazılmadı ve menüye girdiklerinde aynı davranış gerekecek — görünür ama
 * tıklanamaz, çünkü alıcıyı 404'e göndermek menüde sönük görünmekten kötüdür.
 */

export function SiteHeader({
  lang,
  locales,
  menu,
  social,
}: {
  lang: LocaleCode;
  /** Açık diller (kasa Diller §7) — PublicShell API'den bir kez çeker. */
  locales: readonly Locale[];
  /**
   * Sosyal hesap ikonları (kasa Sosyal-Medya §7 "Header"). Sunucuda çizilmiş
   * hazır öğe: ikon paketi bu istemci bileşeninin paketine girmesin.
   * Hesap yoksa boş gelir ve hiçbir şey çizilmez.
   */
  social?: React.ReactNode;
  /**
   * Panelden yönetilen menü (kasa: Header-Menu). `null` ya da boşsa aşağıdaki
   * KODDAKİ yedek kullanılır.
   *
   * Yedek bilinçli: menü modülünden önce navigasyon buradaydı ve çalışıyordu.
   * Uç yanıt vermediğinde siteyi menüsüz bırakmak, gezilemez bir site demek.
   * Veritabanı menüyü zaten taşıyor (MenuSeeder), yani normal koşulda bu dal
   * hiç çalışmaz.
   */
  menu?: PublicMenuItem[] | null;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const t = chrome(lang);

  /*
   * Aktif rota. App Router gezinmede istemci bileşenlerini yeniden render
   * ettiği ve `usePathname` rota değişimine abone olduğu için vurgu sayfa
   * geçişinde KENDİLİĞİNDEN güncellenir; ayrıca bir efekt ya da state gerekmez.
   */
  const pathname = usePathname() ?? "/";

  /** Koddaki yedek — menü ucu yanıt vermezse kullanılır (bkz. `menu` propu). */
  const fallback: NavItem[] = [
    { key: "home", label: t.nav.home, href: withLang("/", lang), path: "/" },
    { key: "products", label: t.nav.products, href: withLang("/products", lang), path: "/products" },
    { key: "difference", label: t.nav.difference, href: withLang("/taskopru", lang), path: "/taskopru" },
    { key: "story", label: t.nav.story, href: withLang("/about", lang), path: "/about" },
    { key: "quality", label: t.nav.quality, href: withLang("/quality", lang), path: "/quality" },
    { key: "contact", label: t.nav.contact, href: withLang("/contact", lang), path: "/contact" },
  ];

  /*
   * Alt menü sunumu HENÜZ YOK — açılır panel ve mega menü çizilmiyor.
   *
   * Veri modeli ikisini de taşıyor (kasa §4.3 iki seviye, §4.5 mega menü) ve
   * public uç alt öğeleri döndürüyor; eksik olan yalnızca bu bileşendeki
   * sunum. Şu an bu sitede hiç alt öğe yok, olmayan bir şey için açılır panel
   * yazmak yerine düzleştirilmiyor da GİZLENMİYOR: alt öğeler üst seviyeye
   * çıkarılıp gösteriliyor, yani panelden eklenen bir öğe sitede KAYBOLMUYOR.
   * Eksik §12 raporunda.
   */
  const nav: NavItem[] =
    menu && menu.length > 0
      ? menu.flatMap((item) =>
          [item, ...item.children].flatMap<NavItem>((entry) =>
            entry.url === null
              ? [] // başlık öğesi: üst menüde tıklanacak bir şey yok
              : [
                  {
                    key: `${entry.url}|${entry.title}`,
                    label: entry.title,
                    // Dil parametresi yalnızca KENDİ adreslerimize eklenir;
                    // dış bağlantıya eklemek onun sorgu dizesini bozardı.
                    href: entry.url.startsWith("/") ? withLang(entry.url, lang) : entry.url,
                    // Vurgu karşılaştırması yalnızca iç yollar için anlamlı.
                    path: entry.url.startsWith("/") ? entry.url : null,
                  },
                ],
          ),
        )
      : fallback;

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
          {nav.map((item) => {
            const isActive =
              item.path !== null && isCurrentPath(pathname, item.path);

            return item.href ? (
              <Link
                key={item.key}
                href={item.href}
                /*
                 * aria-current GÖRSELDEN ÖNCE gelir: ekran okuyucu vurguyu
                 * kalınlıktan ya da çizgiden anlayamaz, bu öznitelikten anlar.
                 * Panelin sidebar'ı ve detay sekmeleri de aynı işareti kullanıyor.
                 */
                aria-current={isActive ? "page" : undefined}
                className={[
                  "relative rounded px-3 py-2 text-[13px] transition-colors duration-[120ms] ease-out",
                  "hover:bg-surface-subtle",
                  // Vurguyu RENK TEK BAŞINA taşımaz (DESIGN_SYSTEM.md §3):
                  // kalınlık + altı çizgi birlikte çalışır.
                  isActive
                    ? "font-semibold text-text-main"
                    : "text-text-muted hover:text-text-main",
                ].join(" ")}
              >
                {item.label}

                {/*
                  2px sage ray — panelin "seçili" jestinin aynısı (sidebar'da
                  sol, detay sekmelerinde alt). Bağlantının İÇİNDE mutlak
                  konumlu: kenarlık olarak verilseydi öğe 2px uzar ve pasif
                  komşularıyla arasında dikey kayma olurdu.
                  inset-x-3 = px-3, yani ray metnin altına hizalanır, hover
                  zemininin tamamına değil.
                */}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-3 bottom-0 h-[2px] rounded-full bg-sage-deep"
                  />
                )}
              </Link>
            ) : (
              <span
                key={item.key}
                aria-disabled="true"
                title={t.soonLabel}
                className="cursor-default rounded px-3 py-2 text-[13px] text-text-faint"
              >
                {item.label}
              </span>
            );
          })}
        </nav>

        {/* ── Sağ blok ── */}
        <div className="ms-auto flex items-center gap-3 md:ms-0">
          {/* Geniş ekranda: dar ekranda gezinmeyle yarışmasın diye yalnızca xl. */}
          <div className="hidden text-text-muted xl:block">{social}</div>

          <LanguageSwitcher locales={locales} current={lang} label={t.languageLabel} className="hidden sm:flex" />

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
            {nav.map((item) => {
              const isActive =
                item.path !== null && isCurrentPath(pathname, item.path);

              return item.href ? (
                <Link
                  key={item.key}
                  href={item.href}
                  onClick={() => setIsOpen(false)}
                  aria-current={isActive ? "page" : undefined}
                  /*
                   * Mobilde öğeler ALT ALTA ve her birinin zaten alt ayracı
                   * var; ikinci bir alt çizgi ayraçla karışırdı. Bu yüzden ray
                   * BAŞLANGIÇ kenarına alınıyor (border-s → RTL'de kendiliğinden
                   * sağa geçer) ve metin ray kadar içeri kaydırılıyor.
                   */
                  className={[
                    "border-b border-row-rule py-3 text-[14px] transition-colors duration-[120ms]",
                    isActive
                      ? "border-s-2 border-s-sage-deep ps-3 font-semibold text-text-main"
                      : "text-text-muted",
                  ].join(" ")}
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  key={item.key}
                  aria-disabled="true"
                  className="cursor-default border-b border-row-rule py-3 text-[14px] text-text-faint"
                >
                  {item.label}
                </span>
              );
            })}
          </nav>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <LanguageSwitcher locales={locales} current={lang} label={t.languageLabel} />
            <div className="text-text-muted">{social}</div>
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
