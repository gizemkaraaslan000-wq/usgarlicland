"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type {
  CertificateDeleteResult,
  CertificateItem,
  UpsertCertificateBody,
} from "@/lib/api-types";
import { assetUrl } from "@/lib/public-api";
import { MediaPicker } from "../library/MediaPicker";
import { readProblem } from "../rfq/readProblem";

/**
 * Belgeler — kasa: Belgeler §6.
 *
 * ── BÜYÜK ÖNİZLEME ───────────────────────────────────────────────────────
 * Kasa §6: "Liste ekranında önizleme yeterince büyük olmalı; küçük küçük
 * resimde hangi belge olduğu anlaşılmaz." Satır listesi yerine dikey (A4)
 * kartlardan oluşan bir ızgara.
 *
 * ── "SİTEDE GÖRÜNÜYOR MU" SORUSU ─────────────────────────────────────────
 * Cevap backend'den gelir (`isPublished`, public uçla aynı ifade). Burada
 * yalnızca NEDEN görünmediği sayılıyor — operatör neyi tamamlaması
 * gerektiğini kartın üstünde görsün.
 *
 * ── SÜRÜKLE-BIRAK YERİNE DÜĞME ───────────────────────────────────────────
 * Menüler, videolar, kategoriler ve ekiple aynı gerekçe. Eksik §12 raporunda.
 */
