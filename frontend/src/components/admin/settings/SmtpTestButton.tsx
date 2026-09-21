"use client";

import { useState } from "react";
import { readProblem } from "../rfq/readProblem";

/**
 * SMTP bağlantı testi — kasa Site-Ayarlari §6: "kaydedip ummak yerine test et".
 * Alıcı her zaman giriş yapmış yöneticinin kendi adresidir (arka uç belirler).
 */
export function SmtpTestButton() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function run() {
    setBusy(true);
    setResult(null);
    try {
      const response = await fetch("/api/backend/api/system/smtp-test", { method: "POST" });
      if (!response.ok) {
        setResult({ ok: false, text: await readProblem(response) });
        return;
      }
      const data = (await response.json()) as { ok: boolean; to: string; error: string | null };
      setResult(data.ok
        ? { ok: true, text: `Gönderildi: ${data.to} — gelen kutunuzu kontrol edin.` }
        : { ok: false, text: data.error ?? "Gönderilemedi." });
    } catch (e) {
      setResult({ ok: false, text: e instanceof Error ? e.message : "Test başarısız." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-row-rule pt-4">
      <button type="button" onClick={run} disabled={busy}
        className="h-8 rounded border border-sage-deep px-3 text-[12px] font-semibold text-sage-deep hover:bg-surface-subtle disabled:opacity-50">
        {busy ? "Deneniyor…" : "Bağlantıyı test et"}
      </button>
      <span className="text-[12px] text-text-muted">Kendi adresinize bir test e-postası gönderir.</span>
      <p role={result && !result.ok ? "alert" : "status"}
        className={`basis-full text-[12px] ${result?.ok ? "text-status-success-fg" : "text-status-danger-fg"}`}>
        {result?.text ?? " "}
      </p>
    </div>
  );
}
