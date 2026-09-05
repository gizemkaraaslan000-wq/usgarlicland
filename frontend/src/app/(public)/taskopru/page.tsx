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
import { getPublicCompany, type PublicGeographicalIndication } from "@/lib/public-api";

/**
 * Taşköprü Farkı — /taskopru
 *
 * Sunucu bileşeni. Dil bu sayfanın kendi `searchParams`'ından okunur; `dir`/`lang`
 * PublicShell'de verilir (gerekçe: `(public)/layout.tsx` başındaki not).
 *
 * ⚠ DÜRÜSTLÜK SINIRI: sayfadaki her TESCİL DEĞERİ `/api/public/company` ucundan
 * gelir. Kayıt okunamazsa kart çizilmez ve bunu açıkça söyleyen bir blok çıkar;
 * örnek tescil numarası, dosya numarası veya tarih GÖSTERİLMEZ. Anlatı
 * bölümlerinde de laboratuvar değeri, kalibre ölçüsü ya da oran iddia edilmez —
 * ürüne özel ölçüler ürün detay sayfalarındaki spesifikasyon tablosundan gelir.
 *
 * ⚠ `.admin-surface` sınıfı bu ağaçta ASLA kullanılmaz: o sınıf h1–h4'ü Inter'a
 * çevirir, public sitenin başlıkları Fraunces olmalıdır.
 */

export const metadata: Metadata = {
  title: "Taşköprü Farkı · US Garlic Land",
  description:
    "Taşköprü sarımsağının coğrafi işaret tescili ve farkın kaynağı: toprak, elle dikim, doğal kurutma, tek elden üretim.",
};

export default async function TaskopruPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const lang = resolveLocale(params.lang).code;
  const t = chrome(lang);

  const company = await getPublicCompany();
  const gi = company?.geographicalIndication ?? null;

  return (
    <PublicShell lang={lang}>
      {lang !== "tr" && (
        <p className="border-b border-border-light bg-surface-subtle px-6 py-2 text-center text-[12px] text-text-muted">
          <bdi>{t.fallbackNotice}</bdi>
        </p>
      )}

      <PageIntro gi={gi} />
      <RegistrationSection lang={lang} gi={gi} />
      <SourceOfDifferenceSection />
      <WhatItMeansSection />
      <ClosingCta lang={lang} />
    </PublicShell>
  );
}

/* ═══════════════════════════ Giriş ═══════════════════════════ */

function PageIntro({ gi }: { gi: PublicGeographicalIndication | null }) {
  return (
    <section className="bg-canvas px-6 pt-16 pb-12 md:pt-20 md:pb-16">
      <div className="mx-auto max-w-[1440px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sage-deep">
          {/* İl adı UYDURULMAZ: API'den geldiyse yazılır, gelmediyse satır kısalır. */}
          <bdi>
            US GARLIC LAND · Taşköprü{gi?.province ? `, ${gi.province}` : ""}
          </bdi>
        </p>

        <h1 className="mt-5 max-w-[18ch] text-[38px] leading-[1.08] font-semibold text-text-main md:text-[52px]">
          <bdi>Adını toprağından alan sarımsak.</bdi>
        </h1>

        <span aria-hidden="true" className="mt-8 block h-px w-16 bg-gold-accent" />

        <p className="mt-6 max-w-[62ch] text-[16px] leading-8 text-text-muted md:text-[18px]">
          <bdi>
            Taşköprü sarımsağı, adı tescille korunan bir üründür: bu adı yalnızca
            tanımlı coğrafyada, tanımlı yöntemlerle üretilen ürün taşıyabilir.
            Farkın nereden geldiğini ve tescilin ne anlama geldiğini bu sayfada
            anlatıyoruz.
          </bdi>
        </p>
      </div>
    </section>
  );
}

/* ═══════════════════ 1 · Tescil kaydı (API) ═══════════════════ */

