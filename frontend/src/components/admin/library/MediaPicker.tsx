"use client";

import { useEffect, useState } from "react";
import type { MediaAssetListItem, PagedResult } from "@/lib/api-types";
import { assetUrl } from "@/lib/public-api";

/**
 * Medya kitaplığından seçici.
 *
 * Kataloglar ve Foto Galeri dosya YÜKLEMEZ; kitaplıktaki bir kayda bağlanır.
 * Yükleme Medya ekranından yapılır ve imza doğrulaması, tekilleştirme,
 * orijinal ad saklama orada çalışır. Bu bileşen yalnızca SEÇTİRİR.
 *
 * Tür süzgeci zorunlu: katalog kapağı görsel, katalog dosyası PDF olmak
 * zorunda ve sunucu bunu doğruluyor. Seçicide yanlış türü hiç göstermemek,
 * kullanıcıyı sunucudan hata almadan doğru seçime götürür.
 */

interface Props {
  kind: "Image" | "Pdf";
  /** Seçili kayıt; `null` = seçim yok. */
  value: number | null;
  onChange: (id: number | null) => void;
  label: string;
  /** Çoklu seçim: albüme fotoğraf eklerken. Seçilenler onConfirm ile döner. */
  multiple?: boolean;
  onConfirmMultiple?: (ids: number[]) => void;
  disabled?: boolean;
}

export function MediaPicker({
  kind,
  value,
  onChange,
  label,
  multiple = false,
  onConfirmMultiple,
  disabled = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  const [search, setSearch] = useState("");

  /*
   * Sonuç ve HANGİ SORGUYA ait olduğu birlikte tutuluyor.
   *
   * Önceden efektin başında setItems(null) çağrılıyordu; React derleyicisi
   * bunu "efekt içinde doğrudan setState" diye reddediyor ve haklı: iki ardışık
   * arama arasında geç dönen bir yanıt listeyi yanlış anahtarla doldurabilirdi.
   * Şimdi yükleniyor durumu TÜRETİLİYOR — kayıtlı anahtar güncel sorgudan
   * farklıysa liste bayattır.
   */
  const queryKey = `${kind}|${search.trim()}`;
  const [loaded, setLoaded] = useState<{
    key: string;
    items: MediaAssetListItem[] | null;
    error: string | null;
  }>({ key: "", items: null, error: null });

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    const query = new URLSearchParams({ PageSize: "60", MediaType: kind });
    if (search.trim()) query.set("Search", search.trim());

    fetch(`/api/backend/api/media?${query.toString()}`)
      .then(async (response) => {
        if (!response.ok) throw new Error(`Sunucu ${response.status} döndürdü.`);
        return (await response.json()) as PagedResult<MediaAssetListItem>;
      })
      .then((page) => {
        if (!cancelled) setLoaded({ key: queryKey, items: page.items, error: null });
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setLoaded({
            key: queryKey,
            items: null,
            error: e instanceof Error ? e.message : "Kitaplık yüklenemedi.",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, kind, search, queryKey]);

  const isStale = loaded.key !== queryKey;
  const items = isStale ? null : loaded.items;
  const error = isStale ? null : loaded.error;

  const current = items?.find((i) => i.id === value) ?? null;

  function toggle(id: number) {
    if (!multiple) {
      onChange(id);
      setOpen(false);
      return;
    }
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  return (
    <div>
      <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
        {label}
      </span>

      <div className="flex flex-wrap items-center gap-2">
        {!multiple && value !== null && (
          <span className="inline-flex items-center gap-2 rounded border border-border-light bg-card px-2 py-1 text-[12px] text-text-main">
            {current?.publicUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={assetUrl(current.publicUrl)} alt="" className="size-8 rounded object-cover" />
            )}
            <span className="max-w-[220px] truncate">
              {current?.originalFileName ?? `Medya #${value}`}
            </span>
            <button
              type="button"
              onClick={() => onChange(null)}
              disabled={disabled}
              aria-label="Seçimi kaldır"
              className="text-text-muted hover:text-status-danger-fg disabled:opacity-50"
            >
              ×
            </button>
          </span>
        )}

        <button
          type="button"
          onClick={() => {
            setSelected([]);
            setOpen((o) => !o);
          }}
          disabled={disabled}
          className="h-9 rounded border border-border-light px-3 text-[13px] text-text-main hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-50"
        >
          {open ? "Kapat" : multiple ? "Kitaplıktan ekle" : value === null ? "Kitaplıktan seç" : "Değiştir"}
        </button>
      </div>

      {open && (
        <div className="mt-3 rounded border border-border-light bg-surface-subtle p-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Dosya adı ara"
            className="h-input w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main"
          />

          {error && <p className="mt-3 text-[12px] text-status-danger-fg">{error}</p>}

          {items === null && !error && (
            <p className="mt-3 text-[12px] text-text-muted">Kitaplık yükleniyor…</p>
          )}

          {items !== null && items.length === 0 && (
            <p className="mt-3 text-[12px] text-text-muted">
              Kitaplıkta {kind === "Image" ? "görsel" : "PDF"} yok. Önce Medya ekranından yükleyin.
            </p>
          )}

          {items !== null && items.length > 0 && (
            <>
              <ul className="mt-3 grid max-h-[300px] grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-5">
                {items.map((item) => {
                  const isSelected = multiple ? selected.includes(item.id) : value === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => toggle(item.id)}
                        title={item.originalFileName}
                        className={`block w-full overflow-hidden rounded border text-left transition-colors duration-[120ms] ${
                          isSelected ? "border-sage-deep ring-2 ring-sage-deep" : "border-border-light hover:bg-card"
                        }`}
                      >
                        {item.publicUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={assetUrl(item.publicUrl)} alt="" className="aspect-square w-full object-cover" />
                        ) : (
                          <span className="flex aspect-square w-full items-center justify-center bg-card text-[10px] uppercase text-text-muted">
                            PDF
                          </span>
                        )}
                        <span className="block truncate px-1.5 py-1 text-[10px] text-text-muted">
                          {item.originalFileName}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>

              {multiple && (
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="text-[12px] text-text-muted">{selected.length} görsel seçildi</span>
                  <button
                    type="button"
                    disabled={selected.length === 0}
                    onClick={() => {
                      onConfirmMultiple?.(selected);
                      setSelected([]);
                      setOpen(false);
                    }}
                    className="h-9 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Albüme ekle
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
