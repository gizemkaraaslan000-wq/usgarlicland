import { PageHeaderStrip } from "@/components/public/PageHeaderStrip";
import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { PublicShell } from "@/components/public/PublicShell";
import {
  chrome,
  resolveLocale,
  withLang,
  type ChromeStrings,
  type LocaleCode,
} from "@/lib/locale";
import {
  getTranslations,
  hasUntranslated,
  translator,
} from "@/lib/translations";
import { getPublicTeam, type PublicTeamMember } from "@/lib/public-api";

/**
 * Hikayemiz — /about
 *
 * Sunucu bileşeni. Dil bu sayfanın kendi `searchParams`'ından okunur; `dir`/`lang`
 * PublicShell'de verilir (gerekçe: `(public)/layout.tsx` başındaki not).
 *
 * ⚠ DÜRÜSTLÜK SINIRI — bu sayfa ANLATI sayfasıdır, veri sayfası değildir.
 * Buradaki metin müşteri kataloğundan doğrulanmış olgulara dayanır: üç kuşaklık
 * aile üretimi, Kastamonu'nun Taşköprü ilçesi, kendi tarla-depo-ekipman zinciri,
 * elle dikim, hayvansal gübre, doğal kurutma, coğrafi işaret tescili.
 * Kuruluş yılı, dekar, çalışan sayısı, ihracat hacmi, ülke sayısı gibi
 * DOĞRULANABİLİR SAYILAR bu sayfada YAZILMAZ — böyle bir değer gerekiyorsa
 * `/api/public/company` ucundan gelir ya da hiç gösterilmez.
 *
 * ── KASA "HAKKIMIZDA" MODÜLÜ BİLİNÇLİ OLARAK KURULMADI (21.09.2026) ───────
 * Kasa Hakkimizda §1: "Ayrı modül olmasının tek gerekçesi gömme yeteneği.
 * Gömme gerekmiyorsa bu modülü kurma, serbest sayfa yeterli." Kullanıcı
 * kararıyla kurulmadı: bu sayfanın metinleri Çeviriler'den dört dilde
 * yönetiliyor, ekip bölümü zaten gömülü. `Pages`/`PageSections` tablolarının
 * boş olması bu yüzden bir eksik DEĞİL. Misyon/Tarihçe gibi ek kurumsal
 * sayfalar gerekirse Serbest Sayfalar (/admin/pages) ile yazılır.
 *
 * ⚠ `.admin-surface` sınıfı bu ağaçta ASLA kullanılmaz: o sınıf h1–h4'ü Inter'a
 * çevirir, public sitenin başlıkları Fraunces olmalıdır (globals.css base katmanı).
 *
 * ── ÇEVİRİ ───────────────────────────────────────────────────────────────
 * Sayfadaki her sabit metin `tr(anahtar, koddaki Türkçe)` ile basılır. İkinci
 * argüman ZORUNLUDUR: çeviri paketi alınamazsa (API kapalı) ekrana o düşer,
 * sayfa hiçbir koşulda boş kalmaz. Anahtarların karşılıkları backend'de
 * `TranslationSeedAbout.cs` dosyasında seed edilir.
 *
 * Menü etiketleri ve ortak butonlar (Teklif İsteyin / Ürünleri İnceleyin /
 * Taşköprü Farkı / Hikayemiz) BURADAN GEÇMEZ: onlar arayüz kabuğunun sözlüğünde
 * (`lib/locale.ts → chrome()`) zaten dört dilde duruyor ve `t` ile okunur. Aynı
 * dizeyi ikinci bir yerden yönetmek çevirmeni ikiye bölerdi.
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
    title: tr("about.meta.title", "Hikayemiz · US Garlic Land"),
    description: tr(
      "about.meta.description",
      "Üç kuşaktır Taşköprü'de süren bir aile üretimi: kendi tarlamız, kendi depomuz, kendi ekipmanımız.",
    ),
  };
}

export default async function AboutPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const lang = resolveLocale(params.lang).code;
  const t = chrome(lang);

  const bundle = await loadBundle(lang);
  const tr = translator(bundle);

  /*
   * Ekip kartları (kasa: Ekipler §8). `null` veya boş dizi gelirse bölüm HİÇ
   * çizilmez — boş bir "Ekip" başlığı, eksik olduğunu gizlemekten başka bir
   * işe yaramaz. Uç yalnızca yayında olan ve o dilde pozisyonu girilmiş
   * kişileri döndürüyor; e-posta/telefon sözleşmede yok.
   */
  const team = await getPublicTeam(lang);

  return (
    <PublicShell lang={lang}>
      {/*
        Eksik çeviri uyarısı KOŞULLU: önceden "dil Türkçe değilse" gösteriliyordu
        ve çeviriler onaylandıktan sonra da ekranda kalıp YANLIŞ bilgi veriyordu.
        Şimdi backend'in bildirdiği fallbackKeys listesine bakılıyor — gerçekten
        çevrilmemiş bir anahtar varsa çıkar, hepsi onaylandıysa kendiliğinden
        kaybolur.
      */}
      {hasUntranslated(bundle, ABOUT_KEYS) && (
        <p className="border-b border-border-light bg-surface-subtle px-6 py-2 text-center text-[12px] text-text-muted">
          <bdi>{t.fallbackNotice}</bdi>
        </p>
      )}

      <PageIntro t={t} tr={tr} />
      <RootsSection tr={tr} />
      <ChainSection tr={tr} />
      <MethodSection tr={tr} />
      {team && team.length > 0 && <TeamSection team={team} tr={tr} />}
      <ClosingCta lang={lang} t={t} tr={tr} />
    </PublicShell>
  );
}

