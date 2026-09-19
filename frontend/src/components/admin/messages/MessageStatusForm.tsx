"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ContactMessageStatus, UpdateContactMessageBody } from "@/lib/api-types";
import { readProblem } from "../rfq/readProblem";
import { MESSAGE_STATUS_ORDER, MessageStatusPill, messageStatusLabel } from "./MessagePill";

/**
 * Mesajın panel tarafı: durum + iç not + arşiv.
 *
 * Yazma yolu RfqStatusForm ile aynı: BFF vekili → PUT, 204 döner, sonra
 * router.refresh() ile sunucu bileşeni tazelenir. İstemci iyimser tahmin
 * yürütmez; RepliedAt ve HandledBy'ı backend damgalar.
 *
 * "OKUNDU" OTOMATİK: sayfa açıldığında mesaj hâlâ Yeni ise bir kez PUT ile
 * Okundu'ya çekilir. GET ucu bunu bilerek yapmaz (yan etkisiz kalsın); niyet
 * burada, kullanıcının gözünün önünde olur. Operatör listeden tıkladıysa
 * mesajı gördü demektir.
 */

interface Props {
  messageId: number;
  status: ContactMessageStatus;
  internalNotes: string | null;
  updatedAt: string | null;
}

type SaveState = "idle" | "saving" | "saved" | "error";

const CONTROL_BASE =
  "w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main " +
  "transition-colors duration-[120ms] placeholder:text-text-faint " +
  "focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 " +
  "disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-text-muted";

