"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type {
  CampaignStatus,
  LanguageDto,
  NewsletterCampaign,
  UpsertCampaignBody,
} from "@/lib/api-types";
import { readProblem } from "../rfq/readProblem";

/**
 * Bülten gönderileri — kasa: E-Bulten §6, §4.4, §4.5.
 *
 * ── TEST GÖNDERİMİ ÖNCE GELİR ────────────────────────────────────────────
 * Kasa §4.5: "Yanlış içerikle 5.000 kişiye e-posta göndermek GERİ ALINAMAZ."
 * Bu yüzden "Kuyruğa al" düğmesi, test gönderimi yapılmadan ETKİN DEĞİL ve
 * ayrıca onay soruyor. Sürtünme bilinçli: geri alınamaz işlem kolay
 * olmamalı.
 *
 * ── KUYRUĞA ALINMIŞ GÖNDERİ DEĞİŞMEZ ─────────────────────────────────────
 * Sunucu da reddediyor. Metni sonradan değiştirmek, gönderilenle panelde
 * görünen kaydı ayırır ve "ne gönderdik" sorusunun cevabını kaybettirir.
 */
export function CampaignEditor({
  campaigns,
  languages,
  activeSubscribers,
  adminEmail,
}: {
  campaigns: NewsletterCampaign[];
  languages: LanguageDto[];
  activeSubscribers: number;
  /** Test gönderimi varsayılan alıcısı: yöneticinin kendi adresi. */
  adminEmail: string;
}) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [editing, setEditing] = useState<NewsletterCampaign | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  /** Hangi gönderi için test yapıldı — "Kuyruğa al" bunu şart koşuyor (§4.5). */
  const [testedIds, setTestedIds] = useState<number[]>([]);

  const anyBusy = busy || isRefreshing;
  const siteUrl = typeof window === "undefined" ? "" : window.location.origin;

  async function call(url: string, init: RequestInit): Promise<Response | null> {
    setBusy(true);
    setMessage(null);

    try {
      const response = await fetch(url, init);

      if (!response.ok) {
        setMessage({ tone: "error", text: await readProblem(response) });
        return null;
      }

      return response;
    } catch (e) {
      setMessage({
        tone: "error",
        text: e instanceof Error ? `İşlem başarısız: ${e.message}` : "İşlem başarısız.",
      });
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function save(body: UpsertCampaignBody, id: number | null) {
    const ok = await call(
      id ? `/api/backend/api/newsletter/campaigns/${id}` : "/api/backend/api/newsletter/campaigns",
      {
        method: id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
    );

    if (!ok) return;

    setEditing(null);
    setIsAdding(false);
    setMessage({ tone: "ok", text: "Kaydedildi" });
    startRefresh(() => router.refresh());
  }

  async function sendTest(campaign: NewsletterCampaign) {
    const to = window.prompt("Test e-postası hangi adrese gönderilsin?", adminEmail);
    if (!to) return;

    const ok = await call(`/api/backend/api/newsletter/campaigns/${campaign.id}/test`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to, languageCode: "tr", siteUrl }),
    });

    if (!ok) return;

    setTestedIds([...testedIds, campaign.id]);
    setMessage({
      tone: "ok",
      text: `Test e-postası ${to} adresine kuyruğa alındı. Geldiğini doğrulayın; sonra kuyruğa alabilirsiniz.`,
    });
  }

  async function queue(campaign: NewsletterCampaign) {
    // Geri alınamaz işlem: sayıyı YAZARAK onaylatmak yerine açık bir uyarı.
    const confirmed = window.confirm(
      `"${campaign.internalName}" ${activeSubscribers} doğrulanmış aboneye gönderilmek üzere `
      + "kuyruğa alınacak.\n\nBu işlem GERİ ALINAMAZ. Devam edilsin mi?",
    );

    if (!confirmed) return;

    const response = await call(`/api/backend/api/newsletter/campaigns/${campaign.id}/queue`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ siteUrl }),
    });

    if (!response) return;

    const result = (await response.json()) as { recipientCount: number };
    setMessage({ tone: "ok", text: `${result.recipientCount} alıcı için kuyruğa alındı.` });
    startRefresh(() => router.refresh());
  }

  async function remove(campaign: NewsletterCampaign) {
    if (!window.confirm(`"${campaign.internalName}" silinecek.`)) return;

    const ok = await call(`/api/backend/api/newsletter/campaigns/${campaign.id}`, {
      method: "DELETE",
    });

    if (ok) startRefresh(() => router.refresh());
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p
          role={message?.tone === "error" ? "alert" : "status"}
          className={`flex items-center gap-2 text-[12px] ${
            message?.tone === "error"
              ? "text-status-danger-fg"
              : message
                ? "text-status-success-fg"
                : "text-text-muted"
          }`}
        >
          {message && <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current" />}
          {message?.text ?? (isRefreshing ? "Yenileniyor…" : " ")}
        </p>

        <button
          type="button"
          disabled={anyBusy}
          onClick={() => {
            setEditing(null);
            setIsAdding(true);
          }}
          className="h-9 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50"
        >
          Yeni gönderi
        </button>
      </div>

      {campaigns.length === 0 ? (
        <p className="rounded border border-border-light bg-surface-subtle px-3 py-8 text-center text-[13px] text-text-muted">
          Henüz gönderi hazırlanmadı.
        </p>
      ) : (
        <ul className="divide-y divide-row-rule rounded border border-border-light">
          {campaigns.map((campaign) => {
            const filled = campaign.texts.filter((t) => t.subject.trim() && t.body.trim()).length;
            const isQueued = campaign.status === "Queued";

            return (
              <li key={campaign.id} className="flex flex-wrap items-center gap-3 p-3">
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-medium text-text-main">
                      {campaign.internalName}
                    </span>
                    <StatusBadge status={campaign.status} />
                    {filled < campaign.texts.length && (
                      <span className="rounded-badge bg-status-warning-bg px-1.5 py-0.5 text-[10px] font-semibold text-status-warning-fg">
                        {campaign.texts.length - filled} dil eksik
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-text-muted">
                    {isQueued
                      ? `${campaign.recipientCount} alıcı · ${formatDate(campaign.queuedAt)}`
                      : `${filled} dilde hazır`}
                  </span>
                </span>

                <span className="flex shrink-0 flex-wrap items-center gap-1">
                  {!isQueued && (
                    <>
                      <button
                        type="button"
                        disabled={anyBusy || filled === 0}
                        onClick={() => sendTest(campaign)}
                        className="h-8 rounded border border-border-light px-2.5 text-[12px] text-text-main hover:bg-surface-subtle disabled:opacity-50"
                      >
                        Test gönder
                      </button>

                      <button
                        type="button"
                        disabled={
                          anyBusy
                          || filled === 0
                          || activeSubscribers === 0
                          || !testedIds.includes(campaign.id)
                        }
                        onClick={() => queue(campaign)}
                        title={
                          activeSubscribers === 0
                            ? "Doğrulanmış abone yok."
                            : testedIds.includes(campaign.id)
                              ? undefined
                              : "Önce test gönderimi yapın — geri alınamaz bir işlem."
                        }
                        className="h-8 rounded bg-sage-deep px-2.5 text-[12px] font-semibold text-card hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Kuyruğa al
                      </button>

                      <button
                        type="button"
                        disabled={anyBusy}
                        onClick={() => {
                          setIsAdding(false);
                          setEditing(campaign);
                        }}
                        className="h-8 rounded border border-border-light px-2.5 text-[12px] text-text-main hover:bg-surface-subtle disabled:opacity-50"
                      >
                        Düzenle
                      </button>

                      <button
                        type="button"
                        disabled={anyBusy}
                        onClick={() => remove(campaign)}
                        className="h-8 rounded border border-status-danger-fg/40 px-2.5 text-[12px] text-status-danger-fg hover:bg-status-danger-bg disabled:opacity-50"
                      >
                        Sil
                      </button>
                    </>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {(editing || isAdding) && (
        <CampaignForm
          campaign={editing}
          languages={languages}
          busy={anyBusy}
          onCancel={() => {
            setEditing(null);
            setIsAdding(false);
          }}
          onSave={save}
        />
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: CampaignStatus }) {
  const isQueued = status === "Queued";

  return (
    <span
      className={`inline-flex h-[22px] items-center gap-1.5 rounded-badge px-2 text-[11px] font-semibold ${
        isQueued ? "bg-status-success-bg text-status-success-fg" : "bg-surface-subtle text-text-muted"
      }`}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {isQueued ? "Kuyruğa alındı" : "Taslak"}
    </span>
  );
}

function CampaignForm({
  campaign,
  languages,
  busy,
  onCancel,
  onSave,
}: {
  campaign: NewsletterCampaign | null;
  languages: LanguageDto[];
  busy: boolean;
  onCancel: () => void;
  onSave: (body: UpsertCampaignBody, id: number | null) => void;
}) {
  const [internalName, setInternalName] = useState(campaign?.internalName ?? "");

  const [texts, setTexts] = useState(() =>
    languages.map((l) => {
      const existing = campaign?.texts.find((t) => t.languageId === l.id);
      return {
        languageId: l.id,
        languageName: l.nativeName,
        isRtl: l.isRtl,
        subject: existing?.subject ?? "",
        body: existing?.body ?? "",
      };
    }),
  );

  const inputClass =
    "h-input w-full rounded border border-border-light bg-card px-3 text-[13px] text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:bg-surface-subtle";

  const hasComplete = texts.some((t) => t.subject.trim() && t.body.trim());

  return (
    <section className="rounded border border-sage-deep/40 bg-card p-5">
      <h3 className="text-[14px] font-semibold text-text-main">
        {campaign ? "Gönderiyi düzenle" : "Yeni gönderi"}
      </h3>

      <div className="mt-4">
        <label
          htmlFor="campaign-name"
          className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted"
        >
          Panel adı
        </label>
        <input
          id="campaign-name"
          type="text"
          maxLength={150}
          value={internalName}
          disabled={busy}
          placeholder="Eylül 2026 hasat duyurusu"
          onChange={(e) => setInternalName(e.target.value)}
          className={inputClass}
        />
        <p className="mt-1 text-[11px] text-text-muted">
          Yalnızca panelde görünür; alıcı bunu görmez.
        </p>
      </div>

      <div className="mt-5 space-y-4">
        {texts.map((text, index) => (
          <div key={text.languageId} className="rounded border border-border-light bg-surface-subtle p-3">
            <p className="mb-2 text-[12px] font-semibold text-text-main">{text.languageName}</p>

            <input
              type="text"
              maxLength={300}
              aria-label={`${text.languageName} konu`}
              placeholder="Konu"
              value={text.subject}
              disabled={busy}
              dir={text.isRtl ? "rtl" : "ltr"}
              onChange={(e) =>
                setTexts(texts.map((t, i) => (i === index ? { ...t, subject: e.target.value } : t)))
              }
              className={inputClass}
            />

            <textarea
              rows={8}
              maxLength={20000}
              aria-label={`${text.languageName} gövde`}
              placeholder="Düz metin gövde"
              value={text.body}
              disabled={busy}
              dir={text.isRtl ? "rtl" : "ltr"}
              onChange={(e) =>
                setTexts(texts.map((t, i) => (i === index ? { ...t, body: e.target.value } : t)))
              }
              className="mt-2 w-full resize-y rounded border border-border-light bg-card px-3 py-2 text-[13px] leading-6 text-text-main focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2 disabled:bg-surface-subtle"
            />
          </div>
        ))}
      </div>

      <p className="mt-3 text-[11px] leading-5 text-text-muted">
        Gövde DÜZ METİNDİR; HTML kullanılmaz. Çıkış bağlantısı her e-postanın sonuna
        <span className="font-medium text-text-main"> otomatik</span> eklenir — yazmanıza
        gerek yok ve unutulması mümkün değil. Konu VEYA gövdesi boş bırakılan dil hiç
        kaydedilmez; o dildeki abone varsayılan dile düşer.
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="h-9 rounded border border-border-light px-3 text-[13px] font-medium text-text-main hover:bg-surface-subtle disabled:opacity-50"
        >
          Vazgeç
        </button>
        <button
          type="button"
          disabled={busy || !hasComplete || internalName.trim().length === 0}
          title={hasComplete ? undefined : "En az bir dilde hem konu hem gövde girilmelidir."}
          onClick={() =>
            onSave(
              {
                internalName: internalName.trim(),
                texts: texts.map((t) => ({
                  languageId: t.languageId,
                  subject: t.subject.trim() || null,
                  body: t.body.trim() || null,
                })),
              },
              campaign?.id ?? null,
            )
          }
          className="h-9 rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary disabled:cursor-not-allowed disabled:opacity-50"
        >
          Kaydet
        </button>
      </div>
    </section>
  );
}

/** Ayrıştırılamayan damga OLDUĞU GİBİ döner; tarih uydurulmaz. */
function formatDate(iso: string | null): string {
  if (!iso) return "—";

  const match = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(iso);
  if (!match) return iso;

  const [, y, mo, d, h, mi] = match;
  return `${d}.${mo}.${y} ${h}:${mi}`;
}
