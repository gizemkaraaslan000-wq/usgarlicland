import type { Metadata } from "next";
import Link from "next/link";
import { apiGet } from "@/lib/api";
import type {
  AuthenticatedUser,
  LanguageDto,
  PagedResult,
  TranslationCoverage,
  TranslationModule,
  TranslationRow,
  TranslationStatus,
} from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";
import { CoverageCard } from "@/components/admin/translations/CoverageCard";
import {
  TranslationFilters,
  type TranslationFilterState,
} from "@/components/admin/translations/TranslationFilters";
import { TranslationList } from "@/components/admin/translations/TranslationList";
import {
  TRANSLATION_MODULE_ORDER,
  TRANSLATION_STATUS_ORDER,
} from "@/components/admin/translations/TranslationStatusPill";

export const metadata: Metadata = {
  title: "Çeviriler · US Garlic Land",
};

/**
 * Çeviri editörü.
 *
 * Sunucu bileşeni: filtreleme ve sayfalama BACKEND'de yapılır, tüm dizeler
 * istemciye indirilip orada süzülmez. Filtre durumu searchParams'tan okunur —
 * böylece "Arapça · ürün kataloğu · yalnızca eksikler" görünümü paylaşılabilir
 * bir adrestir ve tarayıcının geri tuşu beklendiği gibi çalışır.
 *
 * VARSAYILAN ar/en: panelin ilk günkü işi Arapça çeviriyi tamamlamak; referans
 * olarak İngilizce seçili çünkü çevirmen Türkçeden değil İngilizceden çalışıyor.
 */

const PAGE_SIZE = 25;
const DEFAULT_TARGET = "ar";
const DEFAULT_SOURCE = "en";