/** `translator()` çıktısı: (anahtar, koddaki Türkçe) → gösterilecek metin. */
type Tr = (key: string, kodIcindekiTurkce: string) => string;

/* ═══════════════════════════ Giriş ═══════════════════════════ */

function PageIntro({ t, tr }: { t: ChromeStrings; tr: Tr }) {
  return (
    <PageHeaderStrip pageKey="about" className="bg-canvas px-6 pt-16 pb-12 md:pt-20 md:pb-16">
      <div className="mx-auto max-w-[1440px]">
        {/*
          Marka adı çevrilmez; sayfa adı menü etiketiyle AYNI dizeden gelir
          (t.nav.story), böylece menüde "Our Story" yazarken burada "Hikayemiz"
          yazmaz.
        */}
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sage-deep">
          <bdi>US GARLIC LAND · {t.nav.story}</bdi>
        </p>

        {/*
          Sınıf A — RTL kapta cümle sonundaki nokta satırın BAŞINA kaçıyor.
          <bdi> metni kendi yön hesabına kapatır; yön SABİTLENMEZ (bdi = dir="auto"),
          böylece başlık Arapçaya çevrildiğinde aynı sarmalayıcı onu RTL çözer.
        */}
        <h1 className="mt-5 max-w-[18ch] text-[38px] leading-[1.08] font-semibold text-text-main md:text-[52px]">
          <bdi>{tr("about.intro.headline", "Üç kuşaktır aynı toprakta.")}</bdi>
        </h1>

        <span aria-hidden="true" className="mt-8 block h-px w-16 bg-gold-accent" />

        <p className="mt-6 max-w-[62ch] text-[16px] leading-8 text-text-muted md:text-[18px]">
          <bdi>
            {tr(
              "about.intro.body",
              "Taşköprü'de sarımsak yetiştirmek bir sezonluk iş değil. Dikim sonbaharda başlar, hasat yaz başında biter, ardından kurutma ve depolama gelir; yılın büyük bölümü ürünün başında geçer. Bu sayfada işi kimin yürüttüğünü ve hangi aşamayı kendimizin yaptığını anlatıyoruz.",
            )}
          </bdi>
        </p>
      </div>
    </PageHeaderStrip>
  );
}

/* ═══════════════════════════ 1 · Kökler ═══════════════════════════ */

