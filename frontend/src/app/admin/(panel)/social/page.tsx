import type { Metadata } from "next";
import { apiGet } from "@/lib/api";
import type { AuthenticatedUser, SocialAccountItem } from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";
import { SocialEditor } from "@/components/admin/social/SocialEditor";

export const metadata: Metadata = {
  title: "Sosyal Medya · US Garlic Land",
};

/**
 * Sosyal medya — kasa: Sosyal-Medya §6.
 *
 * Instagram önceden firma ayarlarında salt okunur bir metin alanıydı; ikinci
 * bir platform eklenemiyor, hesap gizlenemiyordu. Değer bu ekranın tablosuna
 * taşındı.
 */
export default async function SocialScreen() {
  const [meResult, listResult] = await Promise.all([
    apiGet<AuthenticatedUser>("/api/auth/me"),
    apiGet<SocialAccountItem[]>("/api/socialaccounts"),
  ]);

  const userInitials = meResult.ok ? meResult.data.initials : "?";

  return (
    <>
      <Topbar
        title="Sosyal Medya"
        crumbs={[{ label: "Panel", href: "/admin/dashboard" }, { label: "Sosyal Medya" }]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[900px] space-y-5 p-6">
        <p className="rounded border border-border-light bg-surface-subtle px-4 py-2.5 text-[12px] leading-6 text-text-muted">
          Buradaki hesaplar sitede <span className="font-medium text-text-main">üç yerde</span>{" "}
          ikon olarak görünür: başlık (geniş ekranda ve mobil menüde), altbilgi ve İletişim
          sayfası. Platform başına bir hesap eklenebilir; hesaplar dilden bağımsızdır. Ekip
          üyelerinin kişisel hesapları burada değil, Ekip ekranında.
        </p>

        {listResult.ok ? (
          <SocialEditor accounts={listResult.data} />
        ) : (
          <div className="rounded border border-border-light bg-card px-6 py-12 text-center">
            <p className="text-[15px] font-medium text-status-danger-fg">Hesap listesi okunamadı</p>
            <p className="mx-auto mt-2 max-w-md rounded border border-border-light bg-surface-subtle p-3 font-mono text-[11px] text-text-muted">
              {listResult.error}
            </p>
          </div>
        )}
      </main>
    </>
  );
}
