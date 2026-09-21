import type { Metadata } from "next";
import { apiGet } from "@/lib/api";
import Link from "next/link";
import type {
  AuthenticatedUser,
  ContactInboxSummary,
  DashboardAnalytics,
  DashboardMetrics,
  PagedResult,
  QuoteRequestListItem,
  TranslationCoverage,
} from "@/lib/api-types";
import { MetricStrip, type Metric } from "@/components/admin/MetricStrip";
import { RfqTable } from "@/components/admin/RfqTable";
import { DemandBars } from "@/components/admin/analytics/DemandBars";
import { TrendChart } from "@/components/admin/analytics/TrendChart";
import { Topbar } from "@/components/admin/Topbar";

export const metadata: Metadata = {
  title: "Panel · US Garlic Land",
};

const numberFormat = new Intl.NumberFormat("tr-TR");
const currencyFormat = new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

/**
 * Eğilim grafiğinin çözünürlüğü ADRESTE yaşar (`?egilim=hafta|ay`), istemci
 * state'inde değil — panelin diğer ekranlarıyla aynı sözleşme: sayfa sunucu
 * bileşeni kalır, seçim paylaşılabilir, geri tuşu çalışır. İki seri de tek
 * istekte gelir; sekme yalnızca hangisinin çizileceğini seçer.
 */
const EGILIMLER = [
  { id: "hafta", label: "Haftalık", aciklama: "Son 12 hafta" },
  { id: "ay", label: "Aylık", aciklama: "Son 12 ay" },
] as const;

