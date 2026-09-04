import type { Metadata } from "next";
import { apiGet } from "@/lib/api";
import type {
  AuthenticatedUser,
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

/** Açık sayılan durumlar: henüz kapanmamış, üzerinde iş olan talepler. */
const OPEN_STATUSES = new Set(["New", "UnderReview", "OnHold", "SampleSent", "Quoted"]);

/** Operatörden aksiyon bekleyen durumlar — "Sizde bekleyen" metriği. */
const AWAITING_US = new Set(["New", "UnderReview"]);

const numberFormat = new Intl.NumberFormat("tr-TR");
const currencyFormat = new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

export default async function DashboardPage() {
  /*
   * Metrikler talep listesinden TÜRETİLİYOR, ayrı bir toplama ucundan değil.
   *
   * Gerekçe ve sınırı: ROADMAP Faz 2.12'deki "Dashboard Metrics" ucu henüz
   * yazılmadı. Tek sayfada 200 kayıt çekip toplamak, ayda 5-40 talep alan
   * iki kişilik bir operasyon için yıllarca yeterli. Hacim büyürse toplamlar
   * sunucuya taşınmalıdır — o zamana kadar bu, sahte veri üretmeden çalışan
   * en dürüst yaklaşım.
   */
  const [rfqResult, coverageResult, meResult] = await Promise.all([
    apiGet<PagedResult<QuoteRequestListItem>>(
      "/api/quoterequests?Page=1&PageSize=200&SortBy=CreatedAt&SortDescending=true",
    ),
    apiGet<TranslationCoverage>("/api/translations/coverage"),
    apiGet<AuthenticatedUser>("/api/auth/me"),
  ]);

  const rfqs = rfqResult.ok ? rfqResult.data.items : [];
  const totalCount = rfqResult.ok ? rfqResult.data.totalCount : 0;

  const newCount = rfqs.filter((r) => r.status === "New").length;
  const awaitingUs = rfqs.filter((r) => AWAITING_US.has(r.status));
  const open = rfqs.filter((r) => OPEN_STATUSES.has(r.status));

  const openValue = open.reduce((sum, r) => sum + (r.estimatedValueEur ?? 0), 0);

  // Hacimler farklı birimlerde geliyor (kg / ton / konteyner). Birbirine
  // ÇEVİRMİYORUZ: konteyner→ton çevrimi ürünün lojistik profiline bağlı ve o
  // profil şu an tamamen boş. Yalnızca ton cinsinden verilenler toplanır,
  // gerisi ipucu satırında ayrıca sayılır — uydurma bir toplam üretmektense.
  const tonRows = open.filter((r) => r.volumeUnit === "MetricTon");
  const tonTotal = tonRows.reduce((sum, r) => sum + r.volumeAmount, 0);
  const otherUnitCount = open.length - tonRows.length;

  /*
   * React derleyicisi Date.now()'u "render sırasında saf olmayan çağrı" diye
   * işaretliyor. Bu kural İSTEMCİ bileşenleri içindir: orada bileşen tekrar
   * render olduğunda değer değişir ve arayüz kararsızlaşır.
   *
   * Burası bir SUNUCU bileşeni — render, isteğin kendisidir ve bir kez çalışır;
   * tekrar render diye bir şey yok. Zamanı istekten okumak da doğru davranış:
   * "en eskisi kaç gün" sorusunun cevabı sayfanın açıldığı ana göredir.
   *
   * Değer tek bir yerde okunuyor ki döngüdeki her satır AYNI referans anı
   * kullansın; satır başına Date.now() çağırmak, uzun listelerde satırlar
   * arasında milisaniyelik tutarsızlık bırakırdı.
   */
  // eslint-disable-next-line react-hooks/purity -- sunucu bileşeni: render = istek
  const nowMs = Date.now();

  const oldestAwaitingDays = awaitingUs.reduce((max, r) => {
    const days = Math.floor((nowMs - new Date(r.createdAt).getTime()) / 86_400_000);
    return Number.isFinite(days) && days > max ? days : max;
  }, 0);

  const languages = coverageResult.ok ? coverageResult.data.languages : [];
  const completeLanguages = languages.filter((l) => l.completionPercent === 100).length;

  const metrics: Metric[] = [
    {
      label: "Yeni Talepler",
      value: numberFormat.format(newCount),
      hint: rfqResult.ok ? `${numberFormat.format(totalCount)} talep içinde` : "Veri alınamadı",
      tone: rfqResult.ok ? "default" : "muted",
    },
    {
      label: "Sizde Bekleyen",
      value: numberFormat.format(awaitingUs.length),
      hint:
        awaitingUs.length > 0
          ? `en eskisi ${oldestAwaitingDays} gün`
          : "bekleyen yok",
      tone: oldestAwaitingDays > 3 ? "warning" : "default",
    },
    {
      label: "Açık Teklif Değeri",
      value: openValue > 0 ? currencyFormat.format(openValue) : "—",
      hint:
        openValue > 0
          ? `${open.length} açık talep`
          : "henüz tutar girilmedi",
      tone: openValue > 0 ? "default" : "muted",
    },
    {
      label: "Bekleyen Hacim",
      value: tonTotal > 0 ? numberFormat.format(tonTotal) : "—",
      unit: tonTotal > 0 ? "ton" : undefined,
      hint:
        otherUnitCount > 0
          ? `+${otherUnitCount} talep farklı birimde`
          : tonTotal > 0
            ? `${tonRows.length} talep`
            : "ton cinsinden talep yok",
      tone: "default",
    },
    {
      label: "Aktif Diller",
      value: coverageResult.ok
        ? `${completeLanguages} / ${languages.length}`
        : "—",
      hint: coverageResult.ok
        ? languages
            .map((l) => `${l.languageCode.toUpperCase()} %${l.completionPercent}`)
            .join(" · ")
        : "Çeviri verisi alınamadı",
      tone: coverageResult.ok ? "default" : "muted",
    },
    {
      /*
       * Site görüntülenme: ARKASINDA VERİ KAYNAĞI YOK.
       * Analitik entegrasyonu ROADMAP Faz 6.4'te. Buraya bir sayı uydurmak,
       * panelin gösterdiği her rakamın güvenilirliğini zedelerdi — bu yüzden
       * açıkça boş bırakılıyor.
       */
      label: "Site Görüntülenme",
      value: "—",
      hint: "Analitik entegrasyonu bekliyor (Faz 6.4)",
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
