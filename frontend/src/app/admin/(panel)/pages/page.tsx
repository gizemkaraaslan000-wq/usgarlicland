import type { Metadata } from "next";
import Link from "next/link";
import { apiGet } from "@/lib/api";
import type { AuthenticatedUser, PageListItem } from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";

export const metadata: Metadata = {
  title: "Serbest Sayfalar · US Garlic Land",
};

/**
 * Serbest içerik sayfaları — kasa: HTML-Sayfalar §6.
 *
 * ── LİSTEDE TAM ADRES GÖRÜNÜR ────────────────────────────────────────────
 * Kasa §6: "Liste ekranında TAM ADRES görünmeli — içerikçi hangi sayfanın
 * nerede olduğunu başlıktan değil adresten anlar." Bu yüzden adres birinci
 * sütunda ve tek aralıklı yazıyla; panel adı ikinci.
 *
 * ── "VİTRİN İÇERİĞİ"NDEN FARKI ───────────────────────────────────────────
 * Vitrin İçeriği ekranı SSS/özellik/sayaç gibi yapısı belli kayıtları
 * yönetir. Burası yapısı olmayan her metin için: yasal sayfalar, "neden biz",
 * teşekkür sayfaları. Kasa bu modülü "her sitede zorunlu" sayıyor çünkü
 * olmadığında her yeni metin için kod yazmak gerekir.
 */
export default async function PagesScreen() {
  const [meResult, listResult] = await Promise.all([
    apiGet<AuthenticatedUser>("/api/auth/me"),
    apiGet<PageListItem[]>("/api/pages"),
  ]);

  const userInitials = meResult.ok ? meResult.data.initials : "?";

  return (
    <>
      <Topbar
        title="Serbest Sayfalar"
        crumbs={[{ label: "Panel", href: "/admin/dashboard" }, { label: "Serbest Sayfalar" }]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1440px] space-y-5 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <p className="max-w-[70ch] text-[13px] leading-6 text-text-muted">
            Kendi modülü olmayan metin sayfaları: gizlilik politikası, KVKK aydınlatma
            metni, çerez politikası, kullanım şartları. Adres sitenin kökünde açılır —{" "}
            <span className="font-mono text-[12px]">/gizlilik</span> gibi.
          </p>

          <Link
            href="/admin/pages/new"
            className="h-9 shrink-0 rounded bg-sage-deep px-4 text-[13px] leading-[36px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary"
          >
            Yeni sayfa
          </Link>
        </div>

        {!listResult.ok ? (
          <div className="rounded border border-border-light bg-card px-6 py-12 text-center">
            <p className="text-[15px] font-medium text-status-danger-fg">
              Sayfa listesi okunamadı
            </p>
            <p className="mx-auto mt-2 max-w-md rounded border border-border-light bg-surface-subtle p-3 font-mono text-[11px] text-text-muted">
              {listResult.error}
            </p>
          </div>
        ) : listResult.data.length === 0 ? (
          /*
           * Boş durum bir HATA DEĞİL: modül yeni kuruldu, henüz sayfa yok.
           * Ne yazılması gerektiğini söylemek, boş bir tablo göstermekten
           * yararlı — kasa §1 yasal sayfaları "yayına almadan önce şart"
           * sayıyor.
           */
          <div className="rounded border border-border-light bg-card px-6 py-12 text-center">
            <p className="text-[15px] font-medium text-text-main">Henüz sayfa yok</p>
            <p className="mx-auto mt-2 max-w-[56ch] text-[13px] leading-6 text-text-muted">
              Site yayına çıkmadan önce en azından <span className="font-medium">gizlilik
              politikası</span>, <span className="font-medium">KVKK aydınlatma metni</span> ve{" "}
              <span className="font-medium">çerez politikası</span> sayfaları yazılmalı.
              Çerez politikası sayfası açıldığında Ayarlar → Çerez bandı kartından
              seçilebilir ve bantta bağlantı görünür.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded border border-border-light bg-card">
            <table className="w-full min-w-[820px] text-[13px]">
              <thead>
                <tr className="border-b border-border-light text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
                  <th className="px-4 py-2.5 font-semibold">Adres</th>
                  <th className="px-4 py-2.5 font-semibold">Panel adı</th>
                  <th className="px-4 py-2.5 font-semibold">Durum</th>
                  <th className="px-4 py-2.5 font-semibold">Diller</th>
                  <th className="px-4 py-2.5 font-semibold">Son güncelleme</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-row-rule">
                {listResult.data.map((page) => (
                  <tr key={page.id} className="hover:bg-surface-subtle">
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/pages/${page.id}`}
                        className="font-mono text-[12px] font-semibold text-sage-deep underline-offset-2 hover:underline"
                      >
                        /{page.slug}
                      </Link>
                      {page.excludeFromSearch && (
                        <span className="ms-2 rounded-badge bg-surface-subtle px-1.5 py-0.5 text-[10px] font-semibold text-text-muted">
                          aramada yok
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-text-main">
                      {page.internalName}
                      {page.title && page.title !== page.internalName && (
                        <span className="ms-2 text-text-muted">· {page.title}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={page.status} />
                    </td>
                    <td className="px-4 py-3 tabular-nums text-text-muted">
                      {/* Sayı GÖVDESİ girilmiş dilleri sayar; yarım kalan sayfa
                          burada belli olur. */}
                      {page.filledLanguageCount}/{page.languageCount}
                      {page.filledLanguageCount < page.languageCount && (
                        <span className="ms-2 text-[11px] text-status-warning-fg">eksik</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-text-muted">
                      {page.contentUpdatedAt ? formatDate(page.contentUpdatedAt) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </>
  );
}

/** Rozet renk TAŞIMAZ tek başına: nokta + KELİME (DESIGN_SYSTEM.md §5.1). */
function StatusBadge({ status }: { status: PageListItem["status"] }) {
  const map = {
    Published: { label: "Yayında", bg: "bg-status-success-bg", fg: "text-status-success-fg" },
    Draft: { label: "Taslak", bg: "bg-surface-subtle", fg: "text-text-muted" },
    Archived: { label: "Arşiv", bg: "bg-surface-subtle", fg: "text-text-muted" },
  } as const;

  const tone = map[status];

  return (
    <span
      className={`inline-flex h-[22px] items-center gap-1.5 rounded-badge px-2 text-[11px] font-semibold ${tone.bg} ${tone.fg}`}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {tone.label}
    </span>
  );
}

/** Ayrıştırılamayan damga OLDUĞU GİBİ döner; tarih uydurulmaz. */
function formatDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;

  const [, y, mo, d] = match;
  return `${d}.${mo}.${y}`;
}
