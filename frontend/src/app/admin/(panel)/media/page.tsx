import type { Metadata } from "next";
import Link from "next/link";
import { apiGet } from "@/lib/api";
import type {
  AuthenticatedUser,
  MediaAssetListItem,
  MediaType,
  PagedResult,
} from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";
import { MediaCard } from "@/components/admin/media/MediaCard";
import { MediaFilters } from "@/components/admin/media/MediaFilters";
import { MediaUploader } from "@/components/admin/media/MediaUploader";
import {
  MEDIA_DEFAULT_SORT,
  MEDIA_SORT_OPTIONS,
  type MediaFilterState,
} from "@/components/admin/media/mediaSort";

export const metadata: Metadata = {
  title: "Medya Kütüphanesi · US Garlic Land",
};

/**
 * Medya kütüphanesi.
 *
 * Sunucu bileşeni: filtreleme ve sayfalama BACKEND'de yapılır
 * (MediaListQuery). Tüm dosyaları indirip istemcide süzmek, kitaplık büyüdükçe
 * ağır bir liste ekranı üretirdi.
 *
 * Filtre durumu adres çubuğunda yaşıyor — çeviri ve teklif ekranlarıyla aynı
 * sözleşme. "Kullanılmayan PDF'ler" görünümü paylaşılabilir bir adrestir.
 *
 * ⚠ Bu ağaçta `.admin-surface` yok: panelin tamamı zaten Inter kullanıyor,
 * sınıf yalnızca public gövde içinde panel parçası gösterilirse gerekir.
 */

const BASE_PATH = "/admin/media";

/** Izgara 25 kart taşır: 4 kolonda altı satır, kaydırmadan taranabilir. */
const PAGE_SIZE = 25;

const SORT_VALUES = new Set<string>(MEDIA_SORT_OPTIONS.map((o) => o.value));
const MEDIA_TYPES: MediaType[] = ["Image", "Pdf", "Document"];

const numberFormat = new Intl.NumberFormat("tr-TR");

interface Filters extends MediaFilterState {
  page: number;
}

function firstValue(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

function readFilters(
  params: Record<string, string | string[] | undefined>,
): Filters {
  const typeRaw = firstValue(params.tur);
  const sortRaw = firstValue(params.sira);
  const pageRaw = Number.parseInt(firstValue(params.page), 10);

  return {
    // 200 karakter backend'in Search alanı için fazlasıyla yeterli.
    search: firstValue(params.q).trim().slice(0, 200),
    // Tanınmayan tür sessizce düşer: uydurma bir enum backend'e gitmez.
    mediaType: (MEDIA_TYPES as string[]).includes(typeRaw)
      ? (typeRaw as MediaType)
      : null,
    onlyUnused: firstValue(params.kullanilmayan) === "1",
    sort: SORT_VALUES.has(sortRaw) ? sortRaw : MEDIA_DEFAULT_SORT,
    page: Number.isInteger(pageRaw) && pageRaw > 0 ? pageRaw : 1,
  };
}

/** Backend sorgusu. Alan adları MediaListQuery ile birebir. */
function backendQuery(filters: Filters): string {
  const query = new URLSearchParams({
    Page: String(filters.page),
    PageSize: String(PAGE_SIZE),
  });

  if (filters.search) query.set("Search", filters.search);
  if (filters.mediaType) query.set("MediaType", filters.mediaType);
  if (filters.onlyUnused) query.set("OnlyUnused", "true");

  const [field, direction] = filters.sort.split(":");
  query.set("SortBy", field);
  query.set("SortDescending", direction === "desc" ? "true" : "false");

  return `/api/media?${query.toString()}`;
}

/** Ekranın kendi adresi — sayfalama ve "temizle" bağlantıları için. */
function screenHref(filters: Filters, page: number): string {
  const query = new URLSearchParams();

  if (filters.search) query.set("q", filters.search);
  if (filters.mediaType) query.set("tur", filters.mediaType);
  if (filters.onlyUnused) query.set("kullanilmayan", "1");
  if (filters.sort !== MEDIA_DEFAULT_SORT) query.set("sira", filters.sort);
  if (page > 1) query.set("page", String(page));

  const serialized = query.toString();
  return serialized ? `${BASE_PATH}?${serialized}` : BASE_PATH;
}

export default async function MediaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filters = readFilters(await searchParams);

  const [listResult, meResult] = await Promise.all([
    apiGet<PagedResult<MediaAssetListItem>>(backendQuery(filters)),
    apiGet<AuthenticatedUser>("/api/auth/me"),
  ]);

  const userInitials = meResult.ok ? meResult.data.initials : "?";

  const items = listResult.ok ? listResult.data.items : [];
  const totalCount = listResult.ok ? listResult.data.totalCount : 0;
  const totalPages = listResult.ok ? listResult.data.totalPages : 0;
  const currentPage = listResult.ok ? listResult.data.page : filters.page;

  const hasFilters =
    filters.search !== "" || filters.mediaType !== null || filters.onlyUnused;

  return (
    <>
      <Topbar
        title="Medya Kütüphanesi"
        crumbs={[{ label: "Panel", href: "/admin/dashboard" }, { label: "Medya" }]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1440px] space-y-6 p-6">
        <MediaUploader />

        <MediaFilters
          value={filters}
          resultCount={listResult.ok ? totalCount : null}
        />

        <section aria-label="Dosyalar">
          {!listResult.ok ? (
            <LoadFailure message={listResult.error} />
          ) : items.length === 0 ? (
            hasFilters ? (
              <FilteredEmptyState href={BASE_PATH} />
            ) : (
              <LibraryEmptyState />
            )
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {items.map((asset) => (
                  <MediaCard key={asset.id} asset={asset} />
                ))}
              </div>

              <Pager
                filters={filters}
                page={currentPage}
                totalPages={totalPages}
                totalCount={totalCount}
                hasPrevious={listResult.data.hasPrevious}
                hasNext={listResult.data.hasNext}
              />
            </>
          )}
        </section>
      </main>
    </>
  );
}

