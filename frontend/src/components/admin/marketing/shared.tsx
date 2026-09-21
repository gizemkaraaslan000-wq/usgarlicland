"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { readProblem } from "../rfq/readProblem";

/**
 * Pazarlama şeritleri (Markalar, Yorumlar, Duyuru Şeridi) ekranlarının ortak
 * parçaları. Üç editör aynı çağrı/mesaj/yenile akışını kullanıyor (Ekip
 * editörüyle birebir); üç kopya yerine tek yerde.
 */

export const inputClass =
  "h-input w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:bg-surface-subtle";
export const textareaClass =
  "w-full rounded border border-border-light bg-card px-3 py-2 text-[13px] leading-6 text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:bg-surface-subtle";
export const labelClass =
  "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted";
export const primaryButtonClass =
  "h-9 shrink-0 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50";
export const secondaryButtonClass =
  "h-9 rounded border border-border-light px-3 text-[13px] font-medium text-text-main hover:bg-surface-subtle disabled:opacity-50";

export type Message = { tone: "ok" | "error"; text: string } | null;

/** Çağrı + mesaj + router.refresh akışı (TeamEditor ile aynı). */
export function useAdminCall() {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);

  async function call(url: string, init: RequestInit): Promise<Response | null> {
    setBusy(true);
    setMessage(null);

    try {
      const response = await fetch(url, init);

      if (!response.ok) {
        setMessage({ tone: "error", text: await readProblem(response) });
        return null;
      }

      return response;
    } catch (e) {
      setMessage({
        tone: "error",
        text: e instanceof Error ? `İşlem başarısız: ${e.message}` : "İşlem başarısız.",
      });
      return null;
    } finally {
      setBusy(false);
    }
  }

  return {
    call,
    message,
    setMessage,
    isRefreshing,
    anyBusy: busy || isRefreshing,
    refresh: () => startRefresh(() => router.refresh()),
  };
}

export function StatusLine({ message, isRefreshing }: { message: Message; isRefreshing: boolean }) {
  return (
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
  );
}

export function Badge({
  tone,
  children,
}: {
  tone: "muted" | "warning" | "success";
  children: React.ReactNode;
}) {
  return (
    <span
      className={`rounded-badge px-1.5 py-0.5 text-[10px] font-semibold ${
        tone === "warning"
          ? "bg-status-warning-bg text-status-warning-fg"
          : tone === "success"
            ? "bg-status-success-bg text-status-success-fg"
            : "bg-surface-subtle text-text-muted"
      }`}
    >
      {children}
    </span>
  );
}

export function IconButton({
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

export function RowActions({
  disabled,
  onEdit,
  onDelete,
}: {
  disabled: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={onEdit}
        className="h-8 rounded border border-border-light px-2.5 text-[12px] text-text-main hover:bg-surface-subtle disabled:opacity-50"
      >
        Düzenle
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={onDelete}
        className="h-8 rounded border border-status-danger-fg/40 px-2.5 text-[12px] text-status-danger-fg hover:bg-status-danger-bg disabled:opacity-50"
      >
        Sil
      </button>
    </>
  );
}

export function ScreenError({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="rounded border border-border-light bg-card px-6 py-12 text-center">
      <p className="text-[15px] font-medium text-status-danger-fg">{title}</p>
      <p className="mx-auto mt-2 max-w-md rounded border border-border-light bg-surface-subtle p-3 font-mono text-[11px] text-text-muted">
        {detail}
      </p>
    </div>
  );
}

export function initials(fullName: string): string {
  return fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase("tr-TR") ?? "")
    .join("");
}
