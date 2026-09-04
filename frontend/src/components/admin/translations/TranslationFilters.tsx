"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import type {
  LanguageDto,
  TranslationModule,
  TranslationStatus,
} from "@/lib/api-types";
import {
  MODULE_LABEL_TR,
  TRANSLATION_MODULE_ORDER,
  TRANSLATION_STATUS_ORDER,
  languageDisplay,
  languageLabelTr,
  translationStatusLabel,
} from "./TranslationStatusPill";

/**
 * Çeviri filtreleri.
 *
 * TÜM filtre durumu URL query string'inde yaşıyor, bileşen state'inde değil.
 * Gerekçe: çevirmen "Arapça, ürün kataloğu, yalnızca eksikler" görünümünü
 * meslektaşına link olarak yollayabilmeli; tarayıcının geri tuşu da beklenen
 * şeyi yapmalı. Sunucu bileşeni de aynı query'yi okuduğu için filtreleme
 * SUNUCUDA yapılır — 168 dizenin tamamı istemciye indirilmez.
 */

export interface TranslationFilterState {
  targetLanguage: string;
  sourceLanguage: string;
  module: TranslationModule | null;
  status: TranslationStatus | null;
  search: string;
  onlyNeedsWork: boolean;
}

interface Props {
  languages: LanguageDto[];
  value: TranslationFilterState;
  /** Filtrenin kaç dizeye indiğini etiketin yanında göstermek için. */
  resultCount: number | null;
}

const CONTROL =
  "h-input w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main transition-colors hover:border-sage-hover";

const LABEL =
  "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted";

export function TranslationFilters({ languages, value, resultCount }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  // Arama kutusu tek istisna: her tuş vuruşunda sunucuya gidilmez, metin
  // Enter'da veya odak çıkışında işlenir.
  const [searchDraft, setSearchDraft] = useState(value.search);
  const [syncedSearch, setSyncedSearch] = useState(value.search);

  // URL dışarıdan değişirse (geri tuşu, "Filtreleri temizle") kutu ona uyar.
  // Effect değil, render sırasında düzeltme: React'in önerdiği yöntem bu ve
  // fazladan bir boyama turu yaratmaz.
  if (value.search !== syncedSearch) {
    setSyncedSearch(value.search);
    setSearchDraft(value.search);
  }

  function push(patch: Partial<TranslationFilterState>) {
    const next = { ...value, ...patch };
    const params = new URLSearchParams();

    params.set("targetLanguage", next.targetLanguage);
    params.set("sourceLanguage", next.sourceLanguage);
    if (next.module) params.set("module", next.module);
    if (next.status) params.set("status", next.status);
    if (next.search.trim()) params.set("search", next.search.trim());
    if (next.onlyNeedsWork) params.set("onlyNeedsWork", "1");

    // Sayfa numarası bilinçli olarak TAŞINMAZ: filtre daraldığında 7. sayfa
    // çoğunlukla boştur ve kullanıcı "sonuç yok" sanır.
    setSyncedSearch(next.search.trim());
    startTransition(() => router.push(`${pathname}?${params.toString()}`));
  }

  function commitSearch() {
    const trimmed = searchDraft.trim();
    if (trimmed === syncedSearch) return;
    push({ search: trimmed });
  }

  const targetOptions = languages;
  const sourceOptions = languages;

  return (
    <section
      aria-label="Çeviri filtreleri"
      className="rounded border border-border-light bg-card"
    >
      {/* Hedef dil ayrı bir satırda: editörün odağı her zaman TEK dildir,
          diğer filtreler o dilin içinde daraltma yapar. */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border-light px-6 py-4">
        <div>
          <span id="target-language-label" className={LABEL}>
            Hedef dil
          </span>

          <div
            role="group"
            aria-labelledby="target-language-label"
            className="inline-flex overflow-hidden rounded border border-border-light"
          >
            {targetOptions.map((language, index) => {
              const isActive = language.code === value.targetLanguage;

              return (
                <button
                  key={language.code}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => push({ targetLanguage: language.code })}
                  className={[
                    "h-input px-4 text-[13px] font-semibold uppercase transition-colors",
                    index > 0 ? "border-l border-border-light" : "",
                    isActive
                      ? "bg-sage-deep text-card"
                      : "bg-card text-text-muted hover:bg-surface-subtle hover:text-text-main",
                  ].join(" ")}
                  title={languageLabelTr(language.code, language.nativeName)}
                >
                  {language.code.toUpperCase()}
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
              : `${new Intl.NumberFormat("tr-TR").format(resultCount)} dize eşleşti`}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 px-6 py-4 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className={LABEL} htmlFor="filter-source">
            Kaynak dil
          </label>
          <select
            id="filter-source"
            className={CONTROL}
            value={value.sourceLanguage}
            onChange={(event) => push({ sourceLanguage: event.target.value })}
          >
            {sourceOptions.map((language) => (
              <option key={language.code} value={language.code}>
                {languageDisplay(language.code, language.nativeName)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={LABEL} htmlFor="filter-module">
            Modül
          </label>
          <select
            id="filter-module"
            className={CONTROL}
            value={value.module ?? ""}
            onChange={(event) =>
              push({
                module: (event.target.value || null) as TranslationModule | null,
              })
            }
          >
            <option value="">Tüm modüller</option>
            {TRANSLATION_MODULE_ORDER.map((module) => (
              <option key={module} value={module}>
                {MODULE_LABEL_TR[module]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={LABEL} htmlFor="filter-status">
            Durum
          </label>
          <select
            id="filter-status"
            className={CONTROL}
            value={value.status ?? ""}
            onChange={(event) =>
              push({
                status: (event.target.value || null) as TranslationStatus | null,
              })
            }
          >
            <option value="">Tüm durumlar</option>
            {TRANSLATION_STATUS_ORDER.map((status) => (
              <option key={status} value={status}>
                {translationStatusLabel(status)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={LABEL} htmlFor="filter-search">
            Ara
          </label>
          <input
            id="filter-search"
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
            placeholder="Anahtar adı veya metin"
            aria-describedby="filter-search-hint"
          />
          <p id="filter-search-hint" className="mt-1.5 text-[11px] text-text-muted">
            Anahtar adında ve iki dildeki metinde arar.
          </p>
        </div>
      </div>

      <div className="border-t border-border-light px-6 py-3">
        <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-text-main">
          <input
            type="checkbox"
            checked={value.onlyNeedsWork}
            onChange={(event) => push({ onlyNeedsWork: event.target.checked })}
            className="size-4 rounded-[3px] border-border-light accent-[#5B6749]"
          />
          Yalnızca eksik ve taslaklar
          <span className="text-[12px] text-text-muted">
            (eksik · taslak · güncel değil)
          </span>
        </label>
      </div>
    </section>
  );
}
