import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/public/PublicShell";
import {
  chrome,
  formatDateOnly,
  resolveLocale,
  withLang,
  type ChromeStrings,
  type LocaleCode,
  giTypeLabel,
} from "@/lib/locale";
import {
  getPublicCompany,
  getPublicCounters,
  getPublicFaq,
  getPublicFeatures,
  getNewsletterAvailability,
  getPublicCertificates,
  getPublicAlbums,
  getPublicBrands,
  getPublicTestimonials,
  type PublicGeographicalIndication,
} from "@/lib/public-api";
import { CertificateGallery } from "@/components/public/CertificateGallery";
import { certificateLabels, toCertificateViews } from "@/lib/certificates";
import {
  CounterStrip,
  FaqTeaser,
  FeatureGrid,
  AlbumTeaser,
} from "@/components/public/ShowcaseSections";
import { BrandStrip, TestimonialGrid } from "@/components/public/MarketingSections";
import { NewsletterForm } from "@/components/public/NewsletterForm";
import { API_BASE_URL } from "@/lib/auth";
import {
  getTranslations,
  hasUntranslated,
  translator,
} from "@/lib/translations";

/** Tarayıcının gördüğü backend kökü; ziyaretçinin oturumu yok. */
const BROWSER_API_ORIGIN = process.env.NEXT_PUBLIC_API_BASE_URL ?? API_BASE_URL;

/**
 * Sitenin kendi kökü — doğrulama ve çıkış bağlantısı bununla kurulur.
 * Backend yayın adresini bilmez; istemci bildirir ve backend yalnızca
 * CORS listesindeki kökenleri kabul eder.
 */
const SITE_ORIGIN = process.env.SITE_URL ?? "http://localhost:3000";

/**
 * react cache(): `generateMetadata` ve sayfa gövdesi aynı istekte aynı paketi
 * ister. cache() olmadan çeviri ucu iki kez çağrılırdı (paket `no-store`, yani
 * fetch belleklemesine güvenilemez).
 */
const loadBundle = cache((lang: LocaleCode) => getTranslations(lang));

/**
 * Sekme başlığı ve arama sonucu açıklaması da ziyaretçinin GÖRDÜĞÜ metindir.
 * Sabit `metadata` yerine `generateMetadata`: site İngilizce gezilirken
 * sekmede Türkçe başlık duruyordu.
 */
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const lang = resolveLocale((await searchParams).lang).code;
  const tr = translator(await loadBundle(lang));

  return {
    title: tr("home.meta.title", "US Garlic Land — Taşköprü Sarımsağı"),
    description: tr(
      "home.meta.description",
      "Üç kuşaktır Taşköprü'de kendi tarlamızda yetiştirdiğimiz coğrafi işaret tescilli Taşköprü sarımsağı. B2B ihracat.",
    ),
  };
}

/**
 * Anasayfa — sunucu bileşeni.
 *
 * Dil bu sayfanın kendi `searchParams`'ından okunur ve `dir`/`lang` bu sayfanın
 * sarmalayıcısında verilir (gerekçe: `(public)/layout.tsx` başındaki not).
 * Arapçada tüm sayfa yön değiştirir; admin çeviri editöründeki gibi kolon bazlı
 * izolasyon gerekmez, çünkü burada iki dil yan yana durmuyor.
 *
 * ⚠ DÜRÜSTLÜK: sayfadaki her sayısal/kurumsal değer `/api/public/company`
 * ucundan gelir. Veri gelmezse o blok GİZLENİR veya "görüntülenemiyor" der;
 * yerine örnek değer konmaz. Selenyum içeriği burada BİLİNÇLİ OLARAK YOKTUR —
 * backend onu doğrulanmamış saydığı için public uçtan hiç çıkmıyor.
 */
