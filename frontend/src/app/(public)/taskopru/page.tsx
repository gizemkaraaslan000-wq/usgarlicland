import { PageHeaderStrip } from "@/components/public/PageHeaderStrip";
import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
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
import { getPublicCompany, type PublicGeographicalIndication } from "@/lib/public-api";
import {
  getTranslations,
  hasUntranslated,
  translator,
} from "@/lib/translations";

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
 *
 * ── ÇEVİRİ ───────────────────────────────────────────────────────────────
 * Sabit metinler `tr(anahtar, koddaki Türkçe)` ile basılır; ikinci argüman
 * ZORUNLUDUR ve paket alınamadığında (API kapalı) ekrana o düşer. Karşılıklar
 * backend'de `TranslationSeedAbout.cs` içinde seed edilir.
 *
 * ⚠ Tescil kartında ÇEVRİLEN ŞEY YALNIZCA ALAN ETİKETİDİR ("Tescil No",
 * "Başvuru Sahibi" …). Etiketin karşısındaki DEĞER API'den geldiği gibi basılır:
 * numara, tarih, il ve başvuru sahibi çeviri katmanından GEÇMEZ, geçseydi bir
 * tescil kaydını elle yeniden yazmış olurduk.
 *
 * Menü etiketleri ve ortak butonlar (Teklif İsteyin / Ürünleri İnceleyin) burada
 * değil, arayüz kabuğunun sözlüğündedir (`lib/locale.ts → chrome()`) ve `t` ile
 * okunur — dört dilde tek kaynaktan yönetilirler.
 */

/**
 * react cache(): `generateMetadata` ve sayfa gövdesi aynı istekte aynı paketi
 * ister. cache() olmadan çeviri ucu iki kez çağrılırdı (paket `no-store`, yani
 * fetch belleklemesine güvenilemez).
 */
const loadBundle = cache((lang: LocaleCode) => getTranslations(lang));

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const lang = resolveLocale((await searchParams).lang).code;
  const tr = translator(await loadBundle(lang));

  return {
    title: tr("taskopru.meta.title", "Taşköprü Farkı · US Garlic Land"),
    description: tr(
      "taskopru.meta.description",
      "Taşköprü sarımsağının coğrafi işaret tescili ve farkın kaynağı: toprak, elle dikim, doğal kurutma, tek elden üretim.",
    ),
  };
}

export default async function TaskopruPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const lang = resolveLocale(params.lang).code;
  const t = chrome(lang);

  // Firma verisi ve çeviri paketi BİRBİRİNİ BEKLEMEZ.
  const [company, bundle] = await Promise.all([
    getPublicCompany(lang),
    loadBundle(lang),
  ]);

  const gi = company?.geographicalIndication ?? null;
  const tr = translator(bundle);

  return (
    <PublicShell lang={lang}>
      {/*
        Eksik çeviri uyarısı KOŞULLU: önceden "dil Türkçe değilse" gösteriliyordu
        ve çeviriler onaylandıktan sonra da ekranda kalıp YANLIŞ bilgi veriyordu.
        Şimdi backend'in bildirdiği fallbackKeys listesine bakılıyor.
      */}
      {hasUntranslated(bundle, TASKOPRU_KEYS) && (
        <p className="border-b border-border-light bg-surface-subtle px-6 py-2 text-center text-[12px] text-text-muted">
          <bdi>{t.fallbackNotice}</bdi>
        </p>
      )}

      <PageIntro gi={gi} tr={tr} />
      <RegistrationSection lang={lang} gi={gi} tr={tr} />
      <SourceOfDifferenceSection tr={tr} />
      <WhatItMeansSection tr={tr} />
      <ClosingCta lang={lang} t={t} tr={tr} />
    </PublicShell>
  );
}

/** `translator()` çıktısı: (anahtar, koddaki Türkçe) → gösterilecek metin. */
type Tr = (key: string, kodIcindekiTurkce: string) => string;

/* ═══════════════════════════ Giriş ═══════════════════════════ */

