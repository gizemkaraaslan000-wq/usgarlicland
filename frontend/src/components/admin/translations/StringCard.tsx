"use client";

import { useEffect, useRef, useState } from "react";
import type { TranslationRow, TranslationStatus } from "@/lib/api-types";
import {
  MODULE_LABEL_TR,
  MachineTranslatedPill,
  RtlBadge,
  TranslationStatusPill,
  languageDisplay,
} from "./TranslationStatusPill";

/**
 * Tek dizenin düzenleme kartı — ekranın bütün meselesi burada.
 *
 * BÖLÜNMÜŞ GÖRÜNÜM NEDEN BÖYLE:
 * Kaynak solda gri ve kilitli, hedef sağda beyaz ve düzenlenebilir. İki kolon
 * aynı dikey hizada başlar, ama İngilizce metin kendi kolonunun SOL kenarına,
 * Arapça metin kendi kolonunun SAĞ kenarına yaslanır. Göz yön değişimini
 * okumadan, tek bakışta yakalar. Etiketler ve karakter sayaçları da bu yüzden
 * ters uçlarda durur — hizalama tesadüf değil, ekranın taşıdığı bilgi.
 *
 * dir ÖZNİTELİĞİ ŞART, text-align YETMEZ:
 * text-align yalnızca satırın nereye yaslanacağını söyler. İmlecin hareket
 * yönünü, noktalama işaretinin cümlenin hangi ucuna düşeceğini, karışık yönlü
 * metinde (Arapça cümle + Latin ürün adı) parçaların sırasını Unicode bidi
 * algoritması belirler ve o algoritma dir'i okur. dir olmadan "Netted Bulb
 * Garlic 400–500 g" ifadesi Arapça cümlenin içinde yanlış sırada görünür.
 */

interface Props {
  row: TranslationRow;
  /** Kaynak dilin panelde gösterilecek adı — "EN (İngilizce)". */
  sourceNativeName: string;
  targetNativeName: string;
  /** Kaynak dil RTL mi. Çevirmen kaynağı Arapça seçebilir; kolon sabit LTR olamaz. */
  sourceIsRtl: boolean;
  /**
   * Hedef dil sistemin KAYNAK dili mi. Kaynağa yazmak diğer dilleri
   * "Güncel değil" yapar; bunu kullanıcıya kaydetmeden önce değil,
   * kaydettikten sonra söylüyoruz — uyarı değil, olan bitenin raporu.
   */
  targetIsSourceLanguage: boolean;

  /**
   * Toplu seçim. Metni BOŞ olan dize seçilemez: onay ucu onu atlar ve
   * seçilebilir görünmesi "12 seçtim, 9 oldu" sürprizini üretirdi.
   */
  selectable?: boolean;
  selected?: boolean;
  onToggleSelected?: () => void;
}

type SaveState = "idle" | "saving" | "saved" | "error";