const numberFormat = new Intl.NumberFormat("tr-TR");

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function TranslationsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;

  const targetLanguage = (first(params.targetLanguage) ?? DEFAULT_TARGET)
    .trim()
    .toLowerCase();
  const sourceLanguage = (first(params.sourceLanguage) ?? DEFAULT_SOURCE)
    .trim()
    .toLowerCase();

  // Enum değerleri BEYAZ LİSTEDEN geçirilir: adres çubuğuna elle yazılan bir
  // değer backend'e gidip 400 döndürmesin, ekran sessizce filtresiz açılsın.
  const moduleFilter = pickFrom(
    first(params.module),
    TRANSLATION_MODULE_ORDER,
  ) as TranslationModule | null;
  const statusFilter = pickFrom(
    first(params.status),
    TRANSLATION_STATUS_ORDER,
  ) as TranslationStatus | null;

  const search = (first(params.search) ?? "").trim();
  const onlyNeedsWork = first(params.onlyNeedsWork) === "1";
  const page = Math.max(1, Number.parseInt(first(params.page) ?? "1", 10) || 1);

  const query = new URLSearchParams({
    TargetLanguage: targetLanguage,
    SourceLanguage: sourceLanguage,
    Page: String(page),
    PageSize: String(PAGE_SIZE),
  });

  if (moduleFilter) query.set("Module", moduleFilter);
  if (statusFilter) query.set("Status", statusFilter);
  if (search) query.set("Search", search);
  if (onlyNeedsWork) query.set("OnlyNeedsWork", "true");

  const [coverageResult, languagesResult, listResult, meResult] =
    await Promise.all([
      apiGet<TranslationCoverage>("/api/translations/coverage"),
      apiGet<LanguageDto[]>("/api/languages"),
      apiGet<PagedResult<TranslationRow>>(`/api/translations?${query}`),
      apiGet<AuthenticatedUser>("/api/auth/me"),
    ]);

  const coverage = coverageResult.ok ? coverageResult.data : null;
  const languages = languagesResult.ok ? languagesResult.data : [];
  const rows = listResult.ok ? listResult.data.items : [];
  const totalCount = listResult.ok ? listResult.data.totalCount : null;

  const filterState: TranslationFilterState = {
    targetLanguage,
    sourceLanguage,
    module: moduleFilter,
    status: statusFilter,
    search,
    onlyNeedsWork,
  };

  // Hedef, sistemin kaynak dili mi: kaydettikten sonra "diğer diller güncel
  // değil oldu" bilgisini yalnızca bu durumda göstermek anlamlı.
  const targetIsSourceLanguage =
    coverage !== null && coverage.sourceLanguageCode === targetLanguage;

  /*
   * Hızlı görünümler: dört filtre kutusunu tek tek çevirmek yerine, çevirmenin
   * gerçekte kullandığı üç görünüm doğrudan verilir. Kutular yerine
   * geçmezler — altlarında duruyorlar — ama ekranın ilk gününde yapılacak iş
   * neredeyse her zaman bu üçünden biri.
   */
  const activePreset = onlyNeedsWork
    ? "eksik"
    : statusFilter === "NeedsReview"
      ? "onay"
      : statusFilter === null && !search && moduleFilter === null
        ? "tumu"
        : null;

  const presetBase = `/admin/translations?targetLanguage=${targetLanguage}&sourceLanguage=${sourceLanguage}`;

  const presets = [
    { id: "onay", label: "Onay bekleyenler", href: `${presetBase}&status=NeedsReview` },
    { id: "eksik", label: "Eksik ve taslaklar", href: `${presetBase}&onlyNeedsWork=1` },
    { id: "tumu", label: "Tümü", href: presetBase },
  ];

  const userInitials = meResult.ok ? meResult.data.initials : "?";
  const resetHref = `/admin/translations?targetLanguage=${targetLanguage}&sourceLanguage=${sourceLanguage}`;

  return (
    <>
      <Topbar
        title="Çeviriler"
        crumbs={[
          { label: "Panel", href: "/admin/dashboard" },
          { label: "Çeviriler" },
        ]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1440px] p-6">
        <CoverageCard coverage={coverage} error={coverageResult.ok ? undefined : coverageResult.error} />

        {/* ── Hızlı görünümler ── */}
        <nav aria-label="Hızlı görünümler" className="mt-6 flex flex-wrap gap-2">
          {presets.map((preset) => (
            <Link
              key={preset.id}
              href={preset.href}
              aria-current={activePreset === preset.id ? "page" : undefined}
              className={[
                "inline-flex h-9 items-center rounded border px-3 text-[13px] font-medium transition-colors",
                "focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2",
                activePreset === preset.id
                  ? "border-sage-deep bg-sage-deep text-card"
                  : "border-border-light bg-card text-text-main hover:bg-surface-subtle",
              ].join(" ")}
            >
              {preset.label}
            </Link>
          ))}
        </nav>

        <div className="mt-3">
          {languages.length > 0 ? (
            <TranslationFilters
              languages={languages}
              value={filterState}
              resultCount={totalCount}
            />
          ) : (
            <LoadFailure
              title="Dil listesi yüklenemedi"
              message={
                languagesResult.ok
                  ? "Aktif dil tanımlı değil."
                  : languagesResult.error
              }
            />
          )}
        </div>

        <section aria-label="Dizeler" className="mt-6">
          {!listResult.ok ? (
            <LoadFailure
              title="Dize listesi yüklenemedi"
              message={listResult.error}
            />
          ) : rows.length === 0 ? (
            <EmptyState resetHref={resetHref} />
          ) : (
            <>
              <TranslationList
                rows={rows}
                languages={languages}
                targetLanguage={targetLanguage}
                targetIsSourceLanguage={targetIsSourceLanguage}
              />

              <Pager
                page={listResult.data.page}
                totalPages={listResult.data.totalPages}
                totalCount={listResult.data.totalCount}
                hasPrevious={listResult.data.hasPrevious}
                hasNext={listResult.data.hasNext}
                baseParams={params}
              />
            </>
          )}
        </section>
      </main>
    </>
  );
}

/* ─────────────────────────── Sayfalama ─────────────────────────── */

