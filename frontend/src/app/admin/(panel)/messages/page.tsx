import type { Metadata } from "next";
import Link from "next/link";
import { apiGet } from "@/lib/api";
import type {
  AuthenticatedUser,
  ContactMessageListItem,
  ContactMessageStatus,
  ContactSubject,
  PagedResult,
} from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";
import { Field } from "@/components/admin/products/FormField";
import {
  MESSAGE_STATUS_ORDER,
  MessageStatusPill,
  SUBJECT_ORDER,
  messageStatusLabel,
  subjectLabel,
} from "@/components/admin/messages/MessagePill";
import { formatDateTime } from "@/components/admin/rfq/format";

export const metadata: Metadata = {
  title: "Mesajlar · US Garlic Land",
};

/**
 * Gelen kutusu — /admin/messages (kasa: Mesajlar §6).
 *
 * Teklif Talepleri listesiyle aynı kalıp: filtreler ADRESTE (?q=&status=…),
 * sayfa sunucu bileşeni, form düz GET. Sıralama sabittir (en yeni üstte) —
 * gelen kutusu başka türlü okunmaz, seçenek sunmak yalnızca gürültü olurdu.
 *
 * Okunmamış satır KALIN yazılır (e-posta istemcisi kalıbı). Renk tek taşıyıcı
 * değil: rozet de "Yeni" der.
 */

const BASE_PATH = "/admin/messages";
const PAGE_SIZE = 25;
const numberFormat = new Intl.NumberFormat("tr-TR");

const FILTER_CONTROL =
  "h-input w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main transition-colors duration-[120ms] placeholder:text-text-faint focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2";

const STATUS_SET = new Set<string>(MESSAGE_STATUS_ORDER);
const SUBJECT_SET = new Set<string>(SUBJECT_ORDER);

interface Filters {
  search: string;
  status: ContactMessageStatus | "";
  subject: ContactSubject | "";
  createdFrom: string;
  createdTo: string;
  page: number;
}

function firstValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

