import type { Metadata } from "next";
import Link from "next/link";
import { apiGet } from "@/lib/api";
import type {
  AuthenticatedUser,
  PagedResult,
  QuoteRequestListItem,
  QuoteRequestStatus,
} from "@/lib/api-types";
import { getQuoteFormOptions } from "@/lib/public-api";
import { Topbar } from "@/components/admin/Topbar";
import { RfqEmptyState, RfqTable } from "@/components/admin/RfqTable";
import { statusLabel } from "@/components/admin/StatusPill";
import { Field } from "@/components/admin/products/FormField";

export const metadata: Metadata = {
  title: "Teklif Talepleri · US Garlic Land",
};

const BASE_PATH = "/admin/quote-requests";

/** Backend varsayılanı 25, üst sınır 200. Satırlar iki satırlık; 25 rahat okunur. */
const PAGE_SIZE = 25;

const numberFormat = new Intl.NumberFormat("tr-TR");

/**
 * Durum seçeneklerinin sırası YAŞAM DÖNGÜSÜ sırasıdır, alfabetik değil.
 * Operatör listeyi "talep hangi aşamada" diye okur; "Beklemede"nin
 * "İnceleniyor"dan önce gelmesi bu okumayı bozar.
 * Etiketler StatusPill'den gelir — rozet ile filtre aynı kelimeyi kullanır.
 */
const STATUS_ORDER: QuoteRequestStatus[] = [
  "New",
  "UnderReview",
  "OnHold",
  "SampleSent",
  "Quoted",
  "Won",
  "Lost",
  "Irrelevant",
];

/**
 * Sıralama seçenekleri.
 *
 * ⚠ DURUMA GÖRE SIRALAMA BİLİNÇLİ OLARAK YOK. Backend `SortBy=Status` kabul
 * ediyor ama enum veritabanında nvarchar tutuluyor: sonuç ALFABETİK sıralanır
 * (yaşam döngüsü sırası değil). Ekranda "duruma göre sırala" yazıp beklenenden
 * başka bir sıra döndürmek operatörü yanıltır — durum için sıralama değil
 * FİLTRE sunuluyor.
 *
 * Değer biçimi "Alan:yön"; boş değer backend varsayılanıdır (CreatedAt, azalan).
 * Yön ayrı bir kutu DEĞİL, etikete yazılı: "azalan" kelimesi tarihte, firma
 * adında ve tutarda üç ayrı şey demektir.
 */
const SORT_OPTIONS = [
  { value: "CreatedAt:asc", label: "Tarih — eski → yeni" },
  { value: "CompanyLegalName:asc", label: "Firma — A → Z" },
  { value: "CompanyLegalName:desc", label: "Firma — Z → A" },
  { value: "EstimatedValueEur:desc", label: "Tahmini değer — yüksek → düşük" },
  { value: "EstimatedValueEur:asc", label: "Tahmini değer — düşük → yüksek" },
] as const;

const SORT_VALUES = new Set<string>(SORT_OPTIONS.map((option) => option.value));

/**
 * Filtre kontrolleri FormField'ın `control()` sınıfını KULLANMAZ: orada boş
 * alan KESİKLİ kenarlık alır ve bu, tasarım sisteminde "zorunlu ama henüz
 * doldurulmamış" demektir. Filtrede boşluk normaldir — "tümü" anlamına gelir.
 */
const FILTER_CONTROL =
  "h-input w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main transition-colors duration-[120ms] placeholder:text-text-faint focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2";

/* ── searchParams okuma ───────────────────────────────────────────────── */

interface Filters {
  search: string;
  status: QuoteRequestStatus | "";
  countryId: number | null;
  /**
   * Tarih aralığı — "yyyy-aa-gg" ya da boş.
   *
   * Backend CreatedFrom/CreatedTo alanlarını zaten kabul ediyordu ama ekranda
   * karşılığı yoktu: "geçen ayın talepleri" sorusunun cevabı yalnızca sayfa
   * sayfa gezerek bulunabiliyordu. Sınır DAHİLDİR; CreatedTo verilen günün
   * sonuna kadar sayar (QuoteRequestListQuery).
   */
  createdFrom: string;
  createdTo: string;
  /** "Alan:yön" ya da boş (backend varsayılanı). */
  sort: string;
  page: number;
}

