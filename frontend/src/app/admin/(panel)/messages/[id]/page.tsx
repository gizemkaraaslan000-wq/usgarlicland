import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { apiGet } from "@/lib/api";
import type { AuthenticatedUser, ContactMessageDetail } from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";
import { MessageStatusPill, subjectLabel } from "@/components/admin/messages/MessagePill";
import { MessageStatusForm } from "@/components/admin/messages/MessageStatusForm";
import { formatDateTime } from "@/components/admin/rfq/format";

export const metadata: Metadata = {
  title: "Mesaj · US Garlic Land",
};

/**
 * Mesaj detayı — /admin/messages/[id].
 *
 * SOL: ziyaretçinin yazdığı (salt okunur; PUT gövdesi zaten kabul etmez).
 * Gövde `whitespace-pre-wrap` ile basılır: satır sonları korunur, HTML
 * ÇALIŞMAZ — React her metni kaçışlar (kasa §4.2 / §14).
 * SAĞ: operatörün işi (durum, not, arşiv) — istemci bileşeni.
 *
 * "Yanıtla" butonu bir mailto: bağlantısıdır (kasa §4.5: yanıt e-postayla).
 * Konu satırı gönderenin adını taşır ki operatörün posta kutusunda iz sürülsün.
 */
export default async function MessageDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const messageId = Number(id);
  if (!Number.isInteger(messageId) || messageId <= 0) notFound();

  const [detailResult, meResult] = await Promise.all([
    apiGet<ContactMessageDetail>(`/api/contactmessages/${messageId}`),
    apiGet<AuthenticatedUser>("/api/auth/me"),
  ]);

  const userInitials = meResult.ok ? meResult.data.initials : "?";

  if (!detailResult.ok) {
    if (detailResult.status === 404) notFound();
    return (
      <>
        <Topbar
          title="Mesaj"
          crumbs={[{ label: "Panel", href: "/admin/dashboard" }, { label: "Mesajlar", href: "/admin/messages" }, { label: `#${messageId}` }]}
          userInitials={userInitials}
        />
        <main className="mx-auto max-w-[1440px] p-6">
          <div className="rounded border border-border-light bg-card px-6 py-12 text-center">
            <p className="text-[15px] font-medium text-status-danger-fg">
              {detailResult.status === 403 ? "Bu mesaj için yetkiniz yok" : "Mesaj yüklenemedi"}
            </p>
            <p className="mx-auto mt-2 max-w-md rounded border border-border-light bg-surface-subtle p-3 font-mono text-[11px] text-text-muted">
              {detailResult.error}
            </p>
          </div>
        </main>
      </>
    );
  }

  const m = detailResult.data;
  const mailto = `mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(`Re: ${subjectLabel(m.subject)} — ${m.fullName}`)}`;

  return (
    <>
      <Topbar
        title={m.fullName}
        crumbs={[{ label: "Panel", href: "/admin/dashboard" }, { label: "Mesajlar", href: "/admin/messages" }, { label: `#${m.id}` }]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1440px] p-6">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Link href="/admin/messages" className="text-[13px] text-text-muted underline-offset-4 hover:text-text-main hover:underline">
            ← Gelen kutusu
          </Link>
          <span className="text-text-faint">·</span>
          <MessageStatusPill status={m.status} />
          <span className="text-[12px] text-text-muted tabular-nums">{formatDateTime(m.createdAt)}</span>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          {/* ── SOL: ziyaretçi ── */}
          <div className="space-y-6">
            <section aria-labelledby="msg-body-title" className="rounded border border-border-light bg-card">
              <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border-light px-5 py-4">
                <div className="min-w-0">
                  <h2 id="msg-body-title" className="text-[15px] font-semibold text-text-main">
                    {subjectLabel(m.subject)}
                  </h2>
                  <p className="mt-0.5 text-[12px] text-text-muted">
                    {m.fullName}
                    {m.company && <> · {m.company}</>} ·{" "}
                    <a href={`mailto:${m.email}`} className="font-mono underline-offset-4 hover:underline" dir="ltr">
                      {m.email}
                    </a>
                    {m.phone && (
                      <>
                        {" "}· <span className="font-mono" dir="ltr">{m.phone}</span>
                      </>
                    )}
                  </p>
                </div>

                <a
                  href={mailto}
                  className="inline-flex h-9 shrink-0 items-center rounded bg-sage-deep px-4 text-[13px] font-semibold text-card transition-colors duration-[120ms] hover:bg-sage-secondary"
                >
                  E-postayla yanıtla
                </a>
              </header>

              <div className="px-5 py-5">
                <p className="whitespace-pre-wrap break-words text-[14px] leading-7 text-text-main">{m.message}</p>
              </div>
            </section>

            <section aria-labelledby="msg-meta-title" className="rounded border border-border-light bg-card">
              <header className="border-b border-border-light px-5 py-3">
                <h2 id="msg-meta-title" className="text-[13px] font-semibold text-text-main">Kayıt bilgisi</h2>
              </header>
              <dl className="grid gap-x-6 gap-y-3 px-5 py-4 text-[13px] sm:grid-cols-2">
                <Row label="KVKK onayı">
                  {m.kvkkConsent ? `Verildi · ${formatDateTime(m.consentAt) ?? "—"}` : "Verilmedi"}
                </Row>
                <Row label="Formun dili">{m.submittedLanguageCode?.toUpperCase() ?? "bilinmiyor"}</Row>
                <Row label="Gönderim">{formatDateTime(m.createdAt) ?? "—"}</Row>
                <Row label="Son güncelleme">{formatDateTime(m.updatedAt) ?? "—"}</Row>
                <Row label="İlgilenen">{m.handledByFullName ?? "—"}</Row>
                <Row label="Yanıt zamanı">{formatDateTime(m.repliedAt) ?? "—"}</Row>
                <Row label="IP adresi">
                  <span className="font-mono text-[12px]" dir="ltr">{m.ipAddress ?? "—"}</span>
                </Row>
                <Row label="Tarayıcı">
                  <span className="break-all font-mono text-[11px] text-text-muted" dir="ltr">{m.userAgent ?? "—"}</span>
                </Row>
              </dl>
            </section>
          </div>

          {/* ── SAĞ: operatör ── */}
          <div className="lg:sticky lg:top-6 lg:self-start">
            <MessageStatusForm messageId={m.id} status={m.status} internalNotes={m.internalNotes} updatedAt={m.updatedAt} />
          </div>
        </div>
      </main>
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">{label}</dt>
      <dd className="mt-0.5 break-words text-text-main">{children}</dd>
    </div>
  );
}
