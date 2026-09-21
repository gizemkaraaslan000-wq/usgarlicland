"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { readProblem } from "../rfq/readProblem";

/**
 * Firma künyesi ve site kimliği — kasa Site-Ayarlari §6: "konu başlıklarına
 * ayrılmış bir ekran". Üç bölüm tek kayıtla kaydedilir (tek satırlık tablo,
 * tek denetim kaydı); dil metinleri dil başına ayrı kaydedilir.
 *
 * SMTP, analitik ve site adresi burada YOK: ortam değişkeninden gelir
 * (kasa §4.2, kullanıcı kararı 21.09.2026). Logo yok: marka metin wordmark.
 */

export interface CompanySettingsData {
  legalTitle: string;
  displayName: string;
  taxOffice: string | null;
  taxNumber: string | null;
  tradeRegistryNo: string | null;
  mersisNo: string | null;
  exporterRegistrationCode: string | null;
  addressLine: string | null;
  district: string | null;
  city: string | null;
  postalCode: string | null;
  countryCode: string;
  email: string | null;
  phone1: string | null;
  phone2: string | null;
  whatsAppNumber: string | null;
  latitude: number | null;
  longitude: number | null;
  texts: { languageId: number; code: string; nativeName: string; slogan: string; metaDescription: string }[];
  history: { at: string; userName: string | null; changedColumns: string | null }[];
}

type FieldKey = Exclude<keyof CompanySettingsData, "texts" | "history" | "latitude" | "longitude">;

const inputClass =
  "h-input w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:bg-surface-subtle";
const labelClass = "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted";
const groupTitle = "text-[13px] font-semibold text-text-main";

const COLUMN_LABELS: Record<string, string> = {
  LegalTitle: "unvan", DisplayName: "görünen ad", TaxOffice: "vergi dairesi", TaxNumber: "vergi no",
  TradeRegistryNo: "sicil no", MersisNo: "MERSİS", ExporterRegistrationCode: "ihracatçı kodu",
  AddressLine: "adres", District: "ilçe", City: "il", PostalCode: "posta kodu", CountryCode: "ülke",
  Email: "e-posta", Phone1: "telefon 1", Phone2: "telefon 2", WhatsAppNumber: "WhatsApp",
  Latitude: "enlem", Longitude: "boylam",
};

function describeChange(columns: string | null): string {
  if (!columns) return "—";
  if (columns.startsWith("Texts[")) return "dil metinleri";
  return columns.split(",").map((c) => COLUMN_LABELS[c] ?? c).join(", ");
}

const dateTime = new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short" });