function RegistrationSection({
  lang,
  gi,
}: {
  lang: LocaleCode;
  gi: PublicGeographicalIndication | null;
}) {
  return (
    <section className="bg-card px-6 py-20 md:py-24">
      <div className="mx-auto grid max-w-[1440px] gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,480px)] lg:gap-20">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
            <bdi>Coğrafi İşaret</bdi>
          </p>
          <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />

          <h2 className="mt-6 max-w-[20ch] text-[26px] leading-tight font-semibold text-text-main md:text-[34px]">
            <bdi>Tescil, adı yere bağlar.</bdi>
          </h2>

          <div className="mt-6 max-w-[62ch] space-y-4 text-[15px] leading-7 text-text-muted">
            <p>
              <bdi>
                Coğrafi işaret bir marka değildir; bir ürünün adını ait olduğu
                yere ve o yerde uygulanan üretim yöntemine bağlar. Menşe adı
                tescili, tanımlı sınırların dışında yetişen ya da tanımlı
                yöntemin dışında üretilen bir ürünün o adı taşımasına izin
                vermez.
              </bdi>
            </p>
            <p>
              <bdi>
                Taşköprü sarımsağının kaydı Türk Patent ve Marka Kurumu nezdinde
                tutulur. Yandaki kayıt bilgileri bu tescilden gelir; hiçbir alanı
                elle yazmıyoruz.
              </bdi>
            </p>
          </div>
        </div>

        {gi ? (
          <div className="relative border border-gold-accent bg-card p-8">
            <span className="absolute end-6 top-6">
              <SealMark size={28} />
            </span>

            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-gold-accent">
              <bdi>Tescil Kaydı</bdi>
            </p>
            <h3 className="mt-2 text-[22px] font-semibold text-text-main">
              <bdi>{gi.productName}</bdi>
            </h3>

            <span aria-hidden="true" className="mt-6 block h-px w-full bg-gold-accent/50" />

            <dl className="mt-6 divide-y divide-row-rule">
              <SpecRow label="Tür" value={gi.indicationType} />
              <SpecRow label="Ürün Grubu" value={gi.productGroup} />
              <SpecRow label="Dosya No" value={gi.fileNumber} mono />
              <SpecRow
                label="Başvuru Tarihi"
                value={formatDateOnly(gi.applicationDate, lang)}
                mono
              />
              <SpecRow label="Tescil No" value={gi.registrationNumber} mono />
              <SpecRow
                label="Tescil Tarihi"
                value={formatDateOnly(gi.registrationDate, lang)}
                mono
              />
              <SpecRow label="İl" value={gi.province} />
              <SpecRow label="Başvuru Sahibi" value={gi.applicant} />
            </dl>
          </div>
        ) : (
          /* Kayıt okunamadıysa kart çizilmez — örnek numara GÖSTERİLMEZ. */
          <div className="border border-dashed border-border-light bg-surface-subtle p-8">
            <p className="text-[14px] leading-6 text-text-muted">
              <bdi>
                Tescil kaydı şu anda görüntülenemiyor. Coğrafi işaret belgesinin
                tamamı talep üzerine paylaşılır.
              </bdi>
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
      <dt className="text-[12px] uppercase tracking-[0.06em] text-text-muted">
        <bdi>{label}</bdi>
      </dt>
      {/*
        Sınıf B — tescil/dosya numarası ve tarih rakamla BAŞLAR; RTL kapta koşu
        ters çözülür ("135" → yer değiştiren haneler). Yön burada SABİTLENİR.
      */}
      <dd className={`text-end text-[14px] text-text-main ${mono ? "font-mono" : "font-medium"}`}>
        {mono ? <bdi dir="ltr">{value}</bdi> : <bdi>{value}</bdi>}
      </dd>
    </div>
  );
}

/* ═══════════════════ 2 · Farkın kaynağı ═══════════════════ */

/**
 * Dördü de doğrulanmış üretim gerçeği. Kart metinlerinde ÖLÇÜ YOK: kalibre,
 * diş sayısı, kuru madde oranı gibi değerler ürüne göre değişir ve yalnızca
 * ürün detay sayfasındaki spesifikasyon tablosundan, yani API'den yayınlanır.
 */
const DIFFERENCE = [
  {
    title: "Toprak ve iklim",
    body: "Sarımsağın burada aldığı karakterin kaynağı Taşköprü'nün toprağı ve iklimi. Tescil de tam olarak bu coğrafyayı tanımlıyor.",
  },
  {
    title: "Elle dikim",
    body: "Dişler tek tek, elle dikilir. Toprağa giriş derinliği ve yönü bitkinin sonraki aylardaki gelişimini belirlediği için bu aşama makineye bırakılmaz.",
  },
  {
    title: "Hayvansal gübre",
    body: "Toprağın beslenmesi hayvansal gübreyle sağlanır. Üç kuşaktır aynı yöntem uygulanıyor; değişen tek şey tarlaların dinlenme sırası.",
  },
  {
    title: "Doğal kurutma",
    body: "Hasat sonrası kurutma hızlandırılmadan, doğal yolla yapılır. Kabuğun bütünlüğünü ve ürünün uzun yol dayanımını belirleyen aşama budur.",
  },
];

function SourceOfDifferenceSection() {
  return (
    <section className="bg-canvas px-6 py-20 md:py-24">
      <div className="mx-auto max-w-[1440px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
          <bdi>Farkın Kaynağı</bdi>
        </p>
        <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />

        <h2 className="mt-6 max-w-[22ch] text-[26px] leading-tight font-semibold text-text-main md:text-[34px]">
          <bdi>Fark, tescilden önce tarlada oluşur.</bdi>
        </h2>

        <p className="mt-6 max-w-[62ch] text-[15px] leading-7 text-text-muted">
          <bdi>
            Tescil bir sonuçtur, sebep değil. Ürünü ayıran şey, tescil belgesinin
            arkasında duran ve her sezon aynı biçimde tekrarlanan dört
            alışkanlık.
          </bdi>
        </p>

        <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {DIFFERENCE.map((item) => (
            <article key={item.title} className="rounded border border-border-light bg-card p-6">
              <h3 className="text-[17px] font-semibold text-text-main">
                <bdi>{item.title}</bdi>
              </h3>
              <span aria-hidden="true" className="mt-3 block h-px w-10 bg-gold-accent" />
              <p className="mt-4 text-[14px] leading-6 text-text-muted">
                <bdi>{item.body}</bdi>
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════ 3 · Alıcı için anlamı ═══════════════════ */

function WhatItMeansSection() {
  return (
    <section className="bg-card px-6 py-20 md:py-24">
      <div className="mx-auto max-w-[1440px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
          <bdi>Alıcı İçin</bdi>
        </p>
        <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />

        <h2 className="mt-6 max-w-[24ch] text-[26px] leading-tight font-semibold text-text-main md:text-[34px]">
          <bdi>Tescil ne getirir, ne getirmez?</bdi>
        </h2>

        <div className="mt-6 grid max-w-[124ch] gap-x-16 gap-y-4 text-[15px] leading-7 text-text-muted lg:grid-cols-2">
          <p>
            <bdi>
              Tescil, ürünün adının ve üretim yönteminin kayıtlı olduğunu
              gösterir: alıcı, ambalajın üzerindeki adın hangi coğrafyaya ve
              hangi tanıma karşılık geldiğini üçüncü bir kaynaktan
              doğrulayabilir. Bu, isim üzerinden yapılan taklidi zorlaştırır.
            </bdi>
          </p>
          <p>
            <bdi>
              Tescil bir kalite derecesi ya da laboratuvar sonucu değildir; her
              partinin ölçüsünü de vermez. Baş çapı, diş sayısı ve net ağırlık
              gibi değerler ürüne göre değişir ve her ürünün kendi
              spesifikasyon tablosunda, doğrudan kayıttan yayınlanır.
            </bdi>
          </p>
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════ Kapanış ═══════════════════════════ */

function ClosingCta({ lang }: { lang: LocaleCode }) {
  return (
    <section className="bg-canvas px-6 pb-20 md:pb-24">
      <div className="mx-auto max-w-[1440px]">
        <div className="flex flex-col gap-6 rounded-lg border border-gold-accent bg-card p-8 md:flex-row md:items-end md:justify-between md:p-12">
          <div>
            <h2 className="max-w-[24ch] text-[24px] leading-tight font-semibold text-text-main md:text-[30px]">
              <bdi>Hangi formatta ihtiyacınız var?</bdi>
            </h2>
            <p className="mt-3 max-w-[56ch] text-[15px] leading-7 text-text-muted">
              <bdi>
                Ambalaj formatları, boy sınıfları ve ürüne özel spesifikasyonlar
                katalogda. Miktar ve hedef limanı yazarsanız teklif ekibimize
                referans numarasıyla iletilir.
              </bdi>
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href={withLang("/products", lang)}
              className="rounded bg-sage-deep px-6 py-3 text-[14px] font-semibold text-card transition-colors duration-[120ms] ease-out hover:bg-sage-secondary"
            >
              <bdi>Ürünleri İnceleyin</bdi>
            </Link>
            <Link
              href={withLang("/quote", lang)}
              className="rounded border border-border-light px-6 py-3 text-[14px] font-semibold text-text-main transition-colors duration-[120ms] ease-out hover:bg-surface-subtle"
            >
              <bdi>Teklif İsteyin</bdi>
            </Link>
          </div>
        </div>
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