async function putMessage(id: number, body: UpdateContactMessageBody): Promise<Response> {
  return fetch(`/api/backend/api/contactmessages/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function MessageStatusForm({ messageId, status, internalNotes, updatedAt }: Props) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [archiveState, setArchiveState] = useState<"idle" | "confirm" | "working">("idle");

  const serverKey = `${status}|${internalNotes ?? ""}|${updatedAt ?? ""}`;
  const [syncedKey, setSyncedKey] = useState(serverKey);
  const [form, setForm] = useState({ status, notes: internalNotes ?? "" });

  if (serverKey !== syncedKey) {
    setSyncedKey(serverKey);
    setForm({ status, notes: internalNotes ?? "" });
  }

  const isDirty = form.status !== status || form.notes !== (internalNotes ?? "");
  const isBusy = saveState === "saving" || isRefreshing || archiveState === "working";
  const notesRef = useAutoGrow(form.notes);

  // Yeni → Okundu, tek sefer. Bağımlılık listesi bilinçli olarak kısa:
  // efekt yalnızca mesaj kimliği ya da sunucu durumu değişince tekrar değerlendirilir.
  const autoReadDone = useRef(false);
  useEffect(() => {
    if (status !== "New" || autoReadDone.current) return;
    autoReadDone.current = true;

    putMessage(messageId, { status: "Read", internalNotes }).then((response) => {
      if (response.ok) startRefresh(() => router.refresh());
    }).catch(() => {
      /* sessiz: okundu işareti düşerse operatör elle "Okundu" seçebilir */
    });
  }, [messageId, status, internalNotes, router]);

  function update(patch: Partial<typeof form>) {
    setForm((current) => ({ ...current, ...patch }));
    if (saveState !== "idle") {
      setSaveState("idle");
      setMessage(null);
    }
  }

  async function save() {
    setSaveState("saving");
    setMessage(null);

    try {
      const response = await putMessage(messageId, {
        status: form.status,
        internalNotes: form.notes.trim() === "" ? null : form.notes,
      });

      if (!response.ok) {
        setSaveState("error");
        setMessage(await readProblem(response));
        return;
      }

      setSaveState("saved");
      startRefresh(() => router.refresh());
    } catch (error) {
      setSaveState("error");
      setMessage(error instanceof Error ? `Kaydedilemedi: ${error.message}` : "Kaydedilemedi: ağ isteği tamamlanmadı.");
    }
  }

  async function archive() {
    setArchiveState("working");
    try {
      const response = await fetch(`/api/backend/api/contactmessages/${messageId}`, { method: "DELETE" });
      if (!response.ok) {
        setArchiveState("idle");
        setSaveState("error");
        setMessage(await readProblem(response));
        return;
      }
      router.push("/admin/messages");
      router.refresh();
    } catch (error) {
      setArchiveState("idle");
      setSaveState("error");
      setMessage(error instanceof Error ? `Arşivlenemedi: ${error.message}` : "Arşivlenemedi: ağ isteği tamamlanmadı.");
    }
  }

  return (
    <section aria-labelledby="msg-crm-title" className="rounded border border-border-light bg-card">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border-light px-5 py-4">
        <div className="min-w-0">
          <h2 id="msg-crm-title" className="text-[15px] font-semibold text-text-main">
            Durum ve not
          </h2>
          <p className="mt-0.5 text-[12px] text-text-muted">
            Yanıt e-postayla verilir; burada yalnızca kayıt tutulur.
          </p>
        </div>
        <MessageStatusPill status={status} />
      </header>

      <div className="space-y-5 p-5">
        <div>
          <label
            htmlFor="msg-status"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted"
          >
            Durum
          </label>
          <select
            id="msg-status"
            value={form.status}
            disabled={isBusy}
            onChange={(event) => update({ status: event.target.value as ContactMessageStatus })}
            className={`h-input ${CONTROL_BASE}`}
          >
            {MESSAGE_STATUS_ORDER.map((value) => (
              <option key={value} value={value}>
                {messageStatusLabel(value)}
              </option>
            ))}
          </select>

          {form.status !== status && (
            <p className="mt-2 flex flex-wrap items-center gap-2">
              <MessageStatusPill status={status} />
              <span aria-hidden className="text-[12px] text-text-faint">→</span>
              <MessageStatusPill status={form.status} />
              <span className="sr-only">olarak değiştirilecek</span>
            </p>
          )}

          {form.status === "Replied" && status !== "Replied" && (
            <p className="mt-2 rounded-badge bg-status-info-bg px-2 py-1.5 text-[11px] leading-4 text-status-info-fg">
              Kaydedildiğinde yanıt zamanı damgalanır ve yanıtlayan olarak siz yazılırsınız.
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="msg-notes"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted"
          >
            İç not
          </label>
          <textarea
            id="msg-notes"
            ref={notesRef}
            value={form.notes}
            disabled={isBusy}
            placeholder="Yalnızca panelde görünür, gönderene gitmez."
            onChange={(event) => update({ notes: event.target.value })}
            className={`min-h-[96px] resize-y py-2.5 leading-6 ${CONTROL_BASE}`}
          />
        </div>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border-light px-5 py-3">
        <SaveIndicator state={saveState} isDirty={isDirty} isRefreshing={isRefreshing} message={message} />

        <div className="flex items-center gap-2">
          {archiveState === "confirm" ? (
            <>
              <span className="text-[12px] text-text-muted">Listeden kaldırılsın mı?</span>
              <button
                type="button"
                onClick={archive}
                className="h-9 rounded border border-status-danger-fg px-3 text-[13px] font-semibold text-status-danger-fg transition-colors duration-[120ms] hover:bg-status-danger-bg"
              >
                Evet, arşivle
              </button>
              <button
                type="button"
                onClick={() => setArchiveState("idle")}
                className="h-9 rounded border border-border-light px-3 text-[13px] text-text-muted hover:text-text-main"
              >
                Vazgeç
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setArchiveState("confirm")}
              disabled={isBusy}
              title="Kayıt silinmez; listeden düşer (soft delete)."
              className="h-9 rounded border border-border-light px-3 text-[13px] text-text-muted transition-colors duration-[120ms] hover:text-text-main disabled:cursor-not-allowed disabled:opacity-50"
            >
              {archiveState === "working" ? "Arşivleniyor…" : "Arşivle"}
            </button>
          )}

          <button
            type="button"
            onClick={save}
            disabled={isBusy || !isDirty}
            className="h-9 shrink-0 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saveState === "saving" ? "Kaydediliyor…" : isRefreshing ? "Yenileniyor…" : "Kaydet"}
          </button>
        </div>
      </footer>
    </section>
  );
}

function SaveIndicator({
  state,
  isDirty,
  isRefreshing,
  message,
}: {
  state: SaveState;
  isDirty: boolean;
  isRefreshing: boolean;
  message: string | null;
}) {
  if (state === "error") {
    return (
      <p role="alert" className="flex min-w-0 items-start gap-2 text-[12px] text-status-danger-fg">
        <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-status-danger-fg" />
        <span className="min-w-0 break-words">{message ?? "Sunucu isteği reddetti."}</span>
      </p>
    );
  }

  const view =
    state === "saving"
      ? { text: "Kaydediliyor…", textClass: "text-status-progress-fg", dotClass: "bg-status-progress-fg" }
      : isRefreshing
        ? { text: "Kayıt yeniden çekiliyor…", textClass: "text-status-progress-fg", dotClass: "bg-status-progress-fg" }
        : state === "saved"
          ? { text: "Kaydedildi", textClass: "text-status-success-fg", dotClass: "bg-status-success-fg" }
          : isDirty
            ? { text: "Kaydedilmemiş değişiklik", textClass: "text-status-warning-fg", dotClass: "bg-status-warning-fg" }
            : { text: "Kayıtla aynı", textClass: "text-text-muted", dotClass: "border border-border-light" };

  return (
    <p role="status" className={`flex items-center gap-2 text-[12px] ${view.textClass}`}>
      <span aria-hidden className={`size-1.5 shrink-0 rounded-full ${view.dotClass}`} />
      {view.text}
    </p>
  );
}

function useAutoGrow(value: string) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${Math.max(96, element.scrollHeight)}px`;
  }, [value]);
  return ref;
}
