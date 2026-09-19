"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type {
  AssignableUser,
  QuoteRequestStatus,
  UpdateQuoteRequestBody,
} from "@/lib/api-types";
import { StatusPill, statusLabel } from "../StatusPill";
import {
  STATUS_CLOSING,
  STATUS_LIFECYCLE,
  formatDateTime,
  formatEur,
  isClosingStatus,
} from "./format";
import { readProblem } from "./readProblem";

/**
 * Durum güncelleme kartı — bu ekranın ASIL İŞİ.
 *
 * YAZMA YOLU: istemci backend'i doğrudan çağıramaz, jeton httpOnly çerezdedir.
 * İstek /api/backend/... BFF vekilinden geçer; vekil çerezi okuyup
 * Authorization başlığına koyar.
 *
 * ⚠ UÇ 204 NO CONTENT DÖNER — gövde yoktur.
 * Bu yüzden yanıttan güncel kayıt okunamaz. Kaydettikten sonra
 * `router.refresh()` ile SUNUCU BİLEŞENİ yeniden çalıştırılır ve kayıt
 * backend'den tazelenir. İstemcide "herhalde şöyle olmuştur" diye iyimser
 * tahmin yürütmüyoruz: kapanış damgasını, güncelleme zamanını ve durum
 * geçmişine eklenen satırı backend üretir; onları burada uydurmak ekranı
 * gerçeğin bir adım önünde bırakırdı.
 */

interface Props {
  quoteRequestId: number;
  /** Sunucudan gelen güncel değerler — formun tek doğruluk kaynağı. */
  status: QuoteRequestStatus;
  estimatedValueEur: number | null;
  internalNotes: string | null;
  assignedUserId: number | null;
  assignedUserFullName: string | null;
  /**
   * Atanabilir kullanıcılar (GET /api/users/assignable — aktif hesaplar).
   * `null` = uç yanıt vermedi: seçici çizilmez, mevcut atama korunur ve
   * ekranda sebebi yazılır.
   */
  assignableUsers: AssignableUser[] | null;
  closedAt: string | null;
  /** Yenilemenin sunucuya ulaştığını anlamak için: her kayıtta değişir. */
  updatedAt: string | null;
}

type SaveState = "idle" | "saving" | "saved" | "error";

interface FormState {
  status: QuoteRequestStatus;
  estimatedValue: string;
  internalNotes: string;
  /** "" = atanmamış; aksi hâlde kullanıcı kimliği (select değeri metindir). */
  assignedUserId: string;
}

function formFromServer(
  status: QuoteRequestStatus,
  estimatedValueEur: number | null,
  internalNotes: string | null,
  assignedUserId: number | null,
): FormState {
  return {
    status,
    estimatedValue: estimatedValueEur === null ? "" : String(estimatedValueEur),
    internalNotes: internalNotes ?? "",
    assignedUserId: assignedUserId === null ? "" : String(assignedUserId),
  };
}

const CONTROL_BASE =
  "w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main " +
  "transition-colors duration-[120ms] placeholder:text-text-faint " +
  "focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 " +
  "disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-text-muted";

