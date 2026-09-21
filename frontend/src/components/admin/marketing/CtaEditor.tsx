"use client";

import { useState } from "react";
import type {
  CallToActionDetail,
  CallToActionListItem,
  CallToActionPosition,
  LanguageDto,
  UpsertCallToActionBody,
} from "@/lib/api-types";
import {
  Badge,
  RowActions,
  StatusLine,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
  useAdminCall,
} from "./shared";

/**
 * Duyuru şeridi — kasa: Tetikleyiciler.
 *
 * ── KONUM BAŞINA TEK YAYIN ───────────────────────────────────────────────
 * Bir şeridi yayına almak, aynı konumdaki diğer yayındakini kapatır (uç aynı
 * kaydetmede yapıyor). Operatör bunu formda önceden okur.
 *
 * ── RENK SEÇİMİ YOK ──────────────────────────────────────────────────────
 * Şerit sabit tasarım jetonlarıyla çizilir; doğrulanacak renk değeri yok.
 *
 * Tarihler panelde YEREL saatle girilir, uca UTC ISO olarak gider.
 */
const POSITION_LABEL: Record<CallToActionPosition, string> = {
  Top: "Üst (başlığın üstü)",
  Bottom: "Alt (altbilginin üstü)",
};

type Status = { label: string; tone: "success" | "warning" | "muted" };

function statusOf(item: CallToActionListItem, now: number): Status {
  if (!item.isPublished) return { label: "yayında değil", tone: "muted" };
  if (item.endsAt && Date.parse(item.endsAt) <= now) return { label: "süresi doldu", tone: "muted" };
  if (item.startsAt && Date.parse(item.startsAt) > now) return { label: "zamanlanmış", tone: "warning" };
  return { label: "şu an yayında", tone: "success" };
}

function formatLocal(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" });
}

