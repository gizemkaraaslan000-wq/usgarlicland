import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { apiGet } from "@/lib/api";
import type { AuthenticatedUser, RoleOption, UserDetail, UserLoginEvent } from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";
import { UserEditForm } from "@/components/admin/users/UserEditForm";
import { formatDateTime } from "@/components/admin/rfq/format";

export const metadata: Metadata = {
  title: "Kullanıcı · US Garlic Land",
};

/**
 * Kullanıcı detayı — /admin/users/[id].
 * SOL: düzenleme + hesap işlemleri (istemci). SAĞ: giriş kayıtları (kasa §4.7),
 * AuditLogs'tan son 50 deneme — başarılı/başarısız, IP, zaman.
 */
export default async function UserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const userId = Number(id);
  if (!Number.isInteger(userId) || userId <= 0) notFound();

  const [detailResult, rolesResult, loginsResult, meResult] = await Promise.all([
    apiGet<UserDetail>(`/api/users/${userId}`),
    apiGet<RoleOption[]>("/api/users/roles"),
    apiGet<UserLoginEvent[]>(`/api/users/${userId}/logins`),
    apiGet<AuthenticatedUser>("/api/auth/me"),
  ]);

  const userInitials = meResult.ok ? meResult.data.initials : "?";
  const currentUserId = meResult.ok ? meResult.data.id : 0;

  if (!detailResult.ok) {
    if (detailResult.status === 404) notFound();
    return (
      <>
        <Topbar
          title="Kullanıcı"
          crumbs={[{ label: "Panel", href: "/admin/dashboard" }, { label: "Kullanıcılar", href: "/admin/users" }, { label: `#${userId}` }]}
          userInitials={userInitials}
        />
        <main className="mx-auto max-w-[1440px] p-6">
          <div className="rounded border border-border-light bg-card px-6 py-12 text-center">
            <p className="text-[15px] font-medium text-status-danger-fg">
              {detailResult.status === 403 ? "Bu ekran için yetkiniz yok" : "Kullanıcı yüklenemedi"}
            </p>
            <p className="mx-auto mt-2 max-w-md rounded border border-border-light bg-surface-subtle p-3 font-mono text-[11px] text-text-muted">
              {detailResult.error}
            </p>
          </div>
        </main>
      </>
    );
  }

  const u = detailResult.data;
  const logins = loginsResult.ok ? loginsResult.data : [];

  return (
    <>
      <Topbar
        title={u.fullName}
        crumbs={[{ label: "Panel", href: "/admin/dashboard" }, { label: "Kullanıcılar", href: "/admin/users" }, { label: u.fullName }]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1440px] p-6">
        <div className="mb-4 flex flex-wrap items-center gap-3 text-[12px] text-text-muted">
          <Link href="/admin/users" className="underline-offset-4 hover:text-text-main hover:underline">← Kullanıcılar</Link>
          <span className="text-text-faint">·</span>
          <span>{u.isActive ? "Aktif" : "Pasif"}</span>
          <span className="text-text-faint">·</span>
          <span>Son giriş: {formatDateTime(u.lastLoginAt) ?? "hiç"}</span>
          {u.isLockedOut && u.lockoutEndAt && (
            <>
              <span className="text-text-faint">·</span>
              <span className="text-status-danger-fg">Kilitli: {formatDateTime(u.lockoutEndAt)} kadar</span>
            </>
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
          {rolesResult.ok ? (
            <UserEditForm user={u} roles={rolesResult.data} currentUserId={currentUserId} />
          ) : (
            <p className="rounded border border-status-danger-fg bg-status-danger-bg px-4 py-3 text-[13px] text-status-danger-fg">
              Rol listesi alınamadı: {rolesResult.error}
            </p>
          )}

          <section aria-labelledby="user-logins-title" className="rounded border border-border-light bg-card lg:self-start">
            <header className="border-b border-border-light px-5 py-4">
              <h2 id="user-logins-title" className="text-[15px] font-semibold text-text-main">Giriş kayıtları</h2>
              <p className="mt-0.5 text-[12px] text-text-muted">Son 50 deneme · başarısız denemeler de listelenir</p>
            </header>
            {!loginsResult.ok ? (
              <p className="px-5 py-6 text-[13px] text-status-danger-fg">Kayıtlar alınamadı: {loginsResult.error}</p>
            ) : logins.length === 0 ? (
              <p className="px-5 py-8 text-center text-[13px] text-text-muted">
                Henüz giriş kaydı yok. Kayıt tutma bu sürümle başladı; önceki girişler görünmez.
              </p>
            ) : (
              <ul className="divide-y divide-row-rule">
                {logins.map((e, i) => (
                  <li key={`${e.at}-${i}`} className="flex items-center gap-3 px-5 py-2.5 text-[13px]">
                    <span
                      aria-hidden
                      className={`size-1.5 shrink-0 rounded-full ${e.succeeded ? "bg-status-success-fg" : "bg-status-danger-fg"}`}
                    />
                    <span className={`w-[76px] shrink-0 text-[12px] font-medium ${e.succeeded ? "text-status-success-fg" : "text-status-danger-fg"}`}>
                      {e.succeeded ? "Başarılı" : "Başarısız"}
                    </span>
                    <span className="tabular-nums text-text-main">{formatDateTime(e.at)}</span>
                    <span className="ms-auto font-mono text-[11px] text-text-muted" dir="ltr">{e.ipAddress ?? "—"}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
