"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  SOCIAL_PLATFORMS,
  type SocialAccountItem,
  type SocialPlatform,
  type UpsertSocialAccountBody,
} from "@/lib/api-types";

/**
 * Sosyal medya hesapları — kasa: Sosyal-Medya §6.
 *
 * ── OPERATÖR İKON/RENK SEÇMEZ (§4.1) ─────────────────────────────────────
 * Platform açılır listeden seçilir, adres yapıştırılır; ikon sitede
 * platformdan türetilir. Zaten eklenmiş platform listede çıkmaz (§4.4).
 *
 * ── ALAN ADI UYARISI (§4.2) ──────────────────────────────────────────────
 * Uç, platforma benzemeyen bir adresi BİR KEZ reddeder ve nedenini söyler.
 * Operatör doğru olduğundan eminse "yine de kaydet" ile onaylar. Kasa bunu
 * "uyarılır" diye tanımlıyor, "reddedilir" değil: kısa bağlantılar ve bölge
 * alan adları listede olmayabilir.
 */
export function SocialEditor({ accounts }: { accounts: SocialAccountItem[] }) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [editing, setEditing] = useState<SocialAccountItem | null>(null);
  const [adding, setAdding] = useState(false);

  const anyBusy = busy || isRefreshing;

  /**
   * Hata gövdesini BURADA okuyoruz (readProblem değil): alan adı uyarısı
   * ayrı bir anahtarla geliyor ve formun "yine de kaydet" düğmesini açıyor.
   */
  async function call(
    url: string,
    init: RequestInit,
  ): Promise<{ ok: true } | { ok: false; hostWarning: string | null }> {
    setBusy(true);
    setMessage(null);

    try {
      const response = await fetch(url, init);
      if (response.ok) return { ok: true };

      const problem = (await response.json().catch(() => null)) as {
        title?: string;
        detail?: string;
        error?: string;
        errors?: Record<string, string[]>;
      } | null;

      const hostWarning = problem?.errors?.UnrecognizedHost?.[0] ?? null;
      const text =
        hostWarning
        ?? Object.values(problem?.errors ?? {}).flat()[0]
        ?? problem?.detail
        ?? problem?.error
        ?? problem?.title
        ?? `İşlem başarısız (${response.status}).`;

      setMessage({ tone: "error", text });
      return { ok: false, hostWarning };
    } catch (e) {
      setMessage({
        tone: "error",
        text: e instanceof Error ? `İşlem başarısız: ${e.message}` : "İşlem başarısız.",
      });
      return { ok: false, hostWarning: null };
    } finally {
      setBusy(false);
    }
  }

  async function move(id: number, direction: "up" | "down") {
    const result = await call(`/api/backend/api/socialaccounts/${id}/move?direction=${direction}`, {
      method: "POST",
    });
    if (result.ok) startRefresh(() => router.refresh());
  }

  async function toggle(account: SocialAccountItem) {
    const body: UpsertSocialAccountBody = {
      platform: account.platform,
      url: account.url,
      isActive: !account.isActive,
      // Adres değişmiyor; kaydedilirken zaten onaylanmıştı.
      allowUnrecognizedHost: true,
    };

    const result = await call(`/api/backend/api/socialaccounts/${account.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!result.ok) return;
    setMessage({ tone: "ok", text: account.isActive ? "Yayından kaldırıldı" : "Yayına alındı" });
    startRefresh(() => router.refresh());
  }

  async function remove(account: SocialAccountItem) {
    if (!window.confirm(
      `${account.platform} hesabı silinecek.\n\nGeçici olarak gizlemek için "Yayından kaldır" yeterli.`,
    )) return;

    const result = await call(`/api/backend/api/socialaccounts/${account.id}`, { method: "DELETE" });
    if (!result.ok) return;

    setEditing(null);
    setMessage({ tone: "ok", text: "Silindi" });
    startRefresh(() => router.refresh());
  }

  async function save(body: UpsertSocialAccountBody, id: number | null): Promise<string | null> {
    const result = await call(
      id ? `/api/backend/api/socialaccounts/${id}` : "/api/backend/api/socialaccounts",
      {
        method: id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
    );

    if (!result.ok) return result.hostWarning;

    setEditing(null);
    setAdding(false);
    setMessage({ tone: "ok", text: "Kaydedildi" });
    startRefresh(() => router.refresh());
    return null;
  }

  const used = new Set(accounts.map((a) => a.platform));
  const freePlatforms = SOCIAL_PLATFORMS.filter((p) => !used.has(p));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p
          role={message?.tone === "error" ? "alert" : "status"}
          className={`flex items-start gap-2 text-[12px] ${
            message?.tone === "error"
              ? "text-status-danger-fg"
              : message
                ? "text-status-success-fg"
                : "text-text-muted"
          }`}
        >
          {message && <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-current" />}
          {message?.text ?? (isRefreshing ? "Yenileniyor…" : " ")}
        </p>

        <button
          type="button"
          disabled={anyBusy || freePlatforms.length === 0}
          title={freePlatforms.length === 0 ? "Her platform için zaten bir hesap var." : undefined}
          onClick={() => {
            setEditing(null);
            setAdding(true);
          }}
          className="h-9 shrink-0 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50"
        >
          Yeni hesap
        </button>
      </div>

      {(editing || adding) && (
        <SocialForm
          key={editing?.id ?? "new"}
          account={editing}
          platforms={editing ? [editing.platform, ...freePlatforms] : freePlatforms}
          busy={anyBusy}
          onCancel={() => {
            setEditing(null);
            setAdding(false);
          }}
          onSave={save}
        />
      )}

      {accounts.length === 0 ? (
        <p className="rounded border border-border-light bg-card px-6 py-12 text-center text-[13px] text-text-muted">
          Hesap yok — sitede sosyal medya alanı hiç çizilmiyor.
        </p>
      ) : (
        <ul className="divide-y divide-row-rule rounded border border-border-light bg-card">
          {accounts.map((account, index) => (
            <li key={account.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] font-semibold text-text-main">{account.platform}</span>
                  {account.isActive ? (
                    <span className="rounded-badge bg-status-success-bg px-1.5 py-0.5 text-[10px] font-semibold text-status-success-fg">
                      sitede görünüyor
                    </span>
                  ) : (
                    <span className="rounded-badge bg-surface-subtle px-1.5 py-0.5 text-[10px] font-semibold text-text-muted">
                      yayında değil
                    </span>
                  )}
                </span>
                <a
                  href={account.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-0.5 block truncate font-mono text-[11px] text-text-muted underline-offset-2 hover:underline"
                >
                  {account.url}
                </a>
              </span>

              <span className="flex shrink-0 items-center gap-1">
                <IconButton label="Yukarı" disabled={anyBusy || index === 0} onClick={() => move(account.id, "up")}>
                  ↑
                </IconButton>
                <IconButton
                  label="Aşağı"
                  disabled={anyBusy || index === accounts.length - 1}
                  onClick={() => move(account.id, "down")}
                >
                  ↓
                </IconButton>

                <button
                  type="button"
                  disabled={anyBusy}
                  onClick={() => toggle(account)}
                  className="h-8 rounded border border-border-light px-2.5 text-[12px] text-text-main hover:bg-surface-subtle disabled:opacity-50"
                >
                  {account.isActive ? "Yayından kaldır" : "Yayına al"}
                </button>
                <button
                  type="button"
                  disabled={anyBusy}
                  onClick={() => {
                    setAdding(false);
                    setEditing(account);
                  }}
                  className="h-8 rounded border border-border-light px-2.5 text-[12px] text-text-main hover:bg-surface-subtle disabled:opacity-50"
                >
                  Düzenle
                </button>
                <button
                  type="button"
                  disabled={anyBusy}
                  onClick={() => remove(account)}
                  className="h-8 rounded border border-status-danger-fg/40 px-2.5 text-[12px] text-status-danger-fg hover:bg-status-danger-bg disabled:opacity-50"
                >
                  Sil
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="h-8 w-8 rounded border border-border-light text-[13px] text-text-main hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40"
    >
      <span aria-hidden>{children}</span>
    </button>
  );
}

const inputClass =
  "h-input w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:bg-surface-subtle";
const labelClass =
  "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted";

function SocialForm({
  account,
  platforms,
  busy,
  onCancel,
  onSave,
}: {
  account: SocialAccountItem | null;
  platforms: readonly SocialPlatform[];
  busy: boolean;
  onCancel: () => void;
  onSave: (body: UpsertSocialAccountBody, id: number | null) => Promise<string | null>;
}) {
  const [platform, setPlatform] = useState<SocialPlatform>(account?.platform ?? platforms[0]);
  const [url, setUrl] = useState(account?.url ?? "");
  const [isActive, setIsActive] = useState(account?.isActive ?? true);
  /** Uçtan gelen alan adı uyarısı; doluyken "yine de kaydet" görünür. */
  const [hostWarning, setHostWarning] = useState<string | null>(null);

  async function submit(allowUnrecognizedHost: boolean) {
    const warning = await onSave(
      { platform, url: url.trim(), isActive, allowUnrecognizedHost },
      account?.id ?? null,
    );
    setHostWarning(warning);
  }

  return (
    <section className="rounded border border-sage-deep/40 bg-card p-5">
      <h3 className="text-[14px] font-semibold text-text-main">
        {account ? `${account.platform} hesabını düzenle` : "Yeni hesap"}
      </h3>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-[200px_1fr]">
        <div>
          <label htmlFor="social-platform" className={labelClass}>
            Platform
          </label>
          <select
            id="social-platform"
            value={platform}
            disabled={busy}
            onChange={(e) => {
              setPlatform(e.target.value as SocialPlatform);
              setHostWarning(null);
            }}
            className={inputClass}
          >
            {platforms.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <p className="mt-1 text-[11px] text-text-muted">İkon sitede platformdan otomatik gelir.</p>
        </div>

        <div>
          <label htmlFor="social-url" className={labelClass}>
            Hesap adresi
          </label>
          <input
            id="social-url"
            type="url"
            inputMode="url"
            maxLength={500}
            value={url}
            disabled={busy}
            placeholder="https://www.instagram.com/…"
            onChange={(e) => {
              setUrl(e.target.value);
              setHostWarning(null);
            }}
            className={`${inputClass} font-mono text-[12px]`}
          />
        </div>
      </div>

      <label className="mt-4 flex items-start gap-2.5 text-[13px] text-text-main">
        <input
          type="checkbox"
          checked={isActive}
          disabled={busy}
          onChange={(e) => setIsActive(e.target.checked)}
          className="mt-0.5 size-4 accent-sage-deep"
        />
        <span>
          Yayında
          <span className="mt-0.5 block text-[11px] text-text-muted">
            Kapatırsanız hesap panelde kalır; başlık, altbilgi ve İletişim sayfasından kalkar.
          </span>
        </span>
      </label>

      {hostWarning && (
        <p className="mt-4 rounded border border-status-warning-fg/30 bg-status-warning-bg px-3 py-2 text-[12px] leading-5 text-status-warning-fg">
          {hostWarning}
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="h-9 rounded border border-border-light px-3 text-[13px] font-medium text-text-main hover:bg-surface-subtle disabled:opacity-50"
        >
          Vazgeç
        </button>

        {hostWarning && (
          <button
            type="button"
            disabled={busy}
            onClick={() => submit(true)}
            className="h-9 rounded border border-status-warning-fg/50 px-3 text-[13px] font-semibold text-status-warning-fg hover:bg-status-warning-bg disabled:opacity-50"
          >
            Yine de kaydet
          </button>
        )}

        <button
          type="button"
          disabled={busy || url.trim().length === 0}
          onClick={() => submit(false)}
          className="h-9 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50"
        >
          Kaydet
        </button>
      </div>
    </section>
  );
}