type Egilim = (typeof EGILIMLER)[number]["id"];

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const rawEgilim = (await searchParams).egilim;
  const egilimParam = Array.isArray(rawEgilim) ? rawEgilim[0] : rawEgilim;
  // Tanınmayan değer sessizce varsayılana düşer; elle yazılmış ?egilim=x hata değildir.
  const egilim: Egilim =
    EGILIMLER.find((e) => e.id === egilimParam)?.id ?? "hafta";
  /*
   * Metrikler SUNUCUDAN gelir (Faz 7: GET /api/dashboard/metrics).
   *
   * Önceden tek sayfada 200 kayıt çekilip toplamlar istemcide hesaplanıyordu;
   * bu, ROADMAP 2.12'deki toplama ucu yazılana kadar geçici bir çözümdü ve
   * kayıt sayısı büyüdükçe hem yanlışlaşır (200'den fazlası sayılmaz) hem
   * ağırlaşırdı. Uç şimdi iki SQL sorgusuyla aynı sayıları döndürüyor.
   *
   * Tablo için ayrı bir liste çağrısı DURUYOR: metrik ucu sayı döndürür,
   * satır döndürmez.
   */
  const [metricsResult, rfqResult, coverageResult, meResult, analyticsResult] =
    await Promise.all([
      apiGet<DashboardMetrics>("/api/dashboard/metrics"),
      apiGet<PagedResult<QuoteRequestListItem>>(
        "/api/quoterequests?Page=1&PageSize=25&SortBy=CreatedAt&SortDescending=true",
      ),
      apiGet<TranslationCoverage>("/api/translations/coverage"),
      apiGet<AuthenticatedUser>("/api/auth/me"),
      // Analitik AYRI uç: eğilim/ dağılım sorguları metrik şeridinden bağımsız
      // çalışsın; biri yavaşlarsa diğeri beklemesin.
      apiGet<DashboardAnalytics>("/api/dashboard/analytics"),
    ]);

  // Gelen kutusu özeti (Mesajlar §4.6). Rol yetmiyorsa 403 döner; kart o
  // zaman "yetki yok" der, sayı uydurmaz.
  const inboxResult = await apiGet<ContactInboxSummary>("/api/contactmessages/summary");
  const inbox = inboxResult.ok ? inboxResult.data : null;

  const analytics = analyticsResult.ok ? analyticsResult.data : null;

  const rfqs = rfqResult.ok ? rfqResult.data.items : [];
  const m = metricsResult.ok ? metricsResult.data : null;

  // Toplam kayıt sayısı metrik ucundan gelir; liste çağrısı yalnızca ilk
  // sayfayı taşıdığı için onun totalCount'u da aynıdır, ama tek kaynak metrik.
  const totalCount = m?.rfq.totalCount ?? 0;

  /*
   * Bekleyenin yaşı SUNUCUDAN gelir (oldestPendingAgeInDays).
   * Önceden burada Date.now() ile hesaplanıyordu ve React derleyicisinin
   * "saf olmayan çağrı" kuralını susturmak için bir eslint-disable gerekiyordu;
   * hesap sunucuya taşınınca o kaçamağa da gerek kalmadı.
   *
   * null = bekleyen YOK. 0 = "bugün geldi". İkisi ayrı şeydir.
   */
  const oldestPendingDays = m?.rfq.oldestPendingAgeInDays ?? null;

  const languages = coverageResult.ok ? coverageResult.data.languages : [];

  /*
   * "Aktif Diller" kartı YAYINDAKİ oranı gösterir, çevirmen ilerlemesini değil.
   *
   * Public paket yalnızca Approved değerleri yayınlar
   * (TranslationRules.IsPublishable); onaylanmamış anahtar sitede kaynak dile
   * düşer. Bu kart daha önce completionPercent'i gösteriyordu ve o oran
   * NeedsReview'ü de sayar: panelde "EN %100" yazarken /api/public/translations/en
   * 314 anahtarın 311'ini Türkçe döndürüyordu (ölçüldü). Panelin yalan
   * söylememesi için ölçüt publishedPercent.
   *
   * Onay bekleyen sayısı ayrıca ipucunda söylenir: "%1" tek başına "çeviri yok"
   * gibi okunur, oysa metin GİRİLMİŞ, yalnızca onay eksik — yapılacak iş bambaşka.
   */
  const publishedLanguages = languages.filter((l) => l.publishedPercent === 100).length;
  const awaitingApproval = languages.reduce(
    (sum, l) => sum + l.needsReviewCount + l.outdatedCount,
    0,
  );

  const metrics: Metric[] = [
    {
      label: "Yeni Talepler",
      value: m ? numberFormat.format(m.rfq.newCount) : "—",
      hint: m ? `${numberFormat.format(m.rfq.totalCount)} talep içinde` : "Veri alınamadı",
      tone: m ? "default" : "muted",
      unavailable: !m,
    },
    {
      label: "Sizde Bekleyen",
      value: m ? numberFormat.format(m.rfq.pendingCount) : "—",
      hint: !m
        ? "Veri alınamadı"
        : oldestPendingDays === null
          ? "bekleyen yok"
          : `en eskisi ${numberFormat.format(oldestPendingDays)} gün`,
      // Üç günden eski bekleyen varsa uyarı tonu.
      tone: !m ? "muted" : (oldestPendingDays ?? 0) > 3 ? "warning" : "default",
      unavailable: !m,
    },
    {
      label: "Açık Teklif Değeri",
      value:
        m && m.pipeline.valuedOpenCount > 0
          ? currencyFormat.format(m.pipeline.estimatedValueEur)
          : "—",
      /*
       * valuedOpenCount olmadan bu tutar YANILTICI olur: SQL SUM null'ları
       * atlar, yani 5 açık talebin 2'sine tutar girilmişse toplam "5 talebin
       * değeri" gibi okunur. İpucu kaç talebin gerçekten fiyatlandığını söyler.
       */
      hint: !m
        ? "Veri alınamadı"
        : m.pipeline.valuedOpenCount > 0
          ? `${numberFormat.format(m.pipeline.valuedOpenCount)} / ${numberFormat.format(m.pipeline.openCount)} açık talep fiyatlandı`
          : "henüz tutar girilmedi",
      tone: m && m.pipeline.valuedOpenCount > 0 ? "default" : "muted",
      unavailable: !m,
    },
    {
      label: "Bekleyen Hacim",
      value: m && m.pendingVolume.metricTonTotal > 0
        ? numberFormat.format(m.pendingVolume.metricTonTotal)
        : "—",
      unit: m && m.pendingVolume.metricTonTotal > 0 ? "ton" : undefined,
      /*
       * Yalnızca TON cinsinden girilmiş talepler toplanır. Kg ve FCL
       * ÇEVRİLMEZ: konteyner→ton çevrimi ürünün lojistik profiline bağlı ve o
       * profil şu an tamamen boş. Çevrilemeyenler gizlenmez, ipucunda ayrıca
       * sayılır — eksik bir toplamı tam gibi göstermektense.
       */
      hint: !m
        ? "Veri alınamadı"
        : m.pendingVolume.otherUnitRequestCount > 0
          ? `+${numberFormat.format(m.pendingVolume.otherUnitRequestCount)} talep farklı birimde`
          : m.pendingVolume.metricTonTotal > 0
            ? `${numberFormat.format(m.pendingVolume.metricTonRequestCount)} talep`
            : "ton cinsinden talep yok",
      tone: m ? "default" : "muted",
      unavailable: !m,
    },
    {
      label: "Toplam Ürün",
      value: m ? numberFormat.format(m.products.totalCount) : "—",
      hint: !m
        ? "Veri alınamadı"
        : `${numberFormat.format(m.products.publishedCount)} yayında · ${numberFormat.format(m.products.draftCount)} taslak` +
          (m.products.archivedCount > 0
            ? ` · ${numberFormat.format(m.products.archivedCount)} arşiv`
            : ""),
      tone: m ? "default" : "muted",
      unavailable: !m,
    },
    {
      label: "Yayındaki Diller",
      value: coverageResult.ok
        ? `${publishedLanguages} / ${languages.length}`
        : "—",
      hint: !coverageResult.ok
        ? "Çeviri verisi alınamadı"
        : awaitingApproval > 0
          ? `${languages
              .map((l) => `${l.languageCode.toUpperCase()} %${l.publishedPercent}`)
              .join(" · ")} — ${numberFormat.format(awaitingApproval)} çeviri onay bekliyor`
          : languages
              .map((l) => `${l.languageCode.toUpperCase()} %${l.publishedPercent}`)
              .join(" · "),
      // Onay bekleyen varsa bu bir İŞ'tir, nötr bilgi değil: kart uyarı tonuna geçer.
      tone: !coverageResult.ok ? "muted" : awaitingApproval > 0 ? "warning" : "default",
    },
    {
      label: "Okunmamış Mesaj",
      value: inbox ? numberFormat.format(inbox.newCount) : "—",
      hint: !inbox
        ? inboxResult.ok === false && inboxResult.status === 403
          ? "Gelen kutusu için yetki yok"
          : "Veri alınamadı"
        : inbox.totalCount === 0
          ? "gelen kutusu boş"
          : `${numberFormat.format(inbox.totalCount)} mesaj içinde`,
      tone: !inbox ? "muted" : inbox.newCount > 0 ? "warning" : "default",
      unavailable: !inbox,
    },
    /*
     * SİTE GÖRÜNTÜLENME HÜCRESİ KALDIRILDI.
     *
     * Kalıcı olarak "—" gösteren bir hücreydi: GA4/GTM public siteye kurulu
     * ve ölçüm TOPLANIYOR, ama veri Google'da duruyor ve panele akıtmak için
     * Google Analytics Data API entegrasyonu + servis hesabı gerekiyor —
     * ikisi de yok. Kaldırma gerekçesi "veri yok"tan çok, şeridin altı
     * hücresinden birinin hiçbir koşulda dolmayacak olmasıydı; kalan beş
     * hücre daha geniş yer bulup ekran sadeleşti.
     *
     * Entegrasyon yazıldığında hücre buraya geri eklenir; o zamana kadar
     * ölçüm verisi Google Analytics arayüzünden okunur.
     */
  ];

  const userInitials = meResult.ok ? meResult.data.initials : "?";

  return (
    <>
      <Topbar
        title="Panel"
        crumbs={[{ label: "Panel" }]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1440px] p-6">
        <MetricStrip metrics={metrics} />

        {/* ══════════════ Analitik ══════════════ */}
        {/*
          Izgara: masaüstünde eğilim geniş (2/3) + ürünler dar (1/3), altında
          ülke ve dil yan yana. Dar ekranda hepsi tek kolon, hiçbir grafik
          yatay kaydırma üretmez — sütunlar ve çubuklar yüzde tabanlı.
        */}
        <section
          aria-labelledby="analitik-baslik"
          className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3"
        >
          <h2 id="analitik-baslik" className="sr-only">Analitik</h2>

          {/* ── Eğilim ── */}
          <AnalyticsCard
            title="Talep Eğilimi"
            hint={
              analytics
                ? `${EGILIMLER.find((e) => e.id === egilim)!.aciklama} · ${numberFormat.format(
                    analytics.totalInWindow,
                  )} talep son 12 ayda`
                : "Veri alınamadı"
            }
            className="lg:col-span-2"
            aside={
              <nav aria-label="Eğilim çözünürlüğü" className="inline-flex overflow-hidden rounded border border-border-light">
                {EGILIMLER.map((e, i) => {
                  const aktif = e.id === egilim;
                  return (
                    <Link
                      key={e.id}
                      href={e.id === "hafta" ? "/admin/dashboard" : `/admin/dashboard?egilim=${e.id}`}
                      scroll={false}
                      aria-current={aktif ? "page" : undefined}
                      className={[
                        "h-8 px-3 text-[12px] font-semibold leading-8 transition-colors",
                        i > 0 ? "border-s border-border-light" : "",
                        aktif
                          ? "bg-sage-deep text-card"
                          : "bg-card text-text-muted hover:bg-surface-subtle hover:text-text-main",
                      ].join(" ")}
                    >
                      {e.label}
                    </Link>
                  );
                })}
              </nav>
            }
          >
            {!analytics ? (
              <AnalyticsFailure message={analyticsResult.ok ? "" : analyticsResult.error} />
            ) : (
              <TrendChart
                points={egilim === "hafta" ? analytics.trend.weekly : analytics.trend.monthly}
                granularity={egilim}
              />
            )}
          </AnalyticsCard>

          {/* ── En çok istenen ürünler ── */}
          <AnalyticsCard
            title="En Çok İstenen Ürünler"
            hint={analytics ? "Son 12 ay · talep adedine göre ilk 5" : "Veri alınamadı"}
          >
            {!analytics ? (
              <AnalyticsFailure message={analyticsResult.ok ? "" : analyticsResult.error} />
            ) : (
              <DemandBars
                rows={analytics.topProducts.map((p) => ({
                  key: String(p.productId),
                  code: p.sku,
                  label: p.slug,
                  count: p.requestCount,
                }))}
                total={analytics.totalInWindow}
                emptyTitle="Henüz ürün talebi yok"
                emptyBody="Teklif formundan ilk ürün seçimi geldiğinde sıralama burada oluşacak."
              />
            )}
          </AnalyticsCard>

          {/* ── Ülke dağılımı ── */}
          <AnalyticsCard
            title="Ülkeye Göre Talep"
            hint={
              analytics
                ? `Son 12 ay · ${numberFormat.format(analytics.countries.length)} ülke`
                : "Veri alınamadı"
            }
            className="lg:col-span-2"
          >
            {!analytics ? (
              <AnalyticsFailure message={analyticsResult.ok ? "" : analyticsResult.error} />
            ) : (
              <DemandBars
                rows={analytics.countries.map((c) => ({
                  key: String(c.countryId),
                  code: c.isoAlpha2,
                  label: c.nameTr,
                  count: c.requestCount,
                }))}
                total={analytics.totalInWindow}
                emptyTitle="Henüz talep yok"
                emptyBody="Talep geldikçe hangi pazardan geldiği burada görünecek."
              />
            )}
          </AnalyticsCard>

          {/* ── Dil dağılımı ── */}
          <AnalyticsCard
            title="Formun Dili"
            hint={analytics ? "Alıcı formu hangi dilde doldurdu" : "Veri alınamadı"}
          >
            {!analytics ? (
              <AnalyticsFailure message={analyticsResult.ok ? "" : analyticsResult.error} />
            ) : (
              <DemandBars
                rows={analytics.languages.map((l) => ({
                  key: l.code,
                  code: l.code === "?" ? undefined : l.code,
                  label: l.nativeName,
                  count: l.requestCount,
                }))}
                total={analytics.totalInWindow}
                scale="total"
                emptyTitle="Henüz talep yok"
                emptyBody="Vitrin dört dilde yayında; talep geldikçe tercih edilen dil burada görünecek."
              />
            )}
          </AnalyticsCard>
        </section>

        {/* 403: rol teklif taleplerini okuyamaz (RfqRead) — kart hiç çizilmez. */}
        {!(!rfqResult.ok && rfqResult.status === 403) && (
        <section className="mt-6 overflow-hidden rounded border border-border-light bg-card">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border-light px-6 py-4">
            <div>
              <h2 className="text-[15px] font-semibold text-text-main">
                Teklif Talepleri
              </h2>
              <p className="mt-0.5 text-[12px] text-text-muted">
                {rfqResult.ok
                  ? `${numberFormat.format(totalCount)} kayıt · en yeniden eskiye`
                  : "Liste yüklenemedi"}
              </p>
            </div>

            {rfqs.length > 0 && (
              <span className="rounded-badge bg-surface-subtle px-2 py-1 text-[11px] text-text-muted">
                İlk {numberFormat.format(rfqs.length)} kayıt gösteriliyor
              </span>
            )}
          </header>

          {rfqResult.ok ? (
            <RfqTable items={rfqs} />
          ) : (
            <LoadFailure message={rfqResult.error} />
          )}
        </section>
        )}
      </main>
    </>
  );
}

