"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { MaintenanceSettings, UpdateMaintenanceBody } from "@/lib/api-types";
import { readProblem } from "../rfq/readProblem";

/**
 * Bakım modu kartı — kasa: Bakim-Modu §6.
 *
 * ── EKRANIN GERİ KALANI SALT OKUNUR, BU KART DEĞİL ───────────────────────
 * Çerez bandı kartıyla aynı gerekçe: yazan uç VAR ve anahtarın etkisi
 * doğrudan. Bakım modunu koda gömmek, siteyi kapatmak için dağıtım yapmayı
 * şart koşardı — acil bir durumda işe yaramayan bir çözüm.
 *
 * ── PANELDE YALAN YOK ────────────────────────────────────────────────────
 * Bu modülden ÖNCE SystemSettings.MaintenanceMode diye bir sütun vardı ve bu
 * ekranda gösteriliyordu; ama hiçbir yer onu uygulamıyordu. Panel "Açık"
 * derken site yayındaydı. O sütun kaldırıldı. Buradaki anahtar gerçekten
 * kapatır: Next vekili public sayfaları, MaintenanceGateMiddleware public
 * API'yi 503'e düşürür.
 *
 * ── METİNLER ÇEVİRİ ONAYINDAN GEÇMEZ ─────────────────────────────────────
 * Bilinçli. Site metinleri Çeviriler ekranındaki onay kapısından geçer; bakım
 * metni geçmez, çünkü bakım ACİL bir yüzeydir. Çevirmen onayı beklerken site
 * başlıksız kapanamaz.
 */