/** UTC ISO → `datetime-local` değeri (yerel saat, saniyesiz). */
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** `datetime-local` değeri (yerel) → UTC ISO. */
function fromLocalInput(value: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function CtaEditor({ items, languages }: { items: CallToActionListItem[]; languages: LanguageDto[] }) {
  const { call, message, setMessage, isRefreshing, anyBusy, refresh } = useAdminCall();
  const [editing, setEditing] = useState<CallToActionDetail | null>(null);
  const [adding, setAdding] = useState(false);
  // Durum etiketi için "şimdi" bir kez alınır (render saf kalsın — ShowcaseManager ile aynı).
  const [now] = useState(() => Date.now());

  async function openEditor(id: number) {
    const response = await call(`/api/backend/api/calltoactions/${id}`, { method: "GET" });
    if (!response) return;

    setAdding(false);
    setEditing((await response.json()) as CallToActionDetail);
  }

  async function remove(item: CallToActionListItem) {
    if (!window.confirm("Şerit KALICI olarak silinecek; tüm dillerdeki metni de gidecek.")) return;

    const ok = await call(`/api/backend/api/calltoactions/${item.id}`, { method: "DELETE" });
    if (!ok) return;

    setEditing(null);
    setMessage({ tone: "ok", text: "Silindi." });
    refresh();
  }

  async function save(body: UpsertCallToActionBody, id: number | null) {
    const ok = await call(id ? `/api/backend/api/calltoactions/${id}` : "/api/backend/api/calltoactions", {
      method: id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!ok) return;

    setEditing(null);
    setAdding(false);
    setMessage({ tone: "ok", text: "Kaydedildi" });
    refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <StatusLine message={message} isRefreshing={isRefreshing} />
        <button
          type="button"
          disabled={anyBusy}
          onClick={() => {
            setEditing(null);
            setAdding(true);
          }}
          className={primaryButtonClass}
        >
          Yeni şerit
        </button>
      </div>

      {items.length === 0 ? (
        <p className="rounded border border-border-light bg-card px-6 py-12 text-center text-[13px] text-text-muted">
          Henüz duyuru şeridi yok.
        </p>
      ) : (
        <ul className="divide-y divide-row-rule rounded border border-border-light bg-card">
          {items.map((item) => {
            const status = statusOf(item, now);

            return (
              <li key={item.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <Badge tone="muted">{item.position === "Top" ? "Üst" : "Alt"}</Badge>
                    <Badge tone={status.tone}>{status.label}</Badge>
                    {item.isDismissible && <Badge tone="muted">kapatılabilir</Badge>}
                    {item.filledLanguageCount < item.languageCount && (
                      <Badge tone="warning">{item.languageCount - item.filledLanguageCount} dil eksik</Badge>
                    )}
                  </span>
                  <span className="mt-1 block truncate text-[13px] text-text-main">{item.text ?? "—"}</span>
                  <span className="mt-0.5 block text-[11px] text-text-muted">
                    {item.buttonText ? `Düğme: ${item.buttonText} → ${item.buttonUrl} · ` : ""}
                    {formatLocal(item.startsAt)} – {formatLocal(item.endsAt)}
                  </span>
                </span>

                <span className="flex shrink-0 items-center gap-1">
                  <RowActions disabled={anyBusy} onEdit={() => openEditor(item.id)} onDelete={() => remove(item)} />
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {(editing || adding) && (
        <CtaForm
          key={editing?.id ?? "new"}
          item={editing}
          languages={languages}
          busy={anyBusy}
          onCancel={() => {
            setEditing(null);
            setAdding(false);
          }}
          onSave={save}
        />
      )}
    </div>
  );
}

function CtaForm({
  item,
  languages,
  busy,
  onCancel,
  onSave,
}: {
  item: CallToActionDetail | null;
  languages: LanguageDto[];
  busy: boolean;
  onCancel: () => void;
  onSave: (body: UpsertCallToActionBody, id: number | null) => void;
}) {
  const [position, setPosition] = useState<CallToActionPosition>(item?.position ?? "Top");
  const [buttonUrl, setButtonUrl] = useState(item?.buttonUrl ?? "");
  const [isDismissible, setIsDismissible] = useState(item?.isDismissible ?? true);
  const [startsAt, setStartsAt] = useState(() => toLocalInput(item?.startsAt ?? null));
  const [endsAt, setEndsAt] = useState(() => toLocalInput(item?.endsAt ?? null));
  const [isPublished, setIsPublished] = useState(item?.isPublished ?? false);

  const [texts, setTexts] = useState(() =>
    languages.map((l) => {
      const existing = item?.texts.find((t) => t.languageId === l.id);
      return {
        languageId: l.id,
        languageName: l.nativeName,
        isDefault: l.isDefault,
        isRtl: l.isRtl,
        text: existing?.text ?? "",
        buttonText: existing?.buttonText ?? "",
      };
    }),
  );

  function update(index: number, patch: Partial<(typeof texts)[number]>) {
    setTexts(texts.map((t, i) => (i === index ? { ...t, ...patch } : t)));
  }

  const url = buttonUrl.trim();
  const source = texts.find((t) => t.isDefault);
  const urlValid = url === "" || (/^\/(?!\/)\S*$/.test(url) && !url.includes("\\")) || /^https?:\/\/\S+$/i.test(url);
  const pairValid = (url === "") === !(source?.buttonText.trim());
  const rangeValid = !startsAt || !endsAt || new Date(endsAt) > new Date(startsAt);
  const hasText = !!source?.text.trim();

  const problems = [
    !hasText && "Varsayılan dilde şerit metni zorunludur.",
    !urlValid && "Düğme adresi \"/\" ile başlayan site içi yol ya da https:// ile başlayan tam adres olmalı.",
    urlValid && !pairValid && "Düğme metni ve adresi birlikte girilmeli ya da ikisi de boş bırakılmalı.",
    !rangeValid && "Bitiş, başlangıçtan sonra olmalıdır.",
  ].filter(Boolean) as string[];

  return (
    <section className="rounded border border-sage-deep/40 bg-card p-5">
      <h3 className="text-[14px] font-semibold text-text-main">{item ? "Şeridi düzenle" : "Yeni şerit"}</h3>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="cta-position" className={labelClass}>
            Konum
          </label>
          <select
            id="cta-position"
            value={position}
            disabled={busy}
            onChange={(e) => setPosition(e.target.value as CallToActionPosition)}
            className={inputClass}
          >
            {(Object.keys(POSITION_LABEL) as CallToActionPosition[]).map((p) => (
              <option key={p} value={p}>
                {POSITION_LABEL[p]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="cta-url" className={labelClass}>
            Düğme adresi (isteğe bağlı)
          </label>
          <input
            id="cta-url"
            type="text"
            inputMode="url"
            maxLength={500}
            value={buttonUrl}
            disabled={busy}
            placeholder="/quote veya https://…"
            onChange={(e) => setButtonUrl(e.target.value)}
            aria-invalid={!urlValid}
            className={`${inputClass} font-mono text-[12px]`}
          />
          <p className="mt-1 text-[11px] text-text-muted">
            Site içi yol ziyaretçinin diline göre açılır.
          </p>
        </div>

        <div>
          <label htmlFor="cta-starts" className={labelClass}>
            Başlangıç (isteğe bağlı)
          </label>
          <input
            id="cta-starts"
            type="datetime-local"
            value={startsAt}
            disabled={busy}
            onChange={(e) => setStartsAt(e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="cta-ends" className={labelClass}>
            Bitiş (isteğe bağlı)
          </label>
          <input
            id="cta-ends"
            type="datetime-local"
            value={endsAt}
            disabled={busy}
            onChange={(e) => setEndsAt(e.target.value)}
            aria-invalid={!rangeValid}
            className={inputClass}
          />
        </div>
      </div>
      <p className="mt-1 text-[11px] text-text-muted">
        Saatler bu bilgisayarın saat diliminde girilir. Boş başlangıç = hemen, boş bitiş = süresiz.
      </p>

      <div className="mt-5 space-y-4">
        {texts.map((text, index) => (
          <div key={text.languageId} className="rounded border border-border-light p-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
              {text.languageName}
              {text.isDefault && " · varsayılan dil (zorunlu)"}
            </p>

            <div className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-[1fr_220px]">
              <div>
                <label className={labelClass} htmlFor={`cta-text-${text.languageId}`}>
                  Metin
                </label>
                <input
                  id={`cta-text-${text.languageId}`}
                  type="text"
                  maxLength={200}
                  value={text.text}
                  disabled={busy}
                  dir={text.isRtl ? "rtl" : "ltr"}
                  onChange={(e) => update(index, { text: e.target.value })}
                  className={inputClass}
                />
                <p className="mt-1 text-right text-[11px] tabular-nums text-text-muted">{text.text.length} / 200</p>
              </div>
              <div>
                <label className={labelClass} htmlFor={`cta-button-${text.languageId}`}>
                  Düğme metni
                </label>
                <input
                  id={`cta-button-${text.languageId}`}
                  type="text"
                  maxLength={50}
                  value={text.buttonText}
                  disabled={busy}
                  dir={text.isRtl ? "rtl" : "ltr"}
                  onChange={(e) => update(index, { buttonText: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>
          </div>
        ))}

        <p className="text-[11px] leading-5 text-text-muted">
          Metni girilmeyen dilde şerit varsayılan dilde görünür. Bir dilde düğme metni yoksa o
          dilde düğme çizilmez.
        </p>
      </div>

      <div className="mt-5 space-y-3">
        <label className="flex items-start gap-2.5 text-[13px] text-text-main">
          <input
            type="checkbox"
            checked={isDismissible}
            disabled={busy}
            onChange={(e) => setIsDismissible(e.target.checked)}
            className="mt-0.5 size-4 accent-sage-deep"
          />
          <span>
            Ziyaretçi kapatabilir
            <span className="mt-0.5 block text-[11px] text-text-muted">
              Kapatılan şerit o tarayıcıda bir daha görünmez — metin değişene dek.
            </span>
          </span>
        </label>

        <label className="flex items-start gap-2.5 text-[13px] text-text-main">
          <input
            type="checkbox"
            checked={isPublished}
            disabled={busy}
            onChange={(e) => setIsPublished(e.target.checked)}
            className="mt-0.5 size-4 accent-sage-deep"
          />
          <span>
            Yayında
            <span className="mt-0.5 block text-[11px] text-text-muted">
              Aynı konumda <span className="font-medium">tek şerit</span> yayında olabilir: bunu
              yayına almak, o konumdaki diğer şeridi yayından kaldırır.
            </span>
          </span>
        </label>
      </div>

      {problems.length > 0 && (
        <ul className="mt-4 space-y-1 text-[11px] text-status-danger-fg">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
        <button type="button" onClick={onCancel} disabled={busy} className={secondaryButtonClass}>
          Vazgeç
        </button>
        <button
          type="button"
          disabled={busy || problems.length > 0}
          onClick={() =>
            onSave(
              {
                position,
                buttonUrl: url || null,
                isDismissible,
                startsAt: fromLocalInput(startsAt),
                endsAt: fromLocalInput(endsAt),
                isPublished,
                texts: texts.map((t) => ({
                  languageId: t.languageId,
                  text: t.text.trim() || null,
                  buttonText: t.buttonText.trim() || null,
                })),
              },
              item?.id ?? null,
            )
          }
          className={primaryButtonClass}
        >
          Kaydet
        </button>
      </div>
    </section>
  );
}
