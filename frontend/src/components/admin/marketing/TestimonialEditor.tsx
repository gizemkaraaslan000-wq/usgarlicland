"use client";

import { useState } from "react";
import {
  TESTIMONIAL_CONTENT_MAX,
  type LanguageDto,
  type TestimonialDeleteResult,
  type TestimonialDetail,
  type TestimonialListItem,
  type UpsertTestimonialBody,
} from "@/lib/api-types";
import { MediaPicker } from "../library/MediaPicker";
import {
  Badge,
  IconButton,
  RowActions,
  StatusLine,
  initials,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
  textareaClass,
  useAdminCall,
} from "./shared";

/**
 * Müşteri görüşleri — kasa: Yorumlar.
 *
 * YALNIZCA EDİTÖRYAL: görüşü yönetici girer, ziyaretçi gönderemez.
 * YILDIZ PUANI YOK: modül kararı — puan ya hepsinde ya hiçbirinde; B2B
 * alıcı görüşlerinde hiçbirinde. Formda bu yüzden puan alanı bulunmuyor.
 *
 * Metin ve unvan çeviri sisteminden (Ekip ile aynı akış: her dil aynı
 * kaydetmede gider, panelden yazılan onaylı sayılır).
 */
export function TestimonialEditor({
  items,
  languages,
}: {
  items: TestimonialListItem[];
  languages: LanguageDto[];
}) {
  const { call, message, setMessage, isRefreshing, anyBusy, refresh } = useAdminCall();
  const [editing, setEditing] = useState<TestimonialDetail | null>(null);
  const [adding, setAdding] = useState(false);

  async function openEditor(id: number) {
    const response = await call(`/api/backend/api/testimonials/${id}`, { method: "GET" });
    if (!response) return;

    setAdding(false);
    setEditing((await response.json()) as TestimonialDetail);
  }

  async function move(id: number, direction: "up" | "down") {
    const ok = await call(`/api/backend/api/testimonials/${id}/move?direction=${direction}`, { method: "POST" });
    if (ok) refresh();
  }

  async function remove(item: TestimonialListItem) {
    const confirmed = window.confirm(
      `"${item.authorName}" görüşü KALICI olarak silinecek; tüm dillerdeki metni de gidecek.\n\n`
        + "Geçici olarak gizlemek için \"Yayında\" kutusunu kapatın.",
    );
    if (!confirmed) return;

    const response = await call(`/api/backend/api/testimonials/${item.id}`, { method: "DELETE" });
    if (!response) return;

    const result = (await response.json()) as TestimonialDeleteResult;

    setEditing(null);
    setMessage({
      tone: "ok",
      text: !result.hadPortrait
        ? "Silindi."
        : result.portraitDeleted
          ? "Silindi; portre dosyası da medya kitaplığından kaldırıldı."
          : "Silindi. Portre dosyası medya kitaplığında KALDI — başka bir kayıtta kullanılıyor.",
    });
    refresh();
  }

  async function save(body: UpsertTestimonialBody, id: number | null) {
    const ok = await call(id ? `/api/backend/api/testimonials/${id}` : "/api/backend/api/testimonials", {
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
          Yeni görüş
        </button>
      </div>

      {items.length === 0 ? (
        <p className="rounded border border-border-light bg-card px-6 py-12 text-center text-[13px] text-text-muted">
          Henüz müşteri görüşü yok. Bölüm, en az bir yayındaki görüş olana dek sitede çizilmez.
        </p>
      ) : (
        <ul className="divide-y divide-row-rule rounded border border-border-light bg-card">
          {items.map((item, index) => (
            <li key={item.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              {item.portraitUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.portraitUrl} alt="" className="size-10 shrink-0 rounded-full object-cover" />
              ) : (
                <span
                  aria-hidden
                  className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-[12px] font-semibold text-text-muted"
                >
                  {initials(item.authorName)}
                </span>
              )}

              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] font-medium text-text-main">{item.authorName}</span>
                  {item.isPublished ? <Badge tone="success">yayında</Badge> : <Badge tone="muted">gizli</Badge>}
                  {item.filledLanguageCount < item.languageCount && (
                    <Badge tone="warning">{item.languageCount - item.filledLanguageCount} dil eksik</Badge>
                  )}
                  {item.source && <Badge tone="muted">{item.source}</Badge>}
                </span>
                <span className="mt-0.5 block truncate text-[11px] text-text-muted">
                  {item.authorTitle ? `${item.authorTitle} · ` : ""}
                  {item.content ?? "—"}
                </span>
              </span>

              <span className="flex shrink-0 items-center gap-1">
                <IconButton label="Yukarı" disabled={anyBusy || index === 0} onClick={() => move(item.id, "up")}>
                  ↑
                </IconButton>
                <IconButton
                  label="Aşağı"
                  disabled={anyBusy || index === items.length - 1}
                  onClick={() => move(item.id, "down")}
                >
                  ↓
                </IconButton>
                <RowActions disabled={anyBusy} onEdit={() => openEditor(item.id)} onDelete={() => remove(item)} />
              </span>
            </li>
          ))}
        </ul>
      )}

      {(editing || adding) && (
        <TestimonialForm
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

function TestimonialForm({
  item,
  languages,
  busy,
  onCancel,
  onSave,
}: {
  item: TestimonialDetail | null;
  languages: LanguageDto[];
  busy: boolean;
  onCancel: () => void;
  onSave: (body: UpsertTestimonialBody, id: number | null) => void;
}) {
  const [authorName, setAuthorName] = useState(item?.authorName ?? "");
  const [portraitId, setPortraitId] = useState<number | null>(item?.portraitMediaAssetId ?? null);
  const [receivedOn, setReceivedOn] = useState(item?.receivedOn ?? "");
  const [source, setSource] = useState(item?.source ?? "");
  const [isPublished, setIsPublished] = useState(item?.isPublished ?? true);

  const [texts, setTexts] = useState(() =>
    languages.map((l) => {
      const existing = item?.texts.find((t) => t.languageId === l.id);
      return {
        languageId: l.id,
        languageName: l.nativeName,
        isDefault: l.isDefault,
        isRtl: l.isRtl,
        content: existing?.content ?? "",
        authorTitle: existing?.authorTitle ?? "",
      };
    }),
  );

  function update(index: number, patch: Partial<(typeof texts)[number]>) {
    setTexts(texts.map((t, i) => (i === index ? { ...t, ...patch } : t)));
  }

  const hasDefaultContent = texts.some((t) => t.isDefault && t.content.trim().length > 0);
  const titleWithoutContent = texts.some((t) => t.authorTitle.trim() && !t.content.trim());
  const canSave = authorName.trim().length > 0 && hasDefaultContent && !titleWithoutContent;

  return (
    <section className="rounded border border-sage-deep/40 bg-card p-5">
      <h3 className="text-[14px] font-semibold text-text-main">{item ? "Görüşü düzenle" : "Yeni görüş"}</h3>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-4">
          <div>
            <label htmlFor="testimonial-author" className={labelClass}>
              Görüş sahibi
            </label>
            <input
              id="testimonial-author"
              type="text"
              maxLength={200}
              value={authorName}
              disabled={busy}
              onChange={(e) => setAuthorName(e.target.value)}
              className={inputClass}
            />
            <p className="mt-1 text-[11px] text-text-muted">Dilden bağımsızdır; çevrilmez.</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="testimonial-date" className={labelClass}>
                Alındığı tarih
              </label>
              <input
                id="testimonial-date"
                type="date"
                value={receivedOn}
                disabled={busy}
                onChange={(e) => setReceivedOn(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="testimonial-source" className={labelClass}>
                Kaynak
              </label>
              <input
                id="testimonial-source"
                type="text"
                maxLength={100}
                value={source}
                disabled={busy}
                placeholder="e-posta, fuar…"
                onChange={(e) => setSource(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
          <p className="-mt-2 text-[11px] text-text-muted">
            Tarih ve kaynak yalnızca panelde görünür — sitede yayınlanmaz.
          </p>
        </div>

        <div>
          <MediaPicker
            kind="Image"
            label="Portre (isteğe bağlı)"
            value={portraitId}
            disabled={busy}
            onChange={setPortraitId}
          />
          <p className="mt-1 text-[11px] text-text-muted">
            Yuvarlak kırpılır. Yoksa baş harfler çizilir. Kişinin iznini alın.
          </p>
        </div>
      </div>

      <div className="mt-5 space-y-4">
        {texts.map((text, index) => {
          const length = text.content.length;
          const over = length > TESTIMONIAL_CONTENT_MAX;

          return (
            <div key={text.languageId} className="rounded border border-border-light p-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
                {text.languageName}
                {text.isDefault && " · varsayılan dil (zorunlu)"}
              </p>

              <div className="mt-2 grid grid-cols-1 gap-3">
                <div>
                  <label className={labelClass} htmlFor={`testimonial-content-${text.languageId}`}>
                    Görüş metni
                  </label>
                  <textarea
                    id={`testimonial-content-${text.languageId}`}
                    rows={3}
                    maxLength={TESTIMONIAL_CONTENT_MAX}
                    value={text.content}
                    disabled={busy}
                    dir={text.isRtl ? "rtl" : "ltr"}
                    aria-describedby={`testimonial-count-${text.languageId}`}
                    onChange={(e) => update(index, { content: e.target.value })}
                    className={textareaClass}
                  />
                  <p
                    id={`testimonial-count-${text.languageId}`}
                    className={`mt-1 text-right text-[11px] tabular-nums ${
                      over ? "text-status-danger-fg" : "text-text-muted"
                    }`}
                  >
                    {length} / {TESTIMONIAL_CONTENT_MAX}
                  </p>
                </div>

                <div>
                  <label className={labelClass} htmlFor={`testimonial-title-${text.languageId}`}>
                    Unvan ve firma (isteğe bağlı)
                  </label>
                  <input
                    id={`testimonial-title-${text.languageId}`}
                    type="text"
                    maxLength={200}
                    value={text.authorTitle}
                    disabled={busy}
                    dir={text.isRtl ? "rtl" : "ltr"}
                    placeholder="Satın Alma Müdürü, X GmbH"
                    onChange={(e) => update(index, { authorTitle: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>
            </div>
          );
        })}

        <p className="text-[11px] leading-5 text-text-muted">
          Düz metin; satır sonları korunur, biçimlendirme (HTML) yoktur. Metni girilmeyen dilde
          görüş <span className="font-medium text-text-main">varsayılan dilde</span> gösterilir —
          unvan da o dilden gelir, iki dil karışmaz.
        </p>
      </div>

      <label className="mt-5 flex items-start gap-2.5 text-[13px] text-text-main">
        <input
          type="checkbox"
          checked={isPublished}
          disabled={busy}
          onChange={(e) => setIsPublished(e.target.checked)}
          className="mt-0.5 size-4 accent-sage-deep"
        />
        <span>Yayında</span>
      </label>

      <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
        <button type="button" onClick={onCancel} disabled={busy} className={secondaryButtonClass}>
          Vazgeç
        </button>
        <button
          type="button"
          disabled={busy || !canSave}
          title={
            canSave
              ? undefined
              : "Görüş sahibi ve varsayılan dilde metin zorunludur; unvan girilen dilde metin de olmalıdır."
          }
          onClick={() =>
            onSave(
              {
                authorName: authorName.trim(),
                portraitMediaAssetId: portraitId,
                receivedOn: receivedOn || null,
                source: source.trim() || null,
                isPublished,
                texts: texts.map((t) => ({
                  languageId: t.languageId,
                  content: t.content.trim() || null,
                  authorTitle: t.authorTitle.trim() || null,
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
