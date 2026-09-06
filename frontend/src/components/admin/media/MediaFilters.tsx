"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  MEDIA_SORT_OPTIONS,
  MEDIA_TYPE_OPTIONS,
  type MediaFilterState,
} from "./mediaSort";

/**
 * Medya kitaplığı filtre çubuğu.
 *
 * Çeviri ekranındaki filtrelerle AYNI sözleşme: bütün durum URL'de yaşar,
 * süzme SUNUCUDA yapılır. Gerekçe orada uzun uzun yazılı (TranslationFilters);
 * burada tekrarlanmıyor, ama iki ekranın aynı davranması bilinçli — operatör
 * bir ekranda öğrendiğini diğerinde kullanabilmeli.
 *
 * Tür seçimi açılır liste DEĞİL, üç düğmelik bir grup: seçenek sayısı sabit ve
 * üç, ve bu ızgaranın en sık dokunulan kontrolü. Açılır liste her seferinde iki
 * tıklama isterdi.
 */

interface Props {
  value: MediaFilterState;
  /** Filtrenin kaç dosyaya indiği. Yüklenemediyse null. */
  resultCount: number | null;
}

const CONTROL =
  "h-input w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main transition-colors hover:border-sage-hover focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2";

const LABEL =
  "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted";

export function MediaFilters({ value, resultCount }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  // Arama tek istisna: her tuş vuruşunda sunucuya gidilmez.
  const [searchDraft, setSearchDraft] = useState(value.search);
  const [syncedSearch, setSyncedSearch] = useState(value.search);

  // URL dışarıdan değiştiyse (geri tuşu, "temizle") kutu ona uyar.
  if (value.search !== syncedSearch) {
    setSyncedSearch(value.search);
    setSearchDraft(value.search);
  }

  function push(patch: Partial<MediaFilterState>) {
    const next = { ...value, ...patch };
    const params = new URLSearchParams();

    if (next.search.trim()) params.set("q", next.search.trim());
    if (next.mediaType) params.set("tur", next.mediaType);
    if (next.onlyUnused) params.set("kullanilmayan", "1");
    if (next.sort) params.set("sira", next.sort);

    // Sayfa numarası taşınmaz: filtre daraldığında 4. sayfa çoğunlukla boştur.
    setSyncedSearch(next.search.trim());

    const query = params.toString();
    startTransition(() => router.push(query ? `${pathname}?${query}` : pathname));
  }

  function commitSearch() {
    const trimmed = searchDraft.trim();
    if (trimmed === syncedSearch) return;
    push({ search: trimmed });
  }

  return (
    <section
      aria-label="Medya filtreleri"
      className="rounded border border-border-light bg-card"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border-light px-6 py-4">
        <div>
          <span id="media-type-label" className={LABEL}>
            Dosya türü
          </span>

          <div
            role="group"
            aria-labelledby="media-type-label"
            className="inline-flex overflow-hidden rounded border border-border-light"
          >
            {MEDIA_TYPE_OPTIONS.map((option, index) => {
              const isActive = option.value === value.mediaType;

              return (
                <button
                  key={option.label}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => push({ mediaType: option.value })}
                  className={[
                    "h-input px-4 text-[13px] font-semibold transition-colors",
                    index > 0 ? "border-l border-border-light" : "",
                    isActive
                      ? "bg-sage-deep text-card"
                      : "bg-card text-text-muted hover:bg-surface-subtle hover:text-text-main",
                  ].join(" ")}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <p className="text-[12px] text-text-muted">
          {isPending
            ? "Liste yenileniyor…"
            : resultCount === null
              ? "—"
              : `${new Intl.NumberFormat("tr-TR").format(resultCount)} dosya eşleşti`}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 px-6 py-4 md:grid-cols-2">
        <div>
          <label className={LABEL} htmlFor="media-search">
            Ara
          </label>
          <input
            id="media-search"
            type="search"
            className={CONTROL}
            value={searchDraft}
            onChange={(event) => setSearchDraft(event.target.value)}
            onBlur={commitSearch}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                commitSearch();
              }
            }}
            placeholder="Dosya adı veya etiket"
            aria-describedby="media-search-hint"
          />
          <p id="media-search-hint" className="mt-1.5 text-[11px] text-text-muted">
            Yüklenen addı ve etiketleri tarar.
          </p>
        </div>

        <div>
          <label className={LABEL} htmlFor="media-sort">
            Sıralama
          </label>
          <select
            id="media-sort"
            className={CONTROL}
            value={value.sort}
            onChange={(event) => push({ sort: event.target.value })}
          >
            {MEDIA_SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="border-t border-border-light px-6 py-3">
        <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-text-main">
          <input
            type="checkbox"
            checked={value.onlyUnused}
            onChange={(event) => push({ onlyUnused: event.target.checked })}
            className="size-4 rounded-[3px] border-border-light accent-[#5B6749]"
          />
          Yalnızca kullanılmayanlar
          <span className="text-[12px] text-text-muted">
            (hiçbir kayda bağlı olmayan dosyalar — güvenle silinebilir)
          </span>
        </label>
      </div>
    </section>
  );
}
