import type { Metadata } from "next";
import { apiGet } from "@/lib/api";
import type { AuthenticatedUser, PageHeaderItem } from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";
import { PageHeaderEditor } from "@/components/admin/page-headers/PageHeaderEditor";

export const metadata: Metadata = {
  title: "Sayfa Başlıkları · US Garlic Land",
};

/**
 * Sayfa başlık şeritleri — kasa: Sayfa-Basliklari §6.
 * Yeni kayıt ekleme YOK: liste kodun tanıdığı sayfalardır (§4.1, §15).
 */
export default async function PageHeadersScreen() {
  const [meResult, listResult] = await Promise.all([
    apiGet<AuthenticatedUser>("/api/auth/me"),
    apiGet<PageHeaderItem[]>("/api/pageheaders"),
  ]);

  const userInitials = meResult.ok ? meResult.data.initials : "?";

  return (
    <>
      <Topbar
        title="Sayfa Başlıkları"
        crumbs={[{ label: "Panel", href: "/admin/dashboard" }, { label: "Sayfa Başlıkları" }]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1000px] space-y-5 p-6">
        <p className="rounded border border-border-light bg-surface-subtle px-4 py-2.5 text-[12px] leading-6 text-text-muted">
          Her sayfanın tepesindeki başlık bölümünün <span className="font-medium text-text-main">görünümü</span>:
          zemin rengi veya görseli, kenarlık, gölge, genişlik ve boşluk. Başlık{" "}
          <span className="font-medium text-text-main">metni</span> dört dilde Çeviriler ekranından
          düzenlenir. Liste sabittir: sitede başlık bölümü olan sayfalar. Sayfa eklemek
          geliştirici işidir.
        </p>

        {listResult.ok ? (
          <PageHeaderEditor headers={listResult.data} />
        ) : (
          <div className="rounded border border-border-light bg-card px-6 py-12 text-center">
            <p className="text-[15px] font-medium text-status-danger-fg">Liste okunamadı</p>
            <p className="mx-auto mt-2 max-w-md rounded border border-border-light bg-surface-subtle p-3 font-mono text-[11px] text-text-muted">
              {listResult.error}
            </p>
          </div>
        )}
      </main>
    </>
  );
}
