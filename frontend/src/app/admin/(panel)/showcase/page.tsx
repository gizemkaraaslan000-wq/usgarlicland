import type { Metadata } from "next";
import { apiGet } from "@/lib/api";
import type { AuthenticatedUser, FaqItem, SiteCounter, SiteFeature } from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";
import { TabbedPanel, resolveSection, type TabSection } from "@/components/admin/SectionTabs";
import { ShowcaseManager } from "@/components/admin/showcase/ShowcaseManager";

export const metadata: Metadata = {
  title: "Vitrin İçeriği · US Garlic Land",
};

/**
 * Vitrin içeriği — /admin/showcase (kasa: SSS, Özellikler, Sayaçlar).
 *
 * ÜÇ MODÜL TEK EKRANDA, sekmeli. Kenar çubuğuna üç ayrı satır eklemek
 * navigasyonu şişirirdi; üçü de aynı şeyin parçası: ana sayfada ve SSS
 * sayfasında görünen kısa içerik blokları.
 *
 * Sekme adresle taşınır (`?bolum=`), projedeki diğer sekmeli ekranlarla aynı:
 * sekme paylaşılabilir ve geri tuşu çalışır.
 *
 * Veri her istekte taze (apiGet cache: no-store); kaydetmeden sonra
 * router.refresh() bu sunucu bileşenini yeniden çalıştırır.
 */

const SECTION_META = [
  { id: "sss", label: "Sık Sorulan Sorular", kind: "faq" as const },
  { id: "ozellikler", label: "Özellikler", kind: "features" as const },
  { id: "sayaclar", label: "Sayaçlar", kind: "counters" as const },
] as const;

const DESCRIPTIONS: Record<string, string> = {
  sss: "Soru ve cevaplar. Yayındakiler /sss sayfasında akordeon olarak, ana sayfada işaretlediğiniz birkaçı şerit olarak görünür.",
  ozellikler: "Ana sayfadaki 'neden biz' kartları. İkon kapalı bir kümeden seçilir, başlık en fazla 40 karakterdir.",
  sayaclar: "Rakam şeridi. Değer sayı olarak saklanır; binlik ayracı ziyaretçinin diline göre konur.",
};

export default async function ShowcasePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const activeSection = resolveSection(params.bolum, SECTION_META);

  const [faqResult, featureResult, counterResult, meResult] = await Promise.all([
    apiGet<FaqItem[]>("/api/showcase/faq"),
    apiGet<SiteFeature[]>("/api/showcase/features"),
    apiGet<SiteCounter[]>("/api/showcase/counters"),
    apiGet<AuthenticatedUser>("/api/auth/me"),
  ]);

  const userInitials = meResult.ok ? meResult.data.initials : "?";

  const faq = faqResult.ok ? faqResult.data : [];
  const features = featureResult.ok ? featureResult.data : [];
  const counters = counterResult.ok ? counterResult.data : [];

  const failure = [faqResult, featureResult, counterResult].find((r) => !r.ok);

  // Sekme rozetleri gerçek satır sayısıdır; uç yanıt vermediyse rozet YAZILMAZ
  // (sıfır göstermek "kayıt yok" demek olurdu, oysa bilmiyoruz).
  const sections: TabSection[] = [
    { id: "sss", label: "Sık Sorulan Sorular", badge: faqResult.ok ? faq.length : undefined },
    { id: "ozellikler", label: "Özellikler", badge: featureResult.ok ? features.length : undefined },
    { id: "sayaclar", label: "Sayaçlar", badge: counterResult.ok ? counters.length : undefined },
  ];

  const kind = SECTION_META.find((s) => s.id === activeSection)?.kind ?? "faq";
  const rows = kind === "faq" ? faq : kind === "features" ? features : counters;

  return (
    <>
      <Topbar
        title="Vitrin İçeriği"
        crumbs={[{ label: "Panel", href: "/admin/dashboard" }, { label: "Vitrin İçeriği" }]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1100px] p-6">
        {failure && !failure.ok && (
          <p className="mb-4 rounded border border-status-danger-fg bg-status-danger-bg px-4 py-3 text-[13px] text-status-danger-fg">
            {failure.status === 403
              ? "Bu ekran için yetkiniz yok."
              : `İçerik listesi yüklenemedi: ${failure.error}`}
          </p>
        )}

        <TabbedPanel
          sections={sections}
          activeId={activeSection}
          buildHref={(id) => (id === "sss" ? "/admin/showcase" : `/admin/showcase?bolum=${id}`)}
          label="Vitrin içeriği bölümleri"
          description={DESCRIPTIONS[activeSection]}
        >
          <ShowcaseManager kind={kind} rows={rows} />
        </TabbedPanel>

        <p className="mt-4 text-[12px] leading-5 text-text-muted">
          Bu ekran yalnızca Türkçe kaynak metni yazar. İngilizce, Almanca ve Arapça
          karşılıkları Çeviriler ekranından onaylanır; onaylanmayan metin sitede
          Türkçe görünür. Satırdaki dil rozeti kaç dilde onaylı karşılığı olduğunu gösterir.
        </p>
      </main>
    </>
  );
}
