import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/public/PublicShell";
import {
  chrome,
  formatDateOnly,
  resolveLocale,
  withLang,
  type LocaleCode,
} from "@/lib/locale";
import {
  assetUrl,
  getPublicCompany,
  type PublicCertificate,
  type PublicProcessStep,
} from "@/lib/public-api";
import { getTranslations, hasUntranslated, translator } from "@/lib/translations";

/**
 * Kalite ve İhracat — /quality
 *
 * Sunucu bileşeni. Dil bu sayfanın kendi `searchParams`'ından okunur; `dir`/`lang`
 * PublicShell'de verilir (gerekçe: `(public)/layout.tsx` başındaki not).
 *
 * ⚠ DÜRÜSTLÜK SINIRI — bu sayfa kalite İDDİASI değil, kalite YÖNTEMİ anlatır:
 *  • Sertifikalar `/api/public/company` ucundan gelir ve backend yalnızca
 *    DOĞRULANMIŞ + taraması yüklenmiş kayıtları yayınlar. Liste boşsa bölümde
 *    dürüst bir satır çıkar; sertifika adı ya da numarası UYDURULMAZ.
 *  • Üretim döngüsü adımları da API'den gelir; kayıt yoksa bölüm hiç çizilmez.
 *  • Konteyner, palet, MOQ ve termin gibi lojistik değerler ürüne göre değişir;
 *    bu sayfada SAYI YAZILMAZ, ürün detayındaki lojistik tablosuna yönlendirilir.
 *  • Ülke sayısı, ihracat hacmi, müşteri referansı ve ödül İDDİA EDİLMEZ.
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
    title: tr("quality.meta.title", "Kalite ve İhracat · US Garlic Land"),
    description: tr(
      "quality.meta.description",
      "Tarladan sevkiyata üretim döngüsü, yayınlanabilir sertifika kayıtları ve ihracata hazırlık süreci.",
    ),
  };
}

/** `translator()` çıktısı: (anahtar, koddaki Türkçe) → gösterilecek metin. */
type Tr = (key: string, kodIcindekiTurkce: string) => string;

export default async function QualityPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const lang = resolveLocale(params.lang).code;
  const t = chrome(lang);

  // Firma verisi ve çeviri paketi BİRBİRİNİ BEKLEMEZ.
  const [company, bundle] = await Promise.all([
    getPublicCompany(),
    loadBundle(lang),
  ]);

  const steps = company?.processSteps ?? [];
  const certificates = company?.certificates ?? [];

  const tr = translator(bundle);

  return (
    <PublicShell lang={lang}>
      {/*
        Eksik çeviri uyarısı KOŞULLU: "dil Türkçe değilse" değil, backend'in
        bildirdiği fallbackKeys listesine bakılır. Çeviriler onaylandığında
        uyarı kendiliğinden kaybolur. (Anasayfayla aynı kalıp.)
      */}
      {hasUntranslated(bundle, QUALITY_KEYS) && (
        <p className="border-b border-border-light bg-surface-subtle px-6 py-2 text-center text-[12px] text-text-muted">
          <bdi>{t.fallbackNotice}</bdi>
        </p>
      )}

      <PageIntro tr={tr} />
      <ProcessSection steps={steps} tr={tr} />
      <CertificateSection lang={lang} certificates={certificates} tr={tr} />
      <ExportSection lang={lang} tr={tr} />
      <ClosingCta lang={lang} tr={tr} />
    </PublicShell>
  );
}

/* ═══════════════════════════ Giriş ═══════════════════════════ */

function PageIntro({ tr }: { tr: Tr }) {
  return (
    <section className="bg-canvas px-6 pt-16 pb-12 md:pt-20 md:pb-16">
      <div className="mx-auto max-w-[1440px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sage-deep">
          <bdi>{tr("quality.intro.eyebrow", "US GARLIC LAND · Kalite ve İhracat")}</bdi>
        </p>

        <h1 className="mt-5 max-w-[18ch] text-[38px] leading-[1.08] font-semibold text-text-main md:text-[52px]">
          <bdi>
            {tr("quality.intro.heading", "Kalite tarlada başlar, konteynerde biter.")}
          </bdi>
        </h1>

        <span aria-hidden="true" className="mt-8 block h-px w-16 bg-gold-accent" />

        <p className="mt-6 max-w-[62ch] text-[16px] leading-8 text-text-muted md:text-[18px]">
          <bdi>
            {tr(
              "quality.intro.body",
              "İhracat, hasattan sonra başlayan ayrı bir iş değil; dikimde verilen kararların devamı. Bu sayfada ürünün hangi aşamalardan geçtiğini, hangi kayıtları yayınlayabildiğimizi ve sevkiyata nasıl hazırlandığını anlatıyoruz.",
            )}
          </bdi>
        </p>
      </div>
    </section>
  );
}

