"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type {
  PageHeaderBorder,
  PageHeaderColorToken,
  PageHeaderItem,
  PageHeaderTextTone,
  UpdatePageHeaderBody,
} from "@/lib/api-types";
import { assetUrl } from "@/lib/public-api";
import { MediaPicker } from "../library/MediaPicker";
import { readProblem } from "../rfq/readProblem";

/**
 * Sayfa başlık şeritleri — kasa: Sayfa-Basliklari §6.
 *
 * ── EKLEME/SİLME YOK (§6, §15 "Atla") ────────────────────────────────────
 * Liste koddaki sayfa kümesidir; operatör yalnızca düzenler. "Varsayılana
 * dön" silmenin yerini tutar: şerit bugünkü görünümüne döner.
 *
 * ── BAŞLIK METNİ BURADA DEĞİL (§11) ──────────────────────────────────────
 * Metin çeviri sisteminde, dört dilde. Her satır başlığın hangi anahtardan
 * geldiğini gösterir ve Çeviriler ekranına o anahtarla götürür.
 *
 * ── RENK PALETTEN ────────────────────────────────────────────────────────
 * Serbest renk kutusu yok (kullanıcı kararı). Renk seçilince metin tonu
 * kendiliğinden ayarlanır; açık zemine açık metin seçilemez.
 */

const COLORS: { token: PageHeaderColorToken; label: string; swatch: string; tone: PageHeaderTextTone }[] = [
  { token: "Canvas", label: "Zemin (varsayılan)", swatch: "bg-canvas", tone: "Dark" },
  { token: "Card", label: "Beyaz", swatch: "bg-card", tone: "Dark" },
  { token: "Subtle", label: "Açık gri", swatch: "bg-surface-subtle", tone: "Dark" },
  { token: "SageDeep", label: "Derin adaçayı", swatch: "bg-sage-deep", tone: "Light" },
];

const BORDERS: { value: PageHeaderBorder; label: string }[] = [
  { value: "None", label: "Yok" },
  { value: "Line", label: "İnce çizgi" },
  { value: "Gold", label: "Altın çizgi" },
];

const DEFAULTS: UpdatePageHeaderBody = {
  backgroundKind: "Color",
  backgroundColor: "Canvas",
  backgroundMediaAssetId: null,
  textTone: "Dark",
  border: "None",
  hasShadow: false,
  isFullWidth: true,
  paddingY: null,
};

function isDefault(h: PageHeaderItem): boolean {
  return (
    h.backgroundKind === DEFAULTS.backgroundKind
    && h.backgroundColor === DEFAULTS.backgroundColor
    && h.textTone === DEFAULTS.textTone
    && h.border === DEFAULTS.border
    && h.hasShadow === DEFAULTS.hasShadow
    && h.isFullWidth === DEFAULTS.isFullWidth
    && h.paddingY === DEFAULTS.paddingY
  );
}

function translationsHref(key: string): string {
  return `/admin/translations?targetLanguage=en&sourceLanguage=tr&search=${encodeURIComponent(key)}`;
}