function PageIntro({
  gi,
  tr,
}: {
  gi: PublicGeographicalIndication | null;
  tr: Tr;
}) {
  return (
    <PageHeaderStrip pageKey="taskopru" className="bg-canvas px-6 pt-16 pb-12 md:pt-20 md:pb-16">
      <div className="mx-auto max-w-[1440px]">
        {/*
          Marka adı ve yer adı çevrilmez (sözlükte korunan terimler), bu yüzden
          bu satır çeviri katmanından geçmez. İl adı UYDURULMAZ: API'den
          geldiyse yazılır, gelmediyse satır kısalır.
        */}
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sage-deep">
          <bdi>
            US GARLIC LAND · Taşköprü{gi?.province ? `, ${gi.province}` : ""}
          </bdi>
        </p>

        <h1 className="mt-5 max-w-[18ch] text-[38px] leading-[1.08] font-semibold text-text-main md:text-[52px]">
          <bdi>
            {tr("taskopru.intro.headline", "Adını toprağından alan sarımsak.")}
          </bdi>
        </h1>

        <span aria-hidden="true" className="mt-8 block h-px w-16 bg-gold-accent" />

        <p className="mt-6 max-w-[62ch] text-[16px] leading-8 text-text-muted md:text-[18px]">
          <bdi>
            {tr(
              "taskopru.intro.body",
              "Taşköprü sarımsağı, adı tescille korunan bir üründür: bu adı yalnızca tanımlı coğrafyada, tanımlı yöntemlerle üretilen ürün taşıyabilir. Farkın nereden geldiğini ve tescilin ne anlama geldiğini bu sayfada anlatıyoruz.",
            )}
          </bdi>
        </p>
      </div>
    </PageHeaderStrip>
  );
}

/* ═══════════════════ 1 · Tescil kaydı (API) ═══════════════════ */