export function RfqStatusForm({
  quoteRequestId,
  status,
  estimatedValueEur,
  internalNotes,
  assignedUserId,
  assignedUserFullName,
  assignableUsers,
  closedAt,
  updatedAt,
}: Props) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();

  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [message, setMessage] = useState<string | null>(null);

  /*
   * Sunucu değerleriyle EŞİTLEME.
   *
   * router.refresh() sonrası bu bileşen SÖKÜLMEZ, yalnızca yeni prop'larla
   * yeniden çizilir; form state'i kendiliğinden tazelenmez. Bu yüzden sunucu
   * değerlerinden bir anahtar türetiyoruz ve anahtar değiştiğinde formu
   * sunucunun söylediğine geri çekiyoruz. Sunucu her zaman haklıdır — ekranda
   * duran değer, backend'de duran değerdir.
   */
  const serverKey = [
    status,
    estimatedValueEur ?? "",
    internalNotes ?? "",
    assignedUserId ?? "",
    updatedAt ?? "",
  ].join("|");

  const [syncedKey, setSyncedKey] = useState(serverKey);
  const [form, setForm] = useState<FormState>(() =>
    formFromServer(status, estimatedValueEur, internalNotes, assignedUserId),
  );

  if (serverKey !== syncedKey) {
    setSyncedKey(serverKey);
    setForm(formFromServer(status, estimatedValueEur, internalNotes, assignedUserId));
  }

  const serverForm = formFromServer(status, estimatedValueEur, internalNotes, assignedUserId);
  const isDirty =
    form.status !== serverForm.status ||
    form.estimatedValue.trim() !== serverForm.estimatedValue ||
    form.internalNotes !== serverForm.internalNotes ||
    form.assignedUserId !== serverForm.assignedUserId;

  const isBusy = saveState === "saving" || isRefreshing;
  const notesRef = useAutoGrow(form.internalNotes);

  function update(patch: Partial<FormState>) {
    setForm((current) => ({ ...current, ...patch }));

    // Yeni bir düzenleme, bir önceki kaydın sonucunu geçersiz kılar:
    // "Kaydedildi" yazısı düzenlenmiş bir formun altında durmamalı.
    if (saveState !== "idle") {
      setSaveState("idle");
      setMessage(null);
    }
  }

  async function save() {
    const raw = form.estimatedValue.trim().replace(",", ".");
    let estimated: number | null = null;

    if (raw !== "") {
      const parsed = Number(raw);

      if (!Number.isFinite(parsed)) {
        setSaveState("error");
        setMessage(
          "Tahmini değer bir sayı olmalı; harf veya sembol kabul edilmez.",
        );
        return;
      }

      if (parsed < 0) {
        setSaveState("error");
        setMessage("Tahmini değer negatif olamaz.");
        return;
      }

      estimated = parsed;
    }

    /*
     * PUT gövdesi kaydın CRM alanlarının tamamını taşır; atama da artık
     * formdan gider. Seçici çizilemediyse (liste ucu yanıt vermedi) form
     * değeri sunucudan gelen değerle aynıdır — mevcut atama korunur.
     */
    const body: UpdateQuoteRequestBody = {
      status: form.status,
      assignedUserId: form.assignedUserId === "" ? null : Number(form.assignedUserId),
      estimatedValueEur: estimated,
      internalNotes:
        form.internalNotes.trim() === "" ? null : form.internalNotes,
    };

    setSaveState("saving");
    setMessage(null);

    try {
      const response = await fetch(
        `/api/backend/api/quoterequests/${quoteRequestId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );

      if (!response.ok) {
        setSaveState("error");
        setMessage(await readProblem(response));
        return;
      }

      // 204: gövde YOK. Burada response.json() çağrılırsa hata fırlatır ve
      // başarıyla kaydedilmiş bir talep başarısız görünür.
      setSaveState("saved");
      startRefresh(() => router.refresh());
    } catch (error) {
      setSaveState("error");
      setMessage(
        error instanceof Error
          ? `Kaydedilemedi: ${error.message}`
          : "Kaydedilemedi: ağ isteği tamamlanmadı.",
      );
    }
  }

  const willClose = isClosingStatus(form.status) && form.status !== status;
  const willReopen =
    closedAt !== null && !isClosingStatus(form.status) && form.status !== status;
  const closedAtText = formatDateTime(closedAt);
  const estimatedPreview = previewEur(form.estimatedValue);

  return (
    <section
      aria-labelledby="rfq-crm-title"
      className="rounded border border-border-light bg-card"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border-light px-5 py-4">
        <div className="min-w-0">
          <h2
            id="rfq-crm-title"
            className="text-[15px] font-semibold text-text-main"
          >
            Durum ve takip
          </h2>
          <p className="mt-0.5 text-[12px] text-text-muted">
            Bu ekranda operatörün değiştirebildiği tek bölüm.
          </p>
        </div>

        <StatusPill status={status} />
      </header>

      <div className="space-y-5 p-5">
        {/* ── Durum ── */}
        <div>
          <label
            htmlFor="rfq-status"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted"
          >
            Durum
          </label>

          {/*
            Sunucuda geçiş kısıtı YOK: sekiz durumun hepsi her zaman
            seçilebilir. Gruplama yalnızca okumayı kolaylaştırır; "Kazanıldı"
            ile "Beklemede"yi tek düz listede aramak operatörü yorar.
          */}
          <select
            id="rfq-status"
            value={form.status}
            disabled={isBusy}
            onChange={(event) =>
              update({ status: event.target.value as QuoteRequestStatus })
            }
            className={`h-input ${CONTROL_BASE}`}
          >
            <optgroup label="İşlemde">
              {STATUS_LIFECYCLE.map((value) => (
                <option key={value} value={value}>
                  {statusLabel(value)}
                </option>
              ))}
            </optgroup>
            <optgroup label="Kapanış">
              {STATUS_CLOSING.map((value) => (
                <option key={value} value={value}>
                  {statusLabel(value)}
                </option>
              ))}
            </optgroup>
          </select>

          {form.status !== status && (
            <p className="mt-2 flex flex-wrap items-center gap-2">
              <StatusPill status={status} />
              <span aria-hidden className="text-[12px] text-text-faint">
                →
              </span>
              <StatusPill status={form.status} />
              <span className="sr-only">olarak değiştirilecek</span>
            </p>
          )}

          {willClose && (
            <p className="mt-2 rounded-badge bg-status-info-bg px-2 py-1.5 text-[11px] leading-4 text-status-info-fg">
              Kapanış durumu: kaydedildiğinde backend talebi kapatır ve kapanış
              zamanını damgalar.
            </p>
          )}

          {willReopen && (
            <p className="mt-2 rounded-badge bg-status-warning-bg px-2 py-1.5 text-[11px] leading-4 text-status-warning-fg">
              Talep {closedAtText ?? "daha önce"} kapanmıştı; işlemde bir duruma
              geri taşıyorsunuz.
            </p>
          )}
        </div>

        {/* ── Tahmini değer ── */}
        <div>
          <label
            htmlFor="rfq-estimated-value"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted"
          >
            Tahmini değer (EUR)
          </label>

          <input
            id="rfq-estimated-value"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            value={form.estimatedValue}
            disabled={isBusy}
            placeholder="boş bırakılabilir"
            onChange={(event) => update({ estimatedValue: event.target.value })}
            className={`h-input text-right tabular-nums ${CONTROL_BASE}`}
          />

          <p className="mt-1 text-[11px] text-text-muted">
            {estimatedPreview
              ? `Kaydedilecek: ${estimatedPreview}`
              : "Boş bırakılırsa alan temizlenir — sıfır yazmakla aynı şey değildir."}
          </p>
        </div>

        {/* ── Atama ── */}
        <AssignmentBlock
          value={form.assignedUserId}
          assignedUserId={assignedUserId}
          assignedUserFullName={assignedUserFullName}
          assignableUsers={assignableUsers}
          disabled={isBusy}
          onChange={(value) => update({ assignedUserId: value })}
        />

        {/* ── İç not ── */}
        <div>
          <label
            htmlFor="rfq-internal-notes"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted"
          >
            İç not
          </label>

          <textarea
            id="rfq-internal-notes"
            ref={notesRef}
            value={form.internalNotes}
            disabled={isBusy}
            placeholder="Yalnızca panelde görünür, alıcıya gitmez."
            onChange={(event) => update({ internalNotes: event.target.value })}
            className={`min-h-[96px] resize-y py-2.5 leading-6 ${CONTROL_BASE}`}
          />
        </div>
      </div>

      {/* ── Kaydetme satırı ── */}
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border-light px-5 py-3">
        <SaveIndicator
          state={saveState}
          isDirty={isDirty}
          isRefreshing={isRefreshing}
          message={message}
        />

        <button
          type="button"
          onClick={save}
          disabled={isBusy || !isDirty}
          className="h-9 shrink-0 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saveState === "saving"
            ? "Kaydediliyor…"
            : isRefreshing
              ? "Yenileniyor…"
              : "Kaydet"}
        </button>
      </footer>
    </section>
  );
}

/**
 * Atama alanı.
 *
 * Yöneticiler modülüyle birlikte SEÇİLEBİLİR oldu: liste GET /api/users/assignable
 * (aktif hesaplar). Uç yanıt vermezse seçici çizilmez, mevcut atama gösterilir
 * ve nedeni yazılır — tıklanınca hiçbir şey yapmayan kontrol bırakılmaz.
 *
 * Pasife alınmış bir kullanıcıya atanmış eski talep: listede yok ama seçili
 * değer korunur ve "(pasif)" etiketiyle ayrı seçenek olarak gösterilir.
 */
function AssignmentBlock({
  value,
  assignedUserId,
  assignedUserFullName,
  assignableUsers,
  disabled,
  onChange,
}: {
  value: string;
  assignedUserId: number | null;
  assignedUserFullName: string | null;
  assignableUsers: AssignableUser[] | null;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const currentInList =
    assignedUserId === null || (assignableUsers?.some((u) => u.id === assignedUserId) ?? false);

  return (
    <div>
      <label
        htmlFor="rfq-assigned"
        className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted"
      >
        Atanan kişi
      </label>

      {assignableUsers === null ? (
        <>
          <div
            aria-disabled="true"
            className="flex min-h-input items-center rounded border border-dashed border-border-light bg-surface-subtle px-3 py-2 text-[13px] text-text-main"
          >
            {assignedUserFullName ?? (
              <span className="text-text-faint">
                {assignedUserId === null ? "Atanmamış" : `Kullanıcı #${assignedUserId}`}
              </span>
            )}
          </div>
          <p className="mt-1 text-[11px] text-text-muted">
            Kullanıcı listesi alınamadı; atama şimdilik değiştirilemiyor, kaydederken korunur.
          </p>
        </>
      ) : (
        <select
          id="rfq-assigned"
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          className={`h-input ${CONTROL_BASE}`}
        >
          <option value="">Atanmamış</option>
          {!currentInList && assignedUserId !== null && (
            <option value={String(assignedUserId)}>
              {assignedUserFullName ?? `Kullanıcı #${assignedUserId}`} (pasif)
            </option>
          )}
          {assignableUsers.map((u) => (
            <option key={u.id} value={String(u.id)}>
              {u.fullName}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

/**
 * Kaydetme durumu: 6px nokta + KELİME (renk tek taşıyıcı değil).
 *
 * "Kaydedildi" ile "Yeniden çekiliyor" ayrı iki hâldir: PUT 204 döndüğü an
 * kayıt gerçekten olmuştur, ama ekrandaki değerler henüz backend'den
 * tazelenmemiştir. İkisini tek kelimede toplamak, kullanıcıya gördüğü satırın
 * güncel olduğunu bir an erken söylemek olurdu.
 */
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
      <p
        role="alert"
        className="flex min-w-0 items-start gap-2 text-[12px] text-status-danger-fg"
      >
        <span
          aria-hidden
          className="mt-1.5 size-1.5 shrink-0 rounded-full bg-status-danger-fg"
        />
        <span className="min-w-0 break-words">
          {message ?? "Sunucu isteği reddetti."}
        </span>
      </p>
    );
  }

  const view =
    state === "saving"
      ? {
          text: "Kaydediliyor…",
          textClass: "text-status-progress-fg",
          dotClass: "bg-status-progress-fg",
        }
      : isRefreshing
        ? {
            text: "Kayıt yeniden çekiliyor…",
            textClass: "text-status-progress-fg",
            dotClass: "bg-status-progress-fg",
          }
        : state === "saved"
          ? {
              text: "Kaydedildi",
              textClass: "text-status-success-fg",
              dotClass: "bg-status-success-fg",
            }
          : isDirty
            ? {
                text: "Kaydedilmemiş değişiklik",
                textClass: "text-status-warning-fg",
                dotClass: "bg-status-warning-fg",
              }
            : {
                text: "Kayıtla aynı",
                textClass: "text-text-muted",
                dotClass: "border border-border-light",
              };

  return (
    <p
      role="status"
      className={`flex items-center gap-2 text-[12px] ${view.textClass}`}
    >
      <span
        aria-hidden
        className={`size-1.5 shrink-0 rounded-full ${view.dotClass}`}
      />
      {view.text}
    </p>
  );
}

/** Yazılan sayının tr-TR karşılığı — kaydetmeden önce ne gideceği görünsün. */
function previewEur(raw: string): string | null {
  const trimmed = raw.trim().replace(",", ".");
  if (trimmed === "") return null;

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) return null;

  return formatEur(parsed);
}

/** Not alanı içeriğiyle büyür (DESIGN_SYSTEM.md §5.1: min 96px, otomatik). */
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
