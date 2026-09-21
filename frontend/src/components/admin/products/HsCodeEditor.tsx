"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { readProblem } from "../rfq/readProblem";
import type { ProductHsCode } from "./LogisticsSection";

/**
 * Gümrük tarife kodları (GTİP / HS) — arka uç (CRUD + doğrulama) vardı, panel
 * ekranı yoktu; sekme yalnızca ilk kodu salt okunur gösteriyordu.
 *
 * ── DOĞRULAMA AYRI BİR KARAR ─────────────────────────────────────────────
 * Yeni kod HER ZAMAN doğrulanmamış doğar ve sitede GÖRÜNMEZ. "Doğrula"
 * gümrük müşaviri teyidinden sonra basılır — yanlış GTİP kodu varış
 * ülkesinde sevkiyatı takar. Arka uçta da ayrı uç (PATCH /verify).
 */

const SYSTEMS = [
  { value: "Gtip12", label: "GTİP (12 hane)" },
  { value: "Hs6", label: "HS-6" },
  { value: "Hs8", label: "HS-8" },
  { value: "Cn8", label: "CN-8 (AB)" },
  { value: "Taric10", label: "TARIC-10 (AB)" },
] as const;

const inputClass =
  "h-input w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:bg-surface-subtle";
const labelClass =
  "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted";

export function HsCodeEditor({
  productId,
  hsCodes,
  canWrite,
}: {
  productId: number;
  hsCodes: ProductHsCode[];
  canWrite: boolean;
}) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [code, setCode] = useState("");
  const [system, setSystem] = useState<string>("Gtip12");
  const [note, setNote] = useState("");

  const disabled = busy || isRefreshing || !canWrite;

  async function call(url: string, init: RequestInit, okText: string): Promise<boolean> {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(url, init);
      if (!response.ok) {
        setMessage({ tone: "error", text: await readProblem(response) });
        return false;
      }
      setMessage({ tone: "ok", text: okText });
      startRefresh(() => router.refresh());
      return true;
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "İşlem başarısız." });
      return false;
    } finally {
      setBusy(false);
    }
  }

  const base = `/api/backend/api/products/${productId}/hs-codes`;

  async function add() {
    const ok = await call(base, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: code.trim(),
        codeSystem: system,
        countryId: null,
        regionCode: null,
        dutyRatePercent: null,
        note: note.trim() || null,
      }),
    }, "Eklendi — doğrulanana kadar sitede görünmez.");
    if (ok) { setCode(""); setNote(""); }
  }

  return (
    <section className="border-t border-row-rule pt-5">
      <h3 className="text-[13px] font-semibold text-text-main">Gümrük tarife kodları (GTİP / HS)</h3>
      <p className="mt-0.5 text-[12px] text-text-muted">
        Sitede yalnızca <span className="font-medium text-text-main">doğrulanmış</span> kodlar
        görünür. Doğrulamayı gümrük müşavirinin teyidinden sonra yapın.
      </p>

      {hsCodes.length === 0 ? (
        <p className="mt-3 rounded border border-dashed border-border-light px-4 py-4 text-[12px] text-text-muted">
          Tanımlı kod yok.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-row-rule rounded border border-border-light bg-card">
          {hsCodes.map((h) => (
            <li key={h.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
              <span className="font-mono text-[13px] text-text-main">{h.code}</span>
              <span className="text-[11px] text-text-muted">
                {SYSTEMS.find((s) => s.value === h.codeSystem)?.label ?? h.codeSystem}
                {h.countryIsoAlpha2 && ` · ${h.countryIsoAlpha2}`}
              </span>
              {h.isVerified ? (
                <span className="rounded-badge bg-status-success-bg px-1.5 py-0.5 text-[10px] font-semibold text-status-success-fg">
                  doğrulandı · sitede
                </span>
              ) : (
                <span className="rounded-badge bg-status-warning-bg px-1.5 py-0.5 text-[10px] font-semibold text-status-warning-fg">
                  doğrulanmadı · sitede yok
                </span>
              )}
              {h.note && <span className="min-w-0 flex-1 truncate text-[11px] text-text-muted">{h.note}</span>}
              <span className="ml-auto flex gap-1">
                {canWrite && (
                  <>
                    <button type="button" disabled={disabled}
                      onClick={() => call(`${base}/${h.id}/verify`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ isVerified: !h.isVerified, note: null }),
                      }, h.isVerified ? "Doğrulama kaldırıldı — sitede görünmüyor." : "Doğrulandı — sitede görünür.")}
                      className="h-7 rounded border border-border-light px-2 text-[11px] text-text-main hover:bg-surface-subtle disabled:opacity-50">
                      {h.isVerified ? "Doğrulamayı kaldır" : "Doğrula"}
                    </button>
                    <button type="button" disabled={disabled}
                      onClick={() => window.confirm(`${h.code} silinecek.`) && call(`${base}/${h.id}`, { method: "DELETE" }, "Silindi.")}
                      className="h-7 rounded border border-status-danger-fg/40 px-2 text-[11px] text-status-danger-fg hover:bg-status-danger-bg disabled:opacity-50">
                      Sil
                    </button>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}

      {canWrite && (
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-[1fr_180px_1fr_auto] md:items-end">
          <div>
            <label htmlFor="hs-code" className={labelClass}>Kod</label>
            <input id="hs-code" value={code} maxLength={20} disabled={disabled} placeholder="0703.20.00.00.00"
              onChange={(e) => setCode(e.target.value)} className={`${inputClass} font-mono`} />
          </div>
          <div>
            <label htmlFor="hs-system" className={labelClass}>Sistem</label>
            <select id="hs-system" value={system} disabled={disabled}
              onChange={(e) => setSystem(e.target.value)} className={inputClass}>
              {SYSTEMS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="hs-note" className={labelClass}>Not (isteğe bağlı)</label>
            <input id="hs-note" value={note} maxLength={2000} disabled={disabled}
              onChange={(e) => setNote(e.target.value)} className={inputClass} />
          </div>
          <button type="button" disabled={disabled || code.trim() === ""} onClick={add}
            className="h-input rounded border border-sage-deep px-4 text-[13px] font-semibold text-sage-deep hover:bg-surface-subtle disabled:opacity-50">
            Kod ekle
          </button>
        </div>
      )}

      <p role={message?.tone === "error" ? "alert" : "status"}
        className={`mt-2 text-[12px] ${message?.tone === "error" ? "text-status-danger-fg" : "text-status-success-fg"}`}>
        {message?.text ?? " "}
      </p>
    </section>
  );
}