export function CompanySettingsEditor({ initial, canWrite }: { initial: CompanySettingsData; canWrite: boolean }) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(() => ({
    ...Object.fromEntries(
      (Object.keys(COLUMN_LABELS) as string[])
        .filter((k) => k !== "Latitude" && k !== "Longitude")
        .map((k) => {
          const key = (k[0].toLowerCase() + k.slice(1)) as FieldKey;
          return [key, (initial[key] as string | null) ?? ""];
        }),
    ) as Record<FieldKey, string>,
    latitude: initial.latitude?.toString() ?? "",
    longitude: initial.longitude?.toString() ?? "",
  }));
  const [texts, setTexts] = useState(initial.texts);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const disabled = busy || isRefreshing || !canWrite;

  function field(key: FieldKey, label: string, opts: { max: number; type?: string; mono?: boolean; wide?: boolean; required?: boolean; hint?: string }) {
    const id = `company-${key}`;
    return (
      <div className={opts.wide ? "md:col-span-2" : undefined}>
        <label htmlFor={id} className={labelClass}>
          {label}{opts.required && <span className="text-status-danger-fg"> *</span>}
        </label>
        <input id={id} type={opts.type ?? "text"} value={form[key]} maxLength={opts.max} disabled={disabled}
          onChange={(e) => setForm({ ...form, [key]: e.target.value })}
          className={`${inputClass} ${opts.mono ? "font-mono" : ""}`} />
        {opts.hint && <p className="mt-1 text-[11px] text-text-muted">{opts.hint}</p>}
      </div>
    );
  }

  async function send(url: string, body: unknown, okText: string) {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        setMessage({ tone: "error", text: await readProblem(response) });
        return;
      }
      setMessage({ tone: "ok", text: okText });
      startRefresh(() => router.refresh());
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof Error ? e.message : "Kaydedilemedi." });
    } finally {
      setBusy(false);
    }
  }

  function parseCoordinate(v: string): number | null {
    const t = v.trim().replace(",", ".");
    return t === "" ? null : Number(t);
  }

  function saveCompany() {
    const lat = parseCoordinate(form.latitude);
    const lng = parseCoordinate(form.longitude);
    if ((lat !== null && Number.isNaN(lat)) || (lng !== null && Number.isNaN(lng))) {
      setMessage({ tone: "error", text: "Enlem ve boylam sayı olmalı (ör. 41.51)." });
      return;
    }
    const body: Record<string, unknown> = { latitude: lat, longitude: lng };
    for (const [k, v] of Object.entries(form)) {
      if (k !== "latitude" && k !== "longitude") body[k] = v.trim() === "" ? null : v.trim();
    }
    void send("/api/backend/api/settings/company", body, "Kaydedildi — sitede en geç birkaç saniyede görünür.");
  }

  return (
    <div className="space-y-7">
      <section className="space-y-4">
        <h3 className={groupTitle}>Site kimliği</h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {field("displayName", "Görünen ad", { max: 120, required: true, hint: "Sayfa başlıklarında ve altbilgide." })}
          {field("legalTitle", "Ticari unvan", { max: 250, required: true, hint: "Proforma ve yasal metinlerde." })}
        </div>
      </section>

      <section className="space-y-4 border-t border-row-rule pt-5">
        <h3 className={groupTitle}>İletişim</h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {field("email", "E-posta", { max: 200, type: "email", hint: "Teklif ve iletişim bildirimleri bu adrese gider." })}
          {field("whatsAppNumber", "WhatsApp", { max: 30, mono: true })}
          {field("phone1", "Telefon 1", { max: 30, mono: true })}
          {field("phone2", "Telefon 2", { max: 30, mono: true })}
          {field("addressLine", "Adres", { max: 300, wide: true })}
          {field("district", "İlçe", { max: 80 })}
          {field("city", "İl", { max: 80 })}
          {field("postalCode", "Posta kodu", { max: 10, mono: true })}
          {field("countryCode", "Ülke (ISO)", { max: 2, mono: true, required: true })}
          <div>
            <label htmlFor="company-lat" className={labelClass}>Enlem</label>
            <input id="company-lat" inputMode="decimal" value={form.latitude} disabled={disabled}
              onChange={(e) => setForm({ ...form, latitude: e.target.value })} className={`${inputClass} font-mono`} />
          </div>
          <div>
            <label htmlFor="company-lng" className={labelClass}>Boylam</label>
            <input id="company-lng" inputMode="decimal" value={form.longitude} disabled={disabled}
              onChange={(e) => setForm({ ...form, longitude: e.target.value })} className={`${inputClass} font-mono`} />
            <p className="mt-1 text-[11px] text-text-muted">Harita bu iki değerden çizilir; gömme kodu girilmez.</p>
          </div>
        </div>
      </section>

      <section className="space-y-4 border-t border-row-rule pt-5">
        <h3 className={groupTitle}>Yasal künye</h3>
        <p className="-mt-2 text-[12px] text-text-muted">Sitede gösterilmez; proforma ve panel içi.</p>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {field("taxOffice", "Vergi dairesi", { max: 120 })}
          {field("taxNumber", "Vergi no", { max: 20, mono: true })}
          {field("tradeRegistryNo", "Ticaret sicil no", { max: 40, mono: true })}
          {field("mersisNo", "MERSİS no", { max: 30, mono: true })}
          {field("exporterRegistrationCode", "İhracatçı kodu", { max: 40, mono: true })}
        </div>
      </section>

      {canWrite && (
        <div className="flex justify-end">
          <button type="button" onClick={saveCompany}
            disabled={disabled || form.displayName.trim() === "" || form.legalTitle.trim() === ""}
            className="h-input rounded bg-sage-deep px-5 text-[13px] font-semibold text-card hover:opacity-90 disabled:opacity-50">
            Künyeyi kaydet
          </button>
        </div>
      )}

      <section className="space-y-4 border-t border-row-rule pt-5">
        <div>
          <h3 className={groupTitle}>Slogan ve varsayılan açıklama</h3>
          <p className="mt-0.5 text-[12px] text-text-muted">
            Dile bağlı. Açıklama, kendi açıklaması olmayan sayfalarda arama sonucunda görünür
            (150–160 karakter ideal). Boş dil varsayılan dile düşer.
          </p>
        </div>
        <ul className="divide-y divide-row-rule rounded border border-border-light bg-card">
          {texts.map((t, i) => (
            <li key={t.languageId} className="grid grid-cols-1 gap-3 px-4 py-3 md:grid-cols-[110px_1fr_auto] md:items-start">
              <span className="pt-2 text-[12px] font-semibold text-text-main">
                <span className="font-mono">{t.code.toUpperCase()}</span>
                <span className="ms-1.5 font-normal text-text-muted">{t.nativeName}</span>
              </span>
              <div className="space-y-2" dir={t.code === "ar" ? "rtl" : undefined}>
                <input aria-label={`Slogan (${t.code})`} placeholder="Slogan" value={t.slogan} maxLength={300} disabled={disabled}
                  onChange={(e) => setTexts(texts.map((x, j) => (j === i ? { ...x, slogan: e.target.value } : x)))}
                  className={inputClass} />
                <textarea aria-label={`Varsayılan açıklama (${t.code})`} placeholder="Varsayılan meta açıklama" rows={2}
                  value={t.metaDescription} maxLength={300} disabled={disabled}
                  onChange={(e) => setTexts(texts.map((x, j) => (j === i ? { ...x, metaDescription: e.target.value } : x)))}
                  className="w-full rounded border border-border-light bg-card px-3 py-2 text-[13px] text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:bg-surface-subtle" />
                <p className={`text-[11px] tabular-nums ${t.metaDescription.length > 160 ? "text-status-warning-fg" : "text-text-muted"}`}>
                  {t.metaDescription.length} karakter
                </p>
              </div>
              {canWrite && (
                <button type="button" disabled={disabled}
                  onClick={() => send(`/api/backend/api/settings/company/texts/${t.languageId}`,
                    { slogan: t.slogan, metaDescription: t.metaDescription }, `${t.code.toUpperCase()} metinleri kaydedildi.`)}
                  className="h-8 rounded border border-sage-deep px-3 text-[12px] font-semibold text-sage-deep hover:bg-surface-subtle disabled:opacity-50">
                  Kaydet
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <p role={message?.tone === "error" ? "alert" : "status"}
        className={`text-[12px] ${message?.tone === "error" ? "text-status-danger-fg" : "text-status-success-fg"}`}>
        {message?.text ?? " "}
      </p>

      <section className="border-t border-row-rule pt-5">
        <h3 className={groupTitle}>Son değişiklikler</h3>
        {initial.history.length === 0 ? (
          <p className="mt-2 text-[12px] text-text-muted">Kayıt yok.</p>
        ) : (
          <ul className="mt-2 space-y-1 text-[12px] text-text-muted">
            {initial.history.map((h, i) => (
              <li key={i}>
                <span className="tabular-nums">{dateTime.format(new Date(h.at))}</span>
                {" · "}<span className="text-text-main">{h.userName ?? "bilinmeyen"}</span>
                {" · "}{describeChange(h.changedColumns)}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
