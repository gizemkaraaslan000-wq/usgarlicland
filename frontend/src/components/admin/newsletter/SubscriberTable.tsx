"use client";

import { useState } from "react";
import type { SubscriberListItem, SubscriberStatus } from "@/lib/api-types";

/**
 * Abone listesi — kasa: E-Bulten §6.
 *
 * ── RIZA KAYDI GÖRÜNÜR ───────────────────────────────────────────────────
 * Kasa §4.1 izni ispatlamak için dört bilgi istiyor: hangi adres, ne zaman,
 * hangi formdan, hangi metni onaylayarak. Dördü de tabloda; "onaylanan metin"
 * satır açılarak okunur çünkü uzun ve her satırda göstermek listeyi okunmaz
 * hale getirirdi.
 *
 * ── DIŞA AKTARMA YOK ─────────────────────────────────────────────────────
 * Kasa §5: "Dışa aktarma yetkisi AYRILMALI VE LOGLANMALI." Ayrı yetki ve
 * denetim kaydı kurulmadı, bu yüzden düğme de yok — loglanmayan bir dışa
 * aktarma, listenin nereye gittiğinin kaydını hiç tutmamak demek.
 */
export function SubscriberTable({ subscribers }: { subscribers: SubscriberListItem[] }) {
  const [filter, setFilter] = useState<SubscriberStatus | "all">("all");
  const [openId, setOpenId] = useState<number | null>(null);

  const rows = filter === "all" ? subscribers : subscribers.filter((s) => s.status === filter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1">
        {(
          [
            ["all", "Tümü"],
            ["Active", "Doğrulanmış"],
            ["PendingConfirmation", "Onay bekleyen"],
            ["Unsubscribed", "Çıkmış"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            aria-pressed={filter === value}
            className={`h-8 rounded px-3 text-[12px] transition-colors duration-[120ms] ${
              filter === value
                ? "bg-sage-deep font-semibold text-card"
                : "border border-border-light text-text-main hover:bg-surface-subtle"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="rounded border border-border-light bg-surface-subtle px-3 py-8 text-center text-[13px] text-text-muted">
          {subscribers.length === 0
            ? "Henüz abone yok. Aboneler yalnızca sitedeki formdan, kendi onaylarıyla eklenir."
            : "Bu süzgeçte kayıt yok."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded border border-border-light">
          <table className="w-full min-w-[720px] text-[13px]">
            <thead>
              <tr className="border-b border-border-light bg-surface-subtle text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
                <th className="px-4 py-2.5 font-semibold">E-posta</th>
                <th className="px-4 py-2.5 font-semibold">Durum</th>
                <th className="px-4 py-2.5 font-semibold">Kayıt</th>
                <th className="px-4 py-2.5 font-semibold">Dil</th>
                <th className="px-4 py-2.5 font-semibold">Kaynak</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-row-rule">
              {rows.map((subscriber) => (
                <Row
                  key={subscriber.id}
                  subscriber={subscriber}
                  isOpen={openId === subscriber.id}
                  onToggle={() => setOpenId(openId === subscriber.id ? null : subscriber.id)}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Row({
  subscriber,
  isOpen,
  onToggle,
}: {
  subscriber: SubscriberListItem;
  isOpen: boolean;
  onToggle: () => void;
}) {
  return (
    <>
      <tr className="hover:bg-surface-subtle">
        <td className="px-4 py-3">
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={isOpen}
            className="text-start font-medium text-text-main underline-offset-2 hover:underline"
          >
            {subscriber.email}
          </button>
        </td>
        <td className="px-4 py-3">
          <StatusBadge status={subscriber.status} />
        </td>
        <td className="px-4 py-3 text-text-muted">{formatDate(subscriber.subscribedAt)}</td>
        <td className="px-4 py-3 font-mono text-[12px] text-text-muted">
          {subscriber.languageCode.toUpperCase()}
        </td>
        <td className="px-4 py-3 text-text-muted">{subscriber.signupSource ?? "—"}</td>
      </tr>

      {isOpen && (
        <tr>
          <td colSpan={5} className="bg-surface-subtle px-4 py-3">
            <dl className="grid grid-cols-1 gap-3 text-[12px] md:grid-cols-2">
              <div>
                <dt className="font-semibold text-text-muted">Onaylandığı an</dt>
                <dd className="mt-0.5 text-text-main">
                  {subscriber.confirmedAt ? formatDate(subscriber.confirmedAt) : "Onaylanmadı"}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-text-muted">Çıkış</dt>
                <dd className="mt-0.5 text-text-main">
                  {subscriber.unsubscribedAt ? formatDate(subscriber.unsubscribedAt) : "—"}
                </dd>
              </div>
              <div className="md:col-span-2">
                <dt className="font-semibold text-text-muted">Onaylanan metin (rıza kanıtı)</dt>
                <dd className="mt-0.5 leading-6 text-text-main">
                  {subscriber.consentText ?? (
                    <span className="text-status-warning-fg">
                      Kayıtlı değil — bu kayıt rıza metni saklanmaya başlamadan önce
                      oluşturulmuş olabilir.
                    </span>
                  )}
                </dd>
              </div>
            </dl>
          </td>
        </tr>
      )}
    </>
  );
}

/** Rozet renk TAŞIMAZ tek başına: nokta + KELİME (DESIGN_SYSTEM.md §5.1). */
function StatusBadge({ status }: { status: SubscriberStatus }) {
  const map = {
    Active: { label: "Doğrulanmış", bg: "bg-status-success-bg", fg: "text-status-success-fg" },
    PendingConfirmation: {
      label: "Onay bekliyor",
      bg: "bg-status-warning-bg",
      fg: "text-status-warning-fg",
    },
    Unsubscribed: { label: "Çıkmış", bg: "bg-surface-subtle", fg: "text-text-muted" },
  } as const;

  const tone = map[status];

  return (
    <span
      className={`inline-flex h-[22px] items-center gap-1.5 rounded-badge px-2 text-[11px] font-semibold ${tone.bg} ${tone.fg}`}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {tone.label}
    </span>
  );
}

/** Ayrıştırılamayan damga OLDUĞU GİBİ döner; tarih uydurulmaz. */
function formatDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(iso);
  if (!match) return iso;

  const [, y, mo, d, h, mi] = match;
  return `${d}.${mo}.${y} ${h}:${mi}`;
}
