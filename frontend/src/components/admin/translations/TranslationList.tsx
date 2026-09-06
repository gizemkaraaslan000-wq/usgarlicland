"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { LanguageDto, TranslationRow } from "@/lib/api-types";
import { StringCard } from "./StringCard";
import { languageLabelTr } from "./TranslationStatusPill";

/**
 * Dize listesi + toplu işlem çubuğu.
 *
 * ── NEDEN BU SARMALAYICI VAR ─────────────────────────────────────────────
 * Seçim durumu KARTLAR ARASI ortak bir bilgidir; her kart kendi kutusunu
 * bilseydi "3 dize seçildi · Onayla" diye bir eylem kurulamazdı. Sayfa hâlâ
 * sunucu bileşeni: veri, filtre ve sayfalama orada; burada yalnızca seçim.
 *
 * ── TOPLU ONAY NEDEN GEREKLİ ─────────────────────────────────────────────
 * Makine çevirisi toplu üretiliyor ve tek tek onaylanması gerekiyordu; 300+
 * dize için bu, kart başına iki tıklamayla 600 tıklama demekti. Backend'de
 * toplu uç (POST /api/translations/bulk-status) zaten vardı, arayüzü yoktu.
 *
 * ── ONAY BİR İMZADIR ─────────────────────────────────────────────────────
 * Uç, onaylanan her satıra ApprovedByUserId olarak OTURUMDAKİ kullanıcıyı
 * yazar. Bu yüzden çubuk ne yaptığını açıkça söyler ve seçimi kendiliğinden
 * doldurmaz — "hepsini seç" bilinçli bir tıklamadır.
 */

interface Props {
  rows: TranslationRow[];
  languages: LanguageDto[];
  targetLanguage: string;
  /** Hedef, sistemin kaynak dili mi — StringCard'ın uyarı satırı için. */
  targetIsSourceLanguage: boolean;
}

type BulkPhase =
  | { state: "idle" }
  | { state: "working" }
  | { state: "done"; message: string }
  | { state: "error"; message: string };

const numberFormat = new Intl.NumberFormat("tr-TR");

