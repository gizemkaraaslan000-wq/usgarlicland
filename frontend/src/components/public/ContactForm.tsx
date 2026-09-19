"use client";

import { useMemo, useState } from "react";
import type { LocaleCode } from "@/lib/locale";
import { translator, type TranslationBundle } from "@/lib/translations";

/**
 * İletişim formu — /contact (kasa: Mesajlar modülü).
 *
 * İstemci bileşeni: backend'in anonim ucuna (`POST /api/contactmessages`)
 * doğrudan gönderir; BFF vekili panele aittir ve jeton ister, burada jeton yok.
 * CORS `Cors:AllowedOrigins` ile açık, hız sınırı "contact-form" kovasında.
 *
 * Kasa §7 / §14: hata durumunda girilen veriler KAYBOLMAZ — form state'i
 * yalnızca başarılı gönderimde sıfırlanır. Doğrulama hataları alan bazında
 * gösterilir; özet en üstte, her madde alanına bağlantı.
 *
 * Kasa §4.1: tuzak alan (`nickname`). Görsel olarak gizli, ekran okuyucudan
 * gizli (aria-hidden), sekme sırasından çıkarılmış (tabIndex -1), otomatik
 * doldurmaya kapalı. İnsan hiç görmez; bot doldurursa sunucu sessizce yutar.
 *
 * ⚠ Doğrulama mesajları ÇEVİRİ ANAHTARIDIR. Sunucunun ProblemDetails
 * metinleri Türkçe; Arapça gezen bir ziyaretçiye Türkçe hata basmamak için
 * bilinen alanlarda çevrilmiş metin, bilinmeyenlerde sunucu metni gösterilir.
 */

type Tr = (key: string, kodIcindekiTurkce: string) => string;

const SUBJECTS = [
  { value: "WholesaleExport", key: "contact.form.subject.wholesaleExport", tr: "Toptan satış ve ihracat talebi" },
  { value: "SpecsAndReports", key: "contact.form.subject.specsAndReports", tr: "Ürün spesifikasyonları ve analiz raporları" },
  { value: "FacilityVisitSample", key: "contact.form.subject.facilityVisitSample", tr: "Tesis ziyareti ve numune isteği" },
  { value: "Other", key: "contact.form.subject.other", tr: "Diğer" },
] as const;

type SubjectValue = (typeof SUBJECTS)[number]["value"];

interface FormState {
  fullName: string;
  company: string;
  email: string;
  phone: string;
  subject: SubjectValue;
  message: string;
  consentGiven: boolean;
  /** Tuzak alan — insan için her zaman boş. */
  nickname: string;
}

const EMPTY: FormState = {
  fullName: "",
  company: "",
  email: "",
  phone: "",
  subject: "WholesaleExport",
  message: "",
  consentGiven: false,
  nickname: "",
};

type FieldErrors = Partial<Record<keyof FormState, string>>;

type Submission =
  | { phase: "editing" }
  | { phase: "sending" }
  | { phase: "sent" }
  | { phase: "failed"; fields: FieldErrors; general: string[] };

/** Sunucuyla aynı ölçüt: DataAnnotations [EmailAddress] "@ var, boşluk yok" der. */
function looksLikeEmail(value: string): boolean {
  const at = value.indexOf("@");
  return at > 0 && at < value.length - 1 && !/\s/.test(value);
}

