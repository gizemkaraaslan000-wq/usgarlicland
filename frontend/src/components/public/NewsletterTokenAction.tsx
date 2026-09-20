"use client";

import { useEffect, useState } from "react";

/**
 * Doğrulama ve çıkış sayfalarının ortak gövdesi — kasa: E-Bulten §7.
 *
 * ── NEDEN İSTEMCİDE, SUNUCUDA DEĞİL ──────────────────────────────────────
 * İşlem bir YAZMA (`POST`). Sunucu bileşeninde yapılsaydı, arama motoru
 * önizlemesi ya da bağlantı tarayıcısı sayfayı açtığında abonelik sessizce
 * onaylanır ya da iptal edilirdi — GET ile durum değiştirmenin klasik
 * sonucu. Burada istek gerçek bir tarayıcı oturumunda atılır.
 *
 * ── ÇIKIŞ "DERHAL" İŞLENİR (§4.3) ────────────────────────────────────────
 * Sayfa açılır açılmaz; ek onay düğmesi YOK. Kasa: "tek tıkla, giriş
 * yapmadan, EK SORU SORMADAN". Ziyaretçi e-postadaki bağlantıya tıklamakla
 * kararını zaten vermiş.
 */
export function NewsletterTokenAction({
  endpoint,
  token,
  apiOrigin,
  texts,
}: {
  endpoint: "confirm" | "unsubscribe";
  token: string | null;
  apiOrigin: string;
  texts: { pending: string; success: string; failure: string };
}) {
  /*
   * Belirteç YOKSA sonuç ilk çizimde bellidir; efekte hiç girilmez.
   *
   * Önce efekt içinde `setState("failure")` yapılıyordu ve React derleyicisi
   * haklı olarak reddetti: efekt içinde doğrudan setState, ikinci bir çizim
   * turu demek. Bilinen bir sonucu başlangıç değeri yapmak hem daha hızlı
   * hem daha doğru.
   */
  const [state, setState] = useState<"pending" | "success" | "failure">(
    token ? "pending" : "failure",
  );

  useEffect(() => {
    if (!token) return;

    let cancelled = false;

    void (async () => {
      try {
        const response = await fetch(`${apiOrigin}/api/public/newsletter/${endpoint}`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ token }),
        });

        const data = response.ok
          ? ((await response.json()) as { success: boolean })
          : { success: false };

        if (!cancelled) setState(data.success ? "success" : "failure");
      } catch {
        if (!cancelled) setState("failure");
      }
    })();

    // Sayfadan ayrılınırsa sonucu yazmaya çalışma.
    return () => {
      cancelled = true;
    };
  }, [endpoint, token, apiOrigin]);

  return (
    <p role="status" className="mt-6 max-w-[62ch] text-[16px] leading-7 text-text-muted">
      <bdi>
        {state === "pending" ? texts.pending : state === "success" ? texts.success : texts.failure}
      </bdi>
    </p>
  );
}