export function PageHeaderEditor({ headers }: { headers: PageHeaderItem[] }) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [editingKey, setEditingKey] = useState<string | null>(null);

  const anyBusy = busy || isRefreshing;

  async function save(key: string, body: UpdatePageHeaderBody): Promise<boolean> {
    setBusy(true);
    setMessage(null);

    try {
      const response = await fetch(`/api/backend/api/pageheaders/${encodeURIComponent(key)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        setMessage({ tone: "error", text: await readProblem(response) });
        return false;
      }

      setMessage({ tone: "ok", text: "Kaydedildi — sitede hemen görünür." });
      setEditingKey(null);
      startRefresh(() => router.refresh());
      return true;
    } catch (e) {
      setMessage({
        tone: "error",
        text: e instanceof Error ? `İşlem başarısız: ${e.message}` : "İşlem başarısız.",
      });
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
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

      <ul className="divide-y divide-row-rule rounded border border-border-light bg-card">
        {headers.map((header) => (
          <li key={header.key} className="px-4 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <Preview header={header} />

              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] font-semibold text-text-main">{header.label}</span>
                  <span className="font-mono text-[11px] text-text-muted">{header.path}</span>
                  {isDefault(header) ? (
                    <span className="rounded-badge bg-surface-subtle px-1.5 py-0.5 text-[10px] font-semibold text-text-muted">
                      varsayılan
                    </span>
                  ) : (
                    <span className="rounded-badge bg-status-info-bg px-1.5 py-0.5 text-[10px] font-semibold text-status-info-fg">
                      özelleştirilmiş
                    </span>
                  )}
                </span>
                <span className="mt-0.5 block text-[11px] text-text-muted">
                  Başlık: {header.title ?? <em>çeviri yok</em>}{" · "}
                  <Link href={translationsHref(header.titleKey)} className="text-sage-deep underline underline-offset-2">
                    metni Çeviriler&apos;de düzenle
                  </Link>
                </span>
              </span>

              <button
                type="button"
                disabled={anyBusy}
                onClick={() => setEditingKey(editingKey === header.key ? null : header.key)}
                aria-expanded={editingKey === header.key}
                className="h-8 rounded border border-border-light px-2.5 text-[12px] text-text-main hover:bg-surface-subtle disabled:opacity-50"
              >
                {editingKey === header.key ? "Kapat" : "Düzenle"}
              </button>
            </div>

            {editingKey === header.key && (
              <HeaderForm
                key={header.key}
                header={header}
                busy={anyBusy}
                onSave={(body) => save(header.key, body)}
              />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Satırdaki küçük önizleme — şeridin zemini ve metin tonu. */
function Preview({ header }: { header: PageHeaderItem }) {
  const color = COLORS.find((c) => c.token === header.backgroundColor) ?? COLORS[0];
  const image = header.backgroundKind === "Image" && header.backgroundUrl;

  return (
    <span
      aria-hidden
      className={`relative flex h-10 w-16 shrink-0 items-center justify-center overflow-hidden rounded border border-border-light ${image ? "" : color.swatch}`}
      style={image ? { backgroundImage: `url(${JSON.stringify(assetUrl(header.backgroundUrl!))})`, backgroundSize: "cover" } : undefined}
    >
      {image && (
        <span className={`absolute inset-0 ${header.textTone === "Light" ? "bg-black/55" : "bg-white/70"}`} />
      )}
      <span
        className={`relative font-display text-[14px] font-semibold ${header.textTone === "Light" ? "text-white" : "text-text-main"}`}
      >
        Aa
      </span>
    </span>
  );
}

const labelClass =
  "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted";

function HeaderForm({
  header,
  busy,
  onSave,
}: {
  header: PageHeaderItem;
  busy: boolean;
  onSave: (body: UpdatePageHeaderBody) => Promise<boolean>;
}) {
  const [kind, setKind] = useState(header.backgroundKind);
  const [color, setColor] = useState(header.backgroundColor);
  const [mediaId, setMediaId] = useState<number | null>(header.backgroundMediaAssetId);
  const [tone, setTone] = useState(header.textTone);
  const [border, setBorder] = useState(header.border);
  const [hasShadow, setHasShadow] = useState(header.hasShadow);
  const [isFullWidth, setIsFullWidth] = useState(header.isFullWidth);
  const [padding, setPadding] = useState(header.paddingY === null ? "" : String(header.paddingY));

  // Renk zemininde ton renkten gelir (okunabilirlik); görselde operatör seçer.
  const effectiveTone: PageHeaderTextTone =
    kind === "Color" ? (COLORS.find((c) => c.token === color)?.tone ?? "Dark") : tone;

  const paddingValue = padding.trim() === "" ? null : Number.parseInt(padding, 10);
  const paddingInvalid = paddingValue !== null && (Number.isNaN(paddingValue) || paddingValue < 24 || paddingValue > 160);
  const imageMissing = kind === "Image" && mediaId === null;

  return (
    <div className="mt-4 rounded border border-sage-deep/40 bg-surface-subtle p-4">
      <fieldset>
        <legend className={labelClass}>Arka plan</legend>
        <div className="flex flex-wrap gap-4 text-[13px] text-text-main">
          {(["Color", "Image"] as const).map((k) => (
            <label key={k} className="flex items-center gap-2">
              <input
                type="radio"
                name={`kind-${header.key}`}
                checked={kind === k}
                disabled={busy}
                onChange={() => setKind(k)}
                className="accent-sage-deep"
              />
              {k === "Color" ? "Renk" : "Görsel"}
            </label>
          ))}
        </div>
      </fieldset>

      {kind === "Color" ? (
        <fieldset className="mt-4">
          <legend className={labelClass}>Renk (tasarım paleti)</legend>
          <div className="flex flex-wrap gap-2">
            {COLORS.map((c) => (
              <label
                key={c.token}
                className={`flex cursor-pointer items-center gap-2 rounded border px-2.5 py-1.5 text-[12px] ${
                  color === c.token ? "border-sage-deep bg-card font-semibold" : "border-border-light bg-card"
                }`}
              >
                <input
                  type="radio"
                  name={`color-${header.key}`}
                  checked={color === c.token}
                  disabled={busy}
                  onChange={() => setColor(c.token)}
                  className="sr-only"
                />
                <span aria-hidden className={`size-4 rounded border border-border-light ${c.swatch}`} />
                {c.label}
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-[11px] text-text-muted">
            Metin tonu renge göre otomatik: koyu zeminde açık, açık zeminde koyu metin.
          </p>
        </fieldset>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <MediaPicker
              kind="Image"
              label="Arka plan görseli"
              value={mediaId}
              disabled={busy}
              onChange={setMediaId}
            />
            <p className="mt-1 text-[11px] text-text-muted">
              Dekoratif: alt metin gerekmez. Metnin okunması için üstüne yarı saydam perde çizilir.
            </p>
          </div>
          <fieldset>
            <legend className={labelClass}>Metin tonu</legend>
            <div className="flex flex-wrap gap-4 text-[13px] text-text-main">
              {(["Light", "Dark"] as const).map((t) => (
                <label key={t} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name={`tone-${header.key}`}
                    checked={tone === t}
                    disabled={busy}
                    onChange={() => setTone(t)}
                    className="accent-sage-deep"
                  />
                  {t === "Light" ? "Açık metin (koyu perde)" : "Koyu metin (açık perde)"}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
        <div>
          <label htmlFor={`border-${header.key}`} className={labelClass}>
            Alt kenarlık
          </label>
          <select
            id={`border-${header.key}`}
            value={border}
            disabled={busy}
            onChange={(e) => setBorder(e.target.value as PageHeaderBorder)}
            className="h-input w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main"
          >
            {BORDERS.map((b) => (
              <option key={b.value} value={b.value}>
                {b.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`padding-${header.key}`} className={labelClass}>
            Dikey dolgu (px)
          </label>
          <input
            id={`padding-${header.key}`}
            type="number"
            min={24}
            max={160}
            value={padding}
            disabled={busy}
            placeholder="sayfanın kendi dolgusu"
            onChange={(e) => setPadding(e.target.value)}
            className={`h-input w-full rounded border bg-card px-3 text-[13px] text-text-main ${paddingInvalid ? "border-status-danger-fg" : "border-border-light"}`}
          />
          <p className={`mt-1 text-[11px] ${paddingInvalid ? "text-status-danger-fg" : "text-text-muted"}`}>
            {paddingInvalid ? "24 ile 160 arasında olmalı." : "Boş bırakılırsa sayfanın tasarımdaki dolgusu kullanılır."}
          </p>
        </div>

        <div className="space-y-2 pt-5 text-[13px] text-text-main">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={isFullWidth}
              disabled={busy}
              onChange={(e) => setIsFullWidth(e.target.checked)}
              className="size-4 accent-sage-deep"
            />
            Tam genişlik
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={hasShadow}
              disabled={busy}
              onChange={(e) => setHasShadow(e.target.checked)}
              className="size-4 accent-sage-deep"
            />
            Gölge
          </label>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          disabled={busy || isDefault(header)}
          title={isDefault(header) ? "Zaten varsayılan görünümde." : undefined}
          onClick={() => onSave(DEFAULTS)}
          className="h-9 rounded border border-border-light bg-card px-3 text-[13px] text-text-main hover:bg-surface-subtle disabled:opacity-50"
        >
          Varsayılana dön
        </button>

        <button
          type="button"
          disabled={busy || paddingInvalid || imageMissing}
          title={imageMissing ? "Görsel türü için bir görsel seçin." : undefined}
          onClick={() =>
            onSave({
              backgroundKind: kind,
              backgroundColor: color,
              backgroundMediaAssetId: kind === "Image" ? mediaId : null,
              textTone: effectiveTone,
              border,
              hasShadow,
              isFullWidth,
              paddingY: paddingValue,
            })
          }
          className="h-9 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50"
        >
          Kaydet
        </button>
      </div>
    </div>
  );
}
