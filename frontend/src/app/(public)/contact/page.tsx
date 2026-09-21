import { PageHeaderStrip } from "@/components/public/PageHeaderStrip";
import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ContactForm } from "@/components/public/ContactForm";
import { PublicShell } from "@/components/public/PublicShell";
import { API_BASE_URL } from "@/lib/auth";
import { chrome, resolveLocale, withLang, type LocaleCode } from "@/lib/locale";
import {
  getPublicCompany,
  getPublicSocial,
  type PublicCompany,
  type PublicSocialAccount,
} from "@/lib/public-api";
import { SocialLinks } from "@/components/public/SocialLinks";
import {
  getTranslations,
  hasUntranslated,
  translator,
  type TranslationBundle,
} from "@/lib/translations";

/**
 * Tarayıcının gördüğü backend kökü — teklif formuyla AYNI değişken
 * (`NEXT_PUBLIC_API_BASE_URL`). İletişim formu istemcide doğrudan backend'e
 * POST eder; tanımlı değilse geliştirmedeki gibi sunucu tarafı adrese düşer.
 */
const BROWSER_API_ORIGIN = process.env.NEXT_PUBLIC_API_BASE_URL ?? API_BASE_URL;

/**
 * İletişim — /contact
 *
 * Sunucu bileşeni. Dil bu sayfanın kendi `searchParams`'ından okunur; `dir`/`lang`
 * PublicShell'de verilir (gerekçe: `(public)/layout.tsx` başındaki not).
 *
 * ⚠ DÜRÜSTLÜK SINIRI — İKİ AYRI KARAR:
 *
 *  1. ADRES, TELEFON, E-POSTA VE INSTAGRAM SABİT YAZILMAZ. Hepsi
 *     `/api/public/company` ucundan gelir; alan boşsa o satır GİZLENİR.
 *     Alıcı bu numarayı arayacak: uydurma bir numara, boş bir satırdan çok daha
 *     pahalıya mal olur. Aynı kural altbilgide de uygulanıyor (SiteFooter).
 *     Bu değerler ÇEVİRİ ANAHTARINA DA BAĞLANMAZ; yalnızca etiketleri çevrilir.
 *
 *  2. İLETİŞİM FORMU CANLI (Mesajlar modülü). Önceden "yazacak uç yok" diye
 *     devre dışı önizleme olarak duruyordu; `POST /api/contactmessages` ile
 *     birlikte gerçek forma döndü. Gönderim ContactForm istemci bileşeninde:
 *     hız sınırı, tuzak alan ve alan bazlı hata gösterimi orada anlatılıyor.
 *     "Mesajınız alındı" yalnızca sunucu 200 döndüğünde yazılır.
 *
 * ⚠ ÇEVİRİ: sayfadaki her sabit metin `tr("anahtar", "koddaki Türkçe")` ile
 * basılır. İkinci argüman koddaki Türkçe metnin BİREBİR kendisidir: çeviri
 * paketi alınamazsa (API kapalı) ekrana o düşer, sayfa asla boş kalmaz.
 * Anahtarların EN/AR karşılıkları backend seed'inde (TranslationSeedQualityContact)
 * durur ve bir insan onaylayana kadar public pakete girmez.
 *
 * ⚠ `.admin-surface` sınıfı bu ağaçta ASLA kullanılmaz: o sınıf h1–h4'ü Inter'a
 * çevirir, public sitenin başlıkları Fraunces olmalıdır.
 */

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
    title: tr("contact.meta.title", "İletişim · US Garlic Land"),
    description: tr(
      "contact.meta.description",
      "US Garlic Land iletişim bilgileri ve teklif talebi için doğrudan bağlantı.",
    ),
  };
}

/** `translator()` çıktısı: (anahtar, koddaki Türkçe) → gösterilecek metin. */
type Tr = (key: string, kodIcindekiTurkce: string) => string;

