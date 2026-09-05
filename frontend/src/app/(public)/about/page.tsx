import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/public/PublicShell";
import { chrome, resolveLocale, withLang, type LocaleCode } from "@/lib/locale";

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
 * ⚠ `.admin-surface` sınıfı bu ağaçta ASLA kullanılmaz: o sınıf h1–h4'ü Inter'a
 * çevirir, public sitenin başlıkları Fraunces olmalıdır (globals.css base katmanı).
 */

export const metadata: Metadata = {
  title: "Hikayemiz · US Garlic Land",
  description:
    "Üç kuşaktır Taşköprü'de süren bir aile üretimi: kendi tarlamız, kendi depomuz, kendi ekipmanımız.",
};

export default async function AboutPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const lang = resolveLocale(params.lang).code;
  const t = chrome(lang);

  return (
    <PublicShell lang={lang}>
      {/*
        Anlatı metninin onaylı çevirisi yok. Sessizce Türkçe göstermek yerine
        bunu SÖYLÜYORUZ — anasayfadaki ve teklif sayfasındaki davranışın aynısı.
      */}
      {lang !== "tr" && (
        <p className="border-b border-border-light bg-surface-subtle px-6 py-2 text-center text-[12px] text-text-muted">
          <bdi>{t.fallbackNotice}</bdi>
        </p>
      )}

      <PageIntro />
      <RootsSection />
      <ChainSection />
      <MethodSection />
      <ClosingCta lang={lang} />
    </PublicShell>
  );
}

/* ═══════════════════════════ Giriş ═══════════════════════════ */

function PageIntro() {
  return (
    <section className="bg-canvas px-6 pt-16 pb-12 md:pt-20 md:pb-16">
      <div className="mx-auto max-w-[1440px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sage-deep">
          <bdi>US GARLIC LAND · Hikayemiz</bdi>
        </p>

        {/*
          Sınıf A — RTL kapta cümle sonundaki nokta satırın BAŞINA kaçıyor.
          <bdi> metni kendi yön hesabına kapatır; yön SABİTLENMEZ (bdi = dir="auto"),
          böylece başlık Arapçaya çevrildiğinde aynı sarmalayıcı onu RTL çözer.
        */}
        <h1 className="mt-5 max-w-[18ch] text-[38px] leading-[1.08] font-semibold text-text-main md:text-[52px]">
          <bdi>Üç kuşaktır aynı toprakta.</bdi>
        </h1>

        <span aria-hidden="true" className="mt-8 block h-px w-16 bg-gold-accent" />

        <p className="mt-6 max-w-[62ch] text-[16px] leading-8 text-text-muted md:text-[18px]">
          <bdi>
            Taşköprü&apos;de sarımsak yetiştirmek bir sezonluk iş değil. Dikim
            sonbaharda başlar, hasat yaz başında biter, ardından kurutma ve
            depolama gelir; yılın büyük bölümü ürünün başında geçer. Bu sayfada
            işi kimin yürüttüğünü ve hangi aşamayı kendimizin yaptığını
            anlatıyoruz.
          </bdi>
        </p>
      </div>
    </section>
  );
}

/* ═══════════════════════════ 1 · Kökler ═══════════════════════════ */