export function MaintenanceCard({ settings }: { settings: MaintenanceSettings }) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();

  const serverKey = [
    settings.isEnabled,
    settings.estimatedEndUtc ?? "",
    settings.contactLine ?? "",
    settings.showBrand,
    settings.messages.map((m) => `${m.languageId}:${m.title}:${m.body ?? ""}`).join("|"),
  ].join("~");

  const [syncedKey, setSyncedKey] = useState(serverKey);
  const [form, setForm] = useState(() => buildForm(settings));

  // Sunucudan yeni değer geldiyse formu onunla eşitle. Effect DEĞİL: render
  // sırasında setState React'in desteklediği yol ve fazladan bir çizim turu
  // yaratmaz (effect ile yazsaydık kullanıcı bir an eski değeri görürdü).
  if (serverKey !== syncedKey) {
    setSyncedKey(serverKey);
    setForm(buildForm(settings));
  }

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const isDirty = serverKey !== formKey(form);
  const filledCount = form.messages.filter((m) => m.title.trim().length > 0).length;

  // Kasa §4.3: metinsiz bir bakım sayfası boş ekrandır. Düğme, açma yönünde
  // metin yokken pasif — hatayı kaydettikten SONRA göstermek geç kalmaktır.
  const blocked = form.isEnabled && filledCount === 0;

  async function save() {
    setBusy(true);
    setMessage(null);

    const body: UpdateMaintenanceBody = {
      isEnabled: form.isEnabled,
      estimatedEndUtc: toUtcIso(form.estimatedEndLocal),
      contactLine: form.contactLine.trim() || null,
      showBrand: form.showBrand,
      messages: form.messages.map((m) => ({
        languageId: m.languageId,
        title: m.title,
        body: m.body.trim() || null,
      })),
    };

    try {
      const response = await fetch("/api/backend/api/maintenance", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        setMessage({ tone: "error", text: await readProblem(response) });
        return;
      }

      setMessage({
        tone: "ok",
        text: form.isEnabled ? "Kaydedildi — site ziyaretçiye kapandı." : "Kaydedildi — site yayında.",
      });
      startRefresh(() => router.refresh());
    } catch (e) {
      setMessage({
        tone: "error",
        text: e instanceof Error ? `Kaydedilemedi: ${e.message}` : "Kaydedilemedi.",
      });
    } finally {
      setBusy(false);
    }
  }

  const anyBusy = busy || isRefreshing;
  const inputClass =
    "h-input w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:bg-surface-subtle";

  return (
    // id: panel şeridindeki "Ayarlar'dan kapat" bağlantısının hedefi.
    <section id="bakim" aria-labelledby="maintenance-card-title" className="scroll-mt-6 rounded border border-border-light bg-card">
      <header className="border-b border-border-light px-5 py-4">
        <h2 id="maintenance-card-title" className="text-[15px] font-semibold text-text-main">
          Bakım modu
        </h2>
        <p className="mt-0.5 text-[12px] text-text-muted">
          Açıkken public site ve public API <span className="font-mono">503</span> döner.
          Panel etkilenmez; oturumu açık yönetici siteyi görmeye devam eder.
        </p>
      </header>

      <div className="space-y-5 p-5">
        {settings.isEnabled && (
          <p
            role="status"
            className="rounded border border-status-warning-fg/40 bg-status-warning-bg px-3 py-2 text-[12px] leading-5 text-status-warning-fg"
          >
            <span className="font-semibold">Site şu an ziyaretçiye kapalı.</span> Siz oturumunuz
            olduğu için siteyi normal görüyorsunuz — bu, sitenin açık olduğu anlamına gelmez.
          </p>
        )}

        <label htmlFor="maintenance-enabled" className="flex items-start gap-3 text-[13px] text-text-main">
          <input
            id="maintenance-enabled"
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
            Bakım modu açık
            <span className="mt-1 block text-[12px] text-text-muted">
              Ziyaretçi istediği adreste kalır ve bakım sayfasını görür; yönlendirme
              yapılmaz. Bu bilinçli: yönlendirme arama motoruna &quot;sayfa taşındı&quot;
              der ve uzun bir bakımda sayfalar indeksten düşebilir.
            </span>
          </span>
        </label>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label
              htmlFor="maintenance-end"
              className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted"
            >
              Tahmini bitiş
            </label>
            <input
              id="maintenance-end"
              type="datetime-local"
              value={form.estimatedEndLocal}
              disabled={anyBusy}
              onChange={(e) => {
                setForm({ ...form, estimatedEndLocal: e.target.value });
                setMessage(null);
              }}
              className={inputClass}
            />
            <p className="mt-1 text-[11px] leading-5 text-text-muted">
              Kendi bilgisayarınızın saatiyle girilir, UTC olarak saklanır. Boş
              bırakılabilir. Saat geçtiğinde sayfada GÖSTERİLMEZ — &quot;14:00&apos;te
              döneceğiz&quot; yazan bir sayfayı 16:00&apos;da görmek güveni bozar.
            </p>
          </div>

          <div>
            <label
              htmlFor="maintenance-contact"
              className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted"
            >
              İletişim satırı
            </label>
            <input
              id="maintenance-contact"
              type="text"
              maxLength={200}
              value={form.contactLine}
              disabled={anyBusy}
              placeholder="Acil durumlar için: info@usgarlicland.com"
              onChange={(e) => {
                setForm({ ...form, contactLine: e.target.value });
                setMessage(null);
              }}
              className={inputClass}
            />
            <p className="mt-1 text-[11px] leading-5 text-text-muted">
              Bakım sırasında ulaşılabilecek bir yol. Beklemedeki bir ihracat
              görüşmesi bakım yüzünden kopmasın diye.
            </p>
          </div>
        </div>

        <label htmlFor="maintenance-brand" className="flex items-start gap-3 text-[13px] text-text-main">
          <input
            id="maintenance-brand"
            type="checkbox"
            checked={form.showBrand}
            disabled={anyBusy}
            onChange={(e) => {
              setForm({ ...form, showBrand: e.target.checked });
              setMessage(null);
            }}
            className="mt-0.5 size-4 accent-sage-deep"
          />
          <span>
            Bakım sayfasında firma adı görünsün
            <span className="mt-1 block text-[12px] text-text-muted">
              Kapatırsanız sayfa isimsiz açılır.
            </span>
          </span>
        </label>

        {/* ── Dil başına metin ── */}
        <div>
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
            Bakım metni
          </span>

          {form.messages.length === 0 ? (
            <p className="rounded border border-border-light bg-surface-subtle px-3 py-6 text-center text-[13px] text-text-muted">
              Aktif dil bulunamadı.
            </p>
          ) : (
            <div className="space-y-3">
              {form.messages.map((row, index) => (
                <div key={row.languageId} className="rounded border border-border-light bg-surface-subtle p-3">
                  <p className="mb-2 flex items-center gap-2">
                    <span className="font-mono text-[12px] font-semibold text-text-main">
                      {row.languageCode.toUpperCase()}
                    </span>
                    <span className="text-[12px] text-text-muted">{row.languageName}</span>
                    {row.title.trim().length === 0 && (
                      <span className="rounded-badge bg-card px-1.5 py-0.5 text-[10px] font-semibold text-text-muted">
                        Metin yok
                      </span>
                    )}
                  </p>

                  <input
                    type="text"
                    maxLength={200}
                    aria-label={`${row.languageName} başlık`}
                    placeholder="Başlık"
                    value={row.title}
                    disabled={anyBusy}
                    onChange={(e) => {
                      setForm({ ...form, messages: replaceAt(form.messages, index, { title: e.target.value }) });
                      setMessage(null);
                    }}
                    className={inputClass}
                  />

                  <textarea
                    rows={2}
                    maxLength={1000}
                    aria-label={`${row.languageName} açıklama`}
                    placeholder="Açıklama (isteğe bağlı)"
                    value={row.body}
                    disabled={anyBusy}
                    onChange={(e) => {
                      setForm({ ...form, messages: replaceAt(form.messages, index, { body: e.target.value }) });
                      setMessage(null);
                    }}
                    className="mt-2 w-full resize-y rounded border border-border-light bg-card px-3 py-2 text-[13px] leading-6 text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:bg-surface-subtle"
                  />
                </div>
              ))}
            </div>
          )}

          <p className="mt-2 text-[11px] leading-5 text-text-muted">
            Başlığı boş bırakılan dilin kaydı SİLİNİR; o dilde istenen sayfa Türkçe
            metne düşer. Bakım metni çeviri onayından geçmez — acil bir yüzey,
            onay beklemez.
          </p>
        </div>

        <p className="text-[11px] leading-5 text-text-muted">
          <a
            href="/admin/settings/maintenance-preview"
            target="_blank"
            rel="noreferrer"
            className="font-medium text-sage-deep underline underline-offset-2"
          >
            Bakım sayfasını önizle
          </a>{" "}
          — KAYDEDİLMİŞ metinle açılır, formdaki değişiklikler görünmez. Önizleme
          için bakım modunun açık olması gerekmez.
        </p>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border-light px-5 py-3">
        <p
          role={message?.tone === "error" ? "alert" : "status"}
          className={`flex items-center gap-2 text-[12px] ${
            message?.tone === "error"
              ? "text-status-danger-fg"
              : message
                ? "text-status-success-fg"
                : blocked || isDirty
                  ? "text-status-warning-fg"
                  : "text-text-muted"
          }`}
        >
          <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current" />
          {message?.text ??
            (isRefreshing
              ? "Yenileniyor…"
              : blocked
                ? "Açmak için en az bir dilde başlık girin"
                : isDirty
                  ? "Kaydedilmemiş değişiklik"
                  : "Kayıtla aynı")}
        </p>

        <button
          type="button"
          onClick={save}
          disabled={anyBusy || !isDirty || blocked}
          className="h-9 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Kaydediliyor…" : form.isEnabled && !settings.isEnabled ? "Kaydet ve siteyi kapat" : "Kaydet"}
        </button>
      </footer>
    </section>
  );
}