/** Sayfanın çeviriye bağlı TÜM anahtarları — eksik çeviri uyarısı bunlara bakar. */
const CONTACT_KEYS = [
  "contact.intro.eyebrow",
  "contact.intro.heading",
  "contact.intro.body",
  "contact.details.eyebrow",
  "contact.details.address.label",
  "contact.details.quoteCta",
  "contact.form.eyebrow",
  "contact.form.title",
  "contact.form.intro",
  "contact.form.name",
  "contact.form.company",
  "contact.form.email",
  "contact.form.phone",
  "contact.form.optional",
  "contact.form.subject",
  "contact.form.subject.wholesaleExport",
  "contact.form.subject.specsAndReports",
  "contact.form.subject.facilityVisitSample",
  "contact.form.subject.other",
  "contact.form.message",
  "contact.form.consent",
  "contact.form.submit",
  "contact.form.sending",
  "contact.form.success.heading",
  "contact.form.success.body",
  "contact.form.success.again",
  "contact.form.error.summary",
  "contact.form.error.ratelimit",
  "contact.form.error.network",
  "contact.form.error.http",
  "contact.form.error.name",
  "contact.form.error.email",
  "contact.form.error.message",
  "contact.form.error.consent",
  "contact.closing.heading",
  "contact.closing.body",
  "contact.closing.products",
  "contact.closing.quality",
];

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const lang = resolveLocale(params.lang).code;
  const t = chrome(lang);

  // Firma verisi ve çeviri paketi BİRBİRİNİ BEKLEMEZ.
  const [company, bundle, social] = await Promise.all([
    getPublicCompany(lang),
    loadBundle(lang),
    // PublicShell de çekiyor; iki ayrı bileşen, uç önbellekli (kasa §10).
    getPublicSocial(),
  ]);

  const tr = translator(bundle);

  return (
    <PublicShell lang={lang}>
      {/*
        Eksik çeviri uyarısı KOŞULLU: "dil Türkçe değilse" değil, backend'in
        bildirdiği fallbackKeys listesine bakılır. Çeviriler onaylandığında
        uyarı kendiliğinden kaybolur. (Anasayfayla aynı kalıp.)
      */}
      {hasUntranslated(bundle, CONTACT_KEYS) && (
        <p className="border-b border-border-light bg-surface-subtle px-6 py-2 text-center text-[12px] text-text-muted">
          <bdi>{t.fallbackNotice}</bdi>
        </p>
      )}

      <PageIntro tr={tr} />
      <DetailsSection lang={lang} company={company} social={social} tr={tr} />
      <FormSection lang={lang} bundle={bundle} tr={tr} />
      <ClosingCta lang={lang} tr={tr} />
    </PublicShell>
  );
}

/* ═══════════════════════════ Giriş ═══════════════════════════ */

function PageIntro({ tr }: { tr: Tr }) {
  return (
    <PageHeaderStrip pageKey="contact" className="bg-canvas px-6 pt-16 pb-12 md:pt-20 md:pb-16">
      <div className="mx-auto max-w-[1440px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sage-deep">
          <bdi>{tr("contact.intro.eyebrow", "US GARLIC LAND · İletişim")}</bdi>
        </p>

        <h1 className="mt-5 max-w-[18ch] text-[38px] leading-[1.08] font-semibold text-text-main md:text-[52px]">
          <bdi>{tr("contact.intro.heading", "Bize doğrudan ulaşın.")}</bdi>
        </h1>

        <span aria-hidden="true" className="mt-8 block h-px w-16 bg-gold-accent" />

        <p className="mt-6 max-w-[62ch] text-[16px] leading-8 text-text-muted md:text-[18px]">
          <bdi>
            {tr(
              "contact.intro.body",
              "Ürün, numune ve sevkiyat sorularınız için aşağıdaki kanallardan bize ulaşabilirsiniz. Miktar ve hedef liman içeren talepler için teklif formu daha hızlı sonuç verir: talebiniz referans numarasıyla kayda geçer.",
            )}
          </bdi>
        </p>
      </div>
    </PageHeaderStrip>
  );
}

/* ═══════════════════ 1 · İletişim bilgileri (API) ═══════════════════ */