function RootsSection({ tr }: { tr: Tr }) {
  return (
    <section className="bg-card px-6 py-20 md:py-24">
      <div className="mx-auto grid max-w-[1440px] gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:gap-20">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
            <bdi>{tr("about.roots.eyebrow", "Kökler")}</bdi>
          </p>
          <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />

          <h2 className="mt-6 max-w-[20ch] text-[26px] leading-tight font-semibold text-text-main md:text-[34px]">
            <bdi>
              {tr("about.roots.heading", "Toprakla başlayan bir aile işi.")}
            </bdi>
          </h2>

          <div className="mt-6 max-w-[62ch] space-y-4 text-[15px] leading-7 text-text-muted">
            <p>
              <bdi>
                {tr(
                  "about.roots.body1",
                  "Kastamonu'nun Taşköprü ilçesinde sarımsak, ekilen ürünlerden yalnızca biri değildir; ilçenin adıyla anılan bir üründür. Ailemiz üç kuşaktır bu toprakta çalışıyor. Dedelerimizin ektiği tarlalarda bugün aynı takvimle, aynı el işçiliğiyle üretim sürüyor.",
                )}
              </bdi>
            </p>
            <p>
              <bdi>
                {tr(
                  "about.roots.body2",
                  "İşi devralmak, yalnızca tarlayı devralmak değil. Hangi tarlanın hangi yıl dinleneceğini, dikimin ne zaman başlayacağını, depodaki ürünün nasıl havalandırılacağını bilmek de devralınan şeyin parçası. Bu bilgi kâğıtta değil, sezonun içinde aktarılıyor.",
                )}
              </bdi>
            </p>
          </div>
        </div>

        {/*
          Alıntı bloğu — SAHTE bir müşteri referansı ya da basın alıntısı DEĞİL.
          Kendi çalışma ilkemizi kendi ağzımızdan yazan bir vurgu satırıdır;
          bir kaynağa atfedilmez, bir olgu iddia etmez.
        */}
        <aside className="border-s-2 border-gold-accent bg-surface-subtle p-8 lg:self-start">
          <p className="font-display text-[20px] leading-8 text-text-main md:text-[22px]">
            <bdi>
              {tr(
                "about.roots.pullquote",
                "Sarımsağın kalitesi hasatta değil, dikimden önce toprağa ne verdiğinizde belli olur.",
              )}
            </bdi>
          </p>
        </aside>
      </div>
    </section>
  );
}

/* ═══════════════════════════ 2 · Zincir ═══════════════════════════ */

/**
 * Tarla → depo → ekipman. Üçü de doğrulanmış: üretim zincirinin tamamı kendi
 * imkânlarımızla yürüyor. Kart metinlerinde SAYI YOK — kapasite, alan ve
 * personel sayısı iddia edilmez.
 *
 * `title`/`body` alanları hem çeviri paketi alınamadığında basılacak son çare
 * hem de anahtarın ne anlama geldiğinin kod içindeki belgesidir; onaylı çeviri
 * varsa panel değeri bunların yerine geçer. Metinler doğrulanmıştır, SERBESTÇE
 * DEĞİŞTİRİLEMEZ.
 */
const CHAIN = [
  {
    step: "01",
    titleKey: "about.chain.1.title",
    title: "Tarla",
    bodyKey: "about.chain.1.body",
    body: "Ürettiğimiz sarımsak kendi arazimizde yetişir. Dikim elle yapılır; toprağın beslenmesi hayvansal gübreyle sağlanır.",
  },
  {
    step: "02",
    titleKey: "about.chain.2.title",
    title: "Depo",
    bodyKey: "about.chain.2.body",
    body: "Hasat sonrası kurutma doğal yolla yapılır. Ürün kendi havalandırmalı depomuzda bekler, nemi ve havası izlenir.",
  },
  {
    step: "03",
    titleKey: "about.chain.3.title",
    title: "Ekipman",
    bodyKey: "about.chain.3.body",
    body: "Ayıklama, boylama ve fileleme kendi ekipmanımızla, kendi personelimizle yürütülür. Sevkiyata kadar ürün elimizden çıkmaz.",
  },
];

/** Sayfanın çeviriye bağlı TÜM anahtarları — eksik çeviri uyarısı bunlara bakar. */
const ABOUT_KEYS = [
  "about.intro.headline",
  "about.intro.body",
  "about.roots.eyebrow",
  "about.roots.heading",
  "about.roots.body1",
  "about.roots.body2",
  "about.roots.pullquote",
  "about.chain.eyebrow",
  "about.chain.heading",
  "about.chain.body",
  ...CHAIN.flatMap((item) => [item.titleKey, item.bodyKey]),
  "about.method.eyebrow",
  "about.method.heading",
  "about.method.body1",
  "about.method.body2",
  "about.method.note",
  "about.team.eyebrow",
  "about.team.heading",
  "about.cta.heading",
  "about.cta.body",
];

