"use client";

import { useState } from "react";
import type { BrandDeleteResult, BrandItem, UpsertBrandBody } from "@/lib/api-types";
import { MediaPicker } from "../library/MediaPicker";
import {
  Badge,
  IconButton,
  RowActions,
  StatusLine,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
  useAdminCall,
} from "./shared";

/**
 * Markalar — kasa: Markalar.
 *
 * Firma adı çevrilmez (özel isim, logonun alt metni); bu yüzden dil sekmesi
 * yok. Logo ZORUNLU ve medya kitaplığından seçilir — yükleme, imza
 * doğrulaması ve küçük görsel üretimi Medya ekranında çalışıyor.
 */
export function BrandEditor({ brands }: { brands: BrandItem[] }) {
  const { call, message, setMessage, isRefreshing, anyBusy, refresh } = useAdminCall();
  const [editing, setEditing] = useState<BrandItem | null>(null);
  const [adding, setAdding] = useState(false);

  async function move(id: number, direction: "up" | "down") {
    const ok = await call(`/api/backend/api/brands/${id}/move?direction=${direction}`, { method: "POST" });
    if (ok) refresh();
  }

  async function remove(brand: BrandItem) {
    const confirmed = window.confirm(
      `"${brand.name}" KALICI olarak silinecek.\n\n`
        + "Geçici olarak gizlemek için silmek yerine \"Yayında\" kutusunu kapatın.",
    );
    if (!confirmed) return;

    const response = await call(`/api/backend/api/brands/${brand.id}`, { method: "DELETE" });
    if (!response) return;

    // Logoya ne olduğunu uç söylüyor (Ekip ile aynı): başka yerde kullanılıyorsa dosya kalır.
    const result = (await response.json()) as BrandDeleteResult;

    setEditing(null);
    setMessage({
      tone: "ok",
      text: result.logoDeleted
        ? "Silindi; logo dosyası da medya kitaplığından kaldırıldı."
        : "Silindi. Logo dosyası medya kitaplığında KALDI — başka bir kayıtta kullanılıyor.",
    });
    refresh();
  }

  async function save(body: UpsertBrandBody, id: number | null) {
    const ok = await call(id ? `/api/backend/api/brands/${id}` : "/api/backend/api/brands", {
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
          Yeni marka
        </button>
      </div>

      {brands.length === 0 ? (
        <p className="rounded border border-border-light bg-card px-6 py-12 text-center text-[13px] text-text-muted">
          Henüz marka yok. Şerit, en az bir yayındaki marka olana dek sitede çizilmez.
        </p>
      ) : (
        <ul className="divide-y divide-row-rule rounded border border-border-light bg-card">
          {brands.map((brand, index) => (
            <li key={brand.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              {/* Sitedeki gibi: sabit yükseklik, oran korunur, kırpılmaz. */}
              <span className="flex h-12 w-28 shrink-0 items-center justify-center rounded border border-border-light bg-surface-subtle p-1.5">
                {brand.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={brand.logoUrl} alt="" className="max-h-full max-w-full object-contain" />
                ) : (
                  <span className="text-[10px] text-text-muted">logo yok</span>
                )}
              </span>

              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] font-medium text-text-main">{brand.name}</span>
                  {brand.isPublished ? (
                    <Badge tone="success">yayında</Badge>
                  ) : (
                    <Badge tone="muted">gizli</Badge>
                  )}
                </span>
                <span className="mt-0.5 block truncate font-mono text-[11px] text-text-muted">
                  {brand.url ?? "bağlantı yok"}
                </span>
              </span>

              <span className="flex shrink-0 items-center gap-1">
                <IconButton label="Yukarı" disabled={anyBusy || index === 0} onClick={() => move(brand.id, "up")}>
                  ↑
                </IconButton>
                <IconButton
                  label="Aşağı"
                  disabled={anyBusy || index === brands.length - 1}
                  onClick={() => move(brand.id, "down")}
                >
                  ↓
                </IconButton>
                <RowActions
                  disabled={anyBusy}
                  onEdit={() => {
                    setAdding(false);
                    setEditing(brand);
                  }}
                  onDelete={() => remove(brand)}
                />
              </span>
            </li>
          ))}
        </ul>
      )}

      {(editing || adding) && (
        <BrandForm
          key={editing?.id ?? "new"}
          brand={editing}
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

function BrandForm({
  brand,
  busy,
  onCancel,
  onSave,
}: {
  brand: BrandItem | null;
  busy: boolean;
  onCancel: () => void;
  onSave: (body: UpsertBrandBody, id: number | null) => void;
}) {
  const [name, setName] = useState(brand?.name ?? "");
  const [logoId, setLogoId] = useState<number | null>(brand?.logoMediaAssetId ?? null);
  const [url, setUrl] = useState(brand?.url ?? "");
  const [isPublished, setIsPublished] = useState(brand?.isPublished ?? true);

  const trimmedUrl = url.trim();
  const urlValid = trimmedUrl === "" || /^https?:\/\/\S+$/i.test(trimmedUrl);
  const canSave = name.trim().length > 0 && logoId !== null && urlValid;

  return (
    <section className="rounded border border-sage-deep/40 bg-card p-5">
      <h3 className="text-[14px] font-semibold text-text-main">{brand ? "Markayı düzenle" : "Yeni marka"}</h3>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-4">
          <div>
            <label htmlFor="brand-name" className={labelClass}>
              Firma adı
            </label>
            <input
              id="brand-name"
              type="text"
              maxLength={200}
              value={name}
              disabled={busy}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
            />
            <p className="mt-1 text-[11px] text-text-muted">
              Logonun alternatif metni olarak okunur; çevrilmez.
            </p>
          </div>

          <div>
            <label htmlFor="brand-url" className={labelClass}>
              Web adresi (isteğe bağlı)
            </label>
            <input
              id="brand-url"
              type="url"
              inputMode="url"
              maxLength={500}
              value={url}
              disabled={busy}
              placeholder="https://…"
              onChange={(e) => setUrl(e.target.value)}
              aria-invalid={!urlValid}
              className={`${inputClass} font-mono text-[12px]`}
            />
            <p className={`mt-1 text-[11px] ${urlValid ? "text-text-muted" : "text-status-danger-fg"}`}>
              {urlValid
                ? "Doluysa logo yeni sekmede bu adrese gider."
                : "Adres http:// veya https:// ile başlamalıdır."}
            </p>
          </div>
        </div>

        <div>
          <MediaPicker kind="Image" label="Logo" value={logoId} disabled={busy} onChange={setLogoId} />
          <p className="mt-1 text-[11px] text-text-muted">
            Şeritte <span className="font-medium text-text-main">sabit yükseklikte</span>, oranı
            korunarak ve kırpılmadan çizilir. Şeffaf zeminli PNG/SVG en iyi sonucu verir.
          </p>
        </div>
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
          title={canSave ? undefined : "Firma adı ve logo zorunludur; adres geçerli olmalıdır."}
          onClick={() =>
            logoId !== null
            && onSave(
              { name: name.trim(), logoMediaAssetId: logoId, url: trimmedUrl || null, isPublished },
              brand?.id ?? null,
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
