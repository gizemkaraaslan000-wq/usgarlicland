"use client";

import { useState } from "react";

/**
 * Geçici şifre BİR KEZ gösterilir (kasa §5/§6 sapması: e-posta altyapısı yok,
 * sıfırlama bağlantısı gönderilemiyor; kullanıcı onaylı).
 *
 * Sayfa yenilenince kaybolur — veritabanında yalnızca özeti var, sunucudan
 * geri istenemez. Bu yüzden panel açıkça "şimdi kopyalayın" der. Kopyalama
 * panoya yazar; pano erişimi yoksa metin seçilebilir kalır.
 */
export function TemporaryPasswordPanel({
  password,
  email,
  title,
}: {
  password: string;
  email: string;
  title: string;
}) {
  const [copied, setCopied] = useState<"idle" | "ok" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(password);
      setCopied("ok");
    } catch {
      setCopied("failed");
    }
  }

  return (
    <div role="status" className="rounded border border-status-warning-fg/40 bg-status-warning-bg p-5">
      <p className="text-[14px] font-semibold text-status-warning-fg">{title}</p>
      <p className="mt-1 text-[12px] leading-5 text-status-warning-fg">
        Bu şifre yalnızca şimdi görünür; sayfadan ayrılınca bir daha gösterilemez.
        Kullanıcıya güvenli bir kanaldan iletin. İlk girişte değiştirmesi zorunludur.
      </p>

      <dl className="mt-4 grid gap-3 sm:grid-cols-[auto_1fr] sm:items-center">
        <dt className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">E-posta</dt>
        <dd className="font-mono text-[13px] text-text-main" dir="ltr">{email}</dd>
        <dt className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">Geçici şifre</dt>
        <dd className="flex flex-wrap items-center gap-2">
          <code
            className="select-all rounded border border-border-light bg-card px-3 py-1.5 font-mono text-[15px] tracking-[0.08em] text-text-main"
            dir="ltr"
          >
            {password}
          </code>
          <button
            type="button"
            onClick={copy}
            className="h-8 rounded border border-border-light bg-card px-3 text-[12px] font-medium text-text-main transition-colors duration-[120ms] hover:bg-surface-subtle"
          >
            {copied === "ok" ? "Kopyalandı" : copied === "failed" ? "Kopyalanamadı — elle seçin" : "Kopyala"}
          </button>
        </dd>
      </dl>
    </div>
  );
}
