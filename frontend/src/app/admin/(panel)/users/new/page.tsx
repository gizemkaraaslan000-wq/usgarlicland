import type { Metadata } from "next";
import { apiGet } from "@/lib/api";
import type { AuthenticatedUser, RoleOption } from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";
import { UserCreateForm } from "@/components/admin/users/UserCreateForm";

export const metadata: Metadata = {
  title: "Yeni kullanıcı · US Garlic Land",
};

export default async function NewUserPage() {
  const [rolesResult, meResult] = await Promise.all([
    apiGet<RoleOption[]>("/api/users/roles"),
    apiGet<AuthenticatedUser>("/api/auth/me"),
  ]);

  const userInitials = meResult.ok ? meResult.data.initials : "?";

  return (
    <>
      <Topbar
        title="Yeni kullanıcı"
        crumbs={[
          { label: "Panel", href: "/admin/dashboard" },
          { label: "Kullanıcılar", href: "/admin/users" },
          { label: "Yeni" },
        ]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[900px] p-6">
        <section className="rounded border border-border-light bg-card">
          <header className="border-b border-border-light px-5 py-4">
            <h2 className="text-[15px] font-semibold text-text-main">Hesap bilgileri</h2>
            <p className="mt-0.5 text-[12px] text-text-muted">
              Şifre sunucuda üretilir ve bir kez gösterilir. Kullanıcı ilk girişte değiştirir.
            </p>
          </header>
          <div className="p-5">
            {rolesResult.ok ? (
              <UserCreateForm roles={rolesResult.data} />
            ) : (
              <p className="rounded border border-status-danger-fg bg-status-danger-bg px-4 py-3 text-[13px] text-status-danger-fg">
                {rolesResult.status === 403
                  ? "Kullanıcı yönetimi yalnızca Admin rolüne açıktır."
                  : `Rol listesi alınamadı: ${rolesResult.error}`}
              </p>
            )}
          </div>
        </section>
      </main>
    </>
  );
}
