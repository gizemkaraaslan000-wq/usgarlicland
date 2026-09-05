import type { Metadata } from "next";
import { apiGet } from "@/lib/api";
import type { AuthenticatedUser } from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";

export const metadata: Metadata = {
  title: "Ayarlar · US Garlic Land",
};

/**
 * Ayarlar — YER TUTUCU.
 *
 * Medya ekranından FARKI şudur ve sayfa bunu açıkça söyler: orada altyapı
 * hazırdı, yalnızca arayüz eksikti. Burada arayüzün konuşacağı bir API ucu da
 * YOK — tablolar InitialCreate migration'ında açıldı, ama okuyup yazacak controller
 * yazılmadı (ROADMAP 2.11, "✗ Yazılmadı").
 *
 * Bu ayrımı gizleyip iki ekranı da "yakında" diye göstermek, sırada ne olduğunu
 * bilmesi gereken operatöre yanlış bir iş sırası önerir.
 */
export default async function SettingsPage() {
  const meResult = await apiGet<AuthenticatedUser>("/api/auth/me");
  const userInitials = meResult.ok ? meResult.data.initials : "?";

  return (
    <>
      <Topbar
        title="Ayarlar"
        crumbs={[{ label: "Panel", href: "/admin/dashboard" }, { label: "Ayarlar" }]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1440px] p-6">
        <section className="mx-auto max-w-2xl rounded border border-border-light bg-card p-8">
          <SettingsIcon />

          <h2 className="mt-4 text-[17px] font-semibold text-text-main">
            Bu ekran henüz yazılmadı
          </h2>

          <p className="mt-2 text-[13px] leading-relaxed text-text-muted">
            Ayarlar ekranı, sitenin her yerinde tekrarlanan kurum bilgilerini tek
            yerden yönetecek: firma künyesi ve iletişim bilgileri, çalışma saatleri,
            bildirim tercihleri ve teklif formunun davranışını belirleyen sistem
            ayarları.
          </p>

          <dl className="mt-6 divide-y divide-border-light border-y border-border-light">
            <StatusRow label="Veri modeli" state="ready" stateLabel="Hazır">
              <p>
                Tablolar <code className="font-mono text-[11px]">InitialCreate</code>{" "}
                migration&apos;ında oluşturuldu:{" "}
                <code className="font-mono text-[11px]">CompanySettings</code>,{" "}
                <code className="font-mono text-[11px]">SystemSettings</code>,{" "}
                <code className="font-mono text-[11px]">BusinessHours</code>,{" "}
                <code className="font-mono text-[11px]">NotificationSettings</code>.
              </p>
            </StatusRow>

            <StatusRow label="Backend ucu" state="missing" stateLabel="Yazılmadı">
              <p>
                Bu tabloları okuyup yazan bir controller HENÜZ YOK — yol haritasında
                2.11 olarak duruyor. Yani bu ekranı şimdi yazmanın bir anlamı olmaz;
                bağlanacağı uç önce açılmalı.
              </p>
            </StatusRow>
          </dl>

          <div className="mt-6">
            <h3 className="text-[13px] font-semibold text-text-main">
              O zamana kadar
            </h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-text-muted">
              Kurum bilgileri panelden düzenlenemiyor; değişmesi gerekiyorsa
              veritabanındaki ilgili satır doğrudan güncellenmeli. Panelin arayüz
              dili ile sitenin içerik dilleri bu ekrandan bağımsızdır: içerik
              çevirileri Çeviriler ekranından yönetilmeye devam ediyor.
            </p>
          </div>
        </section>
      </main>
    </>
  );
}

/**
 * Durum satırı: etiket + rozet + açıklama.
 *
 * Rozet renk TAŞIMAZ tek başına — her zaman bir KELİME ("Hazır" / "Yazılmadı")
 * ve 6px'lik bir nokta ile birlikte gelir (DESIGN_SYSTEM.md §5.1).
 */
function StatusRow({
  label,
  state,
  stateLabel,
  children,
}: {
  label: string;
  state: "ready" | "missing";
  stateLabel: string;
  children: React.ReactNode;
}) {
  return (
    <div className="py-4">
      <dt className="flex items-center gap-2">
        <span className="text-[13px] font-semibold text-text-main">{label}</span>
        <span
          className={[
            "inline-flex h-[22px] items-center gap-1.5 rounded-badge px-2 text-[11px] font-semibold",
            state === "ready"
              ? "bg-status-success-bg text-status-success-fg"
              : "border border-border-light bg-surface-subtle text-text-muted",
          ].join(" ")}
        >
          <span
            aria-hidden
            className={[
              "size-1.5 rounded-full",
              state === "ready" ? "bg-status-success-fg" : "bg-text-muted",
            ].join(" ")}
          />
          {stateLabel}
        </span>
      </dt>
      <dd className="mt-1.5 text-[13px] leading-relaxed text-text-muted">
        {children}
      </dd>
    </div>
  );
}

/** İnce çizgili boş durum ikonu — illüstrasyon değil, ikon. */
function SettingsIcon() {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden
      className="size-10 text-text-faint"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.25}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M8 15h32M8 24h32M8 33h32" />
      <circle cx="18" cy="15" r="3.5" />
      <circle cx="30" cy="24" r="3.5" />
      <circle cx="20" cy="33" r="3.5" />
    </svg>
  );
}
