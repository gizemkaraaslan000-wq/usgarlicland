"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type {
  FaqItem,
  SiteCounter,
  SiteFeature,
  UpsertFaqItemBody,
  UpsertSiteCounterBody,
  UpsertSiteFeatureBody,
} from "@/lib/api-types";
import { readProblem } from "../rfq/readProblem";
import { ICON_KEYS, ICON_LABEL, Icon, type IconKey } from "@/components/icons/IconSet";
import { formatCounterValue } from "@/lib/counterFormat";

/**
 * Vitrin içeriği yöneticisi: SSS, Özellikler, Sayaçlar.
 *
 * ÜÇÜ TEK BİLEŞENDE çünkü akış üçünde de aynı: listele, satır aç/düzenle,
 * kaydet, sırala, sil. Yalnızca form alanları değişiyor. Üç ayrı bileşen,
 * üç kez kopyalanmış aynı fetch ve durum mantığı demekti.
 *
 * YAZMA YOLU projedeki diğer panel formlarıyla aynı: BFF vekili üzerinden
 * istek, 204/201 sonrası router.refresh() ile sunucu bileşeni tazelenir.
 * İstemci "herhalde kaydoldu" diye tahmin yürütmez.
 *
 * ── ÇEVİRİ BURADA YAPILMAZ ───────────────────────────────────────────────
 * Bu ekran yalnızca KAYNAK DİLDEKİ (Türkçe) metni yazar. EN/AR/DE çevirileri
 * Çeviriler ekranından, onay kapısıyla yönetilir. Aynı metnin iki yerden
 * yazılabilmesi o kapının etrafından dolaşmak olurdu. Satırdaki "2/4 dil"
 * rozeti kaç dilde onaylı karşılığı olduğunu söyler.
 */

type Kind = "faq" | "features" | "counters";

const CONTROL =
  "w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main " +
  "transition-colors duration-[120ms] placeholder:text-text-faint " +
  "focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 " +
  "disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-text-muted";

interface FormState {
  question: string;
  answer: string;
  iconKey: string;
  title: string;
  summary: string;
  label: string;
  value: string;
  suffix: string;
  isAnimated: boolean;
  showOnHome: boolean;
  isPublished: boolean;
}

const EMPTY: FormState = {
  question: "",
  answer: "",
  iconKey: "certificate",
  title: "",
  summary: "",
  label: "",
  value: "",
  suffix: "",
  isAnimated: true,
  showOnHome: true,
  isPublished: false,
};

type Row = FaqItem | SiteFeature | SiteCounter;

function toForm(kind: Kind, row: Row): FormState {
  if (kind === "faq") {
    const r = row as FaqItem;
    return { ...EMPTY, question: r.question ?? "", answer: r.answer ?? "", showOnHome: r.showOnHome, isPublished: r.isPublished };
  }
  if (kind === "features") {
    const r = row as SiteFeature;
    return { ...EMPTY, iconKey: r.iconKey, title: r.title ?? "", summary: r.summary ?? "", showOnHome: r.showOnHome, isPublished: r.isPublished };
  }
  const r = row as SiteCounter;
  return {
    ...EMPTY,
    label: r.label ?? "",
    value: String(r.value),
    suffix: r.suffix ?? "",
    iconKey: r.iconKey ?? "certificate",
    isAnimated: r.isAnimated,
    isPublished: r.isPublished,
  };
}

function toBody(kind: Kind, f: FormState): UpsertFaqItemBody | UpsertSiteFeatureBody | UpsertSiteCounterBody {
  if (kind === "faq") {
    return {
      question: f.question.trim(),
      answer: f.answer.trim(),
      showOnHome: f.showOnHome,
      isPublished: f.isPublished,
    };
  }
  if (kind === "features") {
    return {
      iconKey: f.iconKey,
      title: f.title.trim(),
      summary: f.summary.trim() || null,
      showOnHome: f.showOnHome,
      isPublished: f.isPublished,
    };
  }
  return {
    label: f.label.trim(),
    // Boş kutu 0 değil HATA olmalı; sunucu Range ile yakalar. NaN gönderilirse
    // "alan zorunlu" der ve operatör sebebi anlamaz, o yüzden 0'a düşürülüyor.
    value: Number.parseInt(f.value, 10) || 0,
    suffix: f.suffix.trim() || null,
    iconKey: f.iconKey || null,
    isAnimated: f.isAnimated,
    isPublished: f.isPublished,
  };
}