/* ── Form durumu ───────────────────────────────────────────────────────── */

interface FormRow {
  languageId: number;
  languageCode: string;
  languageName: string;
  title: string;
  body: string;
}

interface FormState {
  isEnabled: boolean;
  estimatedEndLocal: string;
  contactLine: string;
  showBrand: boolean;
  messages: FormRow[];
}

function buildForm(settings: MaintenanceSettings): FormState {
  return {
    isEnabled: settings.isEnabled,
    estimatedEndLocal: toLocalInput(settings.estimatedEndUtc),
    contactLine: settings.contactLine ?? "",
    showBrand: settings.showBrand,
    messages: settings.messages.map((m) => ({
      languageId: m.languageId,
      languageCode: m.languageCode,
      languageName: m.languageName,
      title: m.title,
      body: m.body ?? "",
    })),
  };
}

/**
 * Formun sunucu biçimindeki parmak izi. `serverKey` ile birebir aynı sırada
 * üretilir; "kaydedilmemiş değişiklik" kararı bu iki dizenin eşitliğidir.
 * Trim uygulanır çünkü kaydederken de uygulanıyor — yalnızca boşluk eklemek
 * değişiklik sayılmamalı.
 */
function formKey(form: FormState): string {
  return [
    form.isEnabled,
    toUtcIso(form.estimatedEndLocal) ?? "",
    form.contactLine.trim(),
    form.showBrand,
    form.messages.map((m) => `${m.languageId}:${m.title.trim()}:${m.body.trim()}`).join("|"),
  ].join("~");
}

function replaceAt(rows: FormRow[], index: number, patch: Partial<FormRow>): FormRow[] {
  return rows.map((row, i) => (i === index ? { ...row, ...patch } : row));
}

/** UTC damgayı `datetime-local` girdisinin beklediği YEREL biçime çevirir. */
function toLocalInput(utcIso: string | null): string {
  if (!utcIso) return "";

  const date = new Date(utcIso);
  if (Number.isNaN(date.getTime())) return "";

  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Yerel girdiyi UTC ISO damgasına çevirir. Saat dilimi tarayıcınınkidir. */
function toUtcIso(local: string): string | null {
  if (!local) return null;

  const date = new Date(local);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
