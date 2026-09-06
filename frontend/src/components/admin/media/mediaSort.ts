import type { MediaType } from "@/lib/api-types";

/**
 * Medya ızgarasının paylaşılan sabitleri.
 *
 * ── NEDEN AYRI DOSYA ─────────────────────────────────────────────────────
 * Bu değerler hem sunucu bileşeninde (page.tsx: adresten gelen `sira`
 * değerini beyaz listeden geçirmek için) hem de istemci bileşeninde
 * (MediaFilters: seçenekleri çizmek için) gerekiyor.
 *
 * `"use client"` işaretli bir dosyadan dışa aktarılan bir DEĞER, sunucu
 * tarafında gerçek nesne olarak gelmez — Next onu bir istemci referansına
 * çevirir. Sabitler MediaFilters içindeyken `MEDIA_SORT_OPTIONS.map is not a
 * function` hatasıyla derleme kırıldı (ölçüldü). Sabitler tarafsız bir
 * modülde durunca iki taraf da gerçek diziyi görüyor.
 */

/** Değer biçimi "alan:yön" — backend MediaListQuery.SortBy ile birebir. */
export const MEDIA_SORT_OPTIONS = [
  { value: "createdat:desc", label: "Yükleme — yeni → eski" },
  { value: "createdat:asc", label: "Yükleme — eski → yeni" },
  { value: "filename:asc", label: "Dosya adı — A → Z" },
  { value: "filename:desc", label: "Dosya adı — Z → A" },
  { value: "size:desc", label: "Boyut — büyük → küçük" },
  { value: "size:asc", label: "Boyut — küçük → büyük" },
] as const;

export const MEDIA_DEFAULT_SORT = "createdat:desc";

/** Tür sekmesi seçenekleri. `null` = tümü. */
export const MEDIA_TYPE_OPTIONS: { value: MediaType | null; label: string }[] = [
  { value: null, label: "Tümü" },
  { value: "Image", label: "Görseller" },
  { value: "Pdf", label: "PDF" },
];

/** Filtre çubuğunun taşıdığı durum — sayfa ve çubuk aynı biçimi paylaşır. */
export interface MediaFilterState {
  search: string;
  mediaType: MediaType | null;
  onlyUnused: boolean;
  sort: string;
}
