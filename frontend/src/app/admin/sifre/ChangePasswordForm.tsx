"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { readProblem } from "@/components/admin/rfq/readProblem";

const inputClass =
  "h-input w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2";
const labelClass = "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted";

/**
 * Başarılı değişiklikten sonra arka uç TÜM oturumları kapatır (bu dahil);
 * çerezler temizlenip giriş ekranına dönülür — yeni şifreyle girilir.
 */
export function ChangePasswordForm({ forced }: { forced: boolean }) {
  const router = useRouter();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mismatch = repeat !== "" && next !== repeat;
  const tooShort = next !== "" && next.length < 10;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (mismatch || tooShort || next === "") return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/backend/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      if (!response.ok) {
        setError(await readProblem(response));
        return;
      }
      await fetch("/api/auth/logout", { method: "POST" });
      router.replace("/admin/login?changed=1");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Şifre değiştirilemedi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
      <div>
        <label htmlFor="pw-current" className={labelClass}>
          {forced ? "Geçici şifre" : "Mevcut şifre"}
        </label>
        <input id="pw-current" type="password" autoComplete="current-password" required
          value={current} onChange={(e) => setCurrent(e.target.value)} className={inputClass} />
      </div>
      <div>
        <label htmlFor="pw-new" className={labelClass}>Yeni şifre</label>
        <input id="pw-new" type="password" autoComplete="new-password" required minLength={10} maxLength={200}
          value={next} onChange={(e) => setNext(e.target.value)} className={inputClass}
          aria-invalid={tooShort || undefined} aria-describedby="pw-new-hint" />
        <p id="pw-new-hint" className={`mt-1 text-[11px] ${tooShort ? "text-status-danger-fg" : "text-text-muted"}`}>
          En az 10 karakter.
        </p>
      </div>
      <div>
        <label htmlFor="pw-repeat" className={labelClass}>Yeni şifre (tekrar)</label>
        <input id="pw-repeat" type="password" autoComplete="new-password" required
          value={repeat} onChange={(e) => setRepeat(e.target.value)} className={inputClass}
          aria-invalid={mismatch || undefined} />
        {mismatch && <p className="mt-1 text-[11px] text-status-danger-fg">Şifreler aynı değil.</p>}
      </div>

      <p role="alert" className="min-h-[1em] text-[12px] text-status-danger-fg">{error ?? ""}</p>

      <button type="submit" disabled={busy || current === "" || next === "" || mismatch || tooShort}
        className="h-input w-full rounded bg-sage-deep text-[13px] font-semibold text-card hover:opacity-90 disabled:opacity-50">
        {busy ? "Kaydediliyor…" : "Şifreyi değiştir"}
      </button>

      {!forced && (
        <p className="text-center text-[12px]">
          <Link href="/admin/dashboard" className="text-sage-deep underline underline-offset-2">Panele dön</Link>
        </p>
      )}
      <p className="text-center text-[11px] text-text-muted">
        Değişiklikten sonra tüm oturumlarınız kapanır; yeni şifrenizle yeniden girersiniz.
      </p>
    </form>
  );
}