/* ── Sayfalama ─────────────────────────────────────────────────────────── */

function Pager({
  filters,
  page,
  totalPages,
  totalCount,
  hasPrevious,
  hasNext,
}: {
  filters: Filters;
  page: number;
  totalPages: number;
  totalCount: number;
  hasPrevious: boolean;
  hasNext: boolean;
}) {
  if (totalPages <= 1) return null;

  const linkClass =
    "h-9 rounded border border-border-light px-3 text-[13px] font-medium leading-9 text-text-main transition-colors hover:bg-surface-subtle";

  return (
    <nav
      aria-label="Sayfalar"
      className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded border border-border-light bg-card px-5 py-3"
    >
      <p className="text-[12px] tabular-nums text-text-muted">
        Sayfa {numberFormat.format(page)} / {numberFormat.format(totalPages)} ·{" "}
        {numberFormat.format(totalCount)} dosya
      </p>

      <div className="flex items-center gap-2">
        {hasPrevious ? (
          <Link href={screenHref(filters, page - 1)} className={linkClass}>
            Önceki
          </Link>
        ) : (
          <span className={`${linkClass} cursor-not-allowed text-text-faint`}>
            Önceki
          </span>
        )}

        {hasNext ? (
          <Link href={screenHref(filters, page + 1)} className={linkClass}>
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

/* ── Boş durumlar ──────────────────────────────────────────────────────── */

/**
 * Kitaplık gerçekten boş. Filtreli boşluktan AYRI tutulur: birinde yapılacak iş
 * dosya yüklemek, diğerinde filtreyi gevşetmek.
 */
function LibraryEmptyState() {
  return (
    <div className="flex flex-col items-center justify-center rounded border border-border-light bg-card px-6 py-16 text-center">
      <MediaIcon />
      <p className="mt-4 text-[15px] font-medium text-text-main">
        Kitaplık boş
      </p>
      <p className="mx-auto mt-1 max-w-md text-[13px] leading-6 text-text-muted">
        Henüz hiç dosya yüklenmemiş. Yukarıdaki alandan görsel veya PDF
        ekleyebilirsiniz; ürün detay ekranından yüklenen belgeler de burada
        listelenir.
      </p>
    </div>
  );
}

function FilteredEmptyState({ href }: { href: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded border border-border-light bg-card px-6 py-16 text-center">
      <MediaIcon />
      <p className="mt-4 text-[15px] font-medium text-text-main">
        Bu filtreyle dosya yok
      </p>
      <p className="mx-auto mt-1 max-w-md text-[13px] text-text-muted">
        Seçilen tür, arama ve kullanım durumu birleşimine uyan dosya bulunamadı.
      </p>

      <Link
        href={href}
        className="mt-4 inline-flex h-9 items-center rounded border border-border-light px-3 text-[13px] font-medium text-text-main transition-colors hover:bg-surface-subtle"
      >
        Filtreleri temizle
      </Link>
    </div>
  );
}

/**
 * Yükleme hatası — boş durumdan AYRI. "Kayıt yok" ile "veri gelmedi"
 * karıştırılırsa operatör olmayan bir sorunu kovalar ya da gerçeğini görmez.
 */
function LoadFailure({ message }: { message: string }) {
  return (
    <div className="rounded border border-border-light bg-card px-6 py-12 text-center">
      <p className="text-[15px] font-medium text-status-danger-fg">
        Medya listesi yüklenemedi
      </p>
      <p className="mx-auto mt-2 max-w-md rounded border border-border-light bg-surface-subtle p-3 font-mono text-[11px] text-text-muted">
        {message}
      </p>
    </div>
  );
}

/** İnce çizgili boş durum ikonu — illüstrasyon değil, ikon. */
function MediaIcon() {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden
      className="size-10 text-border-light"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.25}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="6" y="10" width="36" height="28" rx="2" />
      <circle cx="16.5" cy="19.5" r="3" />
      <path d="M6 32l9.5-9 7 6.5 6.5-5.5L42 34" />
    </svg>
  );
}
