import type { Metadata } from "next";
import Link from "next/link";
import { apiGet } from "@/lib/api";
import type {
  AuthenticatedUser,
  PackagingFormat,
  PagedResult,
  ProductListItem,
  SizeGrade,
} from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";
import {
  MissingCountBadge,
  ProductStatusPill,
} from "@/components/admin/products/FormField";

export const metadata: Metadata = {
  title: "Ürünler · US Garlic Land",
};

const PAGE_SIZE = 50;

const numberFormat = new Intl.NumberFormat("tr-TR");

const PACKAGING_LABEL: Record<PackagingFormat, string> = {
  WithStalk: "Saplı",
  Stemless: "Sapsız",
  Peeled: "Soyulmuş",
  Powder: "Toz",
};

const SIZE_LABEL: Record<SizeGrade, string> = {
  Large: "İri",
  Medium: "Orta",
  Small: "Küçük",
  NotApplicable: "Uygulanmaz",
};

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("tr-TR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }).format(date);
}

/** Net ağırlık aralığı. Tek uç doluysa onu, ikisi de boşsa em-dash. */
function formatNetWeight(min: number | null, max: number | null): string | null {
  if (min === null && max === null) return null;
  if (min !== null && max !== null && min !== max) {
    return `${numberFormat.format(min)}–${numberFormat.format(max)} g`;
  }
  return `${numberFormat.format((min ?? max) as number)} g`;
}

/** Tablo başlığı: 11px büyük harf, BEYAZ zemin — gri başlık bandı yok. */
function Th({
  children,
  className = "",
  align = "left",
}: {
  children: React.ReactNode;
  className?: string;
  align?: "left" | "right";
}) {
  return (
    <th
      scope="col"
      className={[
        "h-10 bg-card px-4 text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted",
        align === "right" ? "text-right" : "text-left",
        className,
      ].join(" ")}
    >
      {children}
    </th>
  );
}