function readDate(raw: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return "";
  const parsed = new Date(`${raw}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toISOString().slice(0, 10) === raw ? raw : "";
}

function readFilters(params: Record<string, string | string[] | undefined>): Filters {
  const statusRaw = firstValue(params.status);
  const subjectRaw = firstValue(params.subject);
  const pageRaw = Number.parseInt(firstValue(params.page), 10);

  return {
    search: firstValue(params.q).slice(0, 200),
    status: STATUS_SET.has(statusRaw) ? (statusRaw as ContactMessageStatus) : "",
    subject: SUBJECT_SET.has(subjectRaw) ? (subjectRaw as ContactSubject) : "",
    createdFrom: readDate(firstValue(params.from)),
    createdTo: readDate(firstValue(params.to)),
    page: Number.isInteger(pageRaw) && pageRaw > 0 ? pageRaw : 1,
  };
}

function screenHref(filters: Filters, page: number): string {
  const query = new URLSearchParams();
  if (filters.search) query.set("q", filters.search);
  if (filters.status) query.set("status", filters.status);
  if (filters.subject) query.set("subject", filters.subject);
  if (filters.createdFrom) query.set("from", filters.createdFrom);
  if (filters.createdTo) query.set("to", filters.createdTo);
  if (page > 1) query.set("page", String(page));
  const serialized = query.toString();
  return serialized ? `${BASE_PATH}?${serialized}` : BASE_PATH;
}

/** Alan adları ContactMessageListQuery ile birebir. */
function backendQuery(filters: Filters): string {
  const query = new URLSearchParams({ Page: String(filters.page), PageSize: String(PAGE_SIZE) });
  if (filters.search) query.set("Search", filters.search);
  if (filters.status) query.set("Status", filters.status);
  if (filters.subject) query.set("Subject", filters.subject);
  if (filters.createdFrom) query.set("CreatedFrom", filters.createdFrom);
  if (filters.createdTo) query.set("CreatedTo", filters.createdTo);
  return `/api/contactmessages?${query.toString()}`;
}

export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filters = readFilters(await searchParams);

  const [listResult, meResult] = await Promise.all([
    apiGet<PagedResult<ContactMessageListItem>>(backendQuery(filters)),
    apiGet<AuthenticatedUser>("/api/auth/me"),
  ]);

  const userInitials = meResult.ok ? meResult.data.initials : "?";

  const items = listResult.ok ? listResult.data.items : [];
  const totalCount = listResult.ok ? listResult.data.totalCount : 0;
  const totalPages = listResult.ok ? listResult.data.totalPages : 0;
  const hasPrevious = listResult.ok && listResult.data.hasPrevious;
  const hasNext = listResult.ok && listResult.data.hasNext;

  const hasRowFilters =
    filters.search !== "" ||
    filters.status !== "" ||
    filters.subject !== "" ||
    filters.createdFrom !== "" ||
    filters.createdTo !== "";
  const hasAnyParam = hasRowFilters || filters.page > 1;

  const invertedRange =
    filters.createdFrom !== "" && filters.createdTo !== "" && filters.createdFrom > filters.createdTo;

  const currentPage = listResult.ok ? listResult.data.page : filters.page;
  const pageSize = listResult.ok ? listResult.data.pageSize : PAGE_SIZE;
  const firstRowIndex = (currentPage - 1) * pageSize + 1;
  const lastRowIndex = firstRowIndex + items.length - 1;

  // 403: rol yetmiyor (ContentEditor/Translator). Bunu "liste yüklenemedi"
  // diye göstermek yanıltır; sebep yazılır.
  const forbidden = !listResult.ok && listResult.status === 403;

  return (
    <>
      <Topbar
        title="Mesajlar"
        crumbs={[{ label: "Panel", href: "/admin/dashboard" }, { label: "Mesajlar" }]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1440px] p-6">
        <section className="overflow-hidden rounded border border-border-light bg-card">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border-light px-6 py-4">
            <div>
              <h2 className="text-[15px] font-semibold text-text-main">Gelen Kutusu</h2>
              <p className="mt-0.5 text-[12px] text-text-muted">
                {!listResult.ok
                  ? "Liste yüklenemedi"
                  : totalCount === 0
                    ? hasRowFilters
                      ? "Filtreyle eşleşen mesaj yok"
                      : "Mesaj yok"
                    : `${numberFormat.format(totalCount)} mesaj · sayfa ${numberFormat.format(currentPage)} / ${numberFormat.format(Math.max(totalPages, 1))}`}
              </p>
            </div>

            {listResult.ok && hasRowFilters && (
              <span className="inline-flex h-[22px] items-center gap-1.5 rounded-badge bg-status-info-bg px-2 text-[11px] font-semibold text-status-info-fg">
                <span aria-hidden className="size-1.5 rounded-full bg-status-info-fg" />
                Filtre uygulandı
              </span>
            )}
          </header>

          <form
            method="get"
            action={BASE_PATH}
            className="flex flex-wrap items-end gap-3 border-b border-border-light px-6 py-4"
          >
            <Field label="Ara" htmlFor="msg-q" className="min-w-[220px] flex-1 basis-[280px]">
              <input
                id="msg-q"
                name="q"
                type="search"
                defaultValue={filters.search}
                placeholder="Ad, e-posta veya mesaj metni"
                className={FILTER_CONTROL}
              />
            </Field>

            <Field label="Durum" htmlFor="msg-status" className="w-[160px]">
              <select id="msg-status" name="status" defaultValue={filters.status} className={FILTER_CONTROL}>
                <option value="">Tümü</option>
                {MESSAGE_STATUS_ORDER.map((status) => (
                  <option key={status} value={status}>
                    {messageStatusLabel(status)}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Konu" htmlFor="msg-subject" className="w-[240px]">
              <select id="msg-subject" name="subject" defaultValue={filters.subject} className={FILTER_CONTROL}>
                <option value="">Tüm konular</option>
                {SUBJECT_ORDER.map((subject) => (
                  <option key={subject} value={subject}>
                    {subjectLabel(subject)}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Başlangıç" htmlFor="msg-from" className="w-[160px]">
              <input
                id="msg-from"
                name="from"
                type="date"
                defaultValue={filters.createdFrom}
                max={filters.createdTo || undefined}
                className={FILTER_CONTROL}
              />
            </Field>

            <Field label="Bitiş" htmlFor="msg-to" className="w-[160px]">
              <input
                id="msg-to"
                name="to"
                type="date"
                defaultValue={filters.createdTo}
                min={filters.createdFrom || undefined}
                className={FILTER_CONTROL}
              />
            </Field>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className={`h-input rounded bg-sage-deep px-4 text-[13px] font-semibold text-white transition-colors duration-[120ms] hover:bg-sage-secondary ${FOCUS}`}
              >
                Filtrele
              </button>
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
            <p role="status" className="border-b border-border-light bg-status-warning-bg px-6 py-2.5 text-[12px] text-status-warning-fg">
              Başlangıç tarihi bitiş tarihinden sonra: bu aralık hiçbir kaydı kapsamaz.
            </p>
          )}

          {!listResult.ok ? (
            forbidden ? (
              <Forbidden />
            ) : (
              <LoadFailure message={listResult.error} />
            )
          ) : items.length === 0 ? (
            totalCount > 0 ? (
              <OutOfRangePage href={screenHref(filters, 1)} totalPages={totalPages} />
            ) : hasRowFilters ? (
              <FilteredEmptyState href={BASE_PATH} />
            ) : (
              <EmptyInbox />
            )
          ) : (
            <MessagesTable items={items} />
          )}

          {listResult.ok && items.length > 0 && (
            <nav
              aria-label="Sayfalama"
              className="flex flex-wrap items-center justify-between gap-3 border-t border-row-rule px-6 py-3"
            >
              <p className="text-[12px] text-text-muted">
                <span className="tabular-nums">
                  {numberFormat.format(firstRowIndex)}–{numberFormat.format(lastRowIndex)}
                </span>{" "}
                / {numberFormat.format(totalCount)} mesaj
              </p>
              <div className="flex items-center gap-2">
                <PageLink href={screenHref(filters, filters.page - 1)} enabled={hasPrevious} disabledReason="İlk sayfadasınız" label="Önceki" />
                <span className="px-1 text-[12px] tabular-nums text-text-muted">
                  {numberFormat.format(currentPage)} / {numberFormat.format(Math.max(totalPages, 1))}
                </span>
                <PageLink href={screenHref(filters, filters.page + 1)} enabled={hasNext} disabledReason="Son sayfadasınız" label="Sonraki" />
              </div>
            </nav>
          )}
        </section>
      </main>
    </>
  );
}

/* ── Tablo ────────────────────────────────────────────────────────────── */

function MessagesTable({ items }: { items: ContactMessageListItem[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[880px] border-collapse text-[13px]">
        <thead>
          <tr className="border-b border-row-rule text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
            <th scope="col" className="px-6 py-2.5">Gönderen</th>
            <th scope="col" className="px-3 py-2.5">Konu</th>
            <th scope="col" className="px-3 py-2.5">Mesaj</th>
            <th scope="col" className="px-3 py-2.5">Dil</th>
            <th scope="col" className="px-3 py-2.5">Tarih</th>
            <th scope="col" className="px-3 py-2.5">Durum</th>
            <th scope="col" className="px-6 py-2.5">İlgilenen</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const unread = item.status === "New";
            const href = `${BASE_PATH}/${item.id}`;
            return (
              <tr
                key={item.id}
                className={`border-b border-row-rule transition-colors duration-[120ms] last:border-b-0 hover:bg-surface-subtle ${unread ? "bg-card" : ""}`}
              >
                <td className="px-6 py-3 align-top">
                  <Link href={href} className={`block text-text-main ${unread ? "font-semibold" : "font-medium"}`}>
                    {item.fullName}
                  </Link>
                  {item.company && (
                    <span className="mt-0.5 block text-[12px] text-text-muted">{item.company}</span>
                  )}
                  <span className="mt-0.5 block font-mono text-[11px] text-text-muted" dir="ltr">
                    {item.email}
                  </span>
                </td>
                <td className="px-3 py-3 align-top text-text-muted">{subjectLabel(item.subject)}</td>
                <td className="max-w-[360px] px-3 py-3 align-top">
                  <Link href={href} className={`line-clamp-2 text-text-main ${unread ? "font-medium" : ""}`}>
                    {/* React metni kaçışlar: ziyaretçinin HTML'i asla çalışmaz (kasa §4.2). */}
                    {item.preview || <span className="text-text-faint">(boş)</span>}
                  </Link>
                </td>
                <td className="px-3 py-3 align-top">
                  {item.submittedLanguageCode ? (
                    <span className="inline-flex h-[20px] items-center rounded-badge border border-border-light px-1.5 font-mono text-[11px] uppercase text-text-muted">
                      {item.submittedLanguageCode}
                    </span>
                  ) : (
                    <span className="text-text-faint">—</span>
                  )}
                </td>
                <td className="whitespace-nowrap px-3 py-3 align-top tabular-nums text-text-muted">
                  {formatDateTime(item.createdAt) ?? "—"}
                </td>
                <td className="px-3 py-3 align-top">
                  <MessageStatusPill status={item.status} />
                </td>
                <td className="px-6 py-3 align-top text-text-muted">
                  {item.handledByFullName ?? <span className="text-text-faint">—</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ── Yardımcılar ──────────────────────────────────────────────────────── */

function PageLink({ href, enabled, disabledReason, label }: { href: string; enabled: boolean; disabledReason: string; label: string }) {
  const shape = "inline-flex h-8 items-center rounded border px-3 text-[12px] font-medium transition-colors duration-[120ms]";
  if (!enabled) {
    return (
      <span aria-disabled="true" title={disabledReason} className={`${shape} cursor-not-allowed border-row-rule text-text-faint`}>
        {label}
      </span>
    );
  }
  return (
    <Link href={href} className={`${shape} border-border-light text-text-main hover:bg-surface-subtle ${FOCUS}`}>
      {label}
    </Link>
  );
}

function LoadFailure({ message }: { message: string }) {
  return (
    <div className="px-6 py-12 text-center">
      <p className="text-[15px] font-medium text-status-danger-fg">Mesaj listesi yüklenemedi</p>
      <p className="mx-auto mt-2 max-w-md rounded border border-border-light bg-surface-subtle p-3 font-mono text-[11px] text-text-muted">
        {message}
      </p>
    </div>
  );
}

function Forbidden() {
  return (
    <div className="px-6 py-12 text-center">
      <p className="text-[15px] font-medium text-text-main">Bu ekran için yetkiniz yok</p>
      <p className="mx-auto mt-1 max-w-md text-[13px] text-text-muted">
        Gelen kutusunu yalnızca Admin ve İhracat Operatörü rolleri görebilir; ziyaretçi verisi içerir.
      </p>
    </div>
  );
}

function FilteredEmptyState({ href }: { href: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <p className="text-[15px] font-medium text-text-main">Bu filtrelerle eşleşen mesaj yok</p>
      <p className="mt-1 max-w-md text-[13px] text-text-muted">Kayıtlar duruyor; seçtiğiniz ölçütleri hiçbir mesaj karşılamıyor.</p>
      <Link href={href} className={`mt-4 inline-flex h-input items-center rounded border border-border-light px-3 text-[13px] text-text-main transition-colors duration-[120ms] hover:bg-surface-subtle ${FOCUS}`}>
        Filtreleri temizle
      </Link>
    </div>
  );
}

function OutOfRangePage({ href, totalPages }: { href: string; totalPages: number }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <p className="text-[15px] font-medium text-text-main">Bu sayfada kayıt yok</p>
      <p className="mt-1 max-w-md text-[13px] text-text-muted">
        Liste {numberFormat.format(Math.max(totalPages, 1))} sayfa; istenen sayfa bunun dışında.
      </p>
      <Link href={href} className={`mt-4 inline-flex h-input items-center rounded border border-border-light px-3 text-[13px] text-text-main transition-colors duration-[120ms] hover:bg-surface-subtle ${FOCUS}`}>
        İlk sayfaya dön
      </Link>
    </div>
  );
}

function EmptyInbox() {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <svg aria-hidden viewBox="0 0 48 48" className="size-10 text-border-light" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M8 14h32v20H8z" />
        <path d="M8 14l16 12 16-12" />
      </svg>
      <p className="mt-4 text-[15px] font-medium text-text-main">Gelen kutusu boş</p>
      <p className="mt-1 max-w-md text-[13px] text-text-muted">
        Sitedeki iletişim formundan gönderilen mesajlar burada listelenir.
      </p>
    </div>
  );
}