function RootsSection() {
  return (
    <section className="bg-card px-6 py-20 md:py-24">
      <div className="mx-auto grid max-w-[1440px] gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:gap-20">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
            <bdi>Kökler</bdi>
          </p>
          <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />

          <h2 className="mt-6 max-w-[20ch] text-[26px] leading-tight font-semibold text-text-main md:text-[34px]">
            <bdi>Toprakla başlayan bir aile işi.</bdi>
          </h2>

          <div className="mt-6 max-w-[62ch] space-y-4 text-[15px] leading-7 text-text-muted">
            <p>
              <bdi>
                Kastamonu&apos;nun Taşköprü ilçesinde sarımsak, ekilen ürünlerden
                yalnızca biri değildir; ilçenin adıyla anılan bir üründür.
                Ailemiz üç kuşaktır bu toprakta çalışıyor. Dedelerimizin ektiği
                tarlalarda bugün aynı takvimle, aynı el işçiliğiyle üretim
                sürüyor.
              </bdi>
            </p>
            <p>
              <bdi>
                İşi devralmak, yalnızca tarlayı devralmak değil. Hangi tarlanın
                hangi yıl dinleneceğini, dikimin ne zaman başlayacağını,
                depodaki ürünün nasıl havalandırılacağını bilmek de devralınan
                şeyin parçası. Bu bilgi kâğıtta değil, sezonun içinde
                aktarılıyor.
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
              Sarımsağın kalitesi hasatta değil, dikimden önce toprağa ne
              verdiğinizde belli olur.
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
 */
const CHAIN = [
  {
    step: "01",
    title: "Tarla",
    body: "Ürettiğimiz sarımsak kendi arazimizde yetişir. Dikim elle yapılır; toprağın beslenmesi hayvansal gübreyle sağlanır.",
  },
  {
    step: "02",
    title: "Depo",
    body: "Hasat sonrası kurutma doğal yolla yapılır. Ürün kendi havalandırmalı depomuzda bekler, nemi ve havası izlenir.",
  },
  {
    step: "03",
    title: "Ekipman",
    body: "Ayıklama, boylama ve fileleme kendi ekipmanımızla, kendi personelimizle yürütülür. Sevkiyata kadar ürün elimizden çıkmaz.",
  },
];

function ChainSection() {
  return (
    <section className="bg-canvas px-6 py-20 md:py-24">
      <div className="mx-auto max-w-[1440px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
          <bdi>Üretim Zinciri</bdi>
        </p>
        <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />

        <h2 className="mt-6 max-w-[22ch] text-[26px] leading-tight font-semibold text-text-main md:text-[34px]">
          <bdi>Zincirin her halkası bizim.</bdi>
        </h2>

        <p className="mt-6 max-w-[62ch] text-[15px] leading-7 text-text-muted">
          <bdi>
            Üretimi parçalara bölüp her parçayı başka bir yere yaptırmak
            mümkündü. Yapmadık: dikimden sevkiyata kadar aşamaların tamamı kendi
            imkânlarımızla yürüyor, çünkü ürünü kimin nasıl elleçlediğini
            bilmeden kalitesine kefil olunmaz.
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

/* ═══════════════════════════ 3 · Yöntem ═══════════════════════════ */

function MethodSection() {
  return (
    <section className="bg-card px-6 py-20 md:py-24">
      <div className="mx-auto max-w-[1440px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
          <bdi>Yöntem</bdi>
        </p>
        <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />

        <h2 className="mt-6 max-w-[22ch] text-[26px] leading-tight font-semibold text-text-main md:text-[34px]">
          <bdi>Değişmeyen kısım, kasıtlı olarak değişmedi.</bdi>
        </h2>

        <div className="mt-6 grid max-w-[124ch] gap-x-16 gap-y-4 text-[15px] leading-7 text-text-muted lg:grid-cols-2">
          <p>
            <bdi>
              Elle dikim yavaştır ve makineyle yapılan dikimden daha çok işçilik
              ister. Buna rağmen sürdürüyoruz: dişin toprağa hangi derinlikte ve
              hangi yönde girdiği, bitkinin sonraki aylardaki gelişimini
              belirliyor. Aynı gerekçeyle toprağın beslenmesini hayvansal
              gübreyle sağlıyoruz.
            </bdi>
          </p>
          <p>
            <bdi>
              Hasattan sonra ürünü hızlandırılmış yöntemlerle kurutmuyoruz.
              Doğal kurutma daha uzun sürer, depoda daha çok yer kaplar; ancak
              kabuğun bütünlüğünü koruyan ve ürünün uzun yol dayanımını belirleyen
              aşama tam olarak burasıdır.
            </bdi>
          </p>
        </div>

        <p className="mt-10 max-w-[62ch] text-[15px] leading-7 text-text-muted">
          <bdi>
            Taşköprü sarımsağı coğrafi işaret tescillidir: bu adı yalnızca
            tanımlı coğrafyada, tanımlı yöntemlerle üretilen ürün taşıyabilir.
            Tescilin ne olduğu ve kaydın ayrıntıları Taşköprü Farkı sayfasında
            duruyor.
          </bdi>
        </p>
      </div>
    </section>
  );
}

/* ═══════════════════════════ Kapanış ═══════════════════════════ */

/**
 * Kapanış çağrısı KART olarak kurulur, koyu bant olarak DEĞİL: altbilgi zaten
 * sage-dark: iki koyu blok üst üste gelince bant altbilgiye karışıyordu.
 */
function ClosingCta({ lang }: { lang: LocaleCode }) {
  return (
    <section className="bg-canvas px-6 pb-20 md:pb-24">
      <div className="mx-auto max-w-[1440px]">
        <div className="flex flex-col gap-6 rounded-lg border border-gold-accent bg-card p-8 md:flex-row md:items-end md:justify-between md:p-12">
          <div>
            <h2 className="max-w-[24ch] text-[24px] leading-tight font-semibold text-text-main md:text-[30px]">
              <bdi>Ürettiğimizi görmek ister misiniz?</bdi>
            </h2>
            <p className="mt-3 max-w-[56ch] text-[15px] leading-7 text-text-muted">
              <bdi>
                Ambalaj formatları, boy sınıfları ve net ağırlık aralıkları ürün
                kataloğunda; tescil kaydının tamamı Taşköprü Farkı sayfasında.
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
              href={withLang("/taskopru", lang)}
              className="rounded border border-border-light px-6 py-3 text-[14px] font-semibold text-text-main transition-colors duration-[120ms] ease-out hover:bg-surface-subtle"
            >
              <bdi>Taşköprü Farkı</bdi>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
