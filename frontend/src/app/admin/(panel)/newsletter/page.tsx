import type { Metadata } from "next";
import { apiGet } from "@/lib/api";
import type {
  AuthenticatedUser,
  LanguageDto,
  NewsletterCampaign,
  SubscriberListItem,
  SubscriberSummary,
  SystemStatus,
} from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";
import { MetricStrip, type Metric } from "@/components/admin/MetricStrip";
import { SectionCard } from "@/components/admin/products/FormField";
import { CampaignEditor } from "@/components/admin/newsletter/CampaignEditor";
import { SubscriberTable } from "@/components/admin/newsletter/SubscriberTable";

export const metadata: Metadata = {
  title: "Bülten · US Garlic Land",
};

/**
 * Bülten — kasa: E-Bulten §6.
 *
 * ── ELLE ABONE EKLEME YOK ────────────────────────────────────────────────
 * Kasa §6: "Panelde ELLE ABONE EKLEME özelliği bulunmamalı — elle eklenen
 * adres, izni olmayan adrestir." Bu ekranda böyle bir düğme yok ve backend'de
 * de böyle bir uç yok; eksiklik değil, kural.
 *
 * ── LİSTE SAF KİŞİSEL VERİ ───────────────────────────────────────────────
 * Kasa §5: "ticari değeri olduğu için sızıntı hedefidir." Uçlar Admin'e özel
 * (SettingsWrite) ve kenar çubuğu öğesi de yalnızca Admin'e çiziliyor.
 */
export default async function NewsletterScreen() {
  const [meResult, summaryResult, subscribersResult, campaignsResult, languagesResult, statusResult] =
    await Promise.all([
      apiGet<AuthenticatedUser>("/api/auth/me"),
      apiGet<SubscriberSummary>("/api/newsletter/summary"),
      apiGet<SubscriberListItem[]>("/api/newsletter/subscribers"),
      apiGet<NewsletterCampaign[]>("/api/newsletter/campaigns"),
      apiGet<LanguageDto[]>("/api/languages"),
      apiGet<SystemStatus>("/api/system/status"),
    ]);

  const userInitials = meResult.ok ? meResult.data.initials : "?";
  const languages = languagesResult.ok ? languagesResult.data.filter((l) => l.isActive) : [];
  const emailReady = statusResult.ok ? statusResult.data.configuration.email.isConfigured : false;

  const metrics: Metric[] = [
    {
      label: "Doğrulanmış abone",
      value: summaryResult.ok ? String(summaryResult.data.activeCount) : "—",
      hint: "Yalnızca bunlara gönderim yapılır",
      unavailable: !summaryResult.ok,
    },
    {
      label: "Onay bekleyen",
      value: summaryResult.ok ? String(summaryResult.data.pendingCount) : "—",
      hint: "Doğrulama bağlantısına henüz tıklamadı",
      tone: summaryResult.ok && summaryResult.data.pendingCount > 0 ? "warning" : "default",
      unavailable: !summaryResult.ok,
    },
    {
      label: "Çıkmış",
      value: summaryResult.ok ? String(summaryResult.data.unsubscribedCount) : "—",
      hint: "Kayıt silinmez, işaretlenir",
      unavailable: !summaryResult.ok,
    },
  ];

  return (
    <>
      <Topbar
        title="Bülten"
        crumbs={[{ label: "Panel", href: "/admin/dashboard" }, { label: "Bülten" }]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1100px] space-y-6 p-6">
        <MetricStrip metrics={metrics} />

        {!emailReady && (
          /*
           * Kasa §4.1: çift onay doğrulama e-postası gerektiriyor. SMTP
           * yokken abonelik formu public sitede HİÇ GÖSTERİLMİYOR; bunun
           * neden böyle olduğunu söylemek bu ekranın işi — yoksa yönetici
           * "form nerede" diye arar.
           */
          <p
            role="alert"
            className="rounded border border-status-warning-fg/40 bg-status-warning-bg px-4 py-2.5 text-[12px] leading-6 text-status-warning-fg"
          >
            <span className="font-semibold">E-posta gönderimi yapılandırılmamış.</span>{" "}
            Abonelik formu sitede <span className="font-medium">gösterilmiyor</span>: çift onay
            doğrulama e-postası gerektiriyor ve gitmeyecek bir e-posta için ziyaretçiye
            &quot;doğrulama gönderdik&quot; demek olurdu. Gönderi hazırlanabilir ama kuyruğa
            alınsa da yola çıkmaz. Ayarlar → E-posta gönderimi bölümüne bakın.
          </p>
        )}

        <SectionCard
          id="gonderiler"
          title="Gönderiler"
          description="Bülten metni dil başına hazırlanır; abonenin dili yoksa varsayılan dile düşülür."
        >
          {campaignsResult.ok && languages.length > 0 ? (
            <CampaignEditor
              campaigns={campaignsResult.data}
              languages={languages}
              activeSubscribers={summaryResult.ok ? summaryResult.data.activeCount : 0}
              adminEmail={meResult.ok ? meResult.data.email : ""}
            />
          ) : (
            <p className="rounded border border-border-light bg-surface-subtle px-3 py-6 text-center text-[13px] text-text-muted">
              {campaignsResult.ok ? "Dil listesi okunamadı." : campaignsResult.error}
            </p>
          )}
        </SectionCard>

        <SectionCard
          id="aboneler"
          title="Aboneler"
          description="Panelden elle abone EKLENEMEZ — elle eklenen adres, izni olmayan adrestir."
        >
          {subscribersResult.ok ? (
            <SubscriberTable subscribers={subscribersResult.data} />
          ) : (
            <p className="rounded border border-border-light bg-surface-subtle px-3 py-6 text-center text-[13px] text-text-muted">
              {subscribersResult.error}
            </p>
          )}
        </SectionCard>

        <p className="text-[11px] leading-5 text-text-muted">
          Her abonenin rıza kaydı tutulur: ne zaman, hangi formdan ve hangi metni onaylayarak.
          Bir şikâyet durumunda izni gösterebilmenin tek yolu bu kayıttır. Çıkan abone
          silinmez, işaretlenir — aksi halde aynı adres yeniden eklenebilir ve çıkış talebi
          unutulmuş olurdu.
        </p>
      </main>
    </>
  );
}