function DetailsSection({
  lang,
  company,
  social,
  tr,
}: {
  lang: LocaleCode;
  company: PublicCompany | null;
  social: PublicSocialAccount[] | null;
  tr: Tr;
}) {
  const t = chrome(lang);

  const addressParts = [company?.addressLine, company?.district, company?.city].filter(
    (part): part is string => Boolean(part && part.trim()),
  );

  const phones = [company?.phone1, company?.phone2].filter(
    (phone): phone is string => Boolean(phone && phone.trim()),
  );

  const email = company?.email?.trim() || null;
  const hasSocial = (social?.length ?? 0) > 0;

  const hasAnything =
    addressParts.length > 0 || phones.length > 0 || Boolean(email) || hasSocial;

  /*
   * Harita: GÖMME YOK, bağlantı var (kasa Site-Ayarlari §2.3: koordinat sakla,
   * gösterimi uygulama üretsin). Üçüncü taraf harita çerçevesi ziyaretçinin
   * IP'sini rıza almadan harita sağlayıcısına gönderir ve çerez bandının
   * arkasına girmek zorunda kalırdı; bağlantı yalnızca tıklayana açılır.
   */
  const hasGeo = company?.latitude != null && company?.longitude != null;
  const mapUrl = hasGeo
    ? `https://www.openstreetmap.org/?mlat=${company!.latitude}&mlon=${company!.longitude}#map=15/${company!.latitude}/${company!.longitude}`
    : null;

  return (
    <section className="bg-card px-6 py-20 md:py-24">
      {company && <LocalBusinessJsonLd company={company} />}
      <div className="mx-auto max-w-[1440px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
          <bdi>{tr("contact.details.eyebrow", "Bilgiler")}</bdi>
        </p>
        <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />

        <h2 className="mt-6 max-w-[22ch] text-[26px] leading-tight font-semibold text-text-main md:text-[34px]">
          <bdi>{company?.displayName ?? t.brandLine}</bdi>
        </h2>

        {hasAnything ? (
          <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {addressParts.length > 0 && (
              <DetailCard label={tr("contact.details.address.label", "Adres")}>
                <address className="text-[15px] leading-7 not-italic text-text-main">
                  {addressParts.map((part) => (
                    <span key={part} className="block">
                      <bdi>{part}</bdi>
                    </span>
                  ))}
                </address>
                {mapUrl && (
                  <a
                    href={mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-block text-[13px] text-sage-deep underline underline-offset-4"
                  >
                    <bdi>{tr("contact.details.mapLink", "Haritada aç")}</bdi>
                  </a>
                )}
              </DetailCard>
            )}

            {phones.length > 0 && (
              <DetailCard label={t.footer.phone}>
                <ul className="space-y-2 text-[15px] leading-7">
                  {phones.map((phone) => (
                    <li key={phone}>
                      {/*
                        Sınıf B — telefon numarası rakamla BAŞLAR; RTL kapta koşu
                        ters çözülür ve numara yanlış okunur. Yön SABİTLENİR.
                      */}
                      <a
                        href={`tel:${phone.replace(/[^\d+]/g, "")}`}
                        className="font-mono text-text-main underline-offset-4 hover:underline"
                      >
                        <bdi dir="ltr">{phone}</bdi>
                      </a>
                    </li>
                  ))}
                </ul>
              </DetailCard>
            )}

            {email && (
              <DetailCard label={t.footer.email}>
                <a
                  href={`mailto:${email}`}
                  className="text-[15px] leading-7 text-text-main underline-offset-4 hover:underline"
                >
                  <bdi dir="ltr">{email}</bdi>
                </a>
              </DetailCard>
            )}

            {/* Kasa Sosyal-Medya §7 "İletişim sayfası" — başlık ve altbilgiyle AYNI liste. */}
            {hasSocial && (
              <DetailCard label={t.footer.social}>
                <SocialLinks accounts={social} lang={lang} size={22} className="-ms-1.5 text-text-main" />
              </DetailCard>
            )}
          </div>
        ) : (
          /*
            Firma kaydı okunamadı. Örnek adres/telefon KONMAZ; alıcıya durum
            söylenir ve çalışan tek kanal (teklif formu) gösterilir.
          */
          <div className="mt-12 rounded border border-dashed border-border-light bg-surface-subtle p-8">
            <p className="max-w-[62ch] text-[15px] leading-7 text-text-muted">
              <bdi>{t.footer.contactUnavailable}</bdi>
            </p>
            <Link
              href={withLang("/quote", lang)}
              className="mt-6 inline-flex h-input-public items-center rounded border border-border-light bg-card px-6 text-[14px] font-medium text-text-main transition-colors duration-[120ms] ease-out hover:bg-surface-subtle"
            >
              <bdi>{tr("contact.details.quoteCta", "Teklif formuna gidin")}</bdi>
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}

/**
 * Yerel işletme yapılandırılmış verisi — kasa Mesajlar §9: "İletişim sayfası
 * indekslenmeli; adres, telefon, çalışma saatleri buraya konur."
 *
 * YALNIZCA GERÇEK ALANLAR: panelde boş olan alan yazılmaz; çalışma saati
 * verisi olmadığı için `openingHours` yok (uydurma beyan yapılandırılmış
 * veride en kötü yerdir). `<` kaçışlanır: panelden gelen bir değer
 * `</script>` içerse bile betik bloğundan çıkamaz.
 */
function LocalBusinessJsonLd({ company }: { company: PublicCompany }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: company.displayName,
    ...(company.email ? { email: company.email } : {}),
    ...(company.phone1 ? { telephone: company.phone1 } : {}),
    ...(company.addressLine || company.city
      ? {
          address: {
            "@type": "PostalAddress",
            ...(company.addressLine ? { streetAddress: company.addressLine } : {}),
            ...(company.district ? { addressLocality: company.district } : {}),
            ...(company.city ? { addressRegion: company.city } : {}),
            addressCountry: "TR",
          },
        }
      : {}),
    ...(company.latitude != null && company.longitude != null
      ? { geo: { "@type": "GeoCoordinates", latitude: company.latitude, longitude: company.longitude } }
      : {}),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

function DetailCard({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded border border-border-light bg-card p-6">
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
        <bdi>{label}</bdi>
      </h3>
      <span aria-hidden="true" className="mt-3 block h-px w-10 bg-gold-accent" />
      <div className="mt-4">{children}</div>
    </div>
  );
}

/* ═══════════════════ 2 · Mesaj formu ═══════════════════ */

/**
 * Form artık CANLI: `POST /api/contactmessages` (anonim, hız sınırlı, tuzak
 * alanlı). Eski "devre dışı önizleme" ve "Neden gönderemiyorsunuz?" blokları
 * kaldırıldı — sebepleri ortadan kalktı. Gönderim mantığı ContactForm'da
 * (istemci bileşeni); bu sunucu bileşeni yalnızca başlık ve çerçeveyi verir.
 */
function FormSection({
  lang,
  bundle,
  tr,
}: {
  lang: LocaleCode;
  bundle: TranslationBundle | null;
  tr: Tr;
}) {
  return (
    <section className="bg-canvas px-6 py-20 md:py-24">
      <div className="mx-auto max-w-[900px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
          <bdi>{tr("contact.form.eyebrow", "Mesaj")}</bdi>
        </p>
        <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />

        <h2 className="mt-6 max-w-[24ch] text-[26px] leading-tight font-semibold text-text-main md:text-[34px]">
          <bdi>{tr("contact.form.title", "Bize yazın.")}</bdi>
        </h2>

        <p className="mt-4 max-w-[62ch] text-[15px] leading-7 text-text-muted">
          <bdi>
            {tr(
              "contact.form.intro",
              "Ürünler, belgeler veya tesis ziyareti hakkında sorularınız için formu doldurun; mesajınız doğrudan ihracat ekibine ulaşır.",
            )}
          </bdi>
        </p>

        <ContactForm apiOrigin={BROWSER_API_ORIGIN} lang={lang} bundle={bundle} />
      </div>
    </section>
  );
}

/* ═══════════════════════════ Kapanış ═══════════════════════════ */

function ClosingCta({ lang, tr }: { lang: LocaleCode; tr: Tr }) {
  return (
    <section className="bg-canvas px-6 pb-20 md:pb-24">
      <div className="mx-auto max-w-[1440px]">
        <div className="flex flex-col gap-6 rounded-lg border border-gold-accent bg-card p-8 md:flex-row md:items-end md:justify-between md:p-12">
          <div>
            <h2 className="max-w-[24ch] text-[24px] leading-tight font-semibold text-text-main md:text-[30px]">
              <bdi>{tr("contact.closing.heading", "Önce ürünü mü görmek istersiniz?")}</bdi>
            </h2>
            <p className="mt-3 max-w-[56ch] text-[15px] leading-7 text-text-muted">
              <bdi>
                {tr(
                  "contact.closing.body",
                  "Ambalaj formatları ve boy sınıfları katalogda; üretim yöntemimiz ve yayınlanabilir belgeler Kalite ve İhracat sayfasında.",
                )}
              </bdi>
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href={withLang("/products", lang)}
              className="rounded bg-sage-deep px-6 py-3 text-[14px] font-semibold text-card transition-colors duration-[120ms] ease-out hover:bg-sage-secondary"
            >
              <bdi>{tr("contact.closing.products", "Ürünleri İnceleyin")}</bdi>
            </Link>
            <Link
              href={withLang("/quality", lang)}
              className="rounded border border-border-light px-6 py-3 text-[14px] font-semibold text-text-main transition-colors duration-[120ms] ease-out hover:bg-surface-subtle"
            >
              <bdi>{tr("contact.closing.quality", "Kalite ve İhracat")}</bdi>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
