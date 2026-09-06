import type { Metadata } from "next";
import { apiGet } from "@/lib/api";
import type {
  AuthenticatedUser,
  DashboardMetrics,
  PagedResult,
  QuoteRequestListItem,
  TranslationCoverage,
} from "@/lib/api-types";
import { MetricStrip, type Metric } from "@/components/admin/MetricStrip";
import { RfqTable } from "@/components/admin/RfqTable";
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

export default async function DashboardPage() {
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
  const [metricsResult, rfqResult, coverageResult, meResult] = await Promise.all([
    apiGet<DashboardMetrics>("/api/dashboard/metrics"),
    apiGet<PagedResult<QuoteRequestListItem>>(
      "/api/quoterequests?Page=1&PageSize=25&SortBy=CreatedAt&SortDescending=true",
    ),
    apiGet<TranslationCoverage>("/api/translations/coverage"),
    apiGet<AuthenticatedUser>("/api/auth/me"),
  ]);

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
      /*
       * Site görüntülenme: BACKEND'DE VERİ KAYNAĞI YOK.
       *
       * Faz 6.4'te GA4/GTM script'leri public siteye kuruldu, yani ölçüm
       * TOPLANIYOR — ama veri Google'da duruyor. Panelde göstermek için
       * Google Analytics Data API'sine sunucu tarafı bir entegrasyon ve
       * servis hesabı kimlik bilgisi gerekir; ikisi de yok.
       *
       * Buraya bir sayı uydurmak, panelin gösterdiği DİĞER her rakamın
       * güvenilirliğini de zedelerdi.
       */
      label: "Site Görüntülenme",
      value: "—",
      hint: "GA4 kurulu; panel entegrasyonu için Data API gerekiyor",
      tone: "muted",
      unavailable: true,
    },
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
      </main>
    </>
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
