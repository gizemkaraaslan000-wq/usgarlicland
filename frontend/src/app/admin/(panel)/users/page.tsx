import type { Metadata } from "next";
import Link from "next/link";
import { apiGet } from "@/lib/api";
import type { AuthenticatedUser, UserListItem } from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";
import { roleLabel } from "@/components/admin/users/roles";
import { formatDateTime } from "@/components/admin/rfq/format";

export const metadata: Metadata = {
  title: "Kullanıcılar · US Garlic Land",
};

/**
 * Panel kullanıcıları — /admin/users (kasa: Yöneticiler §6).
 * Yalnızca Admin (UserManage). Liste: rol + son giriş + durum. Sayfalama yok;
 * tablo onlu sayılarda kalır. Silme yok — pasif hesaplar listenin dibinde.
 */
export default async function UsersPage() {
  const [listResult, meResult] = await Promise.all([
    apiGet<UserListItem[]>("/api/users"),
    apiGet<AuthenticatedUser>("/api/auth/me"),
  ]);

  const userInitials = meResult.ok ? meResult.data.initials : "?";
  const me = meResult.ok ? meResult.data : null;
  const users = listResult.ok ? listResult.data : [];
  const forbidden = !listResult.ok && listResult.status === 403;
  const activeCount = users.filter((u) => u.isActive).length;

  return (
    <>
      <Topbar
        title="Kullanıcılar"
        crumbs={[{ label: "Panel", href: "/admin/dashboard" }, { label: "Kullanıcılar" }]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1440px] p-6">
        <section className="overflow-hidden rounded border border-border-light bg-card">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border-light px-6 py-4">
            <div>
              <h2 className="text-[15px] font-semibold text-text-main">Panel hesapları</h2>
              <p className="mt-0.5 text-[12px] text-text-muted">
                {!listResult.ok
                  ? "Liste yüklenemedi"
                  : `${activeCount} aktif · ${users.length - activeCount} pasif`}
              </p>
            </div>
            {listResult.ok && (
              <Link
                href="/admin/users/new"
                className="inline-flex h-9 items-center rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary"
              >
                Yeni kullanıcı
              </Link>
            )}
          </header>

          {!listResult.ok ? (
            <div className="px-6 py-12 text-center">
              <p className="text-[15px] font-medium text-status-danger-fg">
                {forbidden ? "Bu ekran için yetkiniz yok" : "Kullanıcı listesi yüklenemedi"}
              </p>
              <p className="mx-auto mt-2 max-w-md text-[13px] text-text-muted">
                {forbidden
                  ? "Kullanıcı yönetimi yalnızca Admin rolüne açıktır."
                  : listResult.error}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-row-rule text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
                    <th scope="col" className="px-6 py-2.5">Kullanıcı</th>
                    <th scope="col" className="px-3 py-2.5">Roller</th>
                    <th scope="col" className="px-3 py-2.5">Durum</th>
                    <th scope="col" className="px-3 py-2.5">Son giriş</th>
                    <th scope="col" className="px-6 py-2.5">Oluşturma</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const locked = u.isLockedOut;
                    return (
                      <tr key={u.id} className={`border-b border-row-rule last:border-b-0 hover:bg-surface-subtle ${u.isActive ? "" : "text-text-muted"}`}>
                        <td className="px-6 py-3 align-top">
                          <div className="flex items-start gap-3">
                            <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${u.isActive ? "bg-sage-deep text-white" : "bg-surface-subtle text-text-muted"}`}>
                              {u.initials}
                            </span>
                            <span className="min-w-0">
                              <Link href={`/admin/users/${u.id}`} className="block font-medium text-text-main">
                                {u.fullName}
                                {me?.id === u.id && <span className="ms-2 text-[11px] font-normal text-text-muted">(siz)</span>}
                              </Link>
                              {u.jobTitle && <span className="block text-[12px] text-text-muted">{u.jobTitle}</span>}
                              <span className="block font-mono text-[11px] text-text-muted" dir="ltr">{u.email}</span>
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3 align-top">
                          <span className="flex flex-wrap gap-1">
                            {u.roles.map((r) => (
                              <span key={r} className="inline-flex h-[20px] items-center rounded-badge border border-border-light px-1.5 text-[11px] text-text-main">
                                {roleLabel(r)}
                              </span>
                            ))}
                          </span>
                        </td>
                        <td className="px-3 py-3 align-top">
                          <span className="flex flex-col gap-1">
                            <Pill label={u.isActive ? "Aktif" : "Pasif"} tone={u.isActive ? "ok" : "muted"} />
                            {locked && <Pill label="Kilitli" tone="danger" />}
                            {u.mustChangePassword && u.isActive && <Pill label="Şifre değişimi bekliyor" tone="warning" />}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 align-top tabular-nums">
                          {formatDateTime(u.lastLoginAt) ?? <span className="text-text-faint">hiç girmedi</span>}
                        </td>
                        <td className="whitespace-nowrap px-6 py-3 align-top tabular-nums text-text-muted">
                          {formatDateTime(u.createdAt) ?? "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </>
  );
}

function Pill({ label, tone }: { label: string; tone: "ok" | "muted" | "warning" | "danger" }) {
  const style = {
    ok: { fg: "#3D5535", bg: "#E3EBDB" },
    muted: { fg: "#5A6250", bg: "#EEF0EA" },
    warning: { fg: "#6B5510", bg: "#F6EDCF" },
    danger: { fg: "#7A3521", bg: "#F5E3DC" },
  }[tone];
  return (
    <span
      className="inline-flex h-[22px] w-fit items-center gap-1.5 rounded-badge px-2 text-[11px] font-semibold"
      style={{ color: style.fg, backgroundColor: style.bg }}
    >
      <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: style.fg }} />
      {label}
    </span>
  );
}
