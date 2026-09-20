"use client";

import { useState } from "react";

/**
 * Bülten abonelik formu — kasa: E-Bulten §7.
 *
 * ── ONAY KUTUSU AYRI VE BOŞ GELİR (§4.2) ─────────────────────────────────
 * Kasa: "Ayrı ve açık bir onay kutusu gerekir — ve o kutu ÖNCEDEN İŞARETLİ
 * OLAMAZ." `defaultChecked` yok, başlangıç değeri `false`. Sunucu da
 * doğruluyor; buradaki kutu tek başına bir süsleme olmamalı.
 *
 * ── ONAYLANAN METİN SUNUCUYA GÖNDERİLİR (§4.1) ───────────────────────────
 * Kasa: izni ispatlamak için "HANGİ METNİ ONAYLAYARAK" bilgisi gerekiyor.
 * Ziyaretçinin ekranda gördüğü onay cümlesi isteğe eklenir ve kayda
 * kopyalanır; yarın metin değişirse dün verilen onay değişmez.
 *
 * ── HER DURUMDA AYNI MESAJ (§8) ──────────────────────────────────────────
 * "Adresin listede olup olmadığı sızdırılmaz." Sunucu da tek bir yanıt
 * dönüyor; burada da tek bir teşekkür metni var.
 */

export interface NewsletterTexts {
  heading: string;
  body: string;
  emailLabel: string;
  emailPlaceholder: string;
  consent: string;
  submit: string;
  sending: string;
  /** Gönderimden sonra: "Adresinize doğrulama e-postası gönderdik." */
  receipt: string;
  consentRequired: string;
  failed: string;
}

export function NewsletterForm({
  texts,
  apiOrigin,
  siteUrl,
  lang,
  source,
}: {
  texts: NewsletterTexts;
  /** Tarayıcının gördüğü backend kökü; ziyaretçinin oturumu yok. */
  apiOrigin: string;
  /** Doğrulama ve çıkış bağlantısı bununla kurulur; backend adresi bilmez. */
  siteUrl: string;
  lang: string;
  /** Rıza kanıtı: hangi form/sayfa. */
  source: string;
}) {
  const [email, setEmail] = useState("");
  // ÖNCEDEN İŞARETLİ DEĞİL — kasa §4.2.
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();

    if (!consent) {
      setError(texts.consentRequired);
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const response = await fetch(`${apiOrigin}/api/public/newsletter/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          consentGiven: consent,
          // Rıza kanıtı: ekranda görünen metnin kendisi (§4.1).
          consentText: texts.consent,
          source,
          languageCode: lang,
          siteUrl,
        }),
      });

      if (!response.ok) {
        setError(texts.failed);
        return;
      }

      setDone(true);
    } catch {
      setError(texts.failed);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <p role="status" className="text-[14px] leading-7 text-canvas/85">
        <bdi>{texts.receipt}</bdi>
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="mt-5">
      <div className="flex flex-wrap items-end gap-3">
        <span className="min-w-[240px] flex-1">
          <label
            htmlFor="newsletter-email"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-canvas/70"
          >
            {texts.emailLabel}
          </label>
          <input
            id="newsletter-email"
            type="email"
            required
            maxLength={255}
            autoComplete="email"
            value={email}
            disabled={busy}
            placeholder={texts.emailPlaceholder}
            onChange={(e) => {
              setEmail(e.target.value);
              setError(null);
            }}
            className="h-input-public w-full rounded border border-canvas/30 bg-canvas/10 px-3 text-[14px] text-canvas placeholder:text-canvas/45 focus-visible:outline-2 focus-visible:outline-canvas focus-visible:outline-offset-2 disabled:opacity-60"
          />
        </span>

        <button
          type="submit"
          disabled={busy}
          className="h-input-public shrink-0 rounded bg-canvas px-5 text-[14px] font-semibold text-text-main transition-colors duration-[120ms] hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? texts.sending : texts.submit}
        </button>
      </div>

      <label
        htmlFor="newsletter-consent"
        className="mt-4 flex items-start gap-2.5 text-[13px] leading-6 text-canvas/85"
      >
        <input
          id="newsletter-consent"
          type="checkbox"
          checked={consent}
          disabled={busy}
          onChange={(e) => {
            setConsent(e.target.checked);
            setError(null);
          }}
          className="mt-1 size-4 accent-gold-accent"
        />
        <bdi>{texts.consent}</bdi>
      </label>

      {error && (
        <p role="alert" className="mt-3 text-[13px] text-gold-champagne">
          <bdi>{error}</bdi>
        </p>
      )}
    </form>
  );
}