export function ContactForm({
  apiOrigin,
  lang,
  bundle,
}: {
  apiOrigin: string;
  lang: LocaleCode;
  bundle: TranslationBundle | null;
}) {
  const tr = useMemo<Tr>(() => translator(bundle), [bundle]);

  const [form, setForm] = useState<FormState>(EMPTY);
  const [submission, setSubmission] = useState<Submission>({ phase: "editing" });

  const errors = submission.phase === "failed" ? submission.fields : {};
  const generalErrors = submission.phase === "failed" ? submission.general : [];
  const isSending = submission.phase === "sending";

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  /** Alan → çevrilmiş hata metni. Sunucu ve istemci aynı tabloyu kullanır. */
  const fieldMessage: Record<string, string> = {
    fullName: tr("contact.form.error.name", "Adınızı yazın."),
    email: tr("contact.form.error.email", "Geçerli bir e-posta adresi yazın."),
    message: tr("contact.form.error.message", "Mesajınız en az 10 karakter olmalı."),
    consentGiven: tr("contact.form.error.consent", "Devam etmek için açık rızanızı işaretleyin."),
  };

  function validate(): FieldErrors {
    const fields: FieldErrors = {};
    if (form.fullName.trim() === "") fields.fullName = fieldMessage.fullName;
    if (!looksLikeEmail(form.email.trim())) fields.email = fieldMessage.email;
    if (form.message.trim().length < 10) fields.message = fieldMessage.message;
    if (!form.consentGiven) fields.consentGiven = fieldMessage.consentGiven;
    return fields;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const fail = (fields: FieldErrors, general: string[]) => {
      setSubmission({ phase: "failed", fields, general });
      document.getElementById("contact-form-top")?.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    // Önce istemci: sunucuya gitmeden düzeltilebilecek şeyler için tur atılmaz.
    const clientErrors = validate();
    if (Object.keys(clientErrors).length > 0) {
      fail(clientErrors, []);
      return;
    }

    setSubmission({ phase: "sending" });

    const trimmed = (value: string) => {
      const v = value.trim();
      return v === "" ? null : v;
    };

    const body = {
      fullName: form.fullName.trim(),
      company: trimmed(form.company),
      email: form.email.trim(),
      phone: trimmed(form.phone),
      subject: form.subject,
      message: form.message.trim(),
      consentGiven: form.consentGiven,
      languageCode: lang,
      nickname: form.nickname,
    };

    try {
      const response = await fetch(`${apiOrigin}/api/contactmessages`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(body),
      });

      if (response.ok) {
        setForm(EMPTY);
        setSubmission({ phase: "sent" });
        document.getElementById("contact-form-top")?.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }

      if (response.status === 429) {
        fail({}, [
          tr(
            "contact.form.error.ratelimit",
            "Bu bağlantıdan kısa sürede çok sayıda mesaj gönderildi. Lütfen bir süre sonra tekrar deneyin veya doğrudan e-posta yazın.",
          ),
        ]);
        return;
      }

      const payload = (await response.json().catch(() => null)) as {
        errors?: Record<string, string[]>;
        title?: string;
        detail?: string;
      } | null;

      const fields: FieldErrors = {};
      const general: string[] = [];

      for (const [rawKey, messages] of Object.entries(payload?.errors ?? {})) {
        const key = rawKey.replace(/^\$\.?/, "");
        const normalized = (key.charAt(0).toLowerCase() + key.slice(1)) as keyof FormState;
        const text = fieldMessage[normalized] ?? (Array.isArray(messages) ? messages.join(" ") : String(messages));
        if (normalized in EMPTY) fields[normalized] = text;
        else general.push(text);
      }

      if (Object.keys(fields).length === 0 && general.length === 0) {
        general.push(
          tr(
            "contact.form.error.http",
            "Mesaj gönderilemedi (HTTP {status}). Lütfen birazdan tekrar deneyin.",
          ).replace("{status}", String(response.status)),
        );
      }

      fail(fields, general);
    } catch {
      fail({}, [
        tr(
          "contact.form.error.network",
          "Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.",
        ),
      ]);
    }
  }

  if (submission.phase === "sent") {
    return (
      <div
        id="contact-form-top"
        role="status"
        className="mt-8 rounded-lg border border-status-success-fg/30 bg-status-success-bg p-6 md:p-8"
      >
        <h3 className="text-[20px] font-semibold text-status-success-fg">
          <bdi>{tr("contact.form.success.heading", "Mesajınız alındı.")}</bdi>
        </h3>
        <p className="mt-3 max-w-[62ch] text-[14px] leading-6 text-status-success-fg">
          <bdi>
            {tr(
              "contact.form.success.body",
              "En kısa sürede e-posta ile dönüş yapacağız. Acil konular için telefon numaralarımız sayfanın üst bölümünde.",
            )}
          </bdi>
        </p>
        <button
          type="button"
          onClick={() => setSubmission({ phase: "editing" })}
          className="mt-6 inline-flex h-input-public items-center rounded border border-status-success-fg/40 bg-card px-5 text-[14px] font-medium text-status-success-fg transition-colors duration-[120ms] hover:bg-surface-subtle"
        >
          <bdi>{tr("contact.form.success.again", "Yeni mesaj yaz")}</bdi>
        </button>
      </div>
    );
  }

  const errorEntries = [
    ...generalErrors.map((message) => ({ key: `g-${message}`, message, target: null as string | null })),
    ...Object.entries(errors).map(([field, message]) => ({ key: field, message: message ?? "", target: field })),
  ];

  return (
    <form
      id="contact-form-top"
      onSubmit={handleSubmit}
      noValidate
      className="mt-8 rounded-lg border border-border-light bg-card p-6 md:p-8"
    >
      {errorEntries.length > 0 && (
        <div role="alert" className="mb-8 rounded border border-status-danger-fg bg-status-danger-bg p-5">
          <p className="text-[14px] font-semibold text-status-danger-fg">
            <bdi>
              {tr(
                "contact.form.error.summary",
                "Mesaj gönderilemedi. Lütfen aşağıdaki {count} maddeyi düzeltin.",
              ).replace("{count}", String(errorEntries.length))}
            </bdi>
          </p>
          <ul className="mt-3 list-disc space-y-1 ps-5 text-[13px] leading-6 text-status-danger-fg">
            {errorEntries.map((item) => (
              <li key={item.key}>
                {item.target ? (
                  <a href={`#contact-${item.target}`} className="underline underline-offset-2">
                    <bdi>{item.message}</bdi>
                  </a>
                ) : (
                  <bdi>{item.message}</bdi>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <fieldset disabled={isSending} className="space-y-6">
        <legend className="sr-only">
          <bdi>{tr("contact.form.eyebrow", "Mesaj")}</bdi>
        </legend>

        <div className="grid gap-6 md:grid-cols-2">
          <Field id="contact-fullName" label={tr("contact.form.name", "Ad Soyad")} required error={errors.fullName}>
            <input
              id="contact-fullName"
              name="fullName"
              value={form.fullName}
              onChange={(e) => set("fullName", e.target.value)}
              autoComplete="name"
              maxLength={150}
              aria-invalid={errors.fullName ? true : undefined}
              aria-describedby={errors.fullName ? "contact-fullName-error" : undefined}
              className={inputClass(errors.fullName)}
            />
          </Field>

          <Field
            id="contact-company"
            label={tr("contact.form.company", "Firma")}
            optionalLabel={tr("contact.form.optional", "isteğe bağlı")}
          >
            <input
              id="contact-company"
              name="company"
              value={form.company}
              onChange={(e) => set("company", e.target.value)}
              autoComplete="organization"
              maxLength={200}
              className={inputClass(undefined)}
            />
          </Field>

          <Field id="contact-email" label={tr("contact.form.email", "E-posta")} required error={errors.email}>
            <input
              id="contact-email"
              name="email"
              type="email"
              inputMode="email"
              dir="ltr"
              value={form.email}
              onChange={(e) => set("email", e.target.value)}
              autoComplete="email"
              maxLength={200}
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={errors.email ? "contact-email-error" : undefined}
              className={inputClass(errors.email)}
            />
          </Field>

          <Field
            id="contact-phone"
            label={tr("contact.form.phone", "Telefon")}
            optionalLabel={tr("contact.form.optional", "isteğe bağlı")}
          >
            <input
              id="contact-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              dir="ltr"
              value={form.phone}
              onChange={(e) => set("phone", e.target.value)}
              autoComplete="tel"
              maxLength={30}
              className={inputClass(undefined)}
            />
          </Field>

          <Field id="contact-subject" label={tr("contact.form.subject", "Konu")} required>
            <select
              id="contact-subject"
              name="subject"
              value={form.subject}
              onChange={(e) => set("subject", e.target.value as SubjectValue)}
              className={inputClass(undefined)}
            >
              {SUBJECTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {tr(s.key, s.tr)}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field id="contact-message" label={tr("contact.form.message", "Mesajınız")} required error={errors.message}>
          <textarea
            id="contact-message"
            name="message"
            rows={6}
            value={form.message}
            onChange={(e) => set("message", e.target.value)}
            maxLength={4000}
            aria-invalid={errors.message ? true : undefined}
            aria-describedby={errors.message ? "contact-message-error" : undefined}
            className={`${inputClass(errors.message)} h-auto min-h-[160px] resize-y py-2 leading-6`}
          />
        </Field>

        {/*
          TUZAK ALAN. `display:none` DEĞİL — bazı botlar gizli alanları atlar,
          ekran dışına taşınmış görünür alanı doldurur. Etiket metni kasten
          anlamlı görünüyor. Kullanıcıya hiçbir şekilde ulaşmaz.
        */}
        <div aria-hidden="true" className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden">
          <label htmlFor="contact-nickname">Nickname</label>
          <input
            id="contact-nickname"
            name="nickname"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={form.nickname}
            onChange={(e) => set("nickname", e.target.value)}
          />
        </div>

        <div>
          <label htmlFor="contact-consentGiven" className="flex items-start gap-3">
            <input
              id="contact-consentGiven"
              name="consentGiven"
              type="checkbox"
              checked={form.consentGiven}
              onChange={(e) => set("consentGiven", e.target.checked)}
              aria-invalid={errors.consentGiven ? true : undefined}
              aria-describedby={errors.consentGiven ? "contact-consentGiven-error" : undefined}
              className="mt-1 size-4 shrink-0 accent-sage-deep"
            />
            <span className="text-[14px] leading-6 text-text-main">
              <bdi>
                {tr(
                  "contact.form.consent",
                  "Kişisel verilerimin bu mesaja yanıt vermek amacıyla işlenmesini kabul ediyorum.",
                )}
              </bdi>
              <span className="ms-1 text-status-danger-fg" aria-hidden="true">
                *
              </span>
            </span>
          </label>
          {errors.consentGiven && (
            <p id="contact-consentGiven-error" className="mt-1 text-[12px] leading-5 text-status-danger-fg">
              <bdi>{errors.consentGiven}</bdi>
            </p>
          )}
        </div>
      </fieldset>

      <button
        type="submit"
        disabled={isSending}
        className="mt-8 inline-flex h-input-public items-center rounded bg-sage-deep px-6 text-[14px] font-semibold text-card transition-colors duration-[120ms] ease-out hover:bg-sage-secondary disabled:cursor-progress disabled:opacity-60"
      >
        <bdi>{isSending ? tr("contact.form.sending", "Gönderiliyor…") : tr("contact.form.submit", "Gönder")}</bdi>
      </button>
    </form>
  );
}

function inputClass(error: string | undefined): string {
  const base =
    "h-input-public w-full rounded border bg-card px-3 text-[15px] text-text-main outline-none transition-colors duration-[120ms] ease-out focus:border-sage-deep focus:ring-1 focus:ring-sage-deep disabled:cursor-progress disabled:bg-surface-subtle";
  return error ? `${base} border-status-danger-fg` : `${base} border-border-light`;
}

function Field({
  id,
  label,
  required,
  optionalLabel,
  error,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  optionalLabel?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-[13px] font-medium text-text-main">
        <bdi>{label}</bdi>
        {required ? (
          <span className="ms-1 text-status-danger-fg" aria-hidden="true">
            *
          </span>
        ) : optionalLabel ? (
          <span className="ms-1 text-[12px] font-normal text-text-muted">
            (<bdi>{optionalLabel}</bdi>)
          </span>
        ) : null}
      </label>
      <div className="mt-2">{children}</div>
      {error && (
        <p id={`${id}-error`} className="mt-1 text-[12px] leading-5 text-status-danger-fg">
          <bdi>{error}</bdi>
        </p>
      )}
    </div>
  );
}
