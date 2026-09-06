import type { Metadata } from "next";
import Link from "next/link";
import { apiGet } from "@/lib/api";
import type {
  AuthenticatedUser,
  PagedResult,
  ProductListItem,
  TranslationCoverage,
} from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";

export const metadata: Metadata = {
  title: "İçerik ve Sayfalar · US Garlic Land",
};

/**
 * İçerik ve Sayfalar — public sitenin sayfa dizini.
 *
 * ── BU EKRAN NEDEN BİR EDİTÖR DEĞİL ──────────────────────────────────────
 * Public sayfaların metinleri tek bir "sayfa içeriği" tablosunda durmuyor.
 * Her sayfanın gövdesi çeviri anahtarlarından (TranslationKey/TranslationValue),
 * ürün kayıtlarından ve firma künyesinden derleniyor — yani düzenleme yeri
 * zaten var ve üçe dağılmış durumda. Buraya dördüncü bir editör koymak, aynı
 * metnin iki yerden yazılabilmesi demekti.
 *
 * Ekranın işi şu: her public sayfa için "içeriği NEREDE düzenlenir" sorusunu
 * cevaplamak ve doğru ekrana, doğru filtreyle götürmek. Sidebar'daki bağlantı
 * daha önce devre dışıydı ve tıklayan operatör hiçbir yere gidemiyordu.
 *
 * Sayaçlar UYDURULMAZ: ürün adedi ve dil kapsaması gerçek uçlardan gelir,
 * gelmezse satır sayı göstermez.
 */

interface PageEntry {
  /** Public sitedeki yol — yeni sekmede açılır. */
  path: string;
  title: string;
  summary: string;
  /** İçeriğin nereden geldiği ve düzenleme adresleri. */
  sources: { label: string; href: string | null; note?: string }[];
}

/** Çeviri ekranına anahtar önekiyle gider. Hedef dil operatörün son seçimi değil,
 *  ilk sırada bekleyen iş: İngilizce (kaynak Türkçe). */
function translationsHref(prefix: string): string {
  return `/admin/translations?targetLanguage=en&sourceLanguage=tr&search=${encodeURIComponent(prefix)}`;
}

const PAGES: PageEntry[] = [
  {
    path: "/",
    title: "Ana sayfa",
    summary:
      "Karşılama başlığı, üretim anlatısı, öne çıkan sayılar ve teklif çağrısı.",
    sources: [
      { label: "Metinler (home.*)", href: translationsHref("home.") },
      {
        label: "Firma künyesi",
        href: "/admin/settings",
        note: "Altbilgideki iletişim bilgileri — salt okunur",
      },
    ],
  },
  {
    path: "/products",
    title: "Ürün kataloğu",
    summary: "Yayınlanmış ürünlerin listesi, kart başlıkları ve boş durum metni.",
    sources: [
      { label: "Ürün kayıtları", href: "/admin/products" },
      { label: "Ekran metinleri (products.*)", href: translationsHref("products.") },
      { label: "Ürün görselleri", href: "/admin/media" },
    ],
  },
  {
    path: "/products/[slug]",
    title: "Ürün detay sayfaları",
    summary:
      "Spesifikasyon tablosu, lojistik bilgisi, belgeler ve sekme başlıkları.",
    sources: [
      { label: "Ürün kayıtları", href: "/admin/products" },
      { label: "Sekme ve etiket metinleri (product.*)", href: translationsHref("product.") },
      { label: "Belgeler", href: "/admin/media" },
    ],
  },
  {
    path: "/taskopru",
    title: "Taşköprü Farkı",
    summary: "Coğrafi işaret anlatısı, toprak ve iklim, üretim süreci adımları.",
    sources: [
      { label: "Metinler (taskopru.*)", href: translationsHref("taskopru.") },
      {
        label: "Süreç adımları",
        href: null,
        note: "ProcessSteps tablosu — panelden düzenleme ucu henüz yok",
      },
    ],
  },
  {
    path: "/about",
    title: "Hikayemiz",
    summary: "Kuruluş anlatısı, ekip kartları ve değerler bölümü.",
    sources: [
      { label: "Metinler (about.*)", href: translationsHref("about.") },
      {
        label: "Ekip kartları",
        href: null,
        note: "TeamMembers tablosu — panelden düzenleme ucu henüz yok",
      },
    ],
  },
  {
    path: "/quality",
    title: "Kalite ve İhracat",
    summary: "Sertifikalar, kalite kontrol süreci ve ihracat kabiliyeti.",
    sources: [
      { label: "Metinler (quality.*)", href: translationsHref("quality.") },
      {
        label: "Firma sertifikaları",
        href: null,
        note: "CompanyCertificates tablosu — panelden düzenleme ucu henüz yok",
      },
    ],
  },
  {
    path: "/contact",
    title: "İletişim",
    summary: "Adres, telefon, çalışma saatleri ve iletişim formu.",
    sources: [
      { label: "Metinler (contact.*)", href: translationsHref("contact.") },
      {
        label: "Adres ve telefonlar",
        href: "/admin/settings",
        note: "CompanySettings — salt okunur",
      },
      {
        label: "Çalışma saatleri",
        href: null,
        note: "BusinessHours tablosu — panelden düzenleme ucu henüz yok",
      },
    ],
  },
  {
    path: "/quote",
    title: "Teklif formu",
    summary: "Üç bölümlü RFQ formunun etiketleri, yardım metinleri ve hata mesajları.",
    sources: [
      { label: "Form metinleri (quote.*)", href: translationsHref("quote.") },
      { label: "Gelen talepler", href: "/admin/quote-requests" },
    ],
  },
];

const numberFormat = new Intl.NumberFormat("tr-TR");