export function TranslationList({
  rows,
  languages,
  targetLanguage,
  targetIsSourceLanguage,
}: Props) {
  const router = useRouter();
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
  const [phase, setPhase] = useState<BulkPhase>({ state: "idle" });

  /*
   * Metni BOŞ olan dize onaylanamaz — backend onu atlar ve "atlandı" der.
   * Seçilebilir kümeyi baştan daraltmak, operatörün "12 seçtim, 9 oldu"
   * sürprizini yaşamasını engelliyor.
   */
  const selectableIds = rows
    .filter((row) => (row.targetValue ?? "").trim().length > 0)
    .map((row) => row.translationKeyId);

  const emptyCount = rows.length - selectableIds.length;
  const allSelected =
    selectableIds.length > 0 && selectableIds.every((id) => selected.has(id));

  const nativeName = (code: string) =>
    languages.find((language) => language.code === code)?.nativeName ??
    languageLabelTr(code, code.toUpperCase());

  function toggle(id: number) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    if (phase.state !== "idle") setPhase({ state: "idle" });
  }

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(selectableIds));
    if (phase.state !== "idle") setPhase({ state: "idle" });
  }

  async function applyStatus(status: "Approved" | "NeedsReview") {
    if (selected.size === 0) return;

    setPhase({ state: "working" });

    try {
      const response = await fetch("/api/backend/api/translations/bulk-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          translationKeyIds: [...selected],
          languageCode: targetLanguage,
          status,
        }),
      });

      if (!response.ok) {
        setPhase({ state: "error", message: await readProblem(response) });
        return;
      }

      const result = (await response.json()) as {
        updatedCount: number;
        skippedCount: number;
        note: string | null;
      };

      setPhase({
        state: "done",
        // Sayı SUNUCUNUN döndürdüğüdür, seçtiğimiz adet değil: ikisi ayrışabilir
        // ve o zaman doğru olan sunucununkidir.
        message:
          `${numberFormat.format(result.updatedCount)} dize ` +
          (status === "Approved" ? "onaylandı" : "incelemeye alındı") +
          (result.skippedCount > 0
            ? ` · ${numberFormat.format(result.skippedCount)} atlandı${result.note ? ` (${result.note})` : ""}`
            : "."),
      });

      setSelected(new Set());

      // Kartların rozetleri ve üstteki kapsama kartı sunucudan geliyor.
      router.refresh();
    } catch (error) {
      setPhase({
        state: "error",
        message:
          error instanceof Error
            ? `İşlem tamamlanamadı: ${error.message}`
            : "İşlem tamamlanamadı.",
      });
    }
  }

  const isBusy = phase.state === "working";

  return (
    <>
      {/* ── Toplu işlem çubuğu ── */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded border border-border-light bg-card px-5 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-text-main">
            <input
              type="checkbox"
              checked={allSelected}
              disabled={selectableIds.length === 0 || isBusy}
              onChange={toggleAll}
              className="size-4 rounded-[3px] border-border-light accent-[#5B6749] disabled:opacity-50"
              aria-label="Bu sayfadaki dizelerin tümünü seç"
            />
            Bu sayfadakileri seç
          </label>

          <p className="text-[12px] text-text-muted">
            {selected.size === 0
              ? `${numberFormat.format(selectableIds.length)} dize seçilebilir`
              : `${numberFormat.format(selected.size)} dize seçildi`}
            {/* Boş dizeler neden seçilemiyor: sebebi burada yazılı,
                kutunun sessizce devre dışı kalması bir açıklama değildir. */}
            {emptyCount > 0 &&
              ` · ${numberFormat.format(emptyCount)} boş dize seçilemez`}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => void applyStatus("NeedsReview")}
            disabled={selected.size === 0 || isBusy}
            className="h-9 rounded border border-border-light px-3 text-[13px] font-medium text-text-main transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:text-text-faint disabled:hover:bg-transparent"
          >
            İncelemeye al
          </button>

          <button
            type="button"
            onClick={() => void applyStatus("Approved")}
            disabled={selected.size === 0 || isBusy}
            className="h-9 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isBusy ? "İşleniyor…" : "Onayla ve yayınla"}
          </button>
        </div>
      </div>

      {phase.state !== "idle" && phase.state !== "working" && (
        <p
          role={phase.state === "error" ? "alert" : "status"}
          className={[
            "mb-3 rounded border px-4 py-2.5 text-[12px] leading-6",
            phase.state === "error"
              ? "border-status-danger-fg/40 bg-status-danger-bg text-status-danger-fg"
              : "border-status-success-fg/30 bg-status-success-bg text-status-success-fg",
          ].join(" ")}
        >
          {phase.message}
        </p>
      )}

      {/* ── Kartlar ── */}
      <div className="space-y-3">
        {rows.map((row) => {
          const isEmpty = (row.targetValue ?? "").trim().length === 0;

          return (
            <StringCard
              key={row.translationKeyId}
              row={row}
              sourceNativeName={nativeName(row.sourceLanguageCode)}
              sourceIsRtl={
                languages.find((l) => l.code === row.sourceLanguageCode)?.isRtl ??
                false
              }
              targetNativeName={nativeName(row.targetLanguageCode)}
              targetIsSourceLanguage={targetIsSourceLanguage}
              selectable={!isEmpty}
              selected={selected.has(row.translationKeyId)}
              onToggleSelected={() => toggle(row.translationKeyId)}
            />
          );
        })}
      </div>
    </>
  );
}

async function readProblem(response: Response): Promise<string> {
  try {
    const problem = (await response.json()) as {
      detail?: string;
      title?: string;
      errors?: Record<string, string[]>;
    };

    const fieldErrors = Object.values(problem.errors ?? {}).flat();
    if (fieldErrors.length > 0) return fieldErrors.join(" ");

    return problem.detail ?? problem.title ?? `Sunucu ${response.status} döndürdü.`;
  } catch {
    return `Sunucu ${response.status} döndürdü.`;
  }
}