export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const locale = resolveLocale(params.lang);
  const lang = locale.code;
  const t = chrome(lang);

  // Firma verisi ve çeviri paketi BİRBİRİNİ BEKLEMEZ.
  /*
   * Vitrin blokları (kasa: Özellikler, Sayaçlar, SSS) AYRI uçlardan gelir ve
   * birbirini beklemez. Biri yanıt vermezse `null` döner ve o bölüm hiç
   * basılmaz — sayfanın geri kalanı ayakta kalır.
   */
  const [company, bundle, features, counters, faq, newsletterAvailable, certificateList, albums, brands, testimonials] = await Promise.all([
    getPublicCompany(lang),
    loadBundle(lang),
    getPublicFeatures(lang, true),
    getPublicCounters(lang),
    getPublicFaq(lang, true),
    // Kasa E-Bulten §4.1: çift onay e-posta gerektiriyor. Gönderim
    // yapılandırılmamışsa blok hiç çizilmez.
    getNewsletterAvailability(),
    getPublicCertificates(),
    getPublicAlbums(lang, true),
    // Pazarlama blokları (kasa: Markalar, Yorumlar): uç yanıt vermezse bölüm çizilmez.
    getPublicBrands(),
    getPublicTestimonials(lang),
  ]);

  const gi = company?.geographicalIndication ?? null;
  const steps = company?.processSteps ?? [];

  /*
   * Çeviri okuyucusu. İkinci argüman koddaki Türkçe metindir: paket
   * alınamazsa (API kapalı) ekrana o basılır — sayfa hiçbir koşulda boş
   * kalmaz. Ayrıntı: lib/translations.ts
   */
  const tr = translator(bundle);

  return (
    <PublicShell lang={lang}>

      {/*
        Eksik çeviri uyarısı artık KOŞULLU.
        Önceden "dil Türkçe değilse" gösteriliyordu; çeviriler tamamlandığında
        da ekranda kalır ve YANLIŞ bilgi verirdi. Şimdi backend'in bildirdiği
        fallbackKeys listesine bakılıyor: gerçekten çevrilmemiş bir anahtar
        varsa gösterilir, hepsi çevrildiyse kendiliğinden kaybolur.
      */}
      {hasUntranslated(bundle, HOME_KEYS) && (
        <p className="border-b border-border-light bg-surface-subtle px-6 py-2 text-center text-[12px] text-text-muted">
          <bdi>{t.fallbackNotice}</bdi>
        </p>
      )}

      <>
        <HeroSection lang={lang} gi={gi} tr={tr} t={t} />
        <GeographicalIndicationSection lang={lang} gi={gi} tr={tr} />
        <FeatureGrid items={features ?? []} tr={tr} />
        <WhyUsSection steps={steps} tr={tr} />
        <CertificateStrip certificates={certificateList ?? []} lang={lang} tr={tr} />
        <BrandStrip brands={brands ?? []} tr={tr} />
        <CounterStrip items={counters ?? []} lang={lang} tr={tr} />
        <AlbumTeaser albums={albums ?? []} lang={lang} tr={tr} />
        <FaqTeaser items={faq ?? []} lang={lang} tr={tr} />
        <TestimonialGrid items={testimonials ?? []} tr={tr} />

        {/*
          Bülten bloğu — kasa E-Bulten §7 ("Ana sayfada blok"), §15 "Al"
          ("dönüşüm için doğru yer").

          E-posta gönderimi yapılandırılmamışsa blok HİÇ ÇİZİLMEZ: çift onay
          doğrulama e-postası gerektiriyor ve gitmeyecek bir e-posta için
          "adresinize doğrulama gönderdik" demek ziyaretçiye tutulamayacak
          bir söz vermek olurdu. Panel bloğun neden gizlendiğini söylüyor.
        */}
        {newsletterAvailable && <NewsletterSection lang={lang} tr={tr} />}
      </>
    </PublicShell>
  );
}

/** `translator()` çıktısı: (anahtar, koddaki Türkçe) → gösterilecek metin. */
type Tr = (key: string, kodIcindekiTurkce: string) => string;

/* ═══════════════════════════ Belge şeridi ═══════════════════════════ */

/** Kasa Belgeler §7 "Vitrin ... limite göre". Tümü /belgeler'de. */
const CERTIFICATE_STRIP_LIMIT = 5;