function ChainSection({ tr }: { tr: Tr }) {
  return (
    <section className="bg-canvas px-6 py-20 md:py-24">
      <div className="mx-auto max-w-[1440px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
          <bdi>{tr("about.chain.eyebrow", "Üretim Zinciri")}</bdi>
        </p>
        <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />

        <h2 className="mt-6 max-w-[22ch] text-[26px] leading-tight font-semibold text-text-main md:text-[34px]">
          <bdi>{tr("about.chain.heading", "Zincirin her halkası bizim.")}</bdi>
        </h2>

        <p className="mt-6 max-w-[62ch] text-[15px] leading-7 text-text-muted">
          <bdi>
            {tr(
              "about.chain.body",
              "Üretimi parçalara bölüp her parçayı başka bir yere yaptırmak mümkündü. Yapmadık: dikimden sevkiyata kadar aşamaların tamamı kendi imkânlarımızla yürüyor, çünkü ürünü kimin nasıl elleçlediğini bilmeden kalitesine kefil olunmaz.",
            )}
          </bdi>
        </p>

        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {CHAIN.map((item) => (
            <article
              key={item.step}
              className="rounded border border-border-light bg-card p-6"
            >
              {/*
                Sınıf B — rakamla BAŞLAYAN koşu RTL kapta ters çözülür.
                Sıra numarası yön SABİTLENEREK izole ediliyor.
              */}
              <span className="font-mono text-[12px] text-gold-accent">
                <bdi dir="ltr">{item.step}</bdi>
              </span>
              <h3 className="mt-2 text-[17px] font-semibold text-text-main">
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

/* ═══════════════════════════ 3 · Yöntem ═══════════════════════════ */

function MethodSection({ tr }: { tr: Tr }) {
  return (
    <section className="bg-card px-6 py-20 md:py-24">
      <div className="mx-auto max-w-[1440px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
          <bdi>{tr("about.method.eyebrow", "Yöntem")}</bdi>
        </p>
        <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />

        <h2 className="mt-6 max-w-[22ch] text-[26px] leading-tight font-semibold text-text-main md:text-[34px]">
          <bdi>
            {tr(
              "about.method.heading",
              "Değişmeyen kısım, kasıtlı olarak değişmedi.",
            )}
          </bdi>
        </h2>

        <div className="mt-6 grid max-w-[124ch] gap-x-16 gap-y-4 text-[15px] leading-7 text-text-muted lg:grid-cols-2">
          <p>
            <bdi>
              {tr(
                "about.method.body1",
                "Elle dikim yavaştır ve makineyle yapılan dikimden daha çok işçilik ister. Buna rağmen sürdürüyoruz: dişin toprağa hangi derinlikte ve hangi yönde girdiği, bitkinin sonraki aylardaki gelişimini belirliyor. Aynı gerekçeyle toprağın beslenmesini hayvansal gübreyle sağlıyoruz.",
              )}
            </bdi>
          </p>
          <p>
            <bdi>
              {tr(
                "about.method.body2",
                "Hasattan sonra ürünü hızlandırılmış yöntemlerle kurutmuyoruz. Doğal kurutma daha uzun sürer, depoda daha çok yer kaplar; ancak kabuğun bütünlüğünü koruyan ve ürünün uzun yol dayanımını belirleyen aşama tam olarak burasıdır.",
              )}
            </bdi>
          </p>
        </div>

        <p className="mt-10 max-w-[62ch] text-[15px] leading-7 text-text-muted">
          <bdi>
            {tr(
              "about.method.note",
              "Taşköprü sarımsağı coğrafi işaret tescillidir: bu adı yalnızca tanımlı coğrafyada, tanımlı yöntemlerle üretilen ürün taşıyabilir. Tescilin ne olduğu ve kaydın ayrıntıları Taşköprü Farkı sayfasında duruyor.",
            )}
          </bdi>
        </p>
      </div>
    </section>
  );
}

/* ═══════════════════════════ 4 · Ekip ═══════════════════════════ */

/**
 * Ekip kartları — kasa: Ekipler §8.
 *
 * ── İLETİŞİM BİLGİSİ YOK ─────────────────────────────────────────────────
 * Kartta e-posta/telefon ÇİZİLMİYOR çünkü sözleşmede de yok (§4.3 kararı).
 * Ziyaretçi iletişim için altbilgiyi ya da Teklif formunu kullanır.
 *
 * ── SOSYAL BAĞLANTI: MARKA LOGOSU DEĞİL, PLATFORM ADI ────────────────────
 * Kasa §4.2 bağlantının hangi platforma gittiğinin anlaşılmasını istiyor.
 * Bunu platformun ADIYLA karşılıyoruz; tescilli logoları elle yeniden
 * çizmek hem yanlış hem gereksiz olurdu. `rel="noopener"` zorunlu: hedef
 * sayfa `window.opener` üzerinden bu sekmeyi yönlendirebilir.
 *
 * ── FOTOĞRAFSIZ KİŞİ ─────────────────────────────────────────────────────
 * Kasa §4.5: kart düşmez, baş harfleri çizilir. Yüzü olmayan bir kart,
 * olmayan bir kişiden iyidir.
 */
function TeamSection({ team, tr }: { team: PublicTeamMember[]; tr: Tr }) {
  return (
    <section className="bg-canvas px-6 py-20 md:py-24">
      <div className="mx-auto max-w-[1440px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
          <bdi>{tr("about.team.eyebrow", "Ekip")}</bdi>
        </p>
        <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />

        <h2 className="mt-6 max-w-[22ch] text-[26px] leading-tight font-semibold text-text-main md:text-[34px]">
          <bdi>{tr("about.team.heading", "İşin arkasındaki insanlar.")}</bdi>
        </h2>

        <ul className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {team.map((member) => (
            <li key={`${member.fullName}-${member.jobTitle}`}>
              {member.photoUrl ? (
                /*
                 * next/image kullanılmıyor: görseller backend depo alanından
                 * mutlak URL ile geliyor (aynı gerekçe ProductCard'da).
                 */
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={member.photoUrl}
                  alt=""
                  loading="lazy"
                  className="aspect-square w-full rounded-lg object-cover"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex aspect-square w-full items-center justify-center rounded-lg bg-surface-subtle text-[32px] font-semibold text-text-muted"
                >
                  {member.fullName
                    .split(/\s+/)
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((part) => part[0]?.toLocaleUpperCase("tr-TR") ?? "")
                    .join("")}
                </span>
              )}

              <p className="mt-4 text-[16px] font-semibold text-text-main">
                <bdi>{member.fullName}</bdi>
              </p>
              <p className="mt-0.5 text-[13px] text-text-muted">
                <bdi>{member.jobTitle}</bdi>
              </p>

              {member.biography && (
                <p className="mt-3 text-[14px] leading-6 text-text-muted">
                  <bdi>{member.biography}</bdi>
                </p>
              )}

              {member.social.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1">
                  {member.social.map((link) => (
                    <li key={link.platform}>
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[12px] font-medium text-sage-deep underline underline-offset-2 hover:text-sage-secondary"
                      >
                        <bdi>{link.platform}</bdi>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ═══════════════════════════ Kapanış ═══════════════════════════ */

/**
 * Kapanış çağrısı KART olarak kurulur, koyu bant olarak DEĞİL: altbilgi zaten
 * sage-dark: iki koyu blok üst üste gelince bant altbilgiye karışıyordu.
 *
 * Buton etiketleri arayüz kabuğunun sözlüğünden gelir (t.viewProducts,
 * t.nav.difference): aynı butonlar başlıkta ve altbilgide de var, tek kaynaktan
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
                {tr("about.cta.heading", "Ürettiğimizi görmek ister misiniz?")}
              </bdi>
            </h2>
            <p className="mt-3 max-w-[56ch] text-[15px] leading-7 text-text-muted">
              <bdi>
                {tr(
                  "about.cta.body",
                  "Ambalaj formatları, boy sınıfları ve net ağırlık aralıkları ürün kataloğunda; tescil kaydının tamamı Taşköprü Farkı sayfasında.",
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
              href={withLang("/taskopru", lang)}
              className="rounded border border-border-light px-6 py-3 text-[14px] font-semibold text-text-main transition-colors duration-[120ms] ease-out hover:bg-surface-subtle"
            >
              <bdi>{t.nav.difference}</bdi>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
