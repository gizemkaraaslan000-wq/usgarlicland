import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { apiGet } from "@/lib/api";
import { LOGIN_PATH } from "@/lib/auth";
import type { AuthenticatedUser } from "@/lib/api-types";
import { ChangePasswordForm } from "./ChangePasswordForm";

export const metadata: Metadata = {
  title: "Şifre değiştir · US Garlic Land",
};

/**
 * Şifre değiştirme — kasa Yöneticiler §4.5 ("mevcut şifre sorularak") ve
 * §4.4/§5 (geçici şifre kalıcı olmamalı).
 *
 * Panel kabuğunun DIŞINDA: geçici şifreyle giren kullanıcı panele (kenar
 * çubuğu, veriler) erişemez; arka uç bu oturuma yalnızca /api/auth uçlarını
 * açar. Kabuk da burada olsaydı her bağlantı 403 dönen bir ekran olurdu.
 */
export default async function ChangePasswordPage() {
  const me = await apiGet<AuthenticatedUser>("/api/auth/me");
  if (!me.ok) redirect(LOGIN_PATH);

  const forced = me.data.mustChangePassword;

  return (
    <main className="admin-surface flex min-h-screen items-center justify-center bg-canvas p-6">
      <div className="w-full max-w-sm">
        <div className="rounded-lg border border-border-light bg-card p-6">
          <h1 className="text-[18px] font-semibold text-text-main">Şifre değiştir</h1>
          <p className="mt-1 text-[13px] text-text-muted">
            {forced
              ? "Geçici şifreyle giriş yaptınız. Devam etmek için kendi şifrenizi belirleyin."
              : `${me.data.fullName} · ${me.data.email}`}
          </p>
          <ChangePasswordForm forced={forced} />
        </div>
      </div>
    </main>
  );
}