export function CertificateEditor({ certificates }: { certificates: CertificateItem[] }) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [editing, setEditing] = useState<CertificateItem | null>(null);
  const [adding, setAdding] = useState(false);

  const anyBusy = busy || isRefreshing;

  async function call(url: string, init: RequestInit): Promise<Response | null> {
    setBusy(true);
    setMessage(null);

    try {
      const response = await fetch(url, init);

      if (!response.ok) {
        setMessage({ tone: "error", text: await readProblem(response) });
        return null;
      }

      return response;
    } catch (e) {
      setMessage({
        tone: "error",
        text: e instanceof Error ? `İşlem başarısız: ${e.message}` : "İşlem başarısız.",
      });
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function move(id: number, direction: "up" | "down") {
    const ok = await call(`/api/backend/api/certificates/${id}/move?direction=${direction}`, {
      method: "POST",
    });
    if (ok) startRefresh(() => router.refresh());
  }

  async function remove(certificate: CertificateItem) {
    const confirmed = window.confirm(
      `"${certificate.name}" silinecek.\n\n`
        + "Tarama görseli ve PDF başka bir yerde kullanılmıyorsa medya kitaplığından da silinir.",
    );
    if (!confirmed) return;

    const response = await call(`/api/backend/api/certificates/${certificate.id}`, {
      method: "DELETE",
    });
    if (!response) return;

    // Dosyalara ne olduğunu UCUN KENDİSİ söylüyor; burada tahmin edilmiyor.
    const result = (await response.json()) as CertificateDeleteResult;
    const kept: string[] = [];
    if (certificate.scanMediaAssetId && !result.scanDeleted) kept.push("tarama görseli");
    if (certificate.documentMediaAssetId && !result.documentDeleted) kept.push("PDF");

    setEditing(null);
    setMessage({
      tone: "ok",
      text:
        kept.length === 0
          ? "Silindi."
          : `Silindi. ${kept.join(" ve ")} medya kitaplığında KALDI — başka bir kayıtta kullanılıyor.`,
    });
    startRefresh(() => router.refresh());
  }

  async function save(body: UpsertCertificateBody, id: number | null) {
    const ok = await call(id ? `/api/backend/api/certificates/${id}` : "/api/backend/api/certificates", {
      method: id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!ok) return;

    setEditing(null);
    setAdding(false);
    setMessage({ tone: "ok", text: "Kaydedildi" });
    startRefresh(() => router.refresh());
  }

  const publishedCount = certificates.filter((c) => c.isPublished).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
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
          {message?.text
            ?? (isRefreshing
              ? "Yenileniyor…"
              : `${certificates.length} kayıt · ${publishedCount} tanesi sitede görünüyor`)}
        </p>

        <button
          type="button"
          disabled={anyBusy}
          onClick={() => {
            setEditing(null);
            setAdding(true);
          }}
          className="h-9 shrink-0 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50"
        >
          Yeni belge
        </button>
      </div>

      {(editing || adding) && (
        <CertificateForm
          key={editing?.id ?? "new"}
          certificate={editing}
          busy={anyBusy}
          onCancel={() => {
            setEditing(null);
            setAdding(false);
          }}
          onSave={save}
        />
      )}

      {certificates.length === 0 ? (
        <p className="rounded border border-border-light bg-card px-6 py-12 text-center text-[13px] text-text-muted">
          Henüz belge yok.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {certificates.map((certificate, index) => (
            <li
              key={certificate.id}
              className="flex flex-col rounded border border-border-light bg-card p-3"
            >
              {certificate.scanPreviewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={assetUrl(certificate.scanPreviewUrl)}
                  alt={certificate.name}
                  loading="lazy"
                  className="aspect-[1/1.414] w-full rounded bg-surface-subtle object-contain"
                />
              ) : (
                <span className="flex aspect-[1/1.414] w-full items-center justify-center rounded border border-dashed border-border-light bg-surface-subtle px-4 text-center text-[12px] text-text-muted">
                  Tarama yüklenmedi
                </span>
              )}

              <p className="mt-3 text-[14px] font-semibold text-text-main">{certificate.name}</p>
              {certificate.standard && (
                <p className="mt-0.5 text-[12px] text-text-muted">{certificate.standard}</p>
              )}

              <div className="mt-2 flex flex-wrap gap-1.5">
                {certificate.isPublished ? (
                  <Badge tone="success">sitede görünüyor</Badge>
                ) : (
                  hiddenReasons(certificate).map((reason) => (
                    <Badge key={reason} tone="warning">
                      {reason}
                    </Badge>
                  ))
                )}

                {/* Kasa §3: süresi dolan belge yayından KALKMAZ, panel uyarır. */}
                {certificate.isExpired && <Badge tone="danger">süresi dolmuş</Badge>}

                {/* Kasa §4.4: reddedilmez, uyarılır. */}
                {certificate.isLowResolution && (
                  <Badge tone="warning">
                    düşük çözünürlük · {certificate.scanWidth}×{certificate.scanHeight}
                  </Badge>
                )}

                {certificate.documentFileName && <Badge tone="muted">PDF var</Badge>}
              </div>

              <div className="mt-auto flex items-center gap-1 pt-3">
                <IconButton
                  label="Önce göster"
                  disabled={anyBusy || index === 0}
                  onClick={() => move(certificate.id, "up")}
                >
                  ←
                </IconButton>
                <IconButton
                  label="Sonra göster"
                  disabled={anyBusy || index === certificates.length - 1}
                  onClick={() => move(certificate.id, "down")}
                >
                  →
                </IconButton>

                <span className="flex-1" />

                <button
                  type="button"
                  disabled={anyBusy}
                  onClick={() => {
                    setAdding(false);
                    setEditing(certificate);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="h-8 rounded border border-border-light px-2.5 text-[12px] text-text-main hover:bg-surface-subtle disabled:opacity-50"
                >
                  Düzenle
                </button>
                <button
                  type="button"
                  disabled={anyBusy}
                  onClick={() => remove(certificate)}
                  className="h-8 rounded border border-status-danger-fg/40 px-2.5 text-[12px] text-status-danger-fg hover:bg-status-danger-bg disabled:opacity-50"
                >
                  Sil
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Sitede neden görünmediği — backend'in yayın kuralının parçaları. */
function hiddenReasons(c: CertificateItem): string[] {
  const reasons: string[] = [];
  if (!c.isActive) reasons.push("pasif");
  if (!c.isVerified) reasons.push("müşteri beyanı yok");
  if (c.scanMediaAssetId === null) reasons.push("tarama yok");
  return reasons.length > 0 ? reasons : ["sitede görünmüyor"];
}

function Badge({
  tone,
  children,
}: {
  tone: "muted" | "warning" | "danger" | "success";
  children: React.ReactNode;
}) {
  const tones = {
    muted: "bg-surface-subtle text-text-muted",
    warning: "bg-status-warning-bg text-status-warning-fg",
    danger: "bg-status-danger-bg text-status-danger-fg",
    success: "bg-status-success-bg text-status-success-fg",
  };

  return (
    <span className={`rounded-badge px-1.5 py-0.5 text-[10px] font-semibold ${tones[tone]}`}>
      {children}
    </span>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="h-8 w-8 rounded border border-border-light text-[13px] text-text-main hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40"
    >
      <span aria-hidden>{children}</span>
    </button>
  );
}

/* ── Form ──────────────────────────────────────────────────────────────── */

const inputClass =
  "h-input w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:bg-surface-subtle";
const labelClass =
  "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted";

function CertificateForm({
  certificate,
  busy,
  onCancel,
  onSave,
}: {
  certificate: CertificateItem | null;
  busy: boolean;
  onCancel: () => void;
  onSave: (body: UpsertCertificateBody, id: number | null) => void;
}) {
  const [name, setName] = useState(certificate?.name ?? "");
  const [standard, setStandard] = useState(certificate?.standard ?? "");
  const [number, setNumber] = useState(certificate?.certificateNumber ?? "");
  const [issuer, setIssuer] = useState(certificate?.issuingBody ?? "");
  const [validFrom, setValidFrom] = useState(certificate?.validFrom ?? "");
  const [validUntil, setValidUntil] = useState(certificate?.validUntil ?? "");
  const [scanId, setScanId] = useState<number | null>(certificate?.scanMediaAssetId ?? null);
  const [documentId, setDocumentId] = useState<number | null>(certificate?.documentMediaAssetId ?? null);
  const [isVerified, setIsVerified] = useState(certificate?.isVerified ?? false);
  const [isActive, setIsActive] = useState(certificate?.isActive ?? true);
  const [sourceNote, setSourceNote] = useState(certificate?.sourceNote ?? "");

  const datesInvalid = validFrom !== "" && validUntil !== "" && validUntil < validFrom;
  const canSave = name.trim().length > 0 && !datesInvalid;

  return (
    <section className="rounded border border-sage-deep/40 bg-card p-5">
      <h3 className="text-[14px] font-semibold text-text-main">
        {certificate ? "Belgeyi düzenle" : "Yeni belge"}
      </h3>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field id="cert-name" label="Belge adı" hint="Sitede başlık ve görselin alt metni olarak kullanılır.">
          <input
            id="cert-name"
            type="text"
            maxLength={120}
            value={name}
            disabled={busy}
            placeholder="GlobalG.A.P."
            onChange={(e) => setName(e.target.value)}
            className={inputClass}
          />
        </Field>

        <Field id="cert-standard" label="Standart (isteğe bağlı)">
          <input
            id="cert-standard"
            type="text"
            maxLength={120}
            value={standard}
            disabled={busy}
            placeholder="ISO 22000:2018"
            onChange={(e) => setStandard(e.target.value)}
            className={inputClass}
          />
        </Field>

        <Field id="cert-number" label="Belge numarası (isteğe bağlı)" hint="Aynı numara iki kayıtta kullanılamaz.">
          <input
            id="cert-number"
            type="text"
            maxLength={60}
            value={number}
            disabled={busy}
            onChange={(e) => setNumber(e.target.value)}
            className={`${inputClass} font-mono`}
          />
        </Field>

        <Field id="cert-issuer" label="Veren kurum (isteğe bağlı)">
          <input
            id="cert-issuer"
            type="text"
            maxLength={200}
            value={issuer}
            disabled={busy}
            onChange={(e) => setIssuer(e.target.value)}
            className={inputClass}
          />
        </Field>

        <Field id="cert-from" label="Geçerlilik başlangıcı">
          <input
            id="cert-from"
            type="date"
            value={validFrom}
            disabled={busy}
            onChange={(e) => setValidFrom(e.target.value)}
            className={inputClass}
          />
        </Field>

        <Field
          id="cert-until"
          label="Geçerlilik bitişi"
          hint={
            datesInvalid
              ? "Bitiş tarihi başlangıçtan önce olamaz."
              : "Tarih geçince belge sitede KALIR; panel \"süresi dolmuş\" diye uyarır. Yenisini yükleyince eskisini yayından kaldırın."
          }
          error={datesInvalid}
        >
          <input
            id="cert-until"
            type="date"
            value={validUntil}
            disabled={busy}
            onChange={(e) => setValidUntil(e.target.value)}
            className={inputClass}
          />
        </Field>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <MediaPicker
            kind="Image"
            label="Tarama görseli"
            value={scanId}
            disabled={busy}
            onChange={setScanId}
          />
          <p className="mt-1 text-[11px] leading-5 text-text-muted">
            Belgenin sitede görünmesi için ŞART. JPG veya PNG; kısa kenarı en az{" "}
            <span className="font-medium text-text-main">1200 piksel</span> olmalı, yoksa
            büyütmede küçük yazılar okunmaz (kayıt reddedilmez, uyarı çıkar).
          </p>
          {certificate?.isLowResolution && (
            <p className="mt-1 text-[11px] font-medium text-status-warning-fg">
              Mevcut tarama {certificate.scanWidth}×{certificate.scanHeight} piksel — okunabilirlik için
              daha yüksek çözünürlüklü bir kopya yükleyin.
            </p>
          )}
        </div>

        <div>
          <MediaPicker
            kind="Pdf"
            label="PDF (isteğe bağlı)"
            value={documentId}
            disabled={busy}
            onChange={setDocumentId}
          />
          <p className="mt-1 text-[11px] leading-5 text-text-muted">
            Varsa ziyaretçi büyütme penceresinden indirebilir. PDF yalnızca belge sitede
            görünüyorken indirilebilir.
          </p>
        </div>
      </div>

      {/* Kasa §5 içerik notu. */}
      <p className="mt-4 rounded border border-status-warning-fg/30 bg-status-warning-bg px-3 py-2 text-[11px] leading-5 text-status-warning-fg">
        Yüklemeden önce taramaya bakın: belgelerde çoğu zaman kişi adı, imza veya adres
        bulunur. Yayınlanması gerekmeyen kişisel veri varsa önce karartın.
      </p>

      <div className="mt-5 space-y-3">
        <label className="flex items-start gap-2.5 text-[13px] text-text-main">
          <input
            type="checkbox"
            checked={isVerified}
            disabled={busy}
            onChange={(e) => setIsVerified(e.target.checked)}
            className="mt-0.5 size-4 accent-sage-deep"
          />
          <span>
            Müşteri bu belgeyi yazılı olarak beyan etti
            <span className="mt-0.5 block text-[11px] text-text-muted">
              İşaretlenmeden belge sitede görünmez. Belge numaraları alıcı tarafından
              doğrulanabilir; teyitsiz bir kayıt güven değil şüphe üretir.
            </span>
          </span>
        </label>

        <label className="flex items-start gap-2.5 text-[13px] text-text-main">
          <input
            type="checkbox"
            checked={isActive}
            disabled={busy}
            onChange={(e) => setIsActive(e.target.checked)}
            className="mt-0.5 size-4 accent-sage-deep"
          />
          <span>
            Yayında
            <span className="mt-0.5 block text-[11px] text-text-muted">
              Kapatırsanız kayıt panelde kalır, sitede görünmez.
            </span>
          </span>
        </label>
      </div>

      <div className="mt-5">
        <label htmlFor="cert-source" className={labelClass}>
          Kaynak notu (yalnızca panel)
        </label>
        <textarea
          id="cert-source"
          rows={2}
          maxLength={500}
          value={sourceNote}
          disabled={busy}
          placeholder="Bilgi kimden, ne zaman geldi?"
          onChange={(e) => setSourceNote(e.target.value)}
          className="w-full rounded border border-border-light bg-card px-3 py-2 text-[13px] leading-6 text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:bg-surface-subtle"
        />
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="h-9 rounded border border-border-light px-3 text-[13px] font-medium text-text-main hover:bg-surface-subtle disabled:opacity-50"
        >
          Vazgeç
        </button>
        <button
          type="button"
          disabled={busy || !canSave}
          onClick={() =>
            onSave(
              {
                name: name.trim(),
                standard: standard.trim() || null,
                certificateNumber: number.trim() || null,
                issuingBody: issuer.trim() || null,
                validFrom: validFrom || null,
                validUntil: validUntil || null,
                scanMediaAssetId: scanId,
                documentMediaAssetId: documentId,
                isVerified,
                isActive,
                sourceNote: sourceNote.trim() || null,
              },
              certificate?.id ?? null,
            )
          }
          className="h-9 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50"
        >
          Kaydet
        </button>
      </div>
    </section>
  );
}

function Field({
  id,
  label,
  hint,
  error = false,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {children}
      {hint && (
        <p className={`mt-1 text-[11px] leading-5 ${error ? "text-status-danger-fg" : "text-text-muted"}`}>
          {hint}
        </p>
      )}
    </div>
  );
}
