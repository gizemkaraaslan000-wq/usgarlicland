import type { Metadata } from "next";
import { apiGet } from "@/lib/api";
import type { AuthenticatedUser, CertificateItem } from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";
import { CertificateEditor } from "@/components/admin/certificates/CertificateEditor";

export const metadata: Metadata = {
  title: "Belgeler · US Garlic Land",
};

/**
 * Belgeler — kasa: Belgeler §6.
 *
 * `CompanyCertificates` tablosunda kayıtlar vardı ama hiçbir uç onu
 * yazmıyordu; taramasız oldukları için sitede hiçbiri görünmüyordu ve
 * panelden tarama yüklemenin bir yolu yoktu.
 */
export default async function CertificatesScreen() {
  const [meResult, listResult] = await Promise.all([
    apiGet<AuthenticatedUser>("/api/auth/me"),
    apiGet<CertificateItem[]>("/api/certificates"),
  ]);

  const userInitials = meResult.ok ? meResult.data.initials : "?";

  return (
    <>
      <Topbar
        title="Belgeler"
        crumbs={[{ label: "Panel", href: "/admin/dashboard" }, { label: "Belgeler" }]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1200px] space-y-5 p-6">
        <p className="rounded border border-border-light bg-surface-subtle px-4 py-2.5 text-[12px] leading-6 text-text-muted">
          Bir belge sitede ancak <span className="font-medium text-text-main">üç şart
          birlikte</span> sağlanınca görünür: yayında, müşteri tarafından yazılı beyan edilmiş
          ve tarama görseli yüklenmiş. Görünen belgeler ana sayfa şeridinde, Kalite ve
          İhracat sayfasında ve <span className="font-mono">/belgeler</span> adresinde çıkar.
          Belgeler dilden bağımsızdır; ad dört dilde aynı yazılır.
        </p>

        {listResult.ok ? (
          <CertificateEditor certificates={listResult.data} />
        ) : (
          <div className="rounded border border-border-light bg-card px-6 py-12 text-center">
            <p className="text-[15px] font-medium text-status-danger-fg">Belge listesi okunamadı</p>
            <p className="mx-auto mt-2 max-w-md rounded border border-border-light bg-surface-subtle p-3 font-mono text-[11px] text-text-muted">
              {listResult.error}
            </p>
          </div>
        )}
      </main>
    </>
  );
}