function RegistrationSection({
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
            <bdi>{tr("taskopru.registration.eyebrow", "Coğrafi İşaret")}</bdi>
          </p>
          <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />

          <h2 className="mt-6 max-w-[20ch] text-[26px] leading-tight font-semibold text-text-main md:text-[34px]">
            <bdi>
              {tr("taskopru.registration.heading", "Tescil, adı yere bağlar.")}
            </bdi>
          </h2>

          <div className="mt-6 max-w-[62ch] space-y-4 text-[15px] leading-7 text-text-muted">
            <p>
              <bdi>
                {tr(
                  "taskopru.registration.body1",
                  "Coğrafi işaret bir marka değildir; bir ürünün adını ait olduğu yere ve o yerde uygulanan üretim yöntemine bağlar. Menşe adı tescili, tanımlı sınırların dışında yetişen ya da tanımlı yöntemin dışında üretilen bir ürünün o adı taşımasına izin vermez.",
                )}
              </bdi>
            </p>
            <p>
              <bdi>
                {tr(
                  "taskopru.registration.body2",
                  "Taşköprü sarımsağının kaydı Türk Patent ve Marka Kurumu nezdinde tutulur. Yandaki kayıt bilgileri bu tescilden gelir; hiçbir alanı elle yazmıyoruz.",
                )}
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
              <bdi>{tr("taskopru.registration.cardTitle", "Tescil Kaydı")}</bdi>
            </p>
            {/* Ürün adı ÇEVRİLMEZ: kendi çeviri yolundan, API'den gelir. */}
            <h3 className="mt-2 text-[22px] font-semibold text-text-main">
              <bdi>{gi.productName}</bdi>
            </h3>

            <span aria-hidden="true" className="mt-6 block h-px w-full bg-gold-accent/50" />

            {/*
              ÇEVRİLEN yalnızca sol sütundaki ETİKETTİR; sağdaki DEĞER tescil
              kaydından geldiği gibi basılır.
            */}
            <dl className="mt-6 divide-y divide-row-rule">
              <SpecRow
                label={tr("taskopru.registration.label.type", "Tür")}
                value={giTypeLabel(gi.indicationType, lang)}
              />
              <SpecRow
                label={tr("taskopru.registration.label.productGroup", "Ürün Grubu")}
                value={gi.productGroup}
              />
              <SpecRow
                label={tr("taskopru.registration.label.fileNumber", "Dosya No")}
                value={gi.fileNumber}
                mono
              />
              <SpecRow
                label={tr(
                  "taskopru.registration.label.applicationDate",
                  "Başvuru Tarihi",
                )}
                value={formatDateOnly(gi.applicationDate, lang)}
                mono
              />
              <SpecRow
                label={tr(
                  "taskopru.registration.label.registrationNumber",
                  "Tescil No",
                )}
                value={gi.registrationNumber}
                mono
              />
              <SpecRow
                label={tr(
                  "taskopru.registration.label.registrationDate",
                  "Tescil Tarihi",
                )}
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
          /* Kayıt okunamadıysa kart çizilmez — örnek numara GÖSTERİLMEZ. */
          <div className="border border-dashed border-border-light bg-surface-subtle p-8">
            <p className="text-[14px] leading-6 text-text-muted">
              <bdi>
                {tr(
                  "taskopru.registration.unavailable",
                  "Tescil kaydı şu anda görüntülenemiyor. Coğrafi işaret belgesinin tamamı talep üzerine paylaşılır.",
                )}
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
 *
 * `title`/`body` alanları hem çeviri paketi alınamadığında basılacak son çare
 * hem de anahtarın kod içindeki belgesidir; SERBESTÇE DEĞİŞTİRİLEMEZ.
 */
const DIFFERENCE = [
  {
    titleKey: "taskopru.difference.1.title",
    title: "Toprak ve iklim",
    bodyKey: "taskopru.difference.1.body",
    body: "Sarımsağın burada aldığı karakterin kaynağı Taşköprü'nün toprağı ve iklimi. Tescil de tam olarak bu coğrafyayı tanımlıyor.",
  },
  {
    titleKey: "taskopru.difference.2.title",
    title: "Elle dikim",
    bodyKey: "taskopru.difference.2.body",
    body: "Dişler tek tek, elle dikilir. Toprağa giriş derinliği ve yönü bitkinin sonraki aylardaki gelişimini belirlediği için bu aşama makineye bırakılmaz.",
  },
  {
    titleKey: "taskopru.difference.3.title",
    title: "Hayvansal gübre",
    bodyKey: "taskopru.difference.3.body",
    body: "Toprağın beslenmesi hayvansal gübreyle sağlanır. Üç kuşaktır aynı yöntem uygulanıyor; değişen tek şey tarlaların dinlenme sırası.",
  },
  {
    titleKey: "taskopru.difference.4.title",
    title: "Doğal kurutma",
    bodyKey: "taskopru.difference.4.body",
    body: "Hasat sonrası kurutma hızlandırılmadan, doğal yolla yapılır. Kabuğun bütünlüğünü ve ürünün uzun yol dayanımını belirleyen aşama budur.",
  },
];

/**
 * Sayfanın çeviriye bağlı TÜM anahtarları — eksik çeviri uyarısı bunlara bakar.
 * Tescil kartının ALAN ETİKETLERİ de listededir: onlar da ziyaretçinin gördüğü
 * metindir ve çevrilmemişlerse sayfa bunu söylemelidir.
 */
const TASKOPRU_KEYS = [
  "taskopru.intro.headline",
  "taskopru.intro.body",
  "taskopru.registration.eyebrow",
  "taskopru.registration.heading",
  "taskopru.registration.body1",
  "taskopru.registration.body2",
  "taskopru.registration.cardTitle",
  "taskopru.registration.label.type",
  "taskopru.registration.label.productGroup",
  "taskopru.registration.label.fileNumber",
  "taskopru.registration.label.applicationDate",
  "taskopru.registration.label.registrationNumber",
  "taskopru.registration.label.registrationDate",
  "taskopru.registration.label.province",
  "taskopru.registration.label.applicant",
  "taskopru.difference.eyebrow",
  "taskopru.difference.heading",
  "taskopru.difference.body",
  ...DIFFERENCE.flatMap((item) => [item.titleKey, item.bodyKey]),
  "taskopru.meaning.eyebrow",
  "taskopru.meaning.heading",
  "taskopru.meaning.body1",
  "taskopru.meaning.body2",
  "taskopru.cta.heading",
  "taskopru.cta.body",
];

function SourceOfDifferenceSection({ tr }: { tr: Tr }) {
  return (
    <section className="bg-canvas px-6 py-20 md:py-24">
      <div className="mx-auto max-w-[1440px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
          <bdi>{tr("taskopru.difference.eyebrow", "Farkın Kaynağı")}</bdi>
        </p>
        <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />

        <h2 className="mt-6 max-w-[22ch] text-[26px] leading-tight font-semibold text-text-main md:text-[34px]">
          <bdi>
            {tr(
              "taskopru.difference.heading",
              "Fark, tescilden önce tarlada oluşur.",
            )}
          </bdi>
        </h2>

        <p className="mt-6 max-w-[62ch] text-[15px] leading-7 text-text-muted">
          <bdi>
            {tr(
              "taskopru.difference.body",
              "Tescil bir sonuçtur, sebep değil. Ürünü ayıran şey, tescil belgesinin arkasında duran ve her sezon aynı biçimde tekrarlanan dört alışkanlık.",
            )}
          </bdi>
        </p>

        <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {DIFFERENCE.map((item) => (
            <article
              key={item.titleKey}
              className="rounded border border-border-light bg-card p-6"
            >
              <h3 className="text-[17px] font-semibold text-text-main">
                <bdi>{tr(item.titleKey, item.title)}</bdi>
              </h3>
              <span aria-hidden="true" className="mt-3 block h-px w-10 bg-gold-accent" />
              <p className="mt-4 text-[14px] leading-6 text-text-muted">
                <bdi>{tr(item.bodyKey, item.body)}</bdi>
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════ 3 · Alıcı için anlamı ═══════════════════ */

function WhatItMeansSection({ tr }: { tr: Tr }) {
  return (
    <section className="bg-card px-6 py-20 md:py-24">
      <div className="mx-auto max-w-[1440px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
          <bdi>{tr("taskopru.meaning.eyebrow", "Alıcı İçin")}</bdi>
        </p>
        <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />

        <h2 className="mt-6 max-w-[24ch] text-[26px] leading-tight font-semibold text-text-main md:text-[34px]">
          <bdi>
            {tr("taskopru.meaning.heading", "Tescil ne getirir, ne getirmez?")}
          </bdi>
        </h2>

        <div className="mt-6 grid max-w-[124ch] gap-x-16 gap-y-4 text-[15px] leading-7 text-text-muted lg:grid-cols-2">
          <p>
            <bdi>
              {tr(
                "taskopru.meaning.body1",
                "Tescil, ürünün adının ve üretim yönteminin kayıtlı olduğunu gösterir: alıcı, ambalajın üzerindeki adın hangi coğrafyaya ve hangi tanıma karşılık geldiğini üçüncü bir kaynaktan doğrulayabilir. Bu, isim üzerinden yapılan taklidi zorlaştırır.",
              )}
            </bdi>
          </p>
          <p>
            <bdi>
              {tr(
                "taskopru.meaning.body2",
                "Tescil bir kalite derecesi ya da laboratuvar sonucu değildir; her partinin ölçüsünü de vermez. Baş çapı, diş sayısı ve net ağırlık gibi değerler ürüne göre değişir ve her ürünün kendi spesifikasyon tablosunda, doğrudan kayıttan yayınlanır.",
              )}
            </bdi>
          </p>
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════ Kapanış ═══════════════════════════ */

/**
 * Buton etiketleri arayüz kabuğunun sözlüğünden gelir (t.viewProducts,
 * t.requestQuote): aynı butonlar başlıkta ve altbilgide de var, tek kaynaktan
 * yönetiliyorlar.
 */
function ClosingCta({
  lang,
  t,
  tr,
}: {
  lang: LocaleCode;
  t: ChromeStrings;
  tr: Tr;
}) {
  return (
    <section className="bg-canvas px-6 pb-20 md:pb-24">
      <div className="mx-auto max-w-[1440px]">
        <div className="flex flex-col gap-6 rounded-lg border border-gold-accent bg-card p-8 md:flex-row md:items-end md:justify-between md:p-12">
          <div>
            <h2 className="max-w-[24ch] text-[24px] leading-tight font-semibold text-text-main md:text-[30px]">
              <bdi>
                {tr("taskopru.cta.heading", "Hangi formatta ihtiyacınız var?")}
              </bdi>
            </h2>
            <p className="mt-3 max-w-[56ch] text-[15px] leading-7 text-text-muted">
              <bdi>
                {tr(
                  "taskopru.cta.body",
                  "Ambalaj formatları, boy sınıfları ve ürüne özel spesifikasyonlar katalogda. Miktar ve hedef limanı yazarsanız teklif ekibimize referans numarasıyla iletilir.",
                )}
              </bdi>
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href={withLang("/products", lang)}
              className="rounded bg-sage-deep px-6 py-3 text-[14px] font-semibold text-card transition-colors duration-[120ms] ease-out hover:bg-sage-secondary"
            >
              <bdi>{t.viewProducts}</bdi>
            </Link>
            <Link
              href={withLang("/quote", lang)}
              className="rounded border border-border-light px-6 py-3 text-[14px] font-semibold text-text-main transition-colors duration-[120ms] ease-out hover:bg-surface-subtle"
            >
              <bdi>{t.requestQuote}</bdi>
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
