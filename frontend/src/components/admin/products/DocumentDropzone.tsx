"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { ProductDocumentType } from "@/lib/api-types";

/**
 * Belge yükleme alanı.
 *
 * YAZMA HER ZAMAN BFF VEKİLİ ÜZERİNDEN: /api/backend/... Jeton httpOnly
 * çerezde durduğu için istemci JavaScript'i backend'i doğrudan çağıramaz.
 *
 * NEDEN fetch DEĞİL XMLHttpRequest: fetch yükleme ilerlemesi vermez. 10 MB'lık
 * bir PDF'te ilerleme çubuğunu uydurmak (sahte animasyon) yerine gerçek
 * yüzdeyi göstermek için XHR kullanılır — panelin hiçbir yerinde arkasında
 * veri olmayan bir gösterge yok.
 *
 * 409 SESSİZCE ÇÖZÜLMEZ: backend aynı (ürün, tür, dil) için güncel dosya
 * varsa çakışma döndürür. Kullanıcıya "v{n} olarak değiştir" seçeneği
 * sunulur; onay gelmeden ReplaceAsNewVersion=true gönderilmez.
 */

const MAX_BYTES = 10 * 1024 * 1024;

export interface DocumentTypeOption {
  value: ProductDocumentType;
  label: string;
}

export interface LanguageOption {
  code: string;
  nativeName: string;
}

type Phase =
  | { kind: "idle" }
  | { kind: "uploading"; percent: number; fileName: string }
  | { kind: "success"; fileName: string; version: number | null }
  | { kind: "error"; message: string }
  | { kind: "conflict"; message: string; existingVersion: number | null };

interface Props {
  productId: number;
  documentTypes: DocumentTypeOption[];
  languages: LanguageOption[];
}

