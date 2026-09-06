"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Medya yükleme alanı.
 *
 * ── GÖRÜNÜRLÜĞÜ İSTEMCİ SEÇMEZ ───────────────────────────────────────────
 * Gövdeye yalnızca `kind` (Image | Document) gider. Public/private kararını
 * backend verir: görsel public, belge private (MediaController.Upload). Buraya
 * bir "yayınla" anahtarı koymak, doğrulanmamış bir sertifikayı yayına almanın
 * en kolay yolu olurdu.
 *
 * ── SINIRLAR BURADA DA YAZILI, AMA KURAL BURADA DEĞİL ────────────────────
 * Aşağıdaki uzantı ve boyut değerleri UploadPolicy ile aynıdır ve yalnızca
 * kullanıcıyı erkenden uyarmak içindir. Gerçek doğrulama sunucuda yapılır ve
 * uzantıya değil dosya İMZASINA bakar; buradaki kontrol atlatılsa bile dosya
 * diske inmez.
 */

type Phase =
  | { state: "idle" }
  | { state: "uploading"; name: string }
  | { state: "done"; name: string }
  | { state: "error"; message: string };

const IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];
const DOCUMENT_EXTENSIONS = [".pdf"];

const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

export function MediaUploader() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [kind, setKind] = useState<"Image" | "Document">("Image");
  const [tags, setTags] = useState("");
  const [phase, setPhase] = useState<Phase>({ state: "idle" });

  const accept = kind === "Image" ? IMAGE_EXTENSIONS : DOCUMENT_EXTENSIONS;
  const maxBytes = kind === "Image" ? MAX_IMAGE_BYTES : MAX_DOCUMENT_BYTES;
  const isBusy = phase.state === "uploading";

  async function upload(file: File) {
    const extension = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();

    if (!accept.includes(extension)) {
      setPhase({
        state: "error",
        message: `Bu tür için izin verilen uzantılar: ${accept.join(", ")}. Seçilen dosya: ${extension || "uzantısız"}.`,
      });
      return;
    }

    if (file.size > maxBytes) {
      setPhase({
        state: "error",
        message: `Dosya ${formatBytes(file.size)} — sınır ${formatBytes(maxBytes)}.`,
      });
      return;
    }

    setPhase({ state: "uploading", name: file.name });

    const body = new FormData();
    body.append("file", file);
    body.append("kind", kind);

    /*
     * Etiketler VİRGÜLLE ayrılır ve her biri ayrı alan olarak gönderilir:
     * backend imzası List<string> tags, tek bir birleşik dize değil. Virgülü
     * tek alanda göndermek "hasat, ambalaj" adında TEK bir etiket üretirdi.
     */
    for (const tag of tags.split(",").map((t) => t.trim()).filter(Boolean)) {
      body.append("tags", tag);
    }

    try {
      const response = await fetch("/api/backend/api/media/upload", {
        method: "POST",
        body,
      });

      if (!response.ok) {
        setPhase({ state: "error", message: await readProblem(response) });
        return;
      }

      setPhase({ state: "done", name: file.name });
      setTags("");
      if (inputRef.current) inputRef.current.value = "";

      // Izgara sunucu bileşeni; yeni dosyanın görünmesi için yeniden çalışmalı.
      router.refresh();
    } catch (error) {
      setPhase({
        state: "error",
        message:
          error instanceof Error
            ? `Yüklenemedi: ${error.message}`
            : "Yüklenemedi.",
      });
    }
  }

  return (
    <section
      aria-label="Dosya yükle"
      className="rounded border border-border-light bg-card"
    >
      <header className="border-b border-border-light px-6 py-4">
        <h2 className="text-[15px] font-semibold text-text-main">Dosya yükle</h2>
        <p className="mt-0.5 text-[12px] text-text-muted">
          Görseller yayına açık, belgeler yetkiyle korunur. Bu kararı sunucu
          verir, burada seçilmez.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-4 p-6 md:grid-cols-[auto_minmax(0,1fr)]">
        <div>
          <span
            id="upload-kind-label"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted"
          >
            Tür
          </span>

          <div
            role="group"
            aria-labelledby="upload-kind-label"
            className="inline-flex overflow-hidden rounded border border-border-light"
          >
            {(["Image", "Document"] as const).map((option, index) => (
              <button
                key={option}
                type="button"
                aria-pressed={kind === option}
                disabled={isBusy}
                onClick={() => {
                  setKind(option);
                  setPhase({ state: "idle" });
                  if (inputRef.current) inputRef.current.value = "";
                }}
                className={[
                  "h-input px-4 text-[13px] font-semibold transition-colors disabled:opacity-50",
                  index > 0 ? "border-l border-border-light" : "",
                  kind === option
                    ? "bg-sage-deep text-card"
                    : "bg-card text-text-muted hover:bg-surface-subtle hover:text-text-main",
                ].join(" ")}
              >
                {option === "Image" ? "Görsel" : "Belge (PDF)"}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="upload-tags"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted"
          >
            Etiketler
          </label>
          <input
            id="upload-tags"
            type="text"
            value={tags}
            disabled={isBusy}
            onChange={(event) => setTags(event.target.value)}
            placeholder="hasat, ambalaj, taşköprü"
            className="h-input w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main transition-colors hover:border-sage-hover focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:opacity-60"
            aria-describedby="upload-tags-hint"
          />
          <p id="upload-tags-hint" className="mt-1.5 text-[11px] text-text-muted">
            Virgülle ayırın. Aramada dosya adının yanında etiketler de taranır.
          </p>
        </div>
      </div>

      <div className="border-t border-border-light px-6 py-4">
        <label
          htmlFor="upload-file"
          className={[
            "flex cursor-pointer flex-col items-center justify-center rounded border border-dashed border-border-light px-6 py-8 text-center transition-colors",
            isBusy ? "cursor-progress opacity-60" : "hover:border-sage-hover hover:bg-surface-subtle",
          ].join(" ")}
        >
          <UploadIcon />
          <span className="mt-3 text-[13px] font-medium text-text-main">
            {isBusy ? "Yükleniyor…" : "Dosya seçin"}
          </span>
          <span className="mt-1 text-[12px] text-text-muted">
            {accept.join(" · ")} · en fazla {formatBytes(maxBytes)}
          </span>

          <input
            ref={inputRef}
            id="upload-file"
            type="file"
            className="sr-only"
            accept={accept.join(",")}
            disabled={isBusy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void upload(file);
            }}
          />
        </label>

        <UploadStatus phase={phase} />
      </div>
    </section>
  );
}

/** Durum satırı: 6px nokta + KELİME. Renk tek taşıyıcı değildir. */
function UploadStatus({ phase }: { phase: Phase }) {
  if (phase.state === "idle") return null;

  const view =
    phase.state === "uploading"
      ? { color: "#4E6B43", text: `${phase.name} yükleniyor…` }
      : phase.state === "done"
        ? { color: "#3D5535", text: `${phase.name} yüklendi.` }
        : { color: "#7A3521", text: phase.message };

  return (
    <p
      role={phase.state === "error" ? "alert" : "status"}
      className="mt-3 flex items-start gap-2 text-[12px] leading-5"
      style={{ color: view.color }}
    >
      <span
        aria-hidden
        className="mt-1.5 size-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: view.color }}
      />
      {view.text}
    </p>
  );
}

function UploadIcon() {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden
      className="size-8 text-text-faint"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.25}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M16 21V7M10.5 12.5L16 7l5.5 5.5" />
      <path d="M5 20v3.5A1.5 1.5 0 0 0 6.5 25h19a1.5 1.5 0 0 0 1.5-1.5V20" />
    </svg>
  );
}

/**
 * ProblemDetails yanıtını okunur bir cümleye çevirir. Alan hataları önce gelir:
 * backend'in "yalnız PDF yüklenebilir" mesajı, genel başlıktan çok daha yararlı.
 */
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

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}