/**
 * Analitik kartı — paneldeki diğer kartlarla AYNI kabuk: 1px border-light
 * kenarlık, beyaz zemin, üstte 15px/600 başlık + 12px muted ipucu satırı,
 * gövde p-6. Yeni bir kart stili icat edilmedi; MetricStrip ve RfqTable
 * kabuğunun aynısı.
 */
function AnalyticsCard({
  title,
  hint,
  aside,
  className = "",
  children,
}: {
  title: string;
  hint: string;
  aside?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <article className={`flex flex-col rounded border border-border-light bg-card ${className}`}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border-light px-6 py-4">
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold text-text-main">{title}</h3>
          <p className="mt-0.5 text-[12px] text-text-muted">{hint}</p>
        </div>
        {aside}
      </header>
      <div className="flex-1 p-6">{children}</div>
    </article>
  );
}

/** Analitik ucu yanıt vermediğinde — boş durumla KARIŞTIRILMAZ. */
function AnalyticsFailure({ message }: { message: string }) {
  return (
    <div className="rounded border border-border-light bg-surface-subtle px-4 py-8 text-center">
      <p className="text-[13px] font-medium text-status-danger-fg">Analitik verisi alınamadı</p>
      {message && (
        <p className="mx-auto mt-2 max-w-md font-mono text-[11px] text-text-muted">{message}</p>
      )}
    </div>
  );
}

/**
 * Yükleme hatası — boş durumdan AYRI tutulur.
 * "Kayıt yok" ile "veri gelmedi" karıştırılırsa operatör olmayan bir sorunu
 * kovalar ya da gerçek bir sorunu görmez.
 */
function LoadFailure({ message }: { message: string }) {
  return (
    <div className="px-6 py-12 text-center">
      <p className="text-[15px] font-medium text-status-danger-fg">
        Talep listesi yüklenemedi
      </p>
      <p className="mx-auto mt-2 max-w-md rounded border border-border-light bg-surface-subtle p-3 font-mono text-[11px] text-text-muted">
        {message}
      </p>
    </div>
  );
}