/**
 * `<input type="date">` her zaman "yyyy-aa-gg" üretir, ama adres çubuğuna elle
 * bir şey yazılabilir. Biçimi tutmayan değer sessizce DÜŞER: geçersiz bir tarih
 * backend'e gidip 400 döndürmesin, ekran filtresiz açılsın.
 *
 * Takvimsel geçerlilik de kontrol edilir — "2026-02-31" desene uyar ama böyle
 * bir gün yoktur ve Date onu 3 Mart'a kaydırırdı.
 */
function readDate(raw: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return "";

  const parsed = new Date(`${raw}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return "";

  return parsed.toISOString().slice(0, 10) === raw ? raw : "";
}

/** Aynı anahtar iki kez gelirse ilki kazanır; dizi hâli sessizce çökmemeli. */
function firstValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

function readFilters(
  params: Record<string, string | string[] | undefined>,
): Filters {
  const statusRaw = firstValue(params.status);
  const countryRaw = Number.parseInt(firstValue(params.country), 10);
  const pageRaw = Number.parseInt(firstValue(params.page), 10);
  const sortRaw = firstValue(params.sort);

  /*
   * Ters aralık ("başlangıç > bitiş") HATA DEĞİL, boş sonuçtur — ama kullanıcı
   * çoğunlukla iki kutuyu karıştırmıştır. Değerleri yer değiştirmek yerine
   * OLDUĞU GİBİ bırakıyoruz: sessizce düzeltilen bir filtre, ekranın neden o
   * sonucu gösterdiğini anlaşılmaz kılar. Ekranda uyarı satırı gösterilir.
   */
  const createdFrom = readDate(firstValue(params.from));
  const createdTo = readDate(firstValue(params.to));

  return {
    // 200 karakter backend'in Search alanı için fazlasıyla yeterli; adres
    // çubuğundan gelen uzun çöp dizeyi sorguya taşımanın anlamı yok.
    search: firstValue(params.q).trim().slice(0, 200),
    createdFrom,
    createdTo,
    // Tanınmayan durum sessizce düşer: uydurma bir enum backend'e gitmez.
    status: (STATUS_ORDER as string[]).includes(statusRaw)
      ? (statusRaw as QuoteRequestStatus)
      : "",
    countryId:
      Number.isInteger(countryRaw) && countryRaw > 0 ? countryRaw : null,
    sort: SORT_VALUES.has(sortRaw) ? sortRaw : "",
    page: Number.isInteger(pageRaw) && pageRaw > 0 ? pageRaw : 1,
  };
}

/** Ekranın kendi adresi — sayfalama bağlantıları ve "temizle" için. */
function screenHref(filters: Filters, page: number): string {
  const query = new URLSearchParams();

  if (filters.search) query.set("q", filters.search);
  if (filters.status) query.set("status", filters.status);
  if (filters.countryId !== null) {
    query.set("country", String(filters.countryId));
  }
  if (filters.createdFrom) query.set("from", filters.createdFrom);
  if (filters.createdTo) query.set("to", filters.createdTo);
  if (filters.sort) query.set("sort", filters.sort);
  if (page > 1) query.set("page", String(page));

  const serialized = query.toString();
  return serialized ? `${BASE_PATH}?${serialized}` : BASE_PATH;
}

/** Backend sorgusu. Alan adları QuoteRequestListQuery ile birebir. */
function backendQuery(filters: Filters): string {
  const query = new URLSearchParams({
    Page: String(filters.page),
    PageSize: String(PAGE_SIZE),
  });

  if (filters.search) query.set("Search", filters.search);
  if (filters.status) query.set("Status", filters.status);
  if (filters.countryId !== null) {
    query.set("CountryId", String(filters.countryId));
  }
  // Sadece GÜN gönderilir, saat yok: backend CreatedTo'yu günün sonuna kadar
  // sayıyor. Buradan "T00:00:00" eklemek son günü tamamen dışarıda bırakırdı.
  if (filters.createdFrom) query.set("CreatedFrom", filters.createdFrom);
  if (filters.createdTo) query.set("CreatedTo", filters.createdTo);

  if (filters.sort) {
    const [field, direction] = filters.sort.split(":");
    query.set("SortBy", field);
    query.set("SortDescending", direction === "desc" ? "true" : "false");
  }

  return `/api/quoterequests?${query.toString()}`;
}

/* ── Sayfa ────────────────────────────────────────────────────────────── */

export default async function QuoteRequestsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filters = readFilters(await searchParams);

  /*
   * Ülke listesinin kaynağı PUBLIC uç.
   *
   * Panelde ülke referans listesi ucu YOK (CountriesController yazılmadı —
   * bkz. PublicCatalogController.GetQuoteFormOptions üzerindeki not). Tek
   * gerçek kaynak teklif formunun açılır liste ucu. Alternatifler, ülke
   * filtresini hiç sunmamak ya da yalnızca o sayfadaki satırlardan ülke
   * türetmekti; ikincisi "listede görünmeyen ülke filtrelenemez" gibi sessiz
   * bir yalan üretirdi. Panel ucu yazıldığında burada YALNIZCA bu çağrı değişir.
   *
   * Uç null dönerse ülke kutusu devre dışı kalır ve SEBEBİ yazılı gösterilir;
   * tıklandığında hiçbir şey yapmayan sessiz bir kontrol bırakılmaz.
   */
  const [listResult, meResult, formOptions] = await Promise.all([
    apiGet<PagedResult<QuoteRequestListItem>>(backendQuery(filters)),
    apiGet<AuthenticatedUser>("/api/auth/me"),
    getQuoteFormOptions("tr"),
  ]);

  /*
   * ATANAN KİŞİ FİLTRESİ YOK. Backend `AssignedUserId` kabul ediyor ama
   * kullanıcıları listeleyen bir uç yazılmadı (UsersController yok, yalnızca
   * /api/auth/me var) — açılır listeyi dolduracak isim kaynağı bulunmuyor.
   * Boş bir kutu koymaktansa hiç koymuyoruz; atanan kişi tabloda baş harfleriyle
   * görünüyor. Uç geldiğinde buraya bir filtre daha eklenir.
   */
  const userInitials = meResult.ok ? meResult.data.initials : "?";

  const items = listResult.ok ? listResult.data.items : [];
  const totalCount = listResult.ok ? listResult.data.totalCount : 0;
  const totalPages = listResult.ok ? listResult.data.totalPages : 0;
  const hasPrevious = listResult.ok && listResult.data.hasPrevious;
  const hasNext = listResult.ok && listResult.data.hasNext;

  // Ülkeler iş önceliğine (SortOrder) göre geliyor; 100+ satırlık bir açılır
  // listede operatör alfabetik arar. Türkçe harf sırası için "tr" kıyaslayıcı.
  const countries = formOptions
    ? [...formOptions.countries].sort((a, b) =>
        a.nameTr.localeCompare(b.nameTr, "tr"),
      )
    : [];

  // Adreste pasif/bilinmeyen bir ülke kimliği varsa kutu boş görünür ama filtre
  // uygulanmış olurdu. Kimlik ayrı bir seçenek olarak gösterilir.
  const selectedCountryKnown =
    filters.countryId === null ||
    countries.some((country) => country.id === filters.countryId);

  const hasRowFilters =
    filters.search !== "" ||
    filters.status !== "" ||
    filters.countryId !== null ||
    filters.createdFrom !== "" ||
    filters.createdTo !== "";
  const hasAnyParam = hasRowFilters || filters.sort !== "" || filters.page > 1;

  // Ters aralık: sonuç boş gelir ve sebebi ekranda söylenir.
  const invertedRange =
    filters.createdFrom !== "" &&
    filters.createdTo !== "" &&
    filters.createdFrom > filters.createdTo;

  /*
   * Aralık metni İSTEDİĞİMİZ değil, SUNUCUNUN döndürdüğü sayfa ve sayfa
   * boyutundan hesaplanır. Backend PageSize'ı kırparsa (üst sınır 200)
   * "26–50 / 137" yazıp 25 satır göstermeyiz.
   */
  const currentPage = listResult.ok ? listResult.data.page : filters.page;
  const pageSize = listResult.ok ? listResult.data.pageSize : PAGE_SIZE;

  const firstRowIndex = (currentPage - 1) * pageSize + 1;
  const lastRowIndex = firstRowIndex + items.length - 1;

  return (
    <>
      <Topbar
        title="Teklif Talepleri"
        crumbs={[
          { label: "Panel", href: "/admin/dashboard" },
          { label: "Teklif Talepleri" },
        ]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1440px] p-6">
        <section className="overflow-hidden rounded border border-border-light bg-card">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border-light px-6 py-4">
            <div>
              <h2 className="text-[15px] font-semibold text-text-main">
                Gelen Talepler
              </h2>
              <p className="mt-0.5 text-[12px] text-text-muted">
                {!listResult.ok
                  ? "Liste yüklenemedi"
                  : totalCount === 0
                    ? hasRowFilters
                      ? "Filtreyle eşleşen kayıt yok"
                      : "Kayıt yok"
                    : `${numberFormat.format(totalCount)} kayıt · sayfa ${numberFormat.format(
                        currentPage,
                      )} / ${numberFormat.format(Math.max(totalPages, 1))}`}
              </p>
            </div>

            {listResult.ok && hasRowFilters && (
              <span className="inline-flex h-[22px] items-center gap-1.5 rounded-badge bg-status-info-bg px-2 text-[11px] font-semibold text-status-info-fg">
                <span
                  aria-hidden
                  className="size-1.5 rounded-full bg-status-info-fg"
                />
                Filtre uygulandı
              </span>
            )}
          </header>

          {/*
            Filtreler ADRESTE taşınır: sayfa sunucu bileşeni, form düz GET.
            Böylece filtrelenmiş liste kopyalanıp paylaşılabilir, geri tuşu
            çalışır ve JavaScript olmadan da ekran işler.
            Formda `page` alanı YOKTUR — filtre değişince ilk sayfaya dönmek
            doğru davranıştır, 7. sayfada boş sonuç göstermek değil.
          */}
          <form
            method="get"
            action={BASE_PATH}
            className="flex flex-wrap items-end gap-3 border-b border-border-light px-6 py-4"
          >
            <Field
              label="Ara"
              htmlFor="rfq-q"
              className="min-w-[220px] flex-1 basis-[280px]"
            >
              <input
                id="rfq-q"
                name="q"
                type="search"
                defaultValue={filters.search}
                placeholder="Firma adı, referans no veya e-posta"
                className={FILTER_CONTROL}
              />
            </Field>

            <Field label="Durum" htmlFor="rfq-status" className="w-[180px]">
              <select
                id="rfq-status"
                name="status"
                defaultValue={filters.status}
                className={FILTER_CONTROL}
              >
                <option value="">Tümü</option>
                {STATUS_ORDER.map((status) => (
                  <option key={status} value={status}>
                    {statusLabel(status)}
                  </option>
                ))}
              </select>
            </Field>

            <Field
              label="Ülke"
              htmlFor="rfq-country"
              className="w-[200px]"
              note={
                countries.length === 0
                  ? "Ülke listesi alınamadı — filtre kapalı"
                  : undefined
              }
            >
              <select
                id="rfq-country"
                name="country"
                defaultValue={
                  filters.countryId === null ? "" : String(filters.countryId)
                }
                disabled={countries.length === 0}
                aria-disabled={countries.length === 0}
                title={
                  countries.length === 0
                    ? "Ülke listesi alınamadı: /api/public/quote-form-options yanıt vermedi."
                    : undefined
                }
                className={`${FILTER_CONTROL} disabled:cursor-not-allowed disabled:text-text-faint`}
              >
                <option value="">Tüm ülkeler</option>
                {countries.map((country) => (
                  <option key={country.id} value={country.id}>
                    {country.nameTr}
                  </option>
                ))}
                {!selectedCountryKnown && (
                  <option value={String(filters.countryId)}>
                    Ülke #{filters.countryId} (listede yok)
                  </option>
                )}
              </select>
            </Field>

            {/*
              Tarih aralığı iki ayrı alan. Tek bir "son 30 gün" açılır listesi
              yerine gerçek aralık: operatörün sorusu çoğunlukla "geçen ay" ya
              da "fuardan bu yana" gibi sabit bir pencere, göreli bir süre değil.
              max/min birbirine bağlanır — tarayıcı ters aralığı seçtirmez, ama
              adresten gelen değer yine de sunucuda kontrol edilir.
            */}
            <Field label="Başlangıç" htmlFor="rfq-from" className="w-[160px]">
              <input
                id="rfq-from"
                name="from"
                type="date"
                defaultValue={filters.createdFrom}
                max={filters.createdTo || undefined}
                className={FILTER_CONTROL}
              />
            </Field>

            <Field label="Bitiş" htmlFor="rfq-to" className="w-[160px]">
              <input
                id="rfq-to"
                name="to"
                type="date"
                defaultValue={filters.createdTo}
                min={filters.createdFrom || undefined}
                className={FILTER_CONTROL}
              />
            </Field>

            <Field label="Sıralama" htmlFor="rfq-sort" className="w-[240px]">
              <select
                id="rfq-sort"
                name="sort"
                defaultValue={filters.sort}
                className={FILTER_CONTROL}
              >
                <option value="">Tarih — yeni → eski</option>
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className={`h-input rounded bg-sage-deep px-4 text-[13px] font-semibold text-white transition-colors duration-[120ms] hover:bg-sage-secondary ${FOCUS}`}
              >
                Filtrele
              </button>

              {/* "Temizle" yalnızca temizlenecek bir şey varken görünür:
                  hiçbir şey yapmayacak bir kontrol ekranda durmaz. */}
              {hasAnyParam && (
                <Link
                  href={BASE_PATH}
                  className={`inline-flex h-input items-center rounded border border-border-light px-3 text-[13px] text-text-muted transition-colors duration-[120ms] hover:text-text-main ${FOCUS}`}
                >
                  Temizle
                </Link>
              )}
            </div>
          </form>

          {invertedRange && (
            <p
              role="status"
              className="border-b border-border-light bg-status-warning-bg px-6 py-2.5 text-[12px] text-status-warning-fg"
            >
              Başlangıç tarihi bitiş tarihinden sonra: bu aralık hiçbir kaydı
              kapsamaz. İki alanı yer değiştirmeyi deneyin.
            </p>
          )}

          {/*
            Boşluk hâlleri birbirine KARIŞTIRILMAZ:
            veri gelmedi (hata) · aralık dışı sayfa · filtre eşleşmedi · hiç kayıt yok.
          */}
          {!listResult.ok ? (
            <LoadFailure message={listResult.error} />
          ) : items.length === 0 ? (
            totalCount > 0 ? (
              <OutOfRangePage
                href={screenHref(filters, 1)}
                totalPages={totalPages}
              />
            ) : hasRowFilters ? (
              <FilteredEmptyState href={BASE_PATH} />
            ) : (
              <RfqEmptyState />
            )
          ) : (
            /*
              Tablo dashboard ile AYNI bileşen. Sütunlar (tarih + yaş, firma +
              referans, ülke, ürün adedi, hacim, şartlar, tahmini değer, durum,
              sahip) orada zaten tanımlı; ikinci bir kopya iki ekranın zamanla
              birbirinden ayrılması demekti. Tek fark satırın tıklanabilir olması.
            */
            <RfqTable items={items} rowHrefBase={BASE_PATH} />
          )}

          {listResult.ok && items.length > 0 && (
            <nav
              aria-label="Sayfalama"
              className="flex flex-wrap items-center justify-between gap-3 border-t border-row-rule px-6 py-3"
            >
              <p className="text-[12px] text-text-muted">
                <span className="tabular-nums">
                  {numberFormat.format(firstRowIndex)}–
                  {numberFormat.format(lastRowIndex)}
                </span>{" "}
                / {numberFormat.format(totalCount)} kayıt
              </p>

              <div className="flex items-center gap-2">
                <PageLink
                  href={screenHref(filters, filters.page - 1)}
                  enabled={hasPrevious}
                  disabledReason="İlk sayfadasınız"
                  label="Önceki"
                />

                <span className="px-1 text-[12px] tabular-nums text-text-muted">
                  {numberFormat.format(currentPage)} /{" "}
                  {numberFormat.format(Math.max(totalPages, 1))}
                </span>

                <PageLink
                  href={screenHref(filters, filters.page + 1)}
                  enabled={hasNext}
                  disabledReason="Son sayfadasınız"
                  label="Sonraki"
                />
              </div>
            </nav>
          )}
        </section>
      </main>
    </>
  );
}

/* ── Yardımcı bileşenler ──────────────────────────────────────────────── */

/**
 * Sayfalama bağlantısı. Gidilecek sayfa yoksa BAĞLANTI DEĞİL, sebebi yazılı
 * pasif bir metin olur — tıklayınca hiçbir şey yapmayan buton bırakılmaz.
 */
function PageLink({
  href,
  enabled,
  disabledReason,
  label,
}: {
  href: string;
  enabled: boolean;
  disabledReason: string;
  label: string;
}) {
  const shape =
    "inline-flex h-8 items-center rounded border px-3 text-[12px] font-medium transition-colors duration-[120ms]";

  if (!enabled) {
    return (
      <span
        aria-disabled="true"
        title={disabledReason}
        className={`${shape} cursor-not-allowed border-row-rule text-text-faint`}
      >
        {label}
      </span>
    );
  }

  return (
    <Link
      href={href}
      className={`${shape} border-border-light text-text-main hover:bg-surface-subtle ${FOCUS}`}
    >
      {label}
    </Link>
  );
}

/**
 * Yükleme hatası — boş durumdan AYRI. Genel "bir hata oluştu" metni yazılmaz;
 * backend'in ProblemDetails mesajı olduğu gibi gösterilir, aksi hâlde operatör
 * neyin bozulduğunu öğrenemez.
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

/** Filtre eşleşmedi — "hiç kayıt yok" DEĞİL. Veri duruyor, sorgu daraltıyor. */
function FilteredEmptyState({ href }: { href: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <svg
        aria-hidden
        viewBox="0 0 48 48"
        className="size-10 text-border-light"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <path d="M10 12h28L27 25v10l-6 3V25z" />
      </svg>

      <p className="mt-4 text-[15px] font-medium text-text-main">
        Bu filtrelerle eşleşen talep yok
      </p>
      <p className="mt-1 max-w-md text-[13px] text-text-muted">
        Kayıtlar duruyor; seçtiğiniz ölçütleri hiçbir talep karşılamıyor.
      </p>

      <Link
        href={href}
        className={`mt-4 inline-flex h-input items-center rounded border border-border-light px-3 text-[13px] text-text-main transition-colors duration-[120ms] hover:bg-surface-subtle ${FOCUS}`}
      >
        Filtreleri temizle
      </Link>
    </div>
  );
}

/** Aralık dışı sayfa: adreste 9. sayfa yazıyor ama liste 3 sayfa. */
function OutOfRangePage({
  href,
  totalPages,
}: {
  href: string;
  totalPages: number;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <p className="text-[15px] font-medium text-text-main">
        Bu sayfada kayıt yok
      </p>
      <p className="mt-1 max-w-md text-[13px] text-text-muted">
        Liste {numberFormat.format(Math.max(totalPages, 1))} sayfa; istenen sayfa
        bunun dışında.
      </p>

      <Link
        href={href}
        className={`mt-4 inline-flex h-input items-center rounded border border-border-light px-3 text-[13px] text-text-main transition-colors duration-[120ms] hover:bg-surface-subtle ${FOCUS}`}
      >
        İlk sayfaya dön
      </Link>
    </div>
  );
}