/* ═══════════════════ 1 · Üretim döngüsü (API) ═══════════════════ */

/**
 * Üretim döngüsü etiketleri.
 *
 * Backend adımları SLUG olarak döndürür (`elle-dikim`), çünkü görünen ad çeviri
 * modülüne aittir ve sunucu Türkçe metin uydurmaz. Bilinen slug'lar burada
 * çeviri anahtarına bağlanır (`quality.step.<slug>.label`); buradaki Türkçe
 * metin çeviri paketi alınamazsa basılan son çaredir. TANINMAYAN bir slug
 * gelirse tire'ler boşluğa çevrilerek olduğu gibi gösterilir — ne sahte bir
 * başlık ne de sahte bir anahtar üretilir. (Aynı eşleme anasayfada da var;
 * kaynak, backend'in seed ettiği slug listesidir.)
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

/** Adımın ne yaptığını anlatan cümle. Yalnızca TANINAN slug'lar için yazılır. */
const STEP_NOTES: Record<string, string> = {
  "elle-dikim":
    "Dişler tek tek elle dikilir; toprağa giriş derinliği ve yönü sonraki ayların gelişimini belirler.",
  "yer-alti-sulama":
    "Su yer altı hatlarından verilir, böylece bitkinin yaprak ve kabuk yüzeyi ıslanmaz.",
  "dogal-besleme":
    "Toprağın beslenmesi hayvansal gübreyle sağlanır — üç kuşaktır uygulanan yöntem.",
  hasat: "Hasat, başın kabuk yapısı tamamlandıktan sonra yapılır.",
  depolama:
    "Kurutma doğal yolla yapılır; ürün havalandırmalı kendi depomuzda bekletilir.",
  "isleme-ve-fileleme":
    "Ayıklama, boylama ve fileleme kendi ekipmanımızla, kendi personelimizle yürütülür.",
  ihracat:
    "Sevkiyat öncesi ürün siparişin formatına göre hazırlanır ve yüklemeye alınır.",
};

function stepLabel(slug: string, tr: Tr): string {
  const label = STEP_LABELS[slug];
  // Tanınmayan slug için ÇEVİRİ ANAHTARI da uydurulmaz: ham slug okunur hâle getirilir.
  return label ? tr(`quality.step.${slug}.label`, label) : slug.replace(/-/g, " ");
}

function stepNote(slug: string, tr: Tr): string | null {
  const note = STEP_NOTES[slug];
  return note ? tr(`quality.step.${slug}.note`, note) : null;
}

/** Sayfanın çeviriye bağlı TÜM anahtarları — eksik çeviri uyarısı bunlara bakar. */
const QUALITY_KEYS = [
  "quality.intro.eyebrow",
  "quality.intro.heading",
  "quality.intro.body",
  "quality.process.eyebrow",
  "quality.process.heading",
  "quality.process.body",
  "quality.certificates.eyebrow",
  "quality.certificates.heading",
  "quality.certificates.body",
  "quality.certificates.empty",
  "quality.certificate.number.label",
  "quality.certificate.issuer.label",
  "quality.certificate.validity.label",
  "quality.certificate.view",
  "quality.export.eyebrow",
  "quality.export.heading",
  "quality.export.body1",
  "quality.export.body2",
  "quality.export.cta",
  "quality.closing.heading",
  "quality.closing.body",
  "quality.closing.quote",
  "quality.closing.contact",
  ...Object.keys(STEP_LABELS).map((slug) => `quality.step.${slug}.label`),
  ...Object.keys(STEP_NOTES).map((slug) => `quality.step.${slug}.note`),
];

