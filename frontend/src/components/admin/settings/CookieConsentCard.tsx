"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { CookieConsentSettings, UpdateCookieConsentBody } from "@/lib/api-types";
import { readProblem } from "../rfq/readProblem";

/**
 * Çerez bandı ayarı — kasa: Cerez-Bandi §6.
 *
 * Ayarlar ekranının GERİ KALANI salt okunurdur (bkz. sayfa başındaki not);
 * bu kart yazılabilir. Gerekçe: yazan uç VAR ve ayarın etkisi doğrudan
 * hukuki. "Panelden değiştirilemiyor" demek, rıza kapısını kapatmanın tek
 * yolunu koda gömmek olurdu.
 *
 * ── HANGİ SCRIPT'LER ENGELLENİYOR (§6) ───────────────────────────────────
 * Liste sunucudan gelir ve yalnızca GERÇEKTEN yapılandırılmış izleyiciyi
 * "etkin" gösterir. Kurulmamış bir izleyiciyi "engelleniyor" diye yazmak,
 * yöneticiye olmayan bir koruma varmış gibi gösterirdi.
 */
export function CookieConsentCard({ settings }: { settings: CookieConsentSettings }) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();

  const serverKey = `${settings.isEnabled}|${settings.retentionMonths}|${settings.policyPageId ?? ""}`;
  const [syncedKey, setSyncedKey] = useState(serverKey);
  const [form, setForm] = useState({
    isEnabled: settings.isEnabled,
    retentionMonths: String(settings.retentionMonths),
  });

  if (serverKey !== syncedKey) {
    setSyncedKey(serverKey);
    setForm({ isEnabled: settings.isEnabled, retentionMonths: String(settings.retentionMonths) });
  }

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const isDirty =
    form.isEnabled !== settings.isEnabled ||
    form.retentionMonths !== String(settings.retentionMonths);

  async function save() {
    setBusy(true);
    setMessage(null);

    const body: UpdateCookieConsentBody = {
      isEnabled: form.isEnabled,
      // Politika sayfası bu ekrandan seçilmiyor: seçilecek sayfa henüz yok
      // (HTML-Sayfalar modülü kurulmadı). Mevcut değer olduğu gibi geri gider
      // ki kaydetmek onu sessizce silmesin.
      policyPageId: settings.policyPageId,
      retentionMonths: Number.parseInt(form.retentionMonths, 10) || 12,
    };

    try {
      const response = await fetch("/api/backend/api/cookieconsent", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        setMessage({ tone: "error", text: await readProblem(response) });
        return;
      }

      setMessage({ tone: "ok", text: "Kaydedildi" });
      startRefresh(() => router.refresh());
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? `Kaydedilemedi: ${e.message}` : "Kaydedilemedi." });
    } finally {
      setBusy(false);
    }
  }

  const anyBusy = busy || isRefreshing;

  return (
    <section aria-labelledby="cookie-card-title" className="rounded border border-border-light bg-card">
      <header className="border-b border-border-light px-5 py-4">
        <h2 id="cookie-card-title" className="text-[15px] font-semibold text-text-main">
          Çerez rıza bandı
        </h2>
        <p className="mt-0.5 text-[12px] text-text-muted">
          Bant metinleri Çeviriler ekranından, <span className="font-mono">cookie.</span> ile
          başlayan anahtarlardan düzenlenir.
        </p>
      </header>

      <div className="space-y-5 p-5">
        <div>
          <label htmlFor="cookie-enabled" className="flex items-start gap-3 text-[13px] text-text-main">
            <input
              id="cookie-enabled"
              type="checkbox"
              checked={form.isEnabled}
              disabled={anyBusy}
              onChange={(e) => {
                setForm({ ...form, isEnabled: e.target.checked });
                setMessage(null);
              }}
              className="mt-0.5 size-4 accent-sage-deep"
            />
            <span>
              Bant açık
              <span className="mt-1 block text-[12px] text-text-muted">
                Kapatırsanız bant görünmez VE analitik de yüklenmez. Rıza sormadan
                izleme çalıştırmak bandı kapatmanın gerekçesi olamaz.
              </span>
            </span>
          </label>
        </div>

        <div>
          <label
            htmlFor="cookie-retention"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted"
          >
            Tercihin geçerlilik süresi
          </label>
          <span className="flex items-center gap-2">
            <input
              id="cookie-retention"
              type="number"
              min={1}
              max={24}
              inputMode="numeric"
              value={form.retentionMonths}
              disabled={anyBusy}
              onChange={(e) => {
                setForm({ ...form, retentionMonths: e.target.value });
                setMessage(null);
              }}
              className="h-input w-24 rounded border border-border-light bg-card px-3 text-right text-[13px] tabular-nums text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:bg-surface-subtle"
            />
            <span className="text-[13px] text-text-muted">ay</span>
          </span>
          <p className="mt-1 text-[11px] text-text-muted">
            Süre dolunca ziyaretçiye yeniden sorulur. Sonsuz saklama kabul edilmez; en fazla 24 ay.
          </p>
        </div>

        {/* ── Onaya bağlı izleyiciler (kasa §6) ── */}
        <div>
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
            Onaya bağlı izleyiciler
          </span>

          {settings.gatedTrackers.length === 0 ? (
            <p className="text-[12px] text-text-muted">Tanımlı izleyici yok.</p>
          ) : (
            <ul className="space-y-2">
              {settings.gatedTrackers.map((tracker) => (
                <li
                  key={tracker.name}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-border-light bg-surface-subtle px-3 py-2"
                >
                  <span className="min-w-0">
                    <span className="block text-[13px] text-text-main">{tracker.name}</span>
                    <span className="block text-[11px] text-text-muted">{tracker.purpose}</span>
                  </span>
                  <span
                    className="inline-flex h-[22px] shrink-0 items-center rounded-badge px-2 text-[11px] font-semibold"
                    style={
                      tracker.isConfigured
                        ? { color: "#3D5535", backgroundColor: "#E3EBDB" }
                        : { color: "#5A6250", backgroundColor: "#EEF0EA" }
                    }
                  >
                    {tracker.isConfigured ? "Kurulu · onaya bağlı" : "Kurulu değil"}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-2 text-[11px] leading-5 text-text-muted">
            &quot;Kurulu değil&quot; olan bir izleyici için ölçüm kimliği tanımlanmamıştır; onay
            verilse de yüklenecek bir şey yoktur.
          </p>
        </div>

        {/* ── Politika sayfası ── */}
        <div>
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
            Çerez politikası sayfası
          </span>
          {settings.policyPageName ? (
            <p className="text-[13px] text-text-main">
              {settings.policyPageName}
              <span className="ms-2 font-mono text-[11px] text-text-muted">/{settings.policyPageSlug}</span>
            </p>
          ) : (
            <p className="rounded border border-status-warning-fg/30 bg-status-warning-bg px-3 py-2 text-[12px] leading-5 text-status-warning-fg">
              Henüz bağlanmış bir politika sayfası yok, bu yüzden bantta bağlantı
              görünmüyor. Sayfa yönetimi modülü kurulduğunda buradan seçilecek;
              o zamana kadar bant bağlantısız yayında.
            </p>
          )}
        </div>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border-light px-5 py-3">
        <p
          role={message?.tone === "error" ? "alert" : "status"}
          className={`flex items-center gap-2 text-[12px] ${
            message?.tone === "error"
              ? "text-status-danger-fg"
              : message
                ? "text-status-success-fg"
                : isDirty
                  ? "text-status-warning-fg"
                  : "text-text-muted"
          }`}
        >
          <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current" />
          {message?.text ?? (isRefreshing ? "Yenileniyor…" : isDirty ? "Kaydedilmemiş değişiklik" : "Kayıtla aynı")}
        </p>

        <button
          type="button"
          onClick={save}
          disabled={anyBusy || !isDirty}
          className="h-9 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Kaydediliyor…" : "Kaydet"}
        </button>
      </footer>
    </section>
  );
}
