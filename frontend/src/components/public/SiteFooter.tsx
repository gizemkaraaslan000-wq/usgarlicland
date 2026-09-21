import { CookiePreferencesLink } from "./CookieConsent";
import Link from "next/link";
import {
  chrome,
  formatDateOnly,
  giTypeLabel,
  withLang,
  type Locale, type LocaleCode,
} from "@/lib/locale";
import type { PublicCompany, PublicMenuItem, PublicSocialAccount } from "@/lib/public-api";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { SocialLinks } from "./SocialLinks";

/**
 * Public site alt bilgisi.
 *
 * TÜM İLETİŞİM VERİSİ API'DEN GELİR (`/api/public/company`). Burada tek bir
 * telefon, e-posta veya adres SABİT YAZILMAZ: alıcı bu numarayı arayacak.
 * Firma kaydı okunamazsa (API kapalı, kayıt tanımsız) iletişim kolonu yerine
 * dürüst bir satır çıkar — uydurma bir numara değil.
 *
 * Sunucu bileşenidir; veriyi çağıran sayfa çeker ve prop olarak geçer.
 */
interface FooterLink {
  key: string;
  label: string;
  href: string | null;
  newTab: boolean;
}

interface FooterColumn {
  key: string;
  title: string;
  links: FooterLink[];
}