function Pager({
  page,
  totalPages,
  totalCount,
  hasPrevious,
  hasNext,
  baseParams,
}: {
  page: number;
  totalPages: number;
  totalCount: number;
  hasPrevious: boolean;
  hasNext: boolean;
  baseParams: Record<string, string | string[] | undefined>;
}) {
  if (totalPages <= 1) return null;

  const hrefForPage = (target: number) => {
    const next = new URLSearchParams();

    for (const [key, value] of Object.entries(baseParams)) {
      const single = first(value);
      if (single && key !== "page") next.set(key, single);
    }

    next.set("page", String(target));
    return `/admin/translations?${next.toString()}`;
  };

  const linkClass =
    "h-9 rounded border border-border-light px-3 text-[13px] font-medium leading-9 text-text-main transition-colors hover:bg-surface-subtle";

  return (
    <nav
      aria-label="Sayfalar"
      className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded border border-border-light bg-card px-5 py-3"
    >
      <p className="text-[12px] tabular-nums text-text-muted">
        Sayfa {numberFormat.format(page)} / {numberFormat.format(totalPages)} ·{" "}
        {numberFormat.format(totalCount)} dize
      </p>

      <div className="flex items-center gap-2">
        {hasPrevious ? (
          <Link href={hrefForPage(page - 1)} className={linkClass}>
            Önceki
          </Link>
        ) : (
          <span className={`${linkClass} cursor-not-allowed text-text-faint`}>
            Önceki
          </span>
        )}

        {hasNext ? (
          <Link href={hrefForPage(page + 1)} className={linkClass}>
            Sonraki
          </Link>
        ) : (
          <span className={`${linkClass} cursor-not-allowed text-text-faint`}>
            Sonraki
          </span>
        )}
      </div>
    </nav>
  );
}

/* ─────────────────────────── Boş durum / hata ─────────────────────────── */

/**
 * Boş durum. İllüstrasyon veya maskot YOK (DESIGN_SYSTEM.md §10):
 * ince çizgili bir işaret, bir cümle, tek bir eylem.
 */
function EmptyState({ resetHref }: { resetHref: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded border border-border-light bg-card px-6 py-16 text-center">
      <svg
        aria-hidden
        viewBox="0 0 48 48"
        className="size-10 text-border-light"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      >
        <path d="M10 14h18M10 22h12M10 30h16" />
        <path d="M30 28l10 10M36 28h4v4" />
      </svg>

      <p className="mt-4 text-[15px] font-medium text-text-main">
        Bu filtreyle dize yok
      </p>
      <p className="mx-auto mt-1 max-w-md text-[13px] text-text-muted">
        Seçilen modül, durum ve arama birleşimine uyan bir çevrilebilir metin
        bulunamadı.
      </p>

      <Link
        href={resetHref}
        className="mt-4 inline-flex h-9 items-center rounded border border-border-light px-3 text-[13px] font-medium text-text-main transition-colors hover:bg-surface-subtle"
      >
        Filtreleri temizle
      </Link>
    </div>
  );
}

/**
 * Yükleme hatası — boş durumdan AYRI tutulur.
 * "Kayıt yok" ile "veri gelmedi" karıştırılırsa operatör olmayan bir sorunu
 * kovalar ya da gerçek bir sorunu görmez.
 */
function LoadFailure({ title, message }: { title: string; message: string }) {
  return (
    <div className="rounded border border-border-light bg-card px-6 py-12 text-center">
      <p className="text-[15px] font-medium text-status-danger-fg">{title}</p>
      <p className="mx-auto mt-2 max-w-md rounded border border-border-light bg-surface-subtle p-3 font-mono text-[11px] text-text-muted">
        {message}
      </p>
    </div>
  );
}

/* ─────────────────────────── Yardımcılar ─────────────────────────── */

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function pickFrom<T extends string>(
  value: string | undefined,
  allowed: readonly T[],
): T | null {
  return value && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : null;
}