function ProcessSection({ steps, tr }: { steps: PublicProcessStep[]; tr: Tr }) {
  const sorted = [...steps].sort((a, b) => a.stepNumber - b.stepNumber);

  // Adım kaydı yoksa bölüm HİÇ çizilmez — uydurma bir döngü gösterilmez.
  if (sorted.length === 0) return null;

  return (
    <section className="bg-card px-6 py-20 md:py-24">
      <div className="mx-auto max-w-[1440px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
          <bdi>{tr("quality.process.eyebrow", "Üretim Döngüsü")}</bdi>
        </p>
        <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />

        <h2 className="mt-6 max-w-[22ch] text-[26px] leading-tight font-semibold text-text-main md:text-[34px]">
          <bdi>{tr("quality.process.heading", "Ürünün geçtiği aşamalar.")}</bdi>
        </h2>

        <p className="mt-6 max-w-[62ch] text-[15px] leading-7 text-text-muted">
          <bdi>
            {tr(
              "quality.process.body",
              "Aşamaların sırası ve adları üretim kaydımızdan gelir. Hepsi kendi tarlamızda, kendi depomuzda ve kendi ekipmanımızla yürütülür.",
            )}
          </bdi>
        </p>

        <ol className="mt-12 divide-y divide-row-rule border-y border-row-rule">
          {sorted.map((step) => {
            const note = stepNote(step.slug, tr);

            return (
              <li
                key={step.slug}
                className="grid gap-2 py-6 md:grid-cols-[80px_minmax(0,260px)_minmax(0,1fr)] md:items-baseline md:gap-8"
              >
                {/*
                  Sınıf B — rakamla BAŞLAYAN koşu RTL kapta ters çözülür;
                  sıra numarası yön SABİTLENEREK izole edilir.
                */}
                <span className="font-mono text-[13px] text-gold-accent">
                  <bdi dir="ltr">{String(step.stepNumber).padStart(2, "0")}</bdi>
                </span>

                <h3 className="text-[18px] font-semibold text-text-main">
                  <bdi>{stepLabel(step.slug, tr)}</bdi>
                </h3>

                {/* Tanınmayan bir slug için açıklama UYDURULMAZ; hücre boş kalır. */}
                {note ? (
                  <p className="max-w-[62ch] text-[14px] leading-6 text-text-muted">
                    <bdi>{note}</bdi>
                  </p>
                ) : (
                  <span />
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

/* ═══════════════════ 2 · Sertifikalar (API) ═══════════════════ */

function CertificateSection({
  lang,
  certificates,
  tr,
}: {
  lang: LocaleCode;
  certificates: PublicCertificate[];
  tr: Tr;
}) {
  return (
    <section className="bg-canvas px-6 py-20 md:py-24">
      <div className="mx-auto max-w-[1440px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
          <bdi>{tr("quality.certificates.eyebrow", "Belgeler")}</bdi>
        </p>
        <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />

        <h2 className="mt-6 max-w-[24ch] text-[26px] leading-tight font-semibold text-text-main md:text-[34px]">
          <bdi>
            {tr("quality.certificates.heading", "Yalnızca taraması elimizde olan kayıtlar.")}
          </bdi>
        </h2>

        <p className="mt-6 max-w-[62ch] text-[15px] leading-7 text-text-muted">
          <bdi>
            {tr(
              "quality.certificates.body",
              "Bu bölümde sadece doğrulanmış ve taraması yüklenmiş belgeler listelenir. Bir belge burada görünmüyorsa ya kaydı tamamlanmamıştır ya da yayınlanabilir değildir; adı yazılmış ama arkasında belgesi olmayan bir satır bu listede bulunmaz.",
            )}
          </bdi>
        </p>

        {certificates.length > 0 ? (
          <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {certificates.map((certificate) => (
              <CertificateCard
                key={`${certificate.name}-${certificate.certificateNumber ?? "yok"}`}
                lang={lang}
                certificate={certificate}
                tr={tr}
              />
            ))}
          </div>
        ) : (
          /* Liste boş VEYA firma kaydı okunamadı — ikisi de aynı dürüst satır. */
          <div className="mt-12 rounded border border-dashed border-border-light bg-surface-subtle p-8">
            <p className="max-w-[62ch] text-[14px] leading-6 text-text-muted">
              <bdi>
                {tr(
                  "quality.certificates.empty",
                  "Yayınlanabilir belge kaydı şu anda görüntülenemiyor. Belgelerin güncel hâli talep üzerine, teklif yazışması sırasında paylaşılır.",
                )}
              </bdi>
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

function CertificateCard({
  lang,
  certificate,
  tr,
}: {
  lang: LocaleCode;
  certificate: PublicCertificate;
  tr: Tr;
}) {
  const validUntil = formatDateOnly(certificate.validUntil, lang);

  return (
    <article className="flex flex-col rounded border border-border-light bg-card p-6">
      <h3 className="text-[17px] font-semibold text-text-main">
        <bdi>{certificate.name}</bdi>
      </h3>

      {certificate.standard ? (
        <p className="mt-1 text-[13px] text-text-muted">
          <bdi>{certificate.standard}</bdi>
        </p>
      ) : null}

      <span aria-hidden="true" className="mt-4 block h-px w-full bg-gold-accent/50" />

      <dl className="mt-4 space-y-2 text-[13px] leading-5">
        {/* Değerler API'den gelir ve çevrilmez; yalnızca ETİKETLER çeviri anahtarına bağlıdır. */}
        <CertificateRow
          label={tr("quality.certificate.number.label", "Belge No")}
          value={certificate.certificateNumber}
          mono
        />
        <CertificateRow
          label={tr("quality.certificate.issuer.label", "Veren Kurum")}
          value={certificate.issuingBody}
        />
        <CertificateRow
          label={tr("quality.certificate.validity.label", "Geçerlilik")}
          value={validUntil}
          mono
        />
      </dl>

      {certificate.scanUrl ? (
        <a
          href={assetUrl(certificate.scanUrl)}
          target="_blank"
          rel="noreferrer noopener"
          className="mt-6 inline-flex w-fit items-center rounded border border-border-light px-4 py-2 text-[13px] font-medium text-text-main transition-colors duration-[120ms] ease-out hover:bg-surface-subtle"
        >
          <bdi>{tr("quality.certificate.view", "Belgeyi görüntüleyin")}</bdi>
        </a>
      ) : null}
    </article>
  );
}

function CertificateRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string | null;
  mono?: boolean;
}) {
  // Alan boşsa satır HİÇ çizilmez — "—" bile yazılmaz, çünkü o da bir iddiadır.
  if (!value) return null;

  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <dt className="text-[12px] uppercase tracking-[0.06em] text-text-muted">
        <bdi>{label}</bdi>
      </dt>
      {/* Sınıf B — belge numarası ve tarih rakamla başlar; yön SABİTLENİR. */}
      <dd className={`text-end text-text-main ${mono ? "font-mono" : "font-medium"}`}>
        {mono ? <bdi dir="ltr">{value}</bdi> : <bdi>{value}</bdi>}
      </dd>
    </div>
  );
}

/* ═══════════════════ 3 · İhracata hazırlık ═══════════════════ */

function ExportSection({ lang, tr }: { lang: LocaleCode; tr: Tr }) {
  return (
    <section className="bg-card px-6 py-20 md:py-24">
      <div className="mx-auto max-w-[1440px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
          <bdi>{tr("quality.export.eyebrow", "İhracat")}</bdi>
        </p>
        <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />

        <h2 className="mt-6 max-w-[24ch] text-[26px] leading-tight font-semibold text-text-main md:text-[34px]">
          <bdi>
            {tr("quality.export.heading", "Sevkiyat, siparişin formatına göre kurulur.")}
          </bdi>
        </h2>

        <div className="mt-6 grid max-w-[124ch] gap-x-16 gap-y-4 text-[15px] leading-7 text-text-muted lg:grid-cols-2">
          <p>
            <bdi>
              {tr(
                "quality.export.body1",
                "Ürün, siparişte belirlenen ambalaj formatına ve boy sınıfına göre hazırlanır; fileleme ve paletleme sevkiyattan hemen önce yapılır ki ürün depoda kendi koşullarında beklesin. Uzun deniz yolu için belirleyici olan aşama, dikimde ve kurutmada verilen kararlardır.",
              )}
            </bdi>
          </p>
          <p>
            <bdi>
              {tr(
                "quality.export.body2",
                "Koli ölçüsü, paletteki koli sayısı, konteyner çevrimi, asgari sipariş miktarı ve termin süresi ürüne göre değişir. Bu değerleri burada genel bir sayı olarak yazmıyoruz; her ürünün kendi lojistik tablosunda, kayıt tamamlandığı ölçüde yayınlanır.",
              )}
            </bdi>
          </p>
        </div>

        <Link
          href={withLang("/products", lang)}
          className="mt-10 inline-flex h-input-public items-center rounded border border-border-light px-6 text-[14px] font-medium text-text-main transition-colors duration-[120ms] ease-out hover:bg-surface-subtle"
        >
          <bdi>{tr("quality.export.cta", "Ürün lojistik tablolarına gidin")}</bdi>
        </Link>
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
              <bdi>{tr("quality.closing.heading", "Sevkiyat koşullarını konuşalım.")}</bdi>
            </h2>
            <p className="mt-3 max-w-[56ch] text-[15px] leading-7 text-text-muted">
              <bdi>
                {tr(
                  "quality.closing.body",
                  "Miktarınızı, teslim şeklinizi ve hedef limanınızı yazın; talebiniz ihracat ekibimize referans numarasıyla iletilsin.",
                )}
              </bdi>
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href={withLang("/quote", lang)}
              className="rounded bg-sage-deep px-6 py-3 text-[14px] font-semibold text-card transition-colors duration-[120ms] ease-out hover:bg-sage-secondary"
            >
              <bdi>{tr("quality.closing.quote", "Teklif İsteyin")}</bdi>
            </Link>
            <Link
              href={withLang("/contact", lang)}
              className="rounded border border-border-light px-6 py-3 text-[14px] font-semibold text-text-main transition-colors duration-[120ms] ease-out hover:bg-surface-subtle"
            >
              <bdi>{tr("quality.closing.contact", "İletişim")}</bdi>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