export function StringCard({
  row,
  sourceNativeName,
  targetNativeName,
  sourceIsRtl,
  targetIsSourceLanguage,
  selectable = false,
  selected = false,
  onToggleSelected,
}: Props) {
  const [value, setValue] = useState(row.targetValue ?? "");
  const [status, setStatus] = useState<TranslationStatus>(row.targetStatus);
  const [isMachine, setIsMachine] = useState(row.isMachineTranslated);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Sunucudaki son hal. "Kaydedilmemiş değişiklik" göstergesi buna bakıyor,
  // bu yüzden render sırasında okunabilir olmalı — ref değil, state.
  const [savedValue, setSavedValue] = useState(row.targetValue ?? "");

  const sourceValue = row.sourceValue ?? "";
  const sourceRef = useAutoGrow(sourceValue);
  const targetRef = useAutoGrow(value);

  const exceedsMax = row.maxLength !== null && value.length > row.maxLength;
  const isDirty = value !== savedValue;
  const isBusy = saveState === "saving";

  const dir = row.targetIsRtl ? "rtl" : "ltr";
  const bidiParts = row.targetIsRtl ? extractLatinRuns(value) : [];

  async function save(approve: boolean) {
    if (exceedsMax) return;

    setSaveState("saving");
    setMessage(null);
    setNotice(null);

    try {
      const response = await fetch(
        `/api/backend/api/translations/${row.translationKeyId}/${row.targetLanguageCode}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            value,
            isMachineTranslated: isMachine,
            approve,
          }),
        },
      );

      if (!response.ok) {
        setSaveState("error");
        setMessage(await readProblem(response));
        return;
      }

      const updated = (await response.json()) as TranslationRow;

      // Sunucu satırın yeni halini döndürüyor; durumu ve sayacı ONUN
      // söylediğine göre güncelliyoruz. İstemcide "herhalde Approved olmuştur"
      // diye tahmin yürütmek, kuralın iki yerde yaşamasına yol açardı.
      setStatus(updated.targetStatus);
      setIsMachine(updated.isMachineTranslated);
      setValue(updated.targetValue ?? "");
      setSavedValue(updated.targetValue ?? "");
      setSaveState("saved");

      /*
       * Kaynak dile yazıldığında backend diğer dilleri "Güncel değil" yapar ve
       * kaç dilin etkilendiğini X-Outdated-Translations başlığında bildirir.
       *
       * BFF vekili bu başlığı beyaz listeyle taşıyor. Gelmezse sayı UYDURULMAZ,
       * yalnızca ne olduğu sayısız anlatılır.
       */
      const outdated = response.headers.get("X-Outdated-Translations");

      if (outdated) {
        setNotice(
          `Kaynak metin değişti: diğer ${outdated} dildeki çeviri "Güncel değil" olarak işaretlendi.`,
        );
      } else if (targetIsSourceLanguage) {
        setNotice(
          'Kaynak metin değiştiyse diğer dillerdeki çeviriler "Güncel değil" olarak işaretlenmiş olabilir.',
        );
      }
    } catch (error) {
      setSaveState("error");
      setMessage(
        error instanceof Error
          ? `Kaydedilemedi: ${error.message}`
          : "Kaydedilemedi.",
      );
    }
  }

  return (
    <article
      className={[
        "rounded border bg-card transition-colors",
        // Seçili kart kenarlıktan belli olur; zemin rengi DEĞİŞMEZ — kartın
        // içindeki kaynak/hedef kontrastı bu ekranın asıl okuma aracı.
        selected ? "border-sage-deep" : "border-border-light",
      ].join(" ")}
    >
      {/* ── Kart başlığı ── */}
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border-light px-5 py-4">
        <div className="flex min-w-0 gap-3">
          {onToggleSelected && (
            <input
              type="checkbox"
              checked={selected}
              disabled={!selectable}
              onChange={onToggleSelected}
              title={
                selectable
                  ? "Toplu işlem için seç"
                  : "Metni boş olan dize onaylanamaz"
              }
              aria-label={`${row.keyName} dizesini seç`}
              className="mt-0.5 size-4 shrink-0 rounded-[3px] border-border-light accent-[#5B6749] disabled:opacity-40"
            />
          )}

          <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <code className="rounded-badge bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] text-text-main">
              {row.keyName}
            </code>
            <span className="text-[11px] uppercase tracking-[0.06em] text-text-muted">
              {MODULE_LABEL_TR[row.module] ?? row.module}
            </span>
          </div>

          <p className="mt-1.5 max-w-[70ch] text-[12px] text-text-muted">
            {row.contextNote ?? "Bağlam notu girilmemiş"}
          </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {isMachine && <MachineTranslatedPill />}
          <TranslationStatusPill status={status} />
        </div>
      </header>

      {/* ── Bölünmüş gövde ── */}
      <div className="flex flex-col md:flex-row">
        {/*
          KAYNAK — %40, gri, kilitli.
          dir kolona verilmez (hedef kolondaki gerekçenin aynısı: içindeki Türkçe
          arayüz metni bozulur) ve SABİT ltr de değildir — çevirmen kaynağı
          Arapça seçebilir, o zaman kaynak metin de sağdan sola akmalıdır.
        */}
        <div className="relative bg-surface-subtle p-5 md:w-2/5 md:shrink-0">
          <div className={['flex items-center gap-2', sourceIsRtl ? 'ps-6 justify-end' : 'pe-6 justify-start'].join(' ')}>
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
              Kaynak ·{" "}
              {languageDisplay(row.sourceLanguageCode, sourceNativeName)}
            </span>
          </div>

          <LockIcon rtl={sourceIsRtl} />

          <textarea
            ref={sourceRef}
            readOnly
            dir={sourceIsRtl ? "rtl" : "ltr"}
            lang={row.sourceLanguageCode}
            value={sourceValue}
            aria-label={`Kaynak metin (${row.sourceLanguageCode.toUpperCase()}) — salt okunur`}
            placeholder="Kaynak metin girilmemiş"
            className={['mt-2 min-h-[96px] w-full resize-none border-0 bg-transparent p-0 text-start leading-6 text-text-main focus:outline-none', sourceIsRtl ? 'text-[15px]' : 'text-[14px]'].join(' ')}
          />

          <p className={['mt-3 text-[11px] tabular-nums text-text-muted', sourceIsRtl ? 'text-right' : 'text-left'].join(' ')}>
            {formatCounter(sourceValue.length, row.maxLength)}
          </p>
        </div>

        {/*
          HEDEF — %60, beyaz, düzenlenebilir.

          ⚠ dir KOLONA DEĞİL, YALNIZCA İÇERİK ALANINA verilir.
          Kolonun tamamı dir="rtl" olsaydı içindeki TÜRKÇE arayüz metinleri de
          (etiket, placeholder, yardım satırı, uzunluk uyarısı) RTL bidi
          algoritmasıyla çözümlenirdi: cümle sonundaki nokta satırın başına
          düşer, "Arapça · sağdan sola" ters okunur. Arayüz Türkçe ve LTR kalır;
          yön değişimi yalnızca çevirinin YAZILDIĞI alanda olur.

          Tasarımın istediği görsel yansıma (etiket ve sayacın karşı uca geçmesi)
          bidi ile değil, LAYOUT ile yapılır — flex sırası ve hizalama.
        */}
        <div className="border-t border-border-light bg-card p-5 md:w-3/5 md:border-l md:border-t-0">
          <div
            className={[
              "flex items-center gap-2",
              // RTL hedefte etiket sağ kenara yaslanır — göz yön değişimini
              // metne bakmadan, kartın iskeletinden yakalasın.
              row.targetIsRtl ? "justify-end" : "justify-start",
            ].join(" ")}
          >
            {row.targetIsRtl && <RtlBadge />}
            <label
              htmlFor={`target-${row.translationKeyId}`}
              className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted"
            >
              Hedef ·{" "}
              {languageDisplay(row.targetLanguageCode, targetNativeName)}
            </label>
          </div>

          {/*
            dir ve lang BURAYA ait. text-align tek başına yetmez: imlecin
            hangi uçta duracağını, noktalamanın nereye düşeceğini ve Arapça
            içine gömülü Latin ürün adlarının ("Netted Bulb Garlic") nasıl
            sıralanacağını Unicode bidi algoritması belirler, o da dir'i okur.
          */}
          <textarea
            id={`target-${row.translationKeyId}`}
            ref={targetRef}
            dir={dir}
            lang={row.targetLanguageCode}
            value={value}
            disabled={isBusy}
            onChange={(event) => {
              setValue(event.target.value);
              // Elle düzenlenen metin artık makine çıktısı sayılmaz.
              if (isMachine) setIsMachine(false);
              if (saveState !== "idle") setSaveState("idle");
            }}
            placeholder="Çeviriyi buraya yazın"
            maxLength={row.maxLength ?? undefined}
            aria-invalid={exceedsMax}
            className={[
              "mt-2 min-h-[96px] w-full resize-none rounded border bg-card px-3 py-2.5 leading-6 text-text-main transition-colors disabled:opacity-60",
              "text-start",
              // Arapça bir kademe büyük (DESIGN_SYSTEM.md §4.2) — Latin
              // gövdeyle aynı puntoda Arapça belirgin şekilde daha zor okunur.
              row.targetIsRtl ? "text-[15px]" : "text-[14px]",
              exceedsMax
                ? "border-status-danger-fg"
                : "border-border-light hover:border-sage-hover",
            ].join(" ")}
          />

          {/*
            Sayaç ve yön notu karşı uçlara geçer: RTL'de sayaç sağda, LTR'de
            solda. Yine dir ile değil, flex sırasıyla — kutunun içindeki metin
            Türkçe ve LTR kalmalı.
          */}
          <div
            className={[
              "mt-2 flex flex-wrap items-center justify-between gap-2",
              row.targetIsRtl ? "flex-row-reverse" : "",
            ].join(" ")}
          >
            <p
              className={[
                "text-[11px] tabular-nums",
                exceedsMax ? "font-semibold text-status-danger-fg" : "text-text-muted",
              ].join(" ")}
            >
              {formatCounter(value.length, row.maxLength)}
            </p>

            <p className="text-[11px] text-text-muted">
              {targetNativeName} ·{" "}
              {row.targetIsRtl ? "sağdan sola" : "soldan sağa"}
            </p>
          </div>

          {exceedsMax && row.maxLength !== null && (
            <p className="mt-1.5 text-[11px] text-status-danger-fg">
              Bu dize en fazla {row.maxLength} karakter olabilir; kaydetmeden
              önce kısaltın.
            </p>
          )}

          {/* Bidi izolasyonu: Arapça cümlenin içine gömülen Latin parçalar.
              <bdi> olmadan bu parçalar cümlenin yanlış ucuna kayar. */}
          {bidiParts.length > 0 && (
            <div className="mt-3 border-t border-row-rule pt-3">
              <p className="text-[11px] text-text-muted">
                Yön izolasyonu gereken parçalar
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {bidiParts.map((part) => (
                  <bdi
                    key={part}
                    dir="ltr"
                    className="inline-flex h-[22px] items-center rounded-badge bg-clove-pink px-2 font-mono text-[11px] text-text-main"
                  >
                    {part}
                  </bdi>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Kart alt satırı ── */}
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border-light px-5 py-3">
        <SaveIndicator
          state={saveState}
          isDirty={isDirty}
          message={message}
          notice={notice}
        />

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => save(true)}
            disabled={isBusy || exceedsMax || value.trim().length === 0}
            className="h-9 rounded px-3 text-[13px] font-semibold text-sage-deep transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:text-text-faint disabled:hover:bg-transparent"
          >
            Onayla
          </button>

          <button
            type="button"
            onClick={() => save(false)}
            disabled={isBusy || exceedsMax}
            className="h-9 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isBusy ? "Kaydediliyor…" : "Kaydet"}
          </button>
        </div>
      </footer>
    </article>
  );
}

/**
 * Kaydetme durumu: 6px nokta + KELİME.
 * Renk tek taşıyıcı değildir (DESIGN_SYSTEM.md §3).
 */
function SaveIndicator({
  state,
  isDirty,
  message,
  notice,
}: {
  state: SaveState;
  isDirty: boolean;
  message: string | null;
  notice: string | null;
}) {
  const view =
    state === "saving"
      ? { color: "#4E6B43", text: "Kaydediliyor…" }
      : state === "error"
        ? { color: "#7A3521", text: message ?? "Kaydedilemedi." }
        : state === "saved"
          ? { color: "#3D5535", text: "Kaydedildi" }
          : isDirty
            ? { color: "#6B5510", text: "Kaydedilmemiş değişiklik" }
            : null;

  if (!view && !notice) return <span />;

  return (
    <div className="min-w-0 space-y-1">
      {view && (
        <p
          role={state === "error" ? "alert" : "status"}
          className="flex items-center gap-2 text-[12px]"
          style={{ color: view.color }}
        >
          <span
            aria-hidden
            className="size-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: view.color }}
          />
          {view.text}
        </p>
      )}

      {notice && (
        <p className="rounded-badge bg-status-info-bg px-2 py-1 text-[11px] text-status-info-fg">
          {notice}
        </p>
      )}
    </div>
  );
}

function LockIcon({ rtl }: { rtl: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      // Kolonun kendisinde dir yok (Türkçe arayüz LTR kalsın diye), bu yüzden
      // end-5 gibi mantıksal konumlar dönmez — taraf açıkça seçilir.
      className={[
        "absolute top-5 size-4 text-text-faint",
        rtl ? "left-5" : "right-5",
      ].join(" ")}
    >
      <rect x="3.25" y="6.75" width="9.5" height="6.5" rx="1.5" />
      <path d="M5.75 6.75V4.9a2.25 2.25 0 0 1 4.5 0v1.85" />
    </svg>
  );
}

/**
 * Textarea'yı içeriğine göre büyütür (DESIGN_SYSTEM.md §5.1: min 96px, otomatik).
 * İki kolon aynı hook'u kullanır; kaynak ve hedef aynı hizada başlasın diye.
 */
function useAutoGrow(value: string) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    element.style.height = "auto";
    element.style.height = `${Math.max(96, element.scrollHeight)}px`;
  }, [value]);

  return ref;
}

/**
 * ProblemDetails / ValidationProblemDetails yanıtını okunur bir cümleye çevirir.
 *
 * Alan hataları (errors sözlüğü) önce gelir: backend'in söylediği "en fazla 48
 * karakter olabilir" mesajı, genel "Bir veya daha fazla doğrulama hatası"
 * başlığından çevirmen için çok daha kullanışlıdır.
 */
async function readProblem(response: Response): Promise<string> {
  try {
    const problem = (await response.json()) as {
      detail?: string;
      title?: string;
      errors?: Record<string, string[]>;
      error?: string;
    };

    const fieldErrors = Object.values(problem.errors ?? {}).flat();
    if (fieldErrors.length > 0) return fieldErrors.join(" ");

    return (
      problem.detail ??
      problem.error ??
      problem.title ??
      `Sunucu ${response.status} döndürdü.`
    );
  } catch {
    return `Sunucu ${response.status} döndürdü.`;
  }
}

/** "35 / 48" — sınır yoksa payda uydurulmaz. */
function formatCounter(length: number, maxLength: number | null): string {
  return maxLength === null ? `${length} karakter` : `${length} / ${maxLength}`;
}

/**
 * Arapça metnin içindeki Latin/rakam parçalarını çıkarır.
 *
 * Amaç doğrulama değil, GÖRÜNÜRLÜK: çevirmen "Netted Bulb Garlic" ve
 * "400–500 g" gibi parçaların yön izolasyonu gerektirdiğini kartın üstünde
 * görsün. Chip'ler <bdi> ile sarıldığı için önizleme de doğru sırada durur.
 */
function extractLatinRuns(text: string): string[] {
  const matches = text.match(/[A-Za-z0-9][A-Za-z0-9 .,'’&/%°\-–—]*/g);
  if (!matches) return [];

  const cleaned = matches
    .map((part) => part.replace(/[ .,'’&/\-–—]+$/, "").trim())
    .filter((part) => part.length > 1);

  return Array.from(new Set(cleaned)).slice(0, 8);
}
