"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { RoleOption, UpdateUserBody, UserDetail } from "@/lib/api-types";
import { readProblem } from "../rfq/readProblem";
import { RolePicker } from "./UserCreateForm";
import { TemporaryPasswordPanel } from "./TemporaryPasswordPanel";

/**
 * Kullanıcı düzenleme: ad/görev/telefon/roller (PUT), aktiflik (PUT …/active),
 * şifre sıfırlama (POST …/reset-password).
 *
 * Koruma kuralları SUNUCUDA (UsersController); ekran yalnızca sebebini önden
 * söyler ki operatör "neden gri?" diye sormasın:
 *  • kendi hesabı → pasife alma yok, kendi Admin rolü kilitli
 *  • pasif hesap → şifre sıfırlama yok
 * E-posta değiştirilemez: giriş adıdır ve denetim kayıtları ona bağlıdır.
 */

const CONTROL =
  "h-input w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main " +
  "transition-colors duration-[120ms] placeholder:text-text-faint " +
  "focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 " +
  "disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-text-muted";

type Busy = "idle" | "saving" | "toggling" | "resetting";

export function UserEditForm({
  user,
  roles,
  currentUserId,
}: {
  user: UserDetail;
  roles: RoleOption[];
  currentUserId: number;
}) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const isSelf = user.id === currentUserId;

  const serverKey = [user.fullName, user.jobTitle ?? "", user.phoneNumber ?? "", user.roles.join(","), user.updatedAt ?? ""].join("|");
  const [syncedKey, setSyncedKey] = useState(serverKey);
  const [form, setForm] = useState(() => fromServer(user));
  if (serverKey !== syncedKey) {
    setSyncedKey(serverKey);
    setForm(fromServer(user));
  }

  const [busy, setBusy] = useState<Busy>("idle");
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [confirm, setConfirm] = useState<"deactivate" | "reset" | null>(null);
  const [tempPassword, setTempPassword] = useState<string | null>(null);

  const server = fromServer(user);
  const isDirty =
    form.fullName !== server.fullName ||
    form.jobTitle !== server.jobTitle ||
    form.phoneNumber !== server.phoneNumber ||
    [...form.roles].sort().join(",") !== [...server.roles].sort().join(",");
  const anyBusy = busy !== "idle" || isRefreshing;

  function toggleRole(name: string) {
    setForm((f) => ({ ...f, roles: f.roles.includes(name) ? f.roles.filter((r) => r !== name) : [...f.roles, name] }));
    setMessage(null);
  }

  async function save() {
    setBusy("saving");
    setMessage(null);
    const body: UpdateUserBody = {
      fullName: form.fullName.trim(),
      jobTitle: form.jobTitle.trim() || null,
      phoneNumber: form.phoneNumber.trim() || null,
      roles: form.roles,
    };
    try {
      const response = await fetch(`/api/backend/api/users/${user.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        setMessage({ tone: "error", text: await readProblem(response) });
        return;
      }
      setMessage({ tone: "ok", text: "Kaydedildi" });
      startRefresh(() => router.refresh());
    } catch (error) {
      setMessage({ tone: "error", text: error instanceof Error ? `Kaydedilemedi: ${error.message}` : "Kaydedilemedi." });
    } finally {
      setBusy("idle");
    }
  }

  async function setActive(isActive: boolean) {
    setBusy("toggling");
    setMessage(null);
    setConfirm(null);
    try {
      const response = await fetch(`/api/backend/api/users/${user.id}/active`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive }),
      });
      if (!response.ok) {
        setMessage({ tone: "error", text: await readProblem(response) });
        return;
      }
      setMessage({ tone: "ok", text: isActive ? "Hesap aktifleştirildi" : "Hesap pasife alındı; açık oturumları düşürüldü" });
      startRefresh(() => router.refresh());
    } catch (error) {
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "İstek tamamlanmadı." });
    } finally {
      setBusy("idle");
    }
  }

  async function resetPassword() {
    setBusy("resetting");
    setMessage(null);
    setConfirm(null);
    try {
      const response = await fetch(`/api/backend/api/users/${user.id}/reset-password`, { method: "POST" });
      if (!response.ok) {
        setMessage({ tone: "error", text: await readProblem(response) });
        return;
      }
      const result = (await response.json()) as { temporaryPassword: string };
      setTempPassword(result.temporaryPassword);
      startRefresh(() => router.refresh());
    } catch (error) {
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "İstek tamamlanmadı." });
    } finally {
      setBusy("idle");
    }
  }

  return (
    <div className="space-y-6">
      {tempPassword && (
        <TemporaryPasswordPanel title="Şifre sıfırlandı." email={user.email} password={tempPassword} />
      )}

      {/* ── Profil ve roller ── */}
      <section aria-labelledby="user-edit-title" className="rounded border border-border-light bg-card">
        <header className="border-b border-border-light px-5 py-4">
          <h2 id="user-edit-title" className="text-[15px] font-semibold text-text-main">Profil ve roller</h2>
          <p className="mt-0.5 text-[12px] text-text-muted">
            E-posta giriş adıdır; değiştirilemez. Şifre burada görünmez ve elle belirlenemez.
          </p>
        </header>

        <div className="space-y-5 p-5">
          <div className="grid gap-5 md:grid-cols-2">
            <Field id="ue-fullName" label="Ad soyad">
              <input id="ue-fullName" value={form.fullName} disabled={anyBusy} maxLength={150}
                onChange={(e) => { setForm({ ...form, fullName: e.target.value }); setMessage(null); }} className={CONTROL} />
            </Field>
            <Field id="ue-email" label="E-posta">
              <input id="ue-email" value={user.email} disabled readOnly dir="ltr" className={CONTROL} />
            </Field>
            <Field id="ue-jobTitle" label="Görev">
              <input id="ue-jobTitle" value={form.jobTitle} disabled={anyBusy} maxLength={120}
                onChange={(e) => { setForm({ ...form, jobTitle: e.target.value }); setMessage(null); }} className={CONTROL} />
            </Field>
            <Field id="ue-phone" label="Telefon">
              <input id="ue-phone" type="tel" dir="ltr" value={form.phoneNumber} disabled={anyBusy} maxLength={30}
                onChange={(e) => { setForm({ ...form, phoneNumber: e.target.value }); setMessage(null); }} className={CONTROL} />
            </Field>
          </div>

          <RolePicker
            roles={roles}
            selected={form.roles}
            onToggle={toggleRole}
            disabled={anyBusy}
            lockedNote={isSelf && form.roles.includes("Admin") ? { Admin: "Kendi Admin rolünüzü kaldıramazsınız." } : undefined}
          />
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border-light px-5 py-3">
          <Status message={message} isDirty={isDirty} isRefreshing={isRefreshing} />
          <button
            type="button"
            onClick={save}
            disabled={anyBusy || !isDirty}
            className="h-9 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy === "saving" ? "Kaydediliyor…" : "Kaydet"}
          </button>
        </footer>
      </section>

      {/* ── Hesap işlemleri ── */}
      <section aria-labelledby="user-ops-title" className="rounded border border-border-light bg-card">
        <header className="border-b border-border-light px-5 py-4">
          <h2 id="user-ops-title" className="text-[15px] font-semibold text-text-main">Hesap işlemleri</h2>
        </header>

        <div className="divide-y divide-row-rule">
          {/* Aktiflik */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-text-main">
                {user.isActive ? "Hesap aktif" : "Hesap pasif"}
              </p>
              <p className="mt-0.5 text-[12px] text-text-muted">
                {isSelf
                  ? "Kendi hesabınızı pasife alamazsınız."
                  : user.isActive
                    ? "Pasife alınan kişi giriş yapamaz; açık oturumları düşer. Kayıt silinmez."
                    : "Yeniden açıldığında mevcut şifresiyle giriş yapabilir."}
              </p>
            </div>
            {!isSelf && (
              confirm === "deactivate" ? (
                <span className="flex items-center gap-2">
                  <span className="text-[12px] text-text-muted">Emin misiniz?</span>
                  <button type="button" onClick={() => setActive(false)} disabled={anyBusy}
                    className="h-9 rounded border border-status-danger-fg px-3 text-[13px] font-semibold text-status-danger-fg hover:bg-status-danger-bg">
                    Evet, pasife al
                  </button>
                  <button type="button" onClick={() => setConfirm(null)} className="h-9 rounded border border-border-light px-3 text-[13px] text-text-muted hover:text-text-main">
                    Vazgeç
                  </button>
                </span>
              ) : user.isActive ? (
                <button type="button" onClick={() => setConfirm("deactivate")} disabled={anyBusy}
                  className="h-9 rounded border border-border-light px-3 text-[13px] text-text-main hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-50">
                  {busy === "toggling" ? "İşleniyor…" : "Pasife al"}
                </button>
              ) : (
                <button type="button" onClick={() => setActive(true)} disabled={anyBusy}
                  className="h-9 rounded bg-sage-deep px-3 text-[13px] font-semibold text-card hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50">
                  {busy === "toggling" ? "İşleniyor…" : "Aktifleştir"}
                </button>
              )
            )}
          </div>

          {/* Şifre sıfırlama */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-text-main">Şifre sıfırla</p>
              <p className="mt-0.5 text-[12px] text-text-muted">
                {user.isActive
                  ? "Yeni geçici şifre üretilir ve bir kez gösterilir; kilit kalkar, açık oturumlar düşer, ilk girişte değişim zorunlu olur."
                  : "Pasif hesabın şifresi sıfırlanmaz; önce aktifleştirin."}
              </p>
            </div>
            {confirm === "reset" ? (
              <span className="flex items-center gap-2">
                <span className="text-[12px] text-text-muted">Mevcut şifre geçersiz olacak.</span>
                <button type="button" onClick={resetPassword} disabled={anyBusy}
                  className="h-9 rounded border border-status-warning-fg px-3 text-[13px] font-semibold text-status-warning-fg hover:bg-status-warning-bg">
                  Evet, sıfırla
                </button>
                <button type="button" onClick={() => setConfirm(null)} className="h-9 rounded border border-border-light px-3 text-[13px] text-text-muted hover:text-text-main">
                  Vazgeç
                </button>
              </span>
            ) : (
              <button type="button" onClick={() => setConfirm("reset")} disabled={anyBusy || !user.isActive}
                className="h-9 rounded border border-border-light px-3 text-[13px] text-text-main hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-50">
                {busy === "resetting" ? "Üretiliyor…" : "Şifre sıfırla"}
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function fromServer(user: UserDetail) {
  return {
    fullName: user.fullName,
    jobTitle: user.jobTitle ?? "",
    phoneNumber: user.phoneNumber ?? "",
    roles: [...user.roles],
  };
}

function Status({
  message,
  isDirty,
  isRefreshing,
}: {
  message: { tone: "ok" | "error"; text: string } | null;
  isDirty: boolean;
  isRefreshing: boolean;
}) {
  if (message?.tone === "error") {
    return (
      <p role="alert" className="flex min-w-0 items-start gap-2 text-[12px] text-status-danger-fg">
        <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-status-danger-fg" />
        <span className="min-w-0 break-words">{message.text}</span>
      </p>
    );
  }
  const view = isRefreshing
    ? { text: "Kayıt yeniden çekiliyor…", cls: "text-status-progress-fg", dot: "bg-status-progress-fg" }
    : message
      ? { text: message.text, cls: "text-status-success-fg", dot: "bg-status-success-fg" }
      : isDirty
        ? { text: "Kaydedilmemiş değişiklik", cls: "text-status-warning-fg", dot: "bg-status-warning-fg" }
        : { text: "Kayıtla aynı", cls: "text-text-muted", dot: "border border-border-light" };
  return (
    <p role="status" className={`flex items-center gap-2 text-[12px] ${view.cls}`}>
      <span aria-hidden className={`size-1.5 shrink-0 rounded-full ${view.dot}`} />
      {view.text}
    </p>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
        {label}
      </label>
      {children}
    </div>
  );
}