export function SiteFooter({
  lang,
  locales,
  company,
  menu,
  social,
}: {
  lang: LocaleCode;
  /** Açık diller (kasa Diller §7) — PublicShell API'den bir kez çeker. */
  locales: readonly Locale[];
  company: PublicCompany | null;
  /** Panelden yonetilen alt menu (kasa: Footer-Menu). Bossa koddaki yedek. */
  menu?: PublicMenuItem[] | null;
  /** Sosyal hesaplar (kasa: Sosyal-Medya) — başlıkla AYNI liste, PublicShell bir kez çeker. */
  social?: PublicSocialAccount[] | null;
}) {
  const t = chrome(lang);
  const gi = company?.geographicalIndication ?? null;

  const addressParts = [company?.addressLine, company?.district, company?.city].filter(
    (part): part is string => Boolean(part && part.trim()),
  );

  const phones = [company?.phone1, company?.phone2].filter(
    (phone): phone is string => Boolean(phone && phone.trim()),
  );

  const hasSocial = (social?.length ?? 0) > 0;
  const hasContact = Boolean(company?.email) || phones.length > 0 || hasSocial;

  /*
   * Site haritası başlıktaki menüyle AYNI hedefleri gösterir (SiteHeader).
   * Faz 6.5'te dört sayfa yayına alındı, dolayısıyla listenin tamamı artık
   * bağlantılı. `href: null` dalı korunuyor: yasal sayfalar (KVKK, Gizlilik,
   * Çerez) henüz yazılmadı ve listeye girdiklerinde sönük etiket olarak
   * görünecekler — alıcı 404'e gönderilmez.
   */
  const fallbackSitemap: { key: string; label: string; href: string | null }[] = [
    { key: "home", label: t.nav.home, href: withLang("/", lang) },
    { key: "products", label: t.nav.products, href: withLang("/products", lang) },
    { key: "quote", label: t.requestQuote, href: withLang("/quote", lang) },
    { key: "difference", label: t.nav.difference, href: withLang("/taskopru", lang) },
    { key: "story", label: t.nav.story, href: withLang("/about", lang) },
    { key: "quality", label: t.nav.quality, href: withLang("/quality", lang) },
    { key: "contact", label: t.nav.contact, href: withLang("/contact", lang) },
    // SSS başlıktaki menüde DEĞİL: yedi öğelik bir menü dar ekranda taşıyordu.
    // Sayfaya ana sayfadaki soru şeridinden ve buradan gidilir.
    { key: "faq", label: t.nav.faq, href: withLang("/sss", lang) },
    { key: "catalog", label: t.nav.catalog, href: withLang("/e-katalog", lang) },
    { key: "gallery", label: t.nav.gallery, href: withLang("/foto-galeri", lang) },
  ];

  /*
   * Sütunlar. Panelden gelen menü varsa o, yoksa yukarıdaki KODDAKİ yedek
   * tek sütun olarak çizilir (SiteHeader ile aynı gerekçe: uç yanıt
   * vermediğinde altbilgiyi bağlantısız bırakmak siteyi gezilemez yapar).
   *
   * Kasa §3: bağlantısı olmayan sütun HİÇ BASILMAZ.
   */
  const columns: FooterColumn[] =
    menu && menu.length > 0
      ? menu
          .map((column) => ({
            key: column.title,
            title: column.title,
            links: column.children
              .filter((child) => child.url !== null)
              .map((child) => ({
                key: `${child.url}|${child.title}`,
                label: child.title,
                href: child.url!.startsWith("/")
                  ? withLang(child.url!, lang)
                  : child.url!,
                newTab: child.openInNewTab,
              })),
          }))
          .filter((column) => column.links.length > 0)
      : [
          {
            key: "sitemap",
            title: t.footer.sitemap,
            links: fallbackSitemap.map((item) => ({ ...item, newTab: false })),
          },
        ];

  return (
    <footer className="mt-auto bg-sage-dark text-canvas">
      {/* Üst altın hairline — altın yalnızca ince çizgi olarak kullanılır. */}
      <div aria-hidden="true" className="h-px w-full bg-gold-accent" />

      <div className="mx-auto max-w-[1440px] px-6 py-16">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* ── Marka ve adres ── */}
          <div>
            <h2 className="font-display text-[18px] font-semibold tracking-[0.06em] text-canvas">
              {company?.displayName ?? t.brandLine}
            </h2>

            {addressParts.length > 0 ? (
              <address className="mt-3 text-[13px] leading-6 not-italic text-canvas/75">
                {addressParts.map((part) => (
                  <span key={part} className="block">
                    {part}
                  </span>
                ))}
              </address>
            ) : (
              <p className="mt-3 text-[13px] leading-6 text-canvas/60">{t.brandPlace}</p>
            )}
          </div>

          {/* ── İletişim ── */}
          <div>
            <FooterHeading>{t.footer.contact}</FooterHeading>

            {hasContact ? (
              <dl className="mt-3 space-y-2 text-[13px] leading-6">
                {company?.email && (
                  <div>
                    <dt className="sr-only">{t.footer.email}</dt>
                    <dd>
                      <a
                        href={`mailto:${company.email}`}
                        className="text-canvas/85 underline-offset-4 hover:underline"
                      >
                        {company.email}
                      </a>
                    </dd>
                  </div>
                )}

                {phones.map((phone) => (
                  <div key={phone}>
                    <dt className="sr-only">{t.footer.phone}</dt>
                    <dd>
                      <a
                        href={`tel:${phone.replace(/[^\d+]/g, "")}`}
                        dir="ltr"
                        className="text-canvas/85 underline-offset-4 hover:underline"
                      >
                        <bdi>{phone}</bdi>
                      </a>
                    </dd>
                  </div>
                ))}

              </dl>
            ) : (
              <p className="mt-3 text-[13px] leading-6 text-canvas/60">
                {t.footer.contactUnavailable}
              </p>
            )}

            {/* Kasa Sosyal-Medya §7 "Footer". Hesap yoksa hiç çizilmez. */}
            {hasSocial && (
              <div className="mt-4 text-canvas/85">
                <p className="sr-only">{t.footer.social}</p>
                <SocialLinks accounts={social ?? null} lang={lang} size={18} className="-ms-1.5" />
              </div>
            )}
          </div>

          {/*
            ── Menü sütunları (kasa: Footer-Menu) ──
            Panelden gelen her üst seviye öğe BİR SÜTUNDUR; başlığı sütun
            başlığı, alt öğeleri bağlantılarıdır. Kasa §3: BOŞ SÜTUN
            BASILMAZ — başlığı olup bağlantısı olmayan bir sütun ziyaretçiye
            anlamsız bir kelime gösterirdi.
          */}
          {columns.map((column) => (
            <div key={column.key}>
              <FooterHeading>{column.title}</FooterHeading>
              <ul className="mt-3 space-y-2 text-[13px] leading-6">
                {column.links.map((item) => (
                  <li key={item.key}>
                    {item.href ? (
                      <Link
                        href={item.href}
                        target={item.newTab ? "_blank" : undefined}
                        rel={item.newTab ? "noopener noreferrer" : undefined}
                        className="text-canvas/85 underline-offset-4 hover:underline"
                      >
                        {item.label}
                      </Link>
                    ) : (
                      <span aria-disabled="true" className="cursor-default text-canvas/45">
                        {item.label}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {/* ── Dil ── */}
          <div>
            <FooterHeading>{t.footer.language}</FooterHeading>
            <LanguageSwitcher locales={locales} current={lang} label={t.footer.language} className="mt-3" />
          </div>
        </div>
      </div>

      {/* ── CI satırı ── yalnızca kayıt API'den geldiyse. */}
      <div className="border-t border-canvas/15">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-6 py-5 text-[11px] tracking-[0.04em] text-canvas/70 md:flex-row md:items-center md:justify-between">
          {gi ? (
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <GoldSeal />
              <span>{gi.productName}</span>
              <Divider />
              <span>{giTypeLabel(gi.indicationType, lang)}</span>
              <Divider />
              <span className="font-mono">
                {t.footer.registrationNo} {gi.registrationNumber}
              </span>
              <Divider />
              <span className="font-mono">{formatDateOnly(gi.registrationDate, lang)}</span>
            </p>
          ) : (
            <p>{company?.displayName ?? t.brandLine}</p>
          )}

          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-canvas/55">
            <span>
              © <span className="font-mono">{new Date().getFullYear()}</span>{" "}
              {company?.displayName ?? t.brandLine} · {t.footer.rights}
            </span>

            {/*
              Kasa (Cerez-Bandi §4.4): "Kullanıcı fikrini değiştirebilmeli.
              Footer'da 'Çerez Tercihleri' bağlantısı bulunmalı." Kararı siler,
              bant yeniden çıkar. Bir kez kabul eden geri alabilir.
            */}
            <span aria-hidden="true">·</span>
            <CookiePreferencesLink label={t.footer.cookiePreferences} />
          </p>
        </div>
      </div>
    </footer>
  );
}

function FooterHeading({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-canvas/60">
      {children}
    </h3>
  );
}

function Divider() {
  return (
    <span aria-hidden="true" className="text-gold-accent">
      ·
    </span>
  );
}

/** Coğrafi işaret mührü — ince çizgi, dolgu yok. */
function GoldSeal() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="0.9" />
      <circle cx="8" cy="8" r="4.5" stroke="currentColor" strokeWidth="0.6" strokeDasharray="1 2" />
    </svg>
  );
}
