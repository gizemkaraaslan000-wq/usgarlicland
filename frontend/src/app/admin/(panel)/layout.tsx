import Link from "next/link";
import { redirect } from "next/navigation";
import { apiGet } from "@/lib/api";
import { LOGIN_PATH } from "@/lib/auth";
import type { AuthenticatedUser, ContactInboxSummary } from "@/lib/api-types";
import { readMaintenanceState } from "@/lib/maintenance";
import { Sidebar } from "@/components/admin/Sidebar";

/**
 * Panel kabuğu.
 *
 * NOT — dosya yolundaki (panel): Next.js "route group"udur ve URL'e YANSIMAZ.
 * Sayfa hâlâ /admin/dashboard adresinde. Gruba ihtiyaç var çünkü /admin/login
 * bu kabuğu (sidebar + topbar) ALMAMALI; giriş ekranında navigasyon göstermek
 * hem anlamsız hem de henüz kimliği olmayan kullanıcıya panel yapısını sızdırır.
 *
 * Kullanıcı bilgisi burada, SUNUCUDA çekilir: jeton httpOnly çerezde olduğu için
 * istemci JavaScript'i ona erişemez. /api/auth/me aynı zamanda ikinci bir kapı —
 * middleware jetonun süresine bakar, burası jetonun gerçekten geçerli olduğunu
 * API'ye sorar.
 */
export default async function PanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  /*
   * Bakım durumu kimlikle BİRLİKTE, paralel okunur.
   *
   * Anonim public uçtan okunuyor (panel ucu değil): panel ucunun GET'i ayar
   * satırı yoksa onu OLUŞTURUR, ve her panel ekranının açılışında yazma
   * yapmak istemiyoruz. Uç yanıt vermezse `null` döner; şerit çizilmez,
   * durum UYDURULMAZ.
   */
  const [result, maintenance] = await Promise.all([
    apiGet<AuthenticatedUser>("/api/auth/me"),
    readMaintenanceState(),
  ]);

  if (!result.ok) {
    // 401/403: jeton geçersiz. Middleware kaçırmışsa son savunma burasıdır.
    if (result.status === 401 || result.status === 403) redirect(LOGIN_PATH);

    // Backend ayakta değil: kullanıcıyı login'e atmak yanıltıcı olur
    // (şifresi doğru, sunucu kapalı). Durumu açıkça söyle.
    return <BackendUnavailable message={result.error} />;
  }

  const user = result.data;

  // Geçici şifreyle açılmış oturum panele giremez (kasa Yöneticiler §4.4);
  // arka uç da bu oturuma veri uçlarını kapatıyor.
  if (user.mustChangePassword) redirect("/admin/sifre");

  // Teklif talepleri müşteri verisi taşır — arka uçtaki RfqRead ile aynı küme.
  const canReadRfq = user.roles.some((r) => r === "Admin" || r === "ExportOperator" || r === "QualityLogistics");

  /*
   * Gelen kutusu rozeti (Mesajlar §4.6). Yalnızca InboxAccess politikasındaki
   * roller (Admin, ExportOperator) için sorulur; diğerleri için `null` gider
   * ve kenar çubuğu öğeyi hiç çizmez — 403 alacak bir bağlantı sunulmaz.
   * Uç yanıt vermezse `undefined`: öğe rozetsiz durur, sayı uydurulmaz.
   */
  const canSeeInbox = user.roles.some((r) => r === "Admin" || r === "ExportOperator");
  const inboxNewCount = canSeeInbox
    ? await apiGet<ContactInboxSummary>("/api/contactmessages/summary").then((r) =>
        r.ok ? r.data.newCount : undefined,
      )
    : null;

  return (
    // admin-surface: bu sinif altindaki h1-h4 Inter'a doner.
    // Layout'ta duruyor ki ileride eklenecek her panel ekrani otomatik devralsin —
    // sayfa basina hatirlanmasi gereken bir kural olmasin.
    <div className="admin-surface min-h-screen bg-canvas">
      <Sidebar
        userFullName={user.fullName}
        userInitials={user.initials}
        userJobTitle={user.jobTitle}
        inboxNewCount={inboxNewCount}
        canManageUsers={user.roles.includes("Admin")}
        canReadRfq={canReadRfq}
      />

      <div className="md:pl-sidebar">
        {maintenance?.isEnabled && <MaintenanceRibbon />}
        {children}
      </div>
    </div>
  );
}

/**
 * Bakım modu şeridi — kasa: Bakim-Modu §4.5.
 *
 * HER panel ekranında görünür, yalnızca Ayarlar'da değil. Sebebi somut:
 * yönetici siteyi kapatıp içerik düzenlemeye geçer, işi biter, siteyi açmayı
 * UNUTUR. Kendisi oturumu olduğu için siteyi normal görür (§4.4) — yani
 * hatayı fark etmesinin başka bir yolu yoktur. Şerit, unutmanın tek uyarısı.
 *
 * Kapatılabilir DEĞİL: kapatılabilen bir uyarı, ilk gün kapatılır.
 */
function MaintenanceRibbon() {
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-2 border-b border-status-warning-fg/40 bg-status-warning-bg px-6 py-2 text-[12px] leading-5 text-status-warning-fg"
    >
      <p>
        <span className="font-semibold">Site bakım modunda.</span> Ziyaretçiler bakım
        sayfasını görüyor; siz oturumunuz olduğu için siteyi normal görüyorsunuz.
      </p>
      <Link
        href="/admin/settings#bakim"
        className="font-semibold underline underline-offset-2"
      >
        Ayarlar&apos;dan kapat
      </Link>
    </div>
  );
}

function BackendUnavailable({ message }: { message: string }) {
  return (
    <div className="admin-surface flex min-h-screen items-center justify-center bg-canvas p-6">
      <div className="max-w-md rounded-lg border border-border-light bg-card p-6">
        <h1 className="text-[18px] font-semibold text-text-main">
          API&apos;ye ulaşılamıyor
        </h1>
        <p className="mt-2 text-[13px] text-text-muted">
          Panel verisi backend&apos;den geliyor ve şu an yanıt vermiyor.
        </p>
        <p className="mt-3 rounded border border-border-light bg-surface-subtle p-3 font-mono text-[11px] text-text-muted">
          {message}
        </p>
        <p className="mt-3 text-[12px] text-text-muted">
          Backend&apos;i başlatmak için:{" "}
          <span className="font-mono">
            dotnet run --project backend/src/USGarlicLand.Api
          </span>
        </p>
      </div>
    </div>
  );
}