export function ShowcaseManager({ kind, rows }: { kind: Kind; rows: Row[] }) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();

  /** null = kapalı · "new" = ekleme · sayı = o kaydı düzenleme */
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

  const anyBusy = busy || isRefreshing;

  function openNew() {
    setEditing("new");
    setForm(EMPTY);
    setError(null);
  }

  function openEdit(row: Row) {
    setEditing(row.id);
    setForm(toForm(kind, row));
    setError(null);
  }

  function close() {
    setEditing(null);
    setError(null);
  }

  async function save() {
    // Boş/hatalı sayaç değeri sessizce 0 olarak kaydediliyordu.
    if (kind === "counters" && !/^\d+$/.test(form.value.trim())) {
      setError("Değer boş olamaz; yalnızca rakam girin (ör. 1250).");
      return;
    }
    setBusy(true);
    setError(null);

    const isNew = editing === "new";
    const url = isNew ? `/api/backend/api/showcase/${kind}` : `/api/backend/api/showcase/${kind}/${editing}`;

    try {
      const response = await fetch(url, {
        method: isNew ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toBody(kind, form)),
      });

      if (!response.ok) {
        setError(await readProblem(response));
        return;
      }

      // Kaynak metin değiştiyse sunucu onaylı çevirileri eskitir ve sayısını
      // bu başlıkta söyler. Operatör "çeviriler bozuldu mu?" diye merak etmesin.
      const outdated = response.headers.get("X-Outdated-Translations");
      if (outdated) {
        setError(`Kaydedildi. Kaynak metin değiştiği için ${outdated} onaylı çeviri "eskimiş" olarak işaretlendi; Çeviriler ekranından güncelleyin.`);
      } else {
        close();
      }

      startRefresh(() => router.refresh());
    } catch (e) {
      setError(e instanceof Error ? `Kaydedilemedi: ${e.message}` : "Kaydedilemedi.");
    } finally {
      setBusy(false);
    }
  }

  async function move(id: number, up: boolean) {
    setBusy(true);
    try {
      const response = await fetch(`/api/backend/api/showcase/${kind}/${id}/move`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ up }),
      });
      if (!response.ok) setError(await readProblem(response));
      else startRefresh(() => router.refresh());
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    setBusy(true);
    setConfirmDelete(null);
    try {
      const response = await fetch(`/api/backend/api/showcase/${kind}/${id}`, { method: "DELETE" });
      if (!response.ok) setError(await readProblem(response));
      else startRefresh(() => router.refresh());
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[12px] text-text-muted">
          {rows.length === 0
            ? "Henüz kayıt yok."
            : `${rows.length} kayıt · ${rows.filter((r) => r.isPublished).length} yayında`}
        </p>
        <button
          type="button"
          onClick={openNew}
          disabled={anyBusy || editing === "new"}
          className="h-9 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50"
        >
          Yeni ekle
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded border border-status-warning-fg/40 bg-status-warning-bg px-4 py-3 text-[13px] leading-6 text-status-warning-fg">
          {error}
        </p>
      )}

      {editing === "new" && (
        <Editor kind={kind} form={form} setForm={setForm} onSave={save} onCancel={close} busy={anyBusy} title="Yeni kayıt" />
      )}

      {rows.length === 0 && editing !== "new" ? (
        <p className="rounded border border-border-light bg-surface-subtle px-4 py-8 text-center text-[13px] text-text-muted">
          Bu listede kayıt yok. &quot;Yeni ekle&quot; ile başlayın; yayına almadan önce taslak olarak bırakabilirsiniz.
        </p>
      ) : (
        <ul className="divide-y divide-row-rule rounded border border-border-light bg-card">
          {rows.map((row, index) => (
            <li key={row.id}>
              {editing === row.id ? (
                <div className="p-4">
                  <Editor kind={kind} form={form} setForm={setForm} onSave={save} onCancel={close} busy={anyBusy} title={`#${row.id} düzenle`} />
                </div>
              ) : (
                <div className="flex flex-wrap items-start gap-3 p-4">
                  {/* Sıra düğmeleri: sürükle-bırak yerine klavyeyle de çalışan çift */}
                  <span className="flex shrink-0 flex-col gap-1">
                    <OrderButton label="Yukarı taşı" disabled={anyBusy || index === 0} onClick={() => move(row.id, true)} up />
                    <OrderButton label="Aşağı taşı" disabled={anyBusy || index === rows.length - 1} onClick={() => move(row.id, false)} />
                  </span>

                  <RowSummary kind={kind} row={row} />

                  <span className="ms-auto flex shrink-0 items-center gap-2">
                    <StatusChip published={row.isPublished} />
                    <LanguageChip approved={row.approvedLanguageCount} total={row.totalLanguageCount} />

                    <button
                      type="button"
                      onClick={() => openEdit(row)}
                      disabled={anyBusy}
                      className="h-8 rounded border border-border-light px-3 text-[12px] text-text-main hover:bg-surface-subtle disabled:opacity-50"
                    >
                      Düzenle
                    </button>

                    {confirmDelete === row.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => remove(row.id)}
                          className="h-8 rounded border border-status-danger-fg px-3 text-[12px] font-semibold text-status-danger-fg hover:bg-status-danger-bg"
                        >
                          Evet, sil
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(null)}
                          className="h-8 rounded border border-border-light px-3 text-[12px] text-text-muted hover:text-text-main"
                        >
                          Vazgeç
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(row.id)}
                        disabled={anyBusy}
                        title="Kayıt ve ona bağlı çeviriler kalıcı olarak silinir."
                        className="h-8 rounded border border-border-light px-3 text-[12px] text-text-muted hover:text-status-danger-fg disabled:opacity-50"
                      >
                        Sil
                      </button>
                    )}
                  </span>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ── Satır özeti ──────────────────────────────────────────────────────── */

function RowSummary({ kind, row }: { kind: Kind; row: Row }) {
  if (kind === "faq") {
    const r = row as FaqItem;
    return (
      <span className="min-w-0 flex-1 basis-[280px]">
        <span className="block text-[13px] font-medium text-text-main">
          {r.question ?? <Missing />}
        </span>
        <span className="mt-0.5 line-clamp-2 block text-[12px] text-text-muted">{r.answer ?? "—"}</span>
        {r.showOnHome && <HomeChip />}
      </span>
    );
  }

  if (kind === "features") {
    const r = row as SiteFeature;
    return (
      <span className="flex min-w-0 flex-1 basis-[280px] items-start gap-3">
        <span className="mt-0.5 shrink-0 text-sage-deep">
          <Icon name={r.iconKey} className="size-5" />
        </span>
        <span className="min-w-0">
          <span className="block text-[13px] font-medium text-text-main">{r.title ?? <Missing />}</span>
          <span className="mt-0.5 line-clamp-2 block text-[12px] text-text-muted">{r.summary ?? "—"}</span>
          {r.showOnHome && <HomeChip />}
        </span>
      </span>
    );
  }

  const r = row as SiteCounter;
  return (
    <span className="flex min-w-0 flex-1 basis-[280px] items-center gap-3">
      <span className="shrink-0 text-sage-deep">
        <Icon name={r.iconKey} className="size-5" />
      </span>
      <span className="min-w-0">
        <span className="block text-[15px] font-semibold tabular-nums text-text-main">
          {formatCounterValue(r.value, r.isAnimated, "tr")}
          {r.suffix}
        </span>
        <span className="mt-0.5 block text-[12px] text-text-muted">{r.label ?? <Missing />}</span>
        {!r.isAnimated && (
          <span className="mt-1 inline-flex h-[18px] items-center rounded-badge bg-surface-subtle px-1.5 text-[10px] text-text-muted">
            animasyon kapalı
          </span>
        )}
        <StaleNote updatedAt={r.updatedAt} />
      </span>
    </span>
  );
}

function Missing() {
  return <span className="text-status-danger-fg">Kaynak metin yok</span>;
}

function HomeChip() {
  return (
    <span className="mt-1 inline-flex h-[18px] items-center rounded-badge bg-surface-subtle px-1.5 text-[10px] text-text-muted">
      ana sayfada
    </span>
  );
}

function StatusChip({ published }: { published: boolean }) {
  return (
    <span
      className="inline-flex h-[22px] items-center gap-1.5 rounded-badge px-2 text-[11px] font-semibold"
      style={
        published
          ? { color: "#3D5535", backgroundColor: "#E3EBDB" }
          : { color: "#5A6250", backgroundColor: "#EEF0EA" }
      }
    >
      <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: published ? "#3D5535" : "#5A6250" }} />
      {published ? "Yayında" : "Taslak"}
    </span>
  );
}

/** Kaç dilde onaylı karşılığı var. Tam değilse uyarı tonuna geçer. */
function LanguageChip({ approved, total }: { approved: number; total: number }) {
  const complete = total > 0 && approved >= total;
  return (
    <span
      title={complete ? "Tüm dillerde onaylı çevirisi var" : "Bazı dillerde onaylı çevirisi yok; o dillerde Türkçeye düşer"}
      className="inline-flex h-[22px] items-center rounded-badge px-2 text-[11px] font-semibold tabular-nums"
      style={
        complete
          ? { color: "#3D5535", backgroundColor: "#E3EBDB" }
          : { color: "#6B5510", backgroundColor: "#F6EDCF" }
      }
    >
      {approved}/{total} dil
    </span>
  );
}

function OrderButton({
  label,
  disabled,
  onClick,
  up = false,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  up?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="flex size-6 items-center justify-center rounded border border-border-light text-text-muted transition-colors duration-[120ms] hover:bg-surface-subtle hover:text-text-main disabled:cursor-not-allowed disabled:opacity-30"
    >
      <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={up ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} />
      </svg>
    </button>
  );
}

/* ── Düzenleme formu ──────────────────────────────────────────────────── */

function Editor({
  kind,
  form,
  setForm,
  onSave,
  onCancel,
  busy,
  title,
}: {
  kind: Kind;
  form: FormState;
  setForm: (f: FormState) => void;
  onSave: () => void;
  onCancel: () => void;
  busy: boolean;
  title: string;
}) {
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm({ ...form, [key]: value });

  return (
    <div className="rounded border border-sage-deep bg-surface-subtle p-4">
      <p className="mb-3 text-[12px] font-semibold uppercase tracking-[0.06em] text-text-muted">{title}</p>

      <div className="space-y-4">
        {kind === "faq" && (
          <>
            <Field id="sc-question" label="Soru" hint="Türkçe kaynak metin. Çeviriler Çeviriler ekranından yapılır.">
              <input id="sc-question" value={form.question} maxLength={300} disabled={busy}
                onChange={(e) => set("question", e.target.value)} className={`h-input ${CONTROL}`} />
            </Field>
            <Field id="sc-answer" label="Cevap" hint="Düz metin. Paragrafları boş satırla ayırın; HTML etiketi kullanılmaz.">
              <textarea id="sc-answer" value={form.answer} maxLength={4000} rows={5} disabled={busy}
                onChange={(e) => set("answer", e.target.value)} className={`resize-y py-2.5 leading-6 ${CONTROL}`} />
            </Field>
          </>
        )}

        {kind === "features" && (
          <>
            <IconPicker value={form.iconKey} onChange={(v) => set("iconKey", v)} disabled={busy} />
            <Field id="sc-title" label="Başlık" hint="En fazla 40 karakter; kart tasarımı sabit.">
              <input id="sc-title" value={form.title} maxLength={40} disabled={busy}
                onChange={(e) => set("title", e.target.value)} className={`h-input ${CONTROL}`} />
            </Field>
            <Field id="sc-summary" label="Spot" hint="İsteğe bağlı, bir-iki cümle.">
              <textarea id="sc-summary" value={form.summary} maxLength={300} rows={3} disabled={busy}
                onChange={(e) => set("summary", e.target.value)} className={`resize-y py-2.5 leading-6 ${CONTROL}`} />
            </Field>
          </>
        )}

        {kind === "counters" && (
          <>
            <IconPicker value={form.iconKey} onChange={(v) => set("iconKey", v)} disabled={busy} />
            <Field id="sc-label" label="Etiket" hint="Rakamın altındaki metin, ör. 'İhracat yapılan ülke'.">
              <input id="sc-label" value={form.label} maxLength={200} disabled={busy}
                onChange={(e) => set("label", e.target.value)} className={`h-input ${CONTROL}`} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="sc-value" label="Değer" hint="Sayı. Binlik ayracı sitede otomatik konur.">
                <input id="sc-value" type="number" min={0} inputMode="numeric" value={form.value} disabled={busy}
                  onChange={(e) => set("value", e.target.value)} className={`h-input text-right tabular-nums ${CONTROL}`} />
              </Field>
              <Field id="sc-suffix" label="Son ek" hint="'+', '%', 't' gibi. Değere yapıştırılmaz.">
                <input id="sc-suffix" value={form.suffix} maxLength={5} disabled={busy}
                  onChange={(e) => set("suffix", e.target.value)} className={`h-input ${CONTROL}`} />
              </Field>
            </div>
            <Toggle
              id="sc-animated"
              checked={form.isAnimated}
              onChange={(v) => set("isAnimated", v)}
              disabled={busy}
              label="Sayarak belirsin"
              hint="Yıl gibi sabit değerlerde kapatın; sıfırdan 2009'a saymak anlamsız görünür."
            />
          </>
        )}

        <div className="flex flex-wrap gap-5 border-t border-border-light pt-4">
          {kind !== "counters" && (
            <Toggle id="sc-home" checked={form.showOnHome} onChange={(v) => set("showOnHome", v)} disabled={busy} label="Ana sayfada göster" />
          )}
          <Toggle id="sc-published" checked={form.isPublished} onChange={(v) => set("isPublished", v)} disabled={busy} label="Yayında" hint="Kapalıyken sitede hiçbir yerde görünmez." />
        </div>
      </div>

      <div className="mt-4 flex items-center justify-end gap-2">
        <button type="button" onClick={onCancel} disabled={busy}
          className="h-9 rounded border border-border-light px-3 text-[13px] text-text-muted hover:text-text-main disabled:opacity-50">
          Vazgeç
        </button>
        <button type="button" onClick={onSave} disabled={busy}
          className="h-9 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50">
          {busy ? "Kaydediliyor…" : "Kaydet"}
        </button>
      </div>
    </div>
  );
}

function IconPicker({ value, onChange, disabled }: { value: string; onChange: (v: IconKey) => void; disabled: boolean }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">İkon</legend>
      <div className="flex flex-wrap gap-2">
        {ICON_KEYS.map((key) => (
          <button
            key={key}
            type="button"
            disabled={disabled}
            onClick={() => onChange(key)}
            aria-pressed={value === key}
            title={ICON_LABEL[key]}
            className={`flex size-10 items-center justify-center rounded border transition-colors duration-[120ms] disabled:opacity-50 ${
              value === key
                ? "border-sage-deep bg-sage-deep text-white"
                : "border-border-light bg-card text-text-muted hover:bg-surface-subtle hover:text-text-main"
            }`}
          >
            <Icon name={key} className="size-5" />
            <span className="sr-only">{ICON_LABEL[key]}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-[11px] text-text-muted">{hint}</p>}
    </div>
  );
}

function Toggle({
  id,
  checked,
  onChange,
  disabled,
  label,
  hint,
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled: boolean;
  label: string;
  hint?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="flex items-center gap-2.5 text-[13px] text-text-main">
        <input id={id} type="checkbox" checked={checked} disabled={disabled}
          onChange={(e) => onChange(e.target.checked)} className="size-4 accent-sage-deep" />
        {label}
      </label>
      {hint && <p className="mt-1 ps-6 text-[11px] text-text-muted">{hint}</p>}
    </div>
  );
}

/**
 * Kasa Sayaçlar §4.5 (Ekle): sayaçlar elle girilir ve ESKİR — "340 proje" üç
 * yıl sonra hâlâ 340 görünür. Son güncelleme gösterilir; 12 aydan eskiyse uyarı.
 */
function StaleNote({ updatedAt }: { updatedAt: string | null }) {
  // Şimdiki zaman bir kez okunur (render saf kalsın).
  const [now] = useState(() => Date.now());
  if (!updatedAt) return null;
  const date = new Date(/Z|[+-]\d\d:\d\d$/.test(updatedAt) ? updatedAt : `${updatedAt}Z`);
  if (Number.isNaN(date.getTime())) return null;
  const months = (now - date.getTime()) / (1000 * 60 * 60 * 24 * 30.44);
  const text = `son güncelleme ${new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" }).format(date)}`;
  return months >= 12 ? (
    <span className="mt-1 ms-1 inline-flex h-[18px] items-center rounded-badge bg-status-warning-bg px-1.5 text-[10px] font-semibold text-status-warning-fg">
      {text} · 1 yıldan eski, kontrol edin
    </span>
  ) : (
    <span className="mt-1 ms-1 inline-flex h-[18px] items-center text-[10px] text-text-muted">{text}</span>
  );
}