export function DocumentDropzone({
  productId,
  documentTypes,
  languages,
}: Props) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [documentType, setDocumentType] = useState<ProductDocumentType>(
    documentTypes[0]?.value ?? "SpecSheet",
  );
  const [languageCode, setLanguageCode] = useState<string>("");
  const [pendingFile, setPendingFile] = useState<File | null>(null);

  function upload(file: File, replaceAsNewVersion: boolean) {
    // İstemci tarafı ön kontrol: sunucuya 10 MB göndermeden önce reddet.
    // Güvenlik sınırı DEĞİL — backend imza (magic bytes) kontrolü yapıyor.
    if (file.size > MAX_BYTES) {
      setPhase({
        kind: "error",
        message: "Dosya 10 MB sınırını aşıyor. Daha küçük bir PDF seçin.",
      });
      return;
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("DocumentType", documentType);
    if (languageCode) formData.append("LanguageCode", languageCode);
    formData.append("ReplaceAsNewVersion", String(replaceAsNewVersion));

    setPendingFile(file);
    setPhase({ kind: "uploading", percent: 0, fileName: file.name });

    const request = new XMLHttpRequest();
    request.open("POST", `/api/backend/api/products/${productId}/documents`);

    request.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      setPhase({
        kind: "uploading",
        percent: Math.round((event.loaded / event.total) * 100),
        fileName: file.name,
      });
    };

    request.onerror = () =>
      setPhase({
        kind: "error",
        message: "Bağlantı kurulamadı. Ağ bağlantınızı kontrol edip yeniden deneyin.",
      });

    request.onload = () => {
      const payload = parseJson(request.responseText);

      if (request.status === 201) {
        setPendingFile(null);
        setPhase({
          kind: "success",
          fileName: file.name,
          version: typeof payload?.version === "number" ? payload.version : null,
        });
        // Belge tablosu ve zorunlu belge listesi sunucuda üretiliyor;
        // listeyi elle güncellemek yerine sunucu bileşenleri tazelenir.
        router.refresh();
        return;
      }

      if (request.status === 409) {
        const detail = problemMessage(payload) ?? "Bu belge türü için zaten güncel bir dosya var.";
        setPhase({
          kind: "conflict",
          message: detail,
          existingVersion: parseExistingVersion(detail),
        });
        return;
      }

      // 400 ve diğerleri: BACKEND'İN KENDİ MESAJI gösterilir ("Dosya içeriği
      // PDF değil" gibi). Genel bir "bir hata oluştu" metni, kullanıcının
      // sorunu düzeltmesini imkânsız kılar.
      setPhase({
        kind: "error",
        message:
          problemMessage(payload) ??
          `Yükleme başarısız oldu (HTTP ${request.status}).`,
      });
    };

    request.send(formData);
  }

  function handleFiles(files: FileList | null) {
    const file = files?.[0];
    if (file) upload(file, false);
  }

  const isBusy = phase.kind === "uploading";

  return (
    <div className="space-y-4">
      {/* Yükleme üst verisi — etiketler input'un üstünde */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="upload-documentType"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted"
          >
            Belge türü
          </label>
          <select
            id="upload-documentType"
            value={documentType}
            disabled={isBusy}
            onChange={(event) =>
              setDocumentType(event.target.value as ProductDocumentType)
            }
            className="h-input w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:opacity-50"
          >
            {documentTypes.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="upload-languageCode"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted"
          >
            Dil (opsiyonel)
          </label>
          <select
            id="upload-languageCode"
            value={languageCode}
            disabled={isBusy}
            onChange={(event) => setLanguageCode(event.target.value)}
            className="h-input w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:opacity-50"
          >
            <option value="">Dil bağımsız belge</option>
            {languages.map((language) => (
              <option key={language.code} value={language.code}>
                {language.nativeName} ({language.code.toUpperCase()})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Sürükle-bırak alanı */}
      <div
        onDragOver={(event) => {
          event.preventDefault();
          if (!isBusy) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          if (!isBusy) handleFiles(event.dataTransfer.files);
        }}
        className={[
          "flex h-[160px] flex-col items-center justify-center rounded-lg px-6 text-center",
          "transition-colors duration-[120ms]",
          isDragging
            ? "border-2 border-solid border-sage-deep bg-surface-subtle"
            : "border-2 border-dashed border-border-light bg-card",
        ].join(" ")}
      >
        <svg
          aria-hidden
          viewBox="0 0 48 48"
          className="size-8 text-border-light"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path d="M14 8h13l7 7v25H14z" />
          <path d="M27 8v7h7M24 33V21m0 0-4 4m4-4 4 4" />
        </svg>

        <p className="mt-3 text-[14px] font-medium text-text-main">
          Spesifikasyon PDF&apos;ini buraya sürükleyin
        </p>

        <p className="mt-1 text-[12px] text-text-muted">
          veya{" "}
          <button
            type="button"
            disabled={isBusy}
            onClick={() => inputRef.current?.click()}
            className="rounded font-medium text-sage-deep underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:opacity-50"
          >
            dosya seçin
          </button>{" "}
          · PDF, en fazla 10 MB
        </p>

        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          onChange={(event) => {
            handleFiles(event.target.files);
            // Aynı dosya art arda seçilebilsin diye alan sıfırlanır.
            event.target.value = "";
          }}
        />
      </div>

      {/* Durum bildirimi — aria-live: yükleme sonucu ekran okuyucuya da ulaşır */}
      <div aria-live="polite">
        {phase.kind === "uploading" && (
          <div className="rounded border border-border-light bg-surface-subtle p-3">
            <p className="flex items-baseline justify-between gap-3 text-[12px] text-text-main">
              <span className="truncate">{phase.fileName}</span>
              <span className="shrink-0 tabular-nums text-text-muted">
                %{phase.percent}
              </span>
            </p>
            <div className="mt-2 h-1 w-full overflow-hidden rounded-[2px] bg-row-rule">
              <div
                className="h-full bg-sage-deep"
                style={{ width: `${phase.percent}%` }}
              />
            </div>
          </div>
        )}

        {phase.kind === "success" && (
          <p className="rounded border border-status-success-bg bg-status-success-bg px-3 py-2 text-[12px] text-status-success-fg">
            <span className="font-semibold">{phase.fileName}</span> yüklendi
            {phase.version !== null ? ` · sürüm v${phase.version}` : ""}. Belge
            tablosu güncellendi.
          </p>
        )}

        {phase.kind === "error" && (
          <p className="rounded border border-status-danger-bg bg-status-danger-bg px-3 py-2 text-[12px] text-status-danger-fg">
            {phase.message}
          </p>
        )}

        {phase.kind === "conflict" && (
          <div className="rounded border border-status-warning-bg bg-status-warning-bg p-3">
            <p className="text-[12px] text-status-warning-fg">{phase.message}</p>

            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (pendingFile) upload(pendingFile, true);
                }}
                className="h-8 rounded bg-sage-deep px-3 text-[12px] font-semibold text-white transition-colors duration-[120ms] hover:bg-sage-secondary focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2"
              >
                {phase.existingVersion !== null
                  ? `v${phase.existingVersion + 1} olarak değiştir`
                  : "Yeni sürüm olarak kaydet"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setPendingFile(null);
                  setPhase({ kind: "idle" });
                }}
                className="h-8 rounded px-3 text-[12px] text-text-muted transition-colors duration-[120ms] hover:text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2"
              >
                Vazgeç
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Yanıt ayrıştırma ─────────────────────────────────────────────────── */

interface ProblemPayload {
  title?: string;
  detail?: string;
  error?: string;
  version?: number;
  errors?: Record<string, string[]>;
}

function parseJson(text: string): ProblemPayload | null {
  try {
    return JSON.parse(text) as ProblemPayload;
  } catch {
    return null;
  }
}

/**
 * ProblemDetails'ten kullanıcıya gösterilecek metni çıkarır.
 * Doğrulama hataları (errors sözlüğü) önceliklidir: "Dosya içeriği PDF değil"
 * gibi eyleme dönük mesaj orada durur, title yalnızca genel başlıktır.
 */
function problemMessage(payload: ProblemPayload | null): string | null {
  if (!payload) return null;

  const fieldErrors = payload.errors
    ? Object.values(payload.errors).flat().filter(Boolean)
    : [];

  if (fieldErrors.length > 0) return fieldErrors.join(" ");

  return payload.detail ?? payload.error ?? payload.title ?? null;
}

/** Backend çakışma metninde "Mevcut sürüm: v3." geçiyor; sürüm numarası oradan okunur. */
function parseExistingVersion(detail: string): number | null {
  const match = detail.match(/v(\d+)/i);
  return match ? Number(match[1]) : null;
}
