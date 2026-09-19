"use client";


import { useState } from "react";
import Link from "next/link";
import { withLang, type LocaleCode } from "@/lib/locale";
import { notifyConsentChanged, writeConsent } from "@/lib/cookieConsent";
import { useConsent } from "@/lib/useConsent";

/**
 * Çerez rıza bandı — kasa: Cerez-Bandi.
 *
 * ── BU BİR BİLDİRİM DEĞİL, KAPIDIR ───────────────────────────────────────
 * Kasa §4.1 ve §15 "Atla": bandı yalnızca bilgilendirme olarak kurmak,
 * kurmamakla aynı şey. Burada REDDET düğmesi kabul kadar belirgin ve
 * analitik yalnızca onay sonrası yükleniyor (bkz. GoogleAnalytics).
 *
 * ── EKRANI KAPATMAZ ──────────────────────────────────────────────────────
 * Kasa §4.5: alt şerit yeterli. Modal DEĞİL, bu yüzden `dialog` da değil:
 * ziyaretçi bandı görmezden gelip sayfayı okumaya devam edebilir. Karar
 * verilmediği sürece izleme çalışmaz, yani beklemek "onay" anlamına gelmez.
 *
 * ── ERİŞİLEBİLİRLİK (§7) ─────────────────────────────────────────────────
 * `role="region"` + `aria-label` ile ekran okuyucuya bir yer olarak duyurulur.
 * Sayfa yüklenirken odak ÇALINMAZ; band doğal sekme sırasında gelir. Odağı
 * zorla almak, klavyeyle okuyan kullanıcıyı her sayfada kesintiye uğratırdı.
 *
 * ── SUNUCUDA ÇİZİLMEZ ────────────────────────────────────────────────────
 * Karar tarayıcıda; sunucu onu bilemez. Sunucuda bir şey basılsaydı, kararı
 * olan kullanıcıya bant bir an görünüp kaybolurdu (hidrasyon sıçraması).
 */

/**
 * Bant metinleri SUNUCUDA çözülüp düz nesne olarak gelir.
 *
 * ⚠ `tr` İŞLEVİ GEÇİRİLEMEZ: Next istemci bileşenine işlev geçirmeyi reddeder
 * ve sayfa 500 ile düşer (ölçüldü). Metinler sunucuda çözülünce ayrıca HTML
 * yanıtında da yer alır, yani doğru dildeki metin ilk baytta hazırdır.
 */
export interface CookieTexts {
  region: string;
  body: string;
  accept: string;
  reject: string;
  policyLink: string;
}

interface Props {
  lang: LocaleCode;
  texts: CookieTexts;
  /** Ayar kapalıysa bant hiç basılmaz ve izleme de açılmaz. */
  isEnabled: boolean;
  /** Çerez politikası sayfası; HTML-Sayfalar modülü gelene kadar null. */
  policySlug: string | null;
  retentionMonths: number;
}

export function CookieConsent({ lang, texts, isEnabled, policySlug, retentionMonths }: Props) {
  /*
   * Karar dış kaynaklı: tarayıcı depolamasında yaşıyor, React'ın içinde değil.
   * useConsent sunucuda ve ilk çizimde `null` döndürdüğü için bant sunucu
   * HTML'inde hiç yer almaz ve hidrasyon sıçraması olmaz. Gerekçe: useConsent.
   */
  const decision = useConsent(retentionMonths);

  function decide(status: "accepted" | "rejected") {
    writeConsent(status);
    // Hem bu bant hem analitik kapısı aynı olaya abone; tek bildirim ikisini de tazeler.
    notifyConsentChanged();
  }

  if (!isEnabled) return null;
  // Karar verilmişse bant çıkmaz.
  if (decision !== null) return null;

  return (
    <div
      role="region"
      aria-label={texts.region}
      className="fixed inset-x-0 bottom-0 z-50 border-t border-border-light bg-card shadow-[0_-2px_12px_rgba(0,0,0,0.08)]"
    >
      <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-6 py-5 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <p className="max-w-[78ch] text-[14px] leading-6 text-text-main">
            <bdi>
              {texts.body}
            </bdi>
          </p>

          {/*
            Kasa §4.6: politika bağlantısı olmadan bant eksiktir. Sayfa henüz
            yoksa BAĞLANTI UYDURULMAZ — satır hiç basılmaz. Kırık bir
            "Çerez Politikası" bağlantısı, olmayan bir belgeye güven vermek olurdu.
          */}
          {policySlug && (
            <p className="mt-2 text-[13px]">
              <Link
                href={withLang(`/${policySlug}`, lang)}
                className="text-sage-deep underline underline-offset-4"
              >
                <bdi>{texts.policyLink}</bdi>
              </Link>
            </p>
          )}
        </div>

        {/*
          Kasa §4.1: "Reddetme, kabul etmek kadar kolay olmalı." İki düğme de
          aynı boyda ve aynı yerde; reddet düğmesi soluk ya da küçük DEĞİL.
        */}
        <div className="flex shrink-0 gap-3">
          <button
            type="button"
            onClick={() => decide("rejected")}
            className="h-input-public flex-1 rounded border border-border-light px-5 text-[14px] font-semibold text-text-main transition-colors duration-[120ms] hover:bg-surface-subtle md:flex-none"
          >
            <bdi>{texts.reject}</bdi>
          </button>
          <button
            type="button"
            onClick={() => decide("accepted")}
            className="h-input-public flex-1 rounded bg-sage-deep px-5 text-[14px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary md:flex-none"
          >
            <bdi>{texts.accept}</bdi>
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Altbilgideki "Çerez Tercihleri" bağlantısı (kasa §4.4).
 *
 * Kararı siler; bant yeniden çıkar ve kullanıcı fikrini değiştirebilir.
 * Ayrı bir tercih ekranı YOK: bu sitede onaya bağlı tek bir kategori var
 * (analitik), dolayısıyla açılacak bir kategori listesi de yok. Kategori
 * sayısı artarsa bu düğme bir ekrana dönüşür.
 */
export function CookiePreferencesLink({ label }: { label: string }) {
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => {
        setBusy(true);
        // Doğrudan import yerine dinamik: bu düğme her sayfada var ama
        // neredeyse hiç kullanılmaz.
        import("@/lib/cookieConsent").then(({ clearConsent, notifyConsentChanged: notify }) => {
          clearConsent();
          notify();
          setBusy(false);
        });
      }}
      className="text-start underline-offset-4 transition-colors duration-[120ms] hover:underline disabled:opacity-60"
    >
      {label}
    </button>
  );
}