/**
 * Belge şeridi — kasa: Belgeler §1, §7.
 *
 * Yayında belge yoksa bölüm HİÇ ÇİZİLMEZ (§3). Şu an müşteriden taramalar
 * bekleniyor; kayıtlar panelde duruyor ama taramasız belge yayınlanmıyor.
 *
 * Yerleşim sabit (WhyUs'un altında): kasa §12 [[Modul-Sirasi]] bekliyor,
 * projede o modül henüz yok.
 */
function CertificateStrip({
  certificates,
  lang,
  tr,
}: {
  certificates: Parameters<typeof toCertificateViews>[0];
  lang: LocaleCode;
  tr: Tr;
}) {
  if (certificates.length === 0) return null;

  const views = toCertificateViews(certificates.slice(0, CERTIFICATE_STRIP_LIMIT), lang);

  return (
    <section className="bg-card px-6 py-16 md:py-20">
      <div className="mx-auto max-w-[1440px]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
              <bdi>{tr("home.certificates.eyebrow", "Belgeler")}</bdi>
            </p>
            <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />
            <h2 className="mt-5 max-w-[26ch] text-[24px] leading-tight font-semibold text-text-main md:text-[30px]">
              <bdi>{tr("home.certificates.heading", "Taramasıyla birlikte yayınlanan belgeler.")}</bdi>
            </h2>
          </div>

          <Link
            href={withLang("/belgeler", lang)}
            className="inline-flex items-center rounded border border-border-light px-5 py-2.5 text-[13px] font-semibold text-text-main transition-colors duration-[120ms] ease-out hover:bg-surface-subtle"
          >
            <bdi>{tr("quality.certificates.all", "Tüm belgeler")}</bdi>
          </Link>
        </div>

        <div className="mt-10">
          <CertificateGallery certificates={views} labels={certificateLabels(tr)} variant="strip" />
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════ 1 · HERO ═══════════════════════════ */

/**
 * Tipografik hero.
 *
 * Stok fotoğraf UYDURULMAZ (yasak), bu yüzden görsel yerine derin sage bir blok
 * ve ince altın hairline'lar kullanılıyor. Sağdaki künye paneli sahte bir resim
 * yer tutucusu değildir: içindeki her satır API'den gelen gerçek tescil verisidir
 * ve veri yoksa panel hiç çizilmez.
 */
function HeroSection({
  lang,
  gi,
  tr,
  t,
}: {
  lang: LocaleCode;
  gi: PublicGeographicalIndication | null;
  tr: Tr;
  /**
   * Arayüz kabuğu sözlüğü. Hero'daki iki buton buradan gelir, çeviri
   * tablosundan DEĞİL — gerekçe locale.ts'te: menü etiketi ve buton, kabuğun
   * kendi metnidir ve dört dilde de koda yazılıdır. Tablodan okunsaydı
   * Almanca'da (o dilde hiç çeviri yok) Türkçeye düşerdi; başlıktaki "Teklif
   * İsteyin" bağlantısı zaten kabuktan geliyor ve ikisi ayrışmamalı.
   */
  t: ChromeStrings;
}) {
  return (
    <section className="bg-canvas px-6 py-16 md:py-20">
      <div className="mx-auto max-w-[1440px]">
        {/*
          Blok zemini sage-dark; birincil buton sage-deep kalabilsin diye.
          Buton rengi zeminle aynı olsaydı (ikisi de sage-deep) buton kaybolurdu.
        */}
        <div className="relative flex min-h-[560px] flex-col justify-center rounded-lg bg-sage-dark px-6 py-16 text-canvas md:px-16 md:py-20">
          {/* İnce altın hairline'lar — altın yalnızca çizgi olarak. */}
          <span aria-hidden="true" className="absolute inset-x-6 top-6 h-px bg-gold-accent/60 md:inset-x-16" />
          <span aria-hidden="true" className="absolute inset-x-6 bottom-6 h-px bg-gold-accent/60 md:inset-x-16" />

          <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-end">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-gold-champagne">
                US GARLIC LAND
                {gi?.province ? ` · Taşköprü, ${gi.province}` : " · Taşköprü"}
              </p>

              <h1 className="mt-6 max-w-[16ch] text-[38px] leading-[1.08] font-semibold md:text-[60px]">
                {/*
                  Sınıf A — RTL kapta cümle sonundaki nokta satırın başına kaçıyordu.
                  <bdi> metni kendi yönünde izole eder; yön SABİTLENMEZ (bdi = dir="auto"),
                  böylece başlık Arapçaya çevrildiğinde aynı sarmalayıcı onu RTL çözer.
                */}
                <bdi>
                  {tr("home.hero.headline", "Taşköprü toprağında üç kuşak.")}
                </bdi>
              </h1>

              <p className="mt-6 max-w-[62ch] text-[16px] leading-7 text-canvas/85 md:text-[18px] md:leading-8">
                {/*
                  Sınıf A — RTL kapta paragraf sonundaki nokta başa kaçıyordu. <bdi> ile
                  izole ediliyor; yön sabitlenmiyor. ("Kendi 200–220" aralığı zaten güçlü
                  bir L harfinden sonra geldiği için UBA W7 onu doğru çözüyor.)
                */}
                <bdi>
                  {tr(
                    "home.hero.body",
                    "Üç kuşaktır aynı toprakta çalışıyoruz. Kendi 200–220 dekarlık tarlamızda yetiştirdiğimiz Taşköprü sarımsağını elle dikiyor, kendi depomuzda kurutuyor, kendi ekipmanımızla filelenip sevk edilene kadar hiçbir aşamasını başkasına bırakmıyoruz.",
                  )}
                </bdi>
              </p>

              <div className="mt-10 flex flex-wrap gap-3">
                <Link
                  href={withLang("/quote", lang)}
                  className="rounded bg-sage-deep px-6 py-3 text-[14px] font-semibold text-card transition-colors duration-[120ms] ease-out hover:bg-sage-secondary"
                >
                  <bdi>{t.requestQuote}</bdi>
                </Link>
                <Link
                  href={withLang("/products", lang)}
                  className="rounded border border-gold-accent px-6 py-3 text-[14px] font-semibold text-gold-champagne transition-colors duration-[120ms] ease-out hover:bg-gold-accent/15"
                >
                  <bdi>{t.viewProducts}</bdi>
                </Link>
              </div>
            </div>

            {/* Künye paneli — yalnızca gerçek tescil verisi varsa. */}
            {gi && (
              <aside className="border border-canvas/25 p-6">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-gold-champagne">
                  {giTypeLabel(gi.indicationType, lang)}
                </p>
                <p className="mt-3 font-display text-[22px] leading-tight">{gi.productName}</p>
                <span aria-hidden="true" className="mt-4 block h-px w-full bg-gold-accent/60" />
                {/*
                  ÇEVRİLEN ŞEY YALNIZCA ALAN ETİKETİDİR. Karşısındaki DEĞER
                  (tescil numarası, tarih, il) API'den geldiği gibi basılır —
                  tescil kaydı resmî bir belgedir, çevrilmez. Aynı ayrım
                  /taskopru ve ürün detay sayfasında da uygulanıyor ve
                  etiketler ORADAKİ anahtarlarla paylaşılıyor: aynı kartın iki
                  sayfada iki farklı kelimeyle yazılması, tescil verisine olan
                  güveni zedeler.
                */}
                <dl className="mt-4 space-y-2 text-[12px] leading-5">
                  <MiniRow
                    label={tr("taskopru.registration.label.registrationNumber", "Tescil No")}
                    value={gi.registrationNumber}
                  />
                  <MiniRow
                    label={tr("taskopru.registration.label.registrationDate", "Tescil Tarihi")}
                    value={formatDateOnly(gi.registrationDate, lang)}
                  />
                  <MiniRow
                    label={tr("taskopru.registration.label.province", "İl")}
                    value={gi.province}
                  />
                </dl>
              </aside>
            )}
          </div>
        </div>

        {/* Alt şerit — CI rozeti. Veri yoksa şerit hiç yok. */}
        {gi && (
          <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] tracking-[0.04em] text-text-muted">
            <SealMark />
            <span className="font-semibold text-text-main">{giTypeLabel(gi.indicationType, lang)}</span>
            <span aria-hidden="true" className="text-gold-accent">·</span>
            <span className="font-mono">
              {tr("taskopru.registration.label.registrationNumber", "Tescil No")}{" "}
              {gi.registrationNumber}
            </span>
            <span aria-hidden="true" className="text-gold-accent">·</span>
            <span className="font-mono">{formatDateOnly(gi.registrationDate, lang)}</span>
          </p>
        )}
      </div>
    </section>
  );
}

function MiniRow({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;

  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-canvas/60">{label}</dt>
      <dd className="text-end font-mono text-canvas">{value}</dd>
    </div>
  );
}

/* ═══════════════ 2 · COĞRAFİ İŞARET BİLGİSİ ═══════════════ */

function GeographicalIndicationSection({
  lang,
  gi,
  tr,
}: {
  lang: LocaleCode;
  gi: PublicGeographicalIndication | null;
  tr: Tr;
}) {
  return (
    <section className="bg-card px-6 py-20 md:py-24">
      <div className="mx-auto grid max-w-[1440px] gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,480px)] lg:gap-20">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
            <bdi>{tr("home.gi.eyebrow", "Coğrafi İşaret")}</bdi>
          </p>
          <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />

          <h2 className="mt-6 max-w-[18ch] text-[30px] leading-tight font-semibold text-text-main md:text-[40px]">
            {/*
              Sınıf A — RTL kapta başlık sonundaki nokta başa kaçıyordu; <bdi> izole eder,
              yön sabit değil (çeviri geldiğinde kendiliğinden RTL çözülsün).
            */}
            <bdi>
              {tr("home.gi.heading", "Adı toprağına tescilli bir sarımsak.")}
            </bdi>
          </h2>

          <div className="mt-6 max-w-[62ch] space-y-4 text-[15px] leading-7 text-text-muted">
            {/*
              Sınıf A — her iki paragrafta da cümle sonu noktalaması (":" ve ".") RTL kapta
              satır başına kaçıyordu. <bdi> ile izole ediliyor; yön sabitlenmiyor.
            */}
            <p>
              <bdi>
                {tr(
                  "home.gi.body1",
                  "Coğrafi işaret, bir ürünün adını ait olduğu yere bağlar: menşe adı tescili yalnızca o coğrafyada, tanımlı yöntemlerle üretilen ürünün o adı taşımasına izin verir. Taşköprü sarımsağının kaydı Türk Patent ve Marka Kurumu nezdinde tutulur.",
                )}
              </bdi>
            </p>
            <p>
              <bdi>
                {tr(
                  "home.gi.body2",
                  "Taşköprü sarımsağı Türkiye'nin Avrupa'da coğrafi işaret tescilli 9 ürününden biridir.",
                )}
              </bdi>
            </p>
          </div>
        </div>

        {gi ? (
          <div className="relative border border-gold-accent bg-card p-8">
            {/* Köşe mührü */}
            <span className="absolute end-6 top-6">
              <SealMark size={28} />
            </span>

            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-gold-accent">
              <bdi>{tr("taskopru.registration.cardTitle", "Tescil Kaydı")}</bdi>
            </p>
            <h3 className="mt-2 text-[22px] font-semibold text-text-main">{gi.productName}</h3>

            <span aria-hidden="true" className="mt-6 block h-px w-full bg-gold-accent/50" />

            {/*
              Etiketler /taskopru sayfasındaki tescil kartıyla AYNI anahtarları
              kullanır; değerler çevrilmez (bkz. yukarıdaki künye paneli notu).
            */}
            <dl className="mt-6 divide-y divide-row-rule">
              <SpecRow
                label={tr("taskopru.registration.label.type", "Tür")}
                value={giTypeLabel(gi.indicationType, lang)}
              />
              <SpecRow
                label={tr("taskopru.registration.label.fileNumber", "Dosya No")}
                value={gi.fileNumber}
                mono
              />
              <SpecRow
                label={tr("taskopru.registration.label.applicationDate", "Başvuru Tarihi")}
                value={formatDateOnly(gi.applicationDate, lang)}
                mono
              />
              <SpecRow
                label={tr("taskopru.registration.label.registrationNumber", "Tescil No")}
                value={gi.registrationNumber}
                mono
              />
              <SpecRow
                label={tr("taskopru.registration.label.registrationDate", "Tescil Tarihi")}
                value={formatDateOnly(gi.registrationDate, lang)}
                mono
              />
              <SpecRow
                label={tr("taskopru.registration.label.province", "İl")}
                value={gi.province}
              />
              <SpecRow
                label={tr("taskopru.registration.label.applicant", "Başvuru Sahibi")}
                value={gi.applicant}
              />
            </dl>
          </div>
        ) : (
          /* Kayıt okunamadıysa kart çizilmez — örnek numara gösterilmez. */
          <div className="border border-dashed border-border-light bg-surface-subtle p-8">
            <p className="text-[14px] leading-6 text-text-muted">
              Tescil kaydı şu anda görüntülenemiyor. Coğrafi işaret belgesinin
              tamamı talep üzerine paylaşılır.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

function SpecRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string | null;
  mono?: boolean;
}) {
  if (!value) return null;

  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3">
      <dt className="text-[12px] uppercase tracking-[0.06em] text-text-muted">{label}</dt>
      <dd
        className={`text-end text-[14px] text-text-main ${mono ? "font-mono" : "font-medium"}`}
      >
        {value}
      </dd>
    </div>
  );
}

/* ═══════════════════════════ 3 · NEDEN BİZ? ═══════════════════════════ */

/**
 * Üretim döngüsü etiketleri.
 *
 * Backend adımları SLUG olarak döndürür (`elle-dikim`), çünkü görünen ad çeviri
 * modülüne aittir ve sunucu Türkçe metin uydurmaz. Bilinen slug'lar burada
 * Türkçeye çevrilir; TANINMAYAN bir slug gelirse tire'ler boşluğa çevrilerek
 * olduğu gibi gösterilir — sahte bir başlık üretilmez.
 */
const STEP_LABELS: Record<string, string> = {
  "elle-dikim": "Elle Dikim",
  "yer-alti-sulama": "Yer Altı Sulama",
  "dogal-besleme": "Doğal Besleme",
  hasat: "Hasat",
  depolama: "Depolama",
  "isleme-ve-fileleme": "İşleme ve Fileleme",
  ihracat: "İhracat",
};

/**
 * Üretim döngüsü adımının görünen adı.
 *
 * Adım kaydı API'den SLUG olarak gelir ("yer-alti-sulama"); görünen ad çeviri
 * anahtarından okunur. Anahtarlar `/quality` sayfası için zaten seed edilmiş ve
 * dört dilde onaylı (`quality.step.<slug>.label`) — ANASAYFA onları
 * KULLANMIYORDU ve aşağıdaki Türkçe sözlüğü doğrudan basıyordu. Sonuç: sayfanın
 * tamamı İngilizce/Almanca/Arapça iken bu şerit Türkçe kalıyordu (ölçüldü).
 *
 * Buradaki Türkçe sözlük SİLİNMEDİ: `tr()`nin ikinci argümanı, yani çeviri
 * paketi alınamadığında basılacak son çare. Aynı desen /quality'de de var;
 * iki sayfa artık AYNI anahtarları okuyor, dolayısıyla adım adı iki yerde
 * ayrışamaz.
 */
function stepLabel(slug: string, tr: Tr): string {
  const kodIcindekiTurkce = STEP_LABELS[slug];
  return kodIcindekiTurkce
    ? tr(`quality.step.${slug}.label`, kodIcindekiTurkce)
    : slug.replace(/-/g, " ");
}

/**
 * Anasayfa anlatısı — çeviri anahtarları.
 *
 * Her satırdaki Türkçe metin İKİ İŞ yapar: (1) çeviri paketi alınamazsa
 * ekrana basılacak son çare, (2) anahtarın ne anlama geldiğinin kod içindeki
 * belgesi. Onaylı çeviri varsa panel değeri bunların yerine geçer.
 *
 * Metinler müşteri kataloğundan doğrulanmıştır; SERBESTÇE DEĞİŞTİRİLEMEZ.
 */
const REASONS = [
  {
    titleKey: "home.whyus.1.title",
    title: "Kendi tarlamız",
    bodyKey: "home.whyus.1.body",
    body:
      "200–220 dekarlık kendi arazimizde üretiyoruz. Dikim elle yapılır, sulama yer altı hatlarından verilir.",
  },
  {
    titleKey: "home.whyus.2.title",
    title: "Katkısız üretim",
    bodyKey: "home.whyus.2.body",
    body:
      "Hormon kullanılmaz. Toprağın beslenmesi hayvansal gübreyle sağlanır — üç kuşaktır aynı yöntem.",
  },
  {
    titleKey: "home.whyus.3.title",
    title: "Uzun raf ömrü",
    bodyKey: "home.whyus.3.body",
    body:
      "Doğal kurutma ve havalandırmalı depolama sayesinde 8–10 ay raf ömrü; uzun deniz yoluna dayanır.",
  },
  {
    titleKey: "home.whyus.4.title",
    title: "Tam kontrol",
    bodyKey: "home.whyus.4.body",
    body:
      "Dikimden ihracata kadar her aşama kendi ekipmanımız ve kendi personelimizle yürütülür.",
  },
];

/** Sayfanın çeviriye bağlı TÜM anahtarları — eksik çeviri uyarısı bunlara bakar. */
const HOME_KEYS = [
  "home.hero.headline",
  "home.hero.body",
  "home.gi.eyebrow",
  "home.gi.heading",
  "home.gi.body1",
  "home.gi.body2",
  "home.whyus.heading",
  ...REASONS.flatMap((r) => [r.titleKey, r.bodyKey]),
  "home.certificates.eyebrow",
  "home.certificates.heading",
];

function WhyUsSection({
  steps,
  tr,
}: {
  steps: { stepNumber: number; slug: string }[];
  tr: Tr;
}) {
  const sorted = [...steps].sort((a, b) => a.stepNumber - b.stepNumber);

  return (
    <section className="bg-canvas px-6 py-20 md:py-24">
      <div className="mx-auto max-w-[1440px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
          <bdi>{tr("home.whyus.eyebrow", "Üretim")}</bdi>
        </p>
        <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />

        <h2 className="mt-6 max-w-[20ch] text-[30px] leading-tight font-semibold text-text-main md:text-[40px]">
          {/*
            Sınıf A — RTL kapta soru işareti "z"nin soluna, yani satır başına düşüyordu.
            <bdi> izole eder; yön sabit değil.
          */}
          <bdi>{tr("home.whyus.heading", "Neden biz?")}</bdi>
        </h2>

        <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {REASONS.map((reason) => (
            <article key={reason.titleKey} className="rounded border border-border-light bg-card p-6">
              <h3 className="text-[17px] font-semibold text-text-main">
                <bdi>{tr(reason.titleKey, reason.title)}</bdi>
              </h3>
              <span aria-hidden="true" className="mt-3 block h-px w-10 bg-gold-accent" />
              {/*
                Sınıf A + B — dört REASONS gövdesi de buradan basılır, o yüzden düzeltme
                dizide değil tek yerde, basan JSX'te yapılıyor. Sınıf A: cümle sonu
                noktalaması RTL kapta başa kaçıyordu. Sınıf B: rakamla BAŞLAYAN
                "200–220 dekarlık …" koşusunda "0" ile "–" yer değiştiriyordu (koşu güçlü
                bir L harfiyle başlamadığı için UBA W7 devreye giremiyor). <bdi> = dir="auto":
                ilk güçlü harf Latin olduğundan koşu LTR çözülür, gövdeler Arapçaya
                çevrildiğinde ise aynı sarmalayıcı onları kendiliğinden RTL çözer.
              */}
              <p className="mt-4 text-[14px] leading-6 text-text-muted">
                <bdi>{tr(reason.bodyKey, reason.body)}</bdi>
              </p>
            </article>
          ))}
        </div>

        {/* Üretim döngüsü — adımlar API'den. Kayıt yoksa şerit hiç çizilmez. */}
        {sorted.length > 0 && (
          <div className="mt-12 rounded border border-border-light bg-card p-6 md:p-8">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
              {/* Aynı şeridin /quality sayfasındaki başlığıyla AYNI anahtar. */}
              <bdi>{tr("quality.process.eyebrow", "Üretim Döngüsü")}</bdi>
            </h3>

            <ol className="scroll-x mt-6 flex gap-0">
              {sorted.map((step, index) => (
                <li
                  key={step.slug}
                  className={[
                    "min-w-[150px] flex-1 px-4 py-1",
                    index > 0 ? "border-s border-row-rule" : "",
                  ].join(" ")}
                >
                  <span className="font-mono text-[12px] text-gold-accent">
                    {String(step.stepNumber).padStart(2, "0")}
                  </span>
                  <p className="mt-1 text-[14px] leading-5 font-medium text-text-main">
                    <bdi>{stepLabel(step.slug, tr)}</bdi>
                  </p>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </section>
  );
}

/* ═══════════════════════════ Ortak ═══════════════════════════ */

/** Coğrafi işaret mührü — ince çizgi, dolgu yok, illüstrasyon değil. */
function SealMark({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="7.2" stroke="currentColor" strokeWidth="0.8" />
      <circle cx="8" cy="8" r="4.6" stroke="currentColor" strokeWidth="0.6" strokeDasharray="1 2" />
      <path d="M5.6 8.2l1.7 1.7 3.1-3.4" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" />
    </svg>
  );
}

/* ═══════════════════════════ 7 · BÜLTEN ═══════════════════════════ */

/**
 * Bülten bloğu — kasa: E-Bulten §7, §15 "Al".
 *
 * Kasa §7: "Form yanında NEYE ABONE OLUNDUĞU yazmalı: 'ayda 1–2 duyuru'
 * gibi." Belirsiz bir 'haberdar olun' cümlesi, ne sıklıkta ne geleceğini
 * söylemediği için hem dönüşümü düşürür hem rızayı zayıflatır.
 */
function NewsletterSection({ lang, tr }: { lang: LocaleCode; tr: Tr }) {
  return (
    <section className="bg-canvas px-6 pb-20 md:pb-24">
      <div className="mx-auto max-w-[1440px]">
        <div className="rounded-lg bg-sage-dark px-6 py-12 text-canvas md:px-12 md:py-14">
          <div className="max-w-[62ch]">
            <h2 className="font-display text-[26px] leading-[1.2] font-semibold md:text-[32px]">
              <bdi>{tr("newsletter.heading", "İhracat duyurularımızı e-postayla alın.")}</bdi>
            </h2>

            <p className="mt-4 text-[15px] leading-7 text-canvas/80">
              <bdi>
                {tr(
                  "newsletter.body",
                  "Hasat dönemi, yeni ürün ve belge güncellemeleri için ayda 1–2 duyuru gönderiyoruz. İstediğiniz an tek tıkla çıkabilirsiniz.",
                )}
              </bdi>
            </p>

            <NewsletterForm
              apiOrigin={BROWSER_API_ORIGIN}
              siteUrl={SITE_ORIGIN}
              lang={lang}
              source="home"
              texts={{
                heading: tr("newsletter.heading", "İhracat duyurularımızı e-postayla alın."),
                body: tr("newsletter.body", ""),
                emailLabel: tr("newsletter.emailLabel", "E-posta adresiniz"),
                emailPlaceholder: tr("newsletter.emailPlaceholder", "ornek@firma.com"),
                consent: tr(
                  "newsletter.consent",
                  "US Garlic Land'in bana ihracat duyuruları göndermesini kabul ediyorum. Bu onayı istediğim zaman geri alabilirim.",
                ),
                submit: tr("newsletter.submit", "Abone ol"),
                sending: tr("newsletter.sending", "Gönderiliyor…"),
                receipt: tr(
                  "newsletter.receipt",
                  "Adresinize bir doğrulama e-postası gönderdik. Aboneliğiniz, o e-postadaki bağlantıya tıkladığınızda başlar.",
                ),
                consentRequired: tr(
                  "newsletter.consentRequired",
                  "Devam etmek için onay kutusunu işaretlemeniz gerekiyor.",
                ),
                failed: tr(
                  "newsletter.failed",
                  "Şu an kaydedemedik. Lütfen biraz sonra tekrar deneyin.",
                ),
              }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
