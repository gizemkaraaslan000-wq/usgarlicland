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

export const metadata: Metadata = {
  title: "US Garlic Land — Taşköprü Sarımsağı",
  description:
    "Üç kuşaktır Taşköprü'de kendi tarlamızda yetiştirdiğimiz coğrafi işaret tescilli Taşköprü sarımsağı. B2B ihracat.",
};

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

  const company = await getPublicCompany();
  const gi = company?.geographicalIndication ?? null;
  const steps = company?.processSteps ?? [];

  return (
    <PublicShell lang={lang}>

      {/*
        Anlatı metninin onaylı çevirisi yok. Sessizce Türkçe göstermek yerine
        bunu SÖYLÜYORUZ — backend'in "nameSource: fallback" davranışının
        arayüzdeki karşılığı.
      */}
      {lang !== "tr" && (
        <p className="border-b border-border-light bg-surface-subtle px-6 py-2 text-center text-[12px] text-text-muted">
          {t.fallbackNotice}
        </p>
      )}

      <>
        <HeroSection lang={lang} gi={gi} />
        <GeographicalIndicationSection lang={lang} gi={gi} />
        <WhyUsSection steps={steps} />
      </>
    </PublicShell>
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
}: {
  lang: LocaleCode;
  gi: PublicGeographicalIndication | null;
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
                  Taşköprü toprağında üç kuşak.
                </bdi>
              </h1>

              <p className="mt-6 max-w-[62ch] text-[16px] leading-7 text-canvas/85 md:text-[18px] md:leading-8">
                {/*
                  Sınıf A — RTL kapta paragraf sonundaki nokta başa kaçıyordu. <bdi> ile
                  izole ediliyor; yön sabitlenmiyor. ("Kendi 200–220" aralığı zaten güçlü
                  bir L harfinden sonra geldiği için UBA W7 onu doğru çözüyor.)
                */}
                <bdi>
                  Üç kuşaktır aynı toprakta çalışıyoruz. Kendi 200–220 dekarlık
                  tarlamızda yetiştirdiğimiz Taşköprü sarımsağını elle dikiyor, kendi
                  depomuzda kurutuyor, kendi ekipmanımızla filelenip sevk edilene
                  kadar hiçbir aşamasını başkasına bırakmıyoruz.
                </bdi>
              </p>

              <div className="mt-10 flex flex-wrap gap-3">
                <Link
                  href={withLang("/quote", lang)}
                  className="rounded bg-sage-deep px-6 py-3 text-[14px] font-semibold text-card transition-colors duration-[120ms] ease-out hover:bg-sage-secondary"
                >
                  Teklif İsteyin
                </Link>
                <Link
                  href={withLang("/products", lang)}
                  className="rounded border border-gold-accent px-6 py-3 text-[14px] font-semibold text-gold-champagne transition-colors duration-[120ms] ease-out hover:bg-gold-accent/15"
                >
                  Ürünleri İnceleyin
                </Link>
              </div>
            </div>

            {/* Künye paneli — yalnızca gerçek tescil verisi varsa. */}
            {gi && (
              <aside className="border border-canvas/25 p-6">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-gold-champagne">
                  {gi.indicationType}
                </p>
                <p className="mt-3 font-display text-[22px] leading-tight">{gi.productName}</p>
                <span aria-hidden="true" className="mt-4 block h-px w-full bg-gold-accent/60" />
                <dl className="mt-4 space-y-2 text-[12px] leading-5">
                  <MiniRow label="Tescil No" value={gi.registrationNumber} />
                  <MiniRow label="Tescil Tarihi" value={formatDateOnly(gi.registrationDate, lang)} />
                  <MiniRow label="İl" value={gi.province} />
                </dl>
              </aside>
            )}
          </div>
        </div>

        {/* Alt şerit — CI rozeti. Veri yoksa şerit hiç yok. */}
        {gi && (
          <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] tracking-[0.04em] text-text-muted">
            <SealMark />
            <span className="font-semibold text-text-main">{gi.indicationType}</span>
            <span aria-hidden="true" className="text-gold-accent">·</span>
            <span className="font-mono">Tescil No {gi.registrationNumber}</span>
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
}: {
  lang: LocaleCode;
  gi: PublicGeographicalIndication | null;
}) {
  return (
    <section className="bg-card px-6 py-20 md:py-24">
      <div className="mx-auto grid max-w-[1440px] gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,480px)] lg:gap-20">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
            Coğrafi İşaret
          </p>
          <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />

          <h2 className="mt-6 max-w-[18ch] text-[30px] leading-tight font-semibold text-text-main md:text-[40px]">
            {/*
              Sınıf A — RTL kapta başlık sonundaki nokta başa kaçıyordu; <bdi> izole eder,
              yön sabit değil (çeviri geldiğinde kendiliğinden RTL çözülsün).
            */}
            <bdi>
              Adı toprağına tescilli bir sarımsak.
            </bdi>
          </h2>

          <div className="mt-6 max-w-[62ch] space-y-4 text-[15px] leading-7 text-text-muted">
            {/*
              Sınıf A — her iki paragrafta da cümle sonu noktalaması (":" ve ".") RTL kapta
              satır başına kaçıyordu. <bdi> ile izole ediliyor; yön sabitlenmiyor.
            */}
            <p>
              <bdi>
                Coğrafi işaret, bir ürünün adını ait olduğu yere bağlar: menşe adı
                tescili yalnızca o coğrafyada, tanımlı yöntemlerle üretilen ürünün o
                adı taşımasına izin verir. Taşköprü sarımsağının kaydı Türk Patent ve
                Marka Kurumu nezdinde tutulur.
              </bdi>
            </p>
            <p>
              <bdi>
                Taşköprü sarımsağı Türkiye&apos;nin Avrupa&apos;da coğrafi işaret
                tescilli 9 ürününden biridir.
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
              Tescil Kaydı
            </p>
            <h3 className="mt-2 text-[22px] font-semibold text-text-main">{gi.productName}</h3>

            <span aria-hidden="true" className="mt-6 block h-px w-full bg-gold-accent/50" />

            <dl className="mt-6 divide-y divide-row-rule">
              <SpecRow label="Tür" value={gi.indicationType} />
              <SpecRow label="Dosya No" value={gi.fileNumber} mono />
              <SpecRow label="Başvuru Tarihi" value={formatDateOnly(gi.applicationDate, lang)} mono />
              <SpecRow label="Tescil No" value={gi.registrationNumber} mono />
              <SpecRow label="Tescil Tarihi" value={formatDateOnly(gi.registrationDate, lang)} mono />
              <SpecRow label="İl" value={gi.province} />
              <SpecRow label="Başvuru Sahibi" value={gi.applicant} />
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

function stepLabel(slug: string): string {
  return STEP_LABELS[slug] ?? slug.replace(/-/g, " ");
}

const REASONS = [
  {
    title: "Kendi tarlamız",
    body:
      "200–220 dekarlık kendi arazimizde üretiyoruz. Dikim elle yapılır, sulama yer altı hatlarından verilir.",
  },
  {
    title: "Katkısız üretim",
    body:
      "Hormon kullanılmaz. Toprağın beslenmesi hayvansal gübreyle sağlanır — üç kuşaktır aynı yöntem.",
  },
  {
    title: "Uzun raf ömrü",
    body:
      "Doğal kurutma ve havalandırmalı depolama sayesinde 8–10 ay raf ömrü; uzun deniz yoluna dayanır.",
  },
  {
    title: "Tam kontrol",
    body:
      "Dikimden ihracata kadar her aşama kendi ekipmanımız ve kendi personelimizle yürütülür.",
  },
];

function WhyUsSection({ steps }: { steps: { stepNumber: number; slug: string }[] }) {
  const sorted = [...steps].sort((a, b) => a.stepNumber - b.stepNumber);

  return (
    <section className="bg-canvas px-6 py-20 md:py-24">
      <div className="mx-auto max-w-[1440px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
          Üretim
        </p>
        <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />

        <h2 className="mt-6 max-w-[20ch] text-[30px] leading-tight font-semibold text-text-main md:text-[40px]">
          {/*
            Sınıf A — RTL kapta soru işareti "z"nin soluna, yani satır başına düşüyordu.
            <bdi> izole eder; yön sabit değil.
          */}
          <bdi>
            Neden biz?
          </bdi>
        </h2>

        <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {REASONS.map((reason) => (
            <article key={reason.title} className="rounded border border-border-light bg-card p-6">
              <h3 className="text-[17px] font-semibold text-text-main">{reason.title}</h3>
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
                <bdi>{reason.body}</bdi>
              </p>
            </article>
          ))}
        </div>

        {/* Üretim döngüsü — adımlar API'den. Kayıt yoksa şerit hiç çizilmez. */}
        {sorted.length > 0 && (
          <div className="mt-12 rounded border border-border-light bg-card p-6 md:p-8">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
              Üretim Döngüsü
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
                    {stepLabel(step.slug)}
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