export default async function ContentPage() {
  const [meResult, productsResult, coverageResult] = await Promise.all([
    apiGet<AuthenticatedUser>("/api/auth/me"),
    apiGet<PagedResult<ProductListItem>>("/api/products?Page=1&PageSize=1"),
    apiGet<TranslationCoverage>("/api/translations/coverage"),
  ]);

  const userInitials = meResult.ok ? meResult.data.initials : "?";
  const productCount = productsResult.ok ? productsResult.data.totalCount : null;
  const coverage = coverageResult.ok ? coverageResult.data : null;

  /*
   * Onay bekleyen çeviri sayısı: bu ekranın en somut "yapılacak iş" göstergesi.
   * Girilmiş ama onaylanmamış bir metin public sitede KAYNAK DİLE düşüyor,
   * yani sayfa Türkçe görünüyor. Sayı sıfırsa satır hiç gösterilmez.
   */
  const awaitingApproval =
    coverage?.languages.reduce(
      (sum, language) => sum + language.needsReviewCount + language.outdatedCount,
      0,
    ) ?? 0;

  return (
    <>
      <Topbar
        title="İçerik ve Sayfalar"
        crumbs={[
          { label: "Panel", href: "/admin/dashboard" },
          { label: "İçerik ve Sayfalar" },
        ]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1440px] space-y-6 p-6">
        <section className="rounded border border-border-light bg-card px-6 py-5">
          <h2 className="text-[15px] font-semibold text-text-main">
            Public sitedeki sayfalar
          </h2>
          <p className="mt-1.5 max-w-[80ch] text-[13px] leading-6 text-text-muted">
            Sayfa metinleri ayrı bir &ldquo;içerik&rdquo; tablosunda değil;
            çeviri anahtarlarında, ürün kayıtlarında ve firma künyesinde
            duruyor. Aşağıdaki her satır, o sayfanın içeriğinin hangi ekrandan
            düzenlendiğini gösterir ve doğrudan oraya götürür.
          </p>

          <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 border-t border-row-rule pt-4">
            <Summary
              term="Yayındaki ürün"
              value={
                productCount === null ? "—" : numberFormat.format(productCount)
              }
              hint={productCount === null ? "Ürün listesi alınamadı" : undefined}
            />
            <Summary
              term="Çeviri anahtarı"
              value={
                coverage === null ? "—" : numberFormat.format(coverage.totalKeys)
              }
              hint={coverage === null ? "Kapsama verisi alınamadı" : undefined}
            />
            {awaitingApproval > 0 && (
              <Summary
                term="Onay bekleyen çeviri"
                value={numberFormat.format(awaitingApproval)}
                hint="Onaylanana kadar sitede kaynak dil görünür"
                warning
              />
            )}
          </dl>
        </section>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {PAGES.map((page) => (
            <PageCard key={page.path} page={page} />
          ))}
        </div>
      </main>
    </>
  );
}

function Summary({
  term,
  value,
  hint,
  warning,
}: {
  term: string;
  value: string;
  hint?: string;
  warning?: boolean;
}) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
        {term}
      </dt>
      <dd
        className={[
          "mt-0.5 text-[20px] font-semibold tabular-nums leading-tight",
          warning ? "text-status-warning-fg" : "text-text-main",
        ].join(" ")}
      >
        {value}
      </dd>
      {hint && <p className="mt-0.5 text-[11px] text-text-muted">{hint}</p>}
    </div>
  );
}

function PageCard({ page }: { page: PageEntry }) {
  return (
    <article className="flex flex-col rounded border border-border-light bg-card">
      <header className="border-b border-border-light px-5 py-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-[15px] font-semibold text-text-main">
            {page.title}
          </h3>

          {/*
            Dinamik rotanın ([slug]) tek bir adresi yok; bağlantı verilseydi
            404'e giderdi. Yol yine de yazılır — operatörün hangi sayfadan
            bahsedildiğini anlaması için.
          */}
          {page.path.includes("[") ? (
            <code className="font-mono text-[11px] text-text-muted">
              {page.path}
            </code>
          ) : (
            <a
              href={page.path}
              target="_blank"
              rel="noreferrer"
              className="rounded font-mono text-[11px] text-sage-deep underline-offset-2 transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2"
            >
              {page.path} ↗
            </a>
          )}
        </div>

        <p className="mt-1 text-[12px] leading-5 text-text-muted">
          {page.summary}
        </p>
      </header>

      <ul className="flex-1 divide-y divide-row-rule px-5">
        {page.sources.map((source) => (
          <li
            key={source.label}
            className="flex flex-wrap items-center justify-between gap-2 py-3"
          >
            <div className="min-w-0">
              <p className="text-[13px] text-text-main">{source.label}</p>
              {source.note && (
                <p className="mt-0.5 text-[11px] text-text-muted">{source.note}</p>
              )}
            </div>

            {source.href ? (
              <Link
                href={source.href}
                className="shrink-0 rounded border border-border-light px-2.5 py-1 text-[12px] font-medium text-text-main transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2"
              >
                Düzenle
              </Link>
            ) : (
              /*
                Uç yoksa DEVRE DIŞI bir düğme konur, gizlenmez. Gizlemek, o
                verinin panelden hiç yönetilmediğini saklardı; operatörün
                bilmesi gereken şey tam olarak bu.
              */
              <span
                aria-disabled="true"
                title="Bu veri için panel ucu henüz yazılmadı"
                className="shrink-0 cursor-not-allowed rounded border border-border-light px-2.5 py-1 text-[12px] text-text-faint"
              >
                Uç yok
              </span>
            )}
          </li>
        ))}
      </ul>
    </article>
  );
}