function Td({
  children,
  align = "left",
  className = "",
}: {
  children: React.ReactNode;
  align?: "left" | "right";
  className?: string;
}) {
  return (
    <td
      className={[
        "px-4 py-2.5 align-middle text-[13px]",
        align === "right" ? "text-right" : "text-left",
        className,
      ].join(" ")}
    >
      {children}
    </td>
  );
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  /*
   * Arama terimi ÜST ÇUBUKTAN gelir (`?q=`). Bu ekranda kendi filtre çubuğu
   * yok: katalog yedi ürünlük ve tek sayfaya sığıyor, dolayısıyla ayrı bir
   * filtre satırı ekranı doldurmaktan başka iş yapmazdı. Arama yine de
   * bağlıdır — üst çubuk her ekranda duruyor ve burada işlevsiz kalmamalı.
   *
   * Backend Search alanı SKU ve slug içinde arar; görünen ad çeviri tablosunda
   * olduğu için aramaya dahil DEĞİLDİR (ProductListQuery). Ekranda bu yazılı.
   */
  const rawSearch = (await searchParams).q;
  const search = (Array.isArray(rawSearch) ? rawSearch[0] : rawSearch ?? "")
    .trim()
    .slice(0, 200);

  const query = new URLSearchParams({
    Page: "1",
    PageSize: String(PAGE_SIZE),
  });
  if (search) query.set("Search", search);

  const [productsResult, meResult] = await Promise.all([
    apiGet<PagedResult<ProductListItem>>(`/api/products?${query.toString()}`),
    apiGet<AuthenticatedUser>("/api/auth/me"),
  ]);

  const items = productsResult.ok ? productsResult.data.items : [];
  const totalCount = productsResult.ok ? productsResult.data.totalCount : 0;

  // Panelin ana iş akışı "lojistiği eksik ürünler" kuyruğu; bu sayı listenin
  // neden var olduğunu başlıkta söyler.
  const incompleteCount = items.filter((item) => !item.logisticsComplete).length;

  const userInitials = meResult.ok ? meResult.data.initials : "?";

  return (
    <>
      <Topbar
        title="Ürünler"
        crumbs={[{ label: "Panel", href: "/admin/dashboard" }, { label: "Ürünler" }]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1440px] p-6">
        <section className="overflow-hidden rounded border border-border-light bg-card">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border-light px-6 py-4">
            <div>
              <h2 className="text-[15px] font-semibold text-text-main">
                Ürün Kataloğu
              </h2>
              <p className="mt-0.5 text-[12px] text-text-muted">
                {!productsResult.ok
                  ? "Liste yüklenemedi"
                  : search
                    ? `"${search}" için ${numberFormat.format(totalCount)} kayıt · SKU, adres ve ürün adında arandı`
                    : `${numberFormat.format(totalCount)} kayıt · sıralama ölçütü ürün sırası`}
              </p>
            </div>

            {productsResult.ok && incompleteCount > 0 && (
              <span className="inline-flex h-[22px] items-center gap-1.5 rounded-badge bg-status-warning-bg px-2 text-[11px] font-semibold text-status-warning-fg">
                <span
                  aria-hidden
                  className="size-1.5 rounded-full bg-status-warning-fg"
                />
                {numberFormat.format(incompleteCount)} üründe lojistik eksik
              </span>
            )}

            <Link
              href="/admin/products/new"
              className="inline-flex h-9 items-center rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary"
            >
              Yeni ürün
            </Link>
          </header>

          {!productsResult.ok ? (
            <LoadFailure message={productsResult.error} />
          ) : items.length === 0 ? (
            <ProductEmptyState search={search} />
          ) : (
            <div className="scroll-x">
              <table className="w-full min-w-[1080px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-border-light">
                    <Th className="w-[150px]">SKU</Th>
                    <Th className="w-[260px]">Ürün</Th>
                    <Th className="w-[110px]">Format</Th>
                    <Th className="w-[100px]">Boy</Th>
                    <Th className="w-[100px]" align="right">
                      Baş adedi
                    </Th>
                    <Th className="w-[130px]" align="right">
                      Net ağırlık
                    </Th>
                    <Th className="w-[110px]">Durum</Th>
                    <Th className="w-[150px]">Lojistik</Th>
                    <Th className="w-[110px]">Güncelleme</Th>
                  </tr>
                </thead>

                <tbody>
                  {items.map((item) => {
                    const netWeight = formatNetWeight(
                      item.netWeightMinG,
                      item.netWeightMaxG,
                    );

                    return (
                      <tr
                        key={item.id}
                        className="relative border-b border-row-rule transition-colors last:border-b-0 hover:bg-surface-subtle"
                      >
                        <Td>
                          {/* Genişletilmiş bağlantı: görünür hedef SKU hücresi,
                              tıklama alanı satırın tamamı. */}
                          <Link
                            href={`/admin/products/${item.id}`}
                            className="rounded font-mono font-medium text-text-main after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2"
                          >
                            {item.sku}
                          </Link>
                        </Td>

                        <Td>
                          <span className="block truncate font-medium text-text-main">
                            {item.slug}
                          </span>
                          <span className="block truncate text-[11px] text-text-muted">
                            kayıt doluluğu %
                            {numberFormat.format(item.completionPercent)}
                          </span>
                        </Td>

                        <Td>
                          <span className="text-text-main">
                            {PACKAGING_LABEL[item.packagingFormat] ??
                              item.packagingFormat}
                          </span>
                        </Td>

                        <Td>
                          <span
                            className={
                              item.sizeGrade === "NotApplicable"
                                ? "text-text-faint"
                                : "text-text-main"
                            }
                          >
                            {SIZE_LABEL[item.sizeGrade] ?? item.sizeGrade}
                          </span>
                        </Td>

                        <Td align="right">
                          {item.bulbsPerPack === null ? (
                            <span className="text-text-faint">—</span>
                          ) : (
                            <span className="tabular-nums text-text-main">
                              {numberFormat.format(item.bulbsPerPack)}
                            </span>
                          )}
                        </Td>

                        <Td align="right">
                          {netWeight === null ? (
                            <span className="text-text-faint">—</span>
                          ) : (
                            <span className="tabular-nums text-text-main">
                              {netWeight}
                            </span>
                          )}
                        </Td>

                        <Td>
                          <ProductStatusPill status={item.status} />
                        </Td>

                        <Td>
                          <MissingCountBadge
                            count={item.missingLogisticsFieldCount}
                          />
                        </Td>

                        <Td>
                          <span className="tabular-nums text-text-main">
                            {formatDate(item.updatedAt)}
                          </span>
                        </Td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {productsResult.ok && totalCount > items.length && (
            <p className="border-t border-row-rule px-6 py-3 text-[12px] text-text-muted">
              İlk {numberFormat.format(items.length)} kayıt gösteriliyor.
              Sayfalama bu turda bağlı değil.
            </p>
          )}
        </section>
      </main>
    </>
  );
}

/**
 * Yükleme hatası — boş durumdan AYRI tutulur. "Kayıt yok" ile "veri gelmedi"
 * karıştırılırsa operatör olmayan bir sorunu kovalar.
 */
function LoadFailure({ message }: { message: string }) {
  return (
    <div className="px-6 py-12 text-center">
      <p className="text-[15px] font-medium text-status-danger-fg">
        Ürün listesi yüklenemedi
      </p>
      <p className="mx-auto mt-2 max-w-md rounded border border-border-light bg-surface-subtle p-3 font-mono text-[11px] text-text-muted">
        {message}
      </p>
    </div>
  );
}

/** Boş durum: illüstrasyon yok, ince çizgili bir işaret ve tek cümle. */
/**
 * Boş durum. "Hiç ürün yok" ile "arama eşleşmedi" AYRI hâllerdir: birinde
 * yapılacak iş ürün eklemek, diğerinde terimi değiştirmek.
 */
function ProductEmptyState({ search }: { search: string }) {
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
        <rect x="9" y="14" width="30" height="24" rx="2" />
        <path d="M9 22h30M18 14v-4h12v4" />
      </svg>

      {search ? (
        <>
          <p className="mt-4 text-[15px] font-medium text-text-main">
            &ldquo;{search}&rdquo; ile eşleşen ürün yok
          </p>
          <p className="mt-1 max-w-md text-[13px] leading-6 text-text-muted">
            Arama SKU ve slug içinde yapılır; ürünün görünen adı çeviri
            tablosunda tutulduğu için aramaya dahil değildir.
          </p>

          <Link
            href="/admin/products"
            className="mt-4 inline-flex h-9 items-center rounded border border-border-light px-3 text-[13px] font-medium text-text-main transition-colors hover:bg-surface-subtle"
          >
            Aramayı temizle
          </Link>
        </>
      ) : (
        <>
          <p className="mt-4 text-[15px] font-medium text-text-main">
            Henüz ürün kaydı yok
          </p>
          <p className="mt-1 max-w-md text-[13px] text-text-muted">
            Katalogdaki SKU&apos;lar eklendiğinde burada listelenecek.
          </p>
        </>
      )}
    </div>
  );
}
