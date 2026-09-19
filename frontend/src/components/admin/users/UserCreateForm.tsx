"use client";

import { useState } from "react";
import Link from "next/link";
import type { CreateUserBody, CreateUserResult, RoleOption } from "@/lib/api-types";
import { roleLabel } from "./roles";
import { TemporaryPasswordPanel } from "./TemporaryPasswordPanel";

/**
 * Yeni panel kullanıcısı. POST /api/users → 201 + geçici şifre (bir kez).
 *
 * Şifre alanı YOK: yönetici başkasının şifresini belirleyemez (kasa §5).
 * Sunucu üretir, ekran bir kez gösterir, kullanıcı ilk girişte değiştirir.
 */

const CONTROL =
  "h-input w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main " +
  "transition-colors duration-[120ms] placeholder:text-text-faint " +
  "focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 " +
  "disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-text-muted";

type FieldErrors = Record<string, string[]>;

function normalizeKey(key: string): string {
  const k = key.replace(/^\$\.?/, "");
  return k.charAt(0).toLowerCase() + k.slice(1);
}

export function UserCreateForm({ roles }: { roles: RoleOption[] }) {
  const [form, setForm] = useState({ fullName: "", email: "", jobTitle: "", phoneNumber: "", roles: [] as string[] });
  const [state, setState] = useState<"editing" | "saving" | "done">("editing");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [general, setGeneral] = useState<string | null>(null);
  const [result, setResult] = useState<CreateUserResult | null>(null);

  function toggleRole(name: string) {
    setForm((f) => ({
      ...f,
      roles: f.roles.includes(name) ? f.roles.filter((r) => r !== name) : [...f.roles, name],
    }));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("saving");
    setErrors({});
    setGeneral(null);

    const body: CreateUserBody = {
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      jobTitle: form.jobTitle.trim() || null,
      phoneNumber: form.phoneNumber.trim() || null,
      roles: form.roles,
    };

    try {
      const response = await fetch("/api/backend/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (response.status === 201) {
        setResult((await response.json()) as CreateUserResult);
        setState("done");
        return;
      }

      const problem = (await response.json().catch(() => null)) as {
        errors?: Record<string, string[]>;
        detail?: string;
        title?: string;
      } | null;

      const fields: FieldErrors = {};
      for (const [k, v] of Object.entries(problem?.errors ?? {})) fields[normalizeKey(k)] = v;
      setErrors(fields);
      if (Object.keys(fields).length === 0) {
        setGeneral(problem?.detail ?? problem?.title ?? `Sunucu ${response.status} döndürdü.`);
      }
      setState("editing");
    } catch (error) {
      setGeneral(error instanceof Error ? `Kaydedilemedi: ${error.message}` : "Kaydedilemedi: ağ isteği tamamlanmadı.");
      setState("editing");
    }
  }

  if (state === "done" && result) {
    return (
      <div className="space-y-5">
        <TemporaryPasswordPanel
          title={`${form.fullName.trim()} için hesap açıldı.`}
          email={form.email.trim()}
          password={result.temporaryPassword}
        />
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/admin/users/${result.id}`}
            className="inline-flex h-9 items-center rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary"
          >
            Kullanıcıyı aç
          </Link>
          <Link
            href="/admin/users"
            className="inline-flex h-9 items-center rounded border border-border-light px-3 text-[13px] text-text-muted hover:text-text-main"
          >
            Listeye dön
          </Link>
        </div>
      </div>
    );
  }

  const busy = state === "saving";

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {general && (
        <p role="alert" className="rounded border border-status-danger-fg bg-status-danger-bg px-4 py-3 text-[13px] text-status-danger-fg">
          {general}
        </p>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        <Field id="u-fullName" label="Ad soyad" required errors={errors.fullName}>
          <input
            id="u-fullName"
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            disabled={busy}
            autoComplete="off"
            maxLength={150}
            className={CONTROL}
          />
        </Field>

        <Field id="u-email" label="E-posta" required errors={errors.email} hint="Giriş adı budur; sonradan değiştirilemez.">
          <input
            id="u-email"
            type="email"
            dir="ltr"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            disabled={busy}
            autoComplete="off"
            maxLength={200}
            className={CONTROL}
          />
        </Field>

        <Field id="u-jobTitle" label="Görev" errors={errors.jobTitle}>
          <input
            id="u-jobTitle"
            value={form.jobTitle}
            onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
            disabled={busy}
            maxLength={120}
            placeholder="ör. İhracat Operasyonları"
            className={CONTROL}
          />
        </Field>

        <Field id="u-phone" label="Telefon" errors={errors.phoneNumber}>
          <input
            id="u-phone"
            type="tel"
            dir="ltr"
            value={form.phoneNumber}
            onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
            disabled={busy}
            maxLength={30}
            className={CONTROL}
          />
        </Field>
      </div>

      <RolePicker roles={roles} selected={form.roles} onToggle={toggleRole} disabled={busy} errors={errors.roles} />

      <div className="flex items-center justify-end gap-2 border-t border-border-light pt-4">
        <Link href="/admin/users" className="inline-flex h-9 items-center rounded border border-border-light px-3 text-[13px] text-text-muted hover:text-text-main">
          Vazgeç
        </Link>
        <button
          type="submit"
          disabled={busy}
          className="h-9 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Oluşturuluyor…" : "Hesabı oluştur"}
        </button>
      </div>
    </form>
  );
}

export function RolePicker({
  roles,
  selected,
  onToggle,
  disabled,
  errors,
  lockedNote,
}: {
  roles: RoleOption[];
  selected: string[];
  onToggle: (name: string) => void;
  disabled: boolean;
  errors?: string[];
  /** Belirli bir rolün neden kilitli olduğunu söyler (ör. kendi Admin rolün). */
  lockedNote?: Partial<Record<string, string>>;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
        Roller <span className="text-status-danger-fg" aria-hidden="true">*</span>
      </legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {roles.map((role) => {
          const locked = lockedNote?.[role.name];
          const checked = selected.includes(role.name);
          return (
            <label
              key={role.name}
              className={`flex cursor-pointer items-start gap-3 rounded border px-3 py-2.5 text-[13px] transition-colors duration-[120ms] ${
                checked ? "border-sage-deep bg-surface-subtle" : "border-border-light bg-card"
              } ${disabled || locked ? "cursor-not-allowed opacity-70" : "hover:bg-surface-subtle"}`}
              title={locked}
            >
              <input
                type="checkbox"
                checked={checked}
                disabled={disabled || Boolean(locked)}
                onChange={() => onToggle(role.name)}
                className="mt-0.5 size-4 accent-sage-deep"
              />
              <span className="min-w-0">
                <span className="block font-medium text-text-main">{roleLabel(role.name)}</span>
                <span className="block text-[12px] text-text-muted">
                  {role.description ?? role.name} · {role.activeUserCount} aktif kullanıcı
                </span>
                {locked && <span className="mt-0.5 block text-[11px] text-text-muted">{locked}</span>}
              </span>
            </label>
          );
        })}
      </div>
      {errors && (
        <p className="mt-1 text-[12px] text-status-danger-fg">{errors.join(" ")}</p>
      )}
    </fieldset>
  );
}

function Field({
  id,
  label,
  required,
  hint,
  errors,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  errors?: string[];
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
        {label}
        {required && <span className="ms-1 text-status-danger-fg" aria-hidden="true">*</span>}
      </label>
      {children}
      {hint && !errors && <p className="mt-1 text-[11px] text-text-muted">{hint}</p>}
      {errors && <p className="mt-1 text-[12px] text-status-danger-fg">{errors.join(" ")}</p>}
    </div>
  );
}
