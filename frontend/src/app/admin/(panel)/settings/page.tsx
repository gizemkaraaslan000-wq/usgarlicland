import Link from "next/link";
import type { Metadata } from "next";
import { apiGet } from "@/lib/api";
import type {
  AuthenticatedUser,
  CookieConsentSettings,
  MaintenanceSettings,
  SystemStatus,
} from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";
import { MetricStrip, type Metric } from "@/components/admin/MetricStrip";
import { CookieConsentCard } from "@/components/admin/settings/CookieConsentCard";
import { MaintenanceCard } from "@/components/admin/settings/MaintenanceCard";
import { readSitemapSummary } from "@/lib/sitemap";
import { SectionCard } from "@/components/admin/products/FormField";

export const metadata: Metadata = {
  title: "Ayarlar · US Garlic Land",
};

/**
 * Ayarlar — sistem durumu ve yürürlükteki yapılandırma.
 *
 * ── EKRAN NEDEN SALT OKUNUR ──────────────────────────────────────────────
 * Firma künyesini, çalışma saatlerini ve bildirim tercihlerini panelden YAZAN
 * uçlar henüz yok (ROADMAP 2.11). Düzenlenebilir görünen ama kaydedince hata
 * veren bir form, ekranda hiç form olmamasından kötüdür: operatör değişikliği
 * kaydettiğini sanır. Bu yüzden her değer okunur biçimde gösterilir ve nereden
 * değiştirileceği açıkça yazılır.
 *
 * ── VERİ TEK ÇAĞRIDAN GELİR ──────────────────────────────────────────────
 * GET /api/system/status; sürüm, veritabanı ve yapılandırma aynı ANIN
 * görüntüsüdür. Üç ayrı uç, üç farklı ana ait sayılar gösterirdi.
 */
export default async function SettingsPage() {
  const [statusResult, meResult, cookieResult, maintenanceResult] = await Promise.all([
    apiGet<SystemStatus>("/api/system/status"),
    apiGet<AuthenticatedUser>("/api/auth/me"),
    apiGet<CookieConsentSettings>("/api/cookieconsent"),
    apiGet<MaintenanceSettings>("/api/maintenance"),
  ]);

  // Kasa Sitemap §6: "Panelde en değerli bilgi URL sayısıdır — 4 URL gören
  // yönetici bir şeylerin eksik olduğunu anlar."
  const sitemap = await readSitemapSummary();

  const userInitials = meResult.ok ? meResult.data.initials : "?";

  /*
   * Yazılabilir kartlar YALNIZCA Admin'e çizilir.
   *
   * Okuma yetkisi AdminPanel (tüm panel rolleri), yazma yetkisi SettingsWrite
   * (yalnızca Admin). İkisini ayırmazsak Kalite & Lojistik rolündeki bir
   * kullanıcı formu doldurur, "Kaydet"e basar ve 403 alır — ölçüldü. Yetkisi
   * olmayana çalışmayan bir düğme göstermek, düğmeyi hiç göstermemekten kötü.
   */
  const canWriteSettings = meResult.ok && meResult.data.roles.includes("Admin");

  if (!statusResult.ok) {
    return (
      <>
        <Topbar
          title="Ayarlar"
          crumbs={[{ label: "Panel", href: "/admin/dashboard" }, { label: "Ayarlar" }]}
          userInitials={userInitials}
        />
        <main className="mx-auto max-w-[1440px] p-6">
          <div className="rounded border border-border-light bg-card px-6 py-12 text-center">
            <p className="text-[15px] font-medium text-status-danger-fg">
              Sistem durumu okunamadı
            </p>
            <p className="mx-auto mt-2 max-w-md rounded border border-border-light bg-surface-subtle p-3 font-mono text-[11px] text-text-muted">
              {statusResult.error}
            </p>
          </div>
        </main>
      </>
    );
  }

  const { application, database, configuration, company } = statusResult.data;

  const isProduction = application.environment === "Production";
  const hasPending = database.pendingMigrations.length > 0;

  const metrics: Metric[] = [
    {
      label: "Sürüm",
      value: application.version,
      hint: application.name,
    },
    {
      label: "Ortam",
      value: application.environment,
      /*
       * Üretim dışı bir ortamda çalışmak HATA DEĞİLDİR, ama panelde görünen
       * her sayının hangi veritabanından geldiğini belirler. Uyarı tonu
       * "yanlış" demiyor, "dikkat et" diyor.
       */
      hint: isProduction ? "Canlı yapılandırma" : "Üretim ortamı değil",
      tone: isProduction ? "default" : "warning",
    },
    {
      label: "Veritabanı",
      value: database.canConnect ? "Bağlı" : "Kapalı",
      hint: database.databaseName ?? "Veritabanı adı okunamadı",
      tone: database.canConnect ? "default" : "warning",
    },
    {
      label: "Şema",
      value: hasPending
        ? `${database.pendingMigrations.length} bekliyor`
        : "Güncel",
      hint: `${database.appliedMigrations.length} migration uygulandı`,
      tone: hasPending ? "warning" : "default",
    },
    {
      label: "Çalışma süresi",
      value: formatUptime(application.startedAtUtc, application.serverTimeUtc),
      hint: application.startedAtUtc
        ? `Başlangıç: ${formatDateTime(application.startedAtUtc)}`
        : "Süreç başlangıcı okunamadı",
      tone: application.startedAtUtc ? "default" : "muted",
      unavailable: application.startedAtUtc === null,
    },
    /*
     * Bakım modu artık GERÇEK durumu gösterir.
     *
     * Önceden bu kutu SystemSettings.MaintenanceMode sütununu okuyordu ve o
     * sütunu hiçbir yer uygulamıyordu: panel "Açık" derken site yayındaydı.
     * Sütun kaldırıldı; kaynak, kapıların da okuduğu MaintenanceSettings.
     * Uç yanıt vermezse değer UYDURULMAZ, "—" gösterilir.
     */
    {
      label: "Bakım modu",
      value: !maintenanceResult.ok
        ? "—"
        : maintenanceResult.data.isEnabled
          ? "Açık"
          : "Kapalı",
      hint: !maintenanceResult.ok
        ? "Durum okunamadı"
        : maintenanceResult.data.isEnabled
          ? "Public site ziyaretçiye kapalı"
          : "Public site yayında",
      tone: maintenanceResult.ok && maintenanceResult.data.isEnabled ? "warning" : "default",
      unavailable: !maintenanceResult.ok,
    },
  ];

  return (
    <>
      <Topbar
        title="Ayarlar"
        crumbs={[{ label: "Panel", href: "/admin/dashboard" }, { label: "Ayarlar" }]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1440px] space-y-6 p-6">
        <MetricStrip metrics={metrics} />

        {/* Bakım modu ve çerez bandı YAZILABİLİR; ekranın geri kalanı salt okunur. */}
        {canWriteSettings && maintenanceResult.ok && (
          <MaintenanceCard settings={maintenanceResult.data} />
        )}
        {canWriteSettings && cookieResult.ok && (
          <CookieConsentCard settings={cookieResult.data} />
        )}

        {/* Ekranın kapsamı açıkça yazılır ki kimse kaydedebileceğini sanmasın. */}
        <p className="rounded border border-border-light bg-surface-subtle px-4 py-2.5 text-[12px] leading-6 text-text-muted">
          {canWriteSettings
            ? "Yukarıdaki bakım modu ve çerez bandı kartları dışında bu ekran "
            : "Bu ekran "}
          <span className="font-medium text-text-main">salt okunur</span>.
          {!canWriteSettings &&
            " Bakım modu ve çerez bandı yalnızca Admin rolünden değiştirilebilir."}{" "}
          Değerler
          sunucunun o an kullandığı yapılandırmadan okunur; diğer alanlar için
          panelden yazan uçlar henüz açılmadı. Firma künyesi ve sistem ayarları
          değişecekse veritabanındaki ilgili satır, ortam ayarları ise sunucunun
          ortam değişkenleri güncellenmelidir.
        </p>

        {hasPending && (
          <div
            role="alert"
            className="rounded border border-status-warning-fg/40 bg-status-warning-bg px-4 py-3 text-[13px] leading-6 text-status-warning-fg"
          >
            <p className="font-semibold">Veritabanı şeması koddan geride</p>
            <p className="mt-1">
              Uygulanmamış migration:{" "}
              <span className="font-mono">
                {database.pendingMigrations.join(", ")}
              </span>
              . Dağıtımdan sonra <span className="font-mono">dotnet ef database update</span>{" "}
              çalıştırılmadıysa panel ve site beklenmedik hatalar verebilir.
            </p>
          </div>
        )}

        {/* ── Veritabanı ── */}
        <SectionCard
          id="veritabani"
          title="Veritabanı"
          description="Bağlantı, şema sürümü ve ana tabloların satır sayıları."
        >
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <dl className="divide-y divide-row-rule">
              <Row term="Sağlayıcı" mono>
                {shortProvider(database.provider)}
              </Row>
              <Row term="Sunucu" mono>
                {database.serverName ?? <Unknown hint="Okunamadı" />}
              </Row>
              <Row term="Veritabanı" mono>
                {database.databaseName ?? <Unknown hint="Okunamadı" />}
              </Row>
              <Row term="Bağlantı">
                <StateBadge
                  ok={database.canConnect}
                  okLabel="Bağlanılabiliyor"
                  failLabel="Bağlanılamıyor"
                />
              </Row>
              <Row term="Uygulanan migration">
                {database.appliedMigrations.length === 0 ? (
                  <Unknown hint="Hiç migration uygulanmamış" />
                ) : (
                  <span className="font-mono text-[12px]">
                    {database.appliedMigrations.at(-1)}
                    {database.appliedMigrations.length > 1 && (
                      <span className="ms-1.5 font-sans text-text-muted">
                        (+{database.appliedMigrations.length - 1} önceki)
                      </span>
                    )}
                  </span>
                )}
              </Row>
            </dl>

            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
                Tablo satır sayıları
              </p>

              {database.tables.length === 0 ? (
                <p className="rounded border border-border-light bg-surface-subtle px-3 py-6 text-center text-[13px] text-text-muted">
                  Veritabanına bağlanılamadığı için sayım yapılamadı.
                </p>
              ) : (
                <dl className="divide-y divide-row-rule border-y border-row-rule">
                  {database.tables.map((table) => (
                    <div
                      key={table.name}
                      className="flex items-center justify-between py-2"
                    >
                      <dt className="text-[13px] text-text-muted">{table.name}</dt>
                      <dd className="text-[13px] font-medium tabular-nums text-text-main">
                        {numberFormat.format(table.rowCount)}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          </div>
        </SectionCard>

        {/* ── Diller ── */}
        <SectionCard
          id="diller"
          title="İçerik dilleri"
          description="Sitenin dört içerik dili. Panelin arayüz dilinden ayrıdır."
        >
          {configuration.languages.length === 0 ? (
            <p className="text-[13px] text-text-muted">Dil kaydı bulunamadı.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-[13px]">
                <thead>
                  <tr className="border-b border-border-light text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
                    <th className="pb-2 pe-4 font-semibold">Dil</th>
                    <th className="pb-2 pe-4 font-semibold">Durum</th>
                    <th className="pb-2 pe-4 text-right font-semibold">Girilmiş</th>
                    <th className="pb-2 text-right font-semibold">Yayında</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-row-rule">
                  {configuration.languages.map((language) => (
                    <tr key={language.code}>
                      <td className="py-2.5 pe-4">
                        <span className="font-mono text-[12px] font-semibold text-text-main">
                          {language.code.toUpperCase()}
                        </span>
                        <span className="ms-2 text-text-muted">
                          {language.nativeName}
                        </span>
                        {language.isRtl && (
                          <span className="ms-2 rounded-badge bg-surface-subtle px-1.5 py-0.5 text-[10px] font-semibold text-text-muted">
                            RTL
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pe-4 text-text-muted">
                        {language.isDefault
                          ? "Kaynak dil"
                          : language.isActive
                            ? "Aktif"
                            : "Pasif"}
                      </td>
                      <td className="py-2.5 pe-4 text-right tabular-nums text-text-muted">
                        {numberFormat.format(language.valueCount)}
                      </td>
                      {/*
                        "Yayında" sayısı yalnızca Approved satırları sayar —
                        public paketin gerçekten döndürdüğü şey bu. Girilmiş
                        sayısıyla arasındaki fark, onay bekleyen iştir.
                      */}
                      <td className="py-2.5 text-right tabular-nums font-medium text-text-main">
                        {numberFormat.format(language.approvedCount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>

        {/* ── E-posta gönderimi ── */}
        <SectionCard
          id="eposta"
          title="E-posta gönderimi"
          description="Giden e-postalar kuyruğa yazılır ve arka planda gönderilir; istek içinde SMTP beklenmez."
        >
          {!configuration.email.isConfigured ? (
            /*
             * Kasa E-Bulten §12 ve bu projenin yerleşik kuralı: panel yalan
             * söylemez. SMTP yoksa "gönderildi" izlenimi HİÇBİR yerde
             * oluşmamalı; kuyruktaki satırlar da gizlenmemeli.
             */
            <p
              role="alert"
              className="rounded border border-status-warning-fg/40 bg-status-warning-bg px-3 py-2.5 text-[12px] leading-6 text-status-warning-fg"
            >
              <span className="font-semibold">SMTP yapılandırılmamış — hiçbir e-posta
              gönderilmiyor.</span>{" "}
              Teklif bildirimi, iletişim formu otomatik yanıtı ve geçici şifre e-postaları
              kuyruğa yazılıyor ama yola çıkmıyor. Sunucunun ortam değişkenlerine{" "}
              <span className="font-mono">Email__Smtp__Host</span>,{" "}
              <span className="font-mono">Email__Smtp__FromAddress</span> ve{" "}
              <span className="font-mono">Email__Smtp__Password</span> eklenmeli.
              {configuration.email.pendingCount > 0 && (
                <>
                  {" "}Kuyrukta{" "}
                  <span className="font-semibold">
                    {numberFormat.format(configuration.email.pendingCount)}
                  </span>{" "}
                  e-posta bekliyor; yapılandırma yapılınca süresi dolmamış olanlar gider.
                </>
              )}
            </p>
          ) : (
            <dl className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
              <Row term="SMTP sunucusu" mono>
                {configuration.email.smtpHost}
              </Row>
              <Row term="Gönderen adresi" mono>
                {configuration.email.fromAddress}
              </Row>
              <Row
                term="Kuyruk"
                note="Bekleyen ve başarısız satırlar arka plan işi tarafından yeniden denenir."
              >
                {numberFormat.format(configuration.email.pendingCount)} bekliyor ·{" "}
                {numberFormat.format(configuration.email.failedCount)} yeniden denenecek
              </Row>
              <Row term="Gönderilen">
                {numberFormat.format(configuration.email.sentCount)}
                {configuration.email.lastSentAt && (
                  <span className="ms-2 text-text-muted">
                    son: {formatDateTime(configuration.email.lastSentAt)}
                  </span>
                )}
              </Row>
              <Row
                term="Pazarlama yolu"
                note="Toplu gönderim işlem e-postasının teslimat itibarını etkilememeli."
                className="md:col-span-2"
              >
                {configuration.email.marketingSeparate ? (
                  "Ayrı SMTP profili tanımlı"
                ) : (
                  <span className="text-status-warning-fg">
                    Ayrı profil yok — bülten ve duyurular işlem e-postasıyla aynı sunucudan
                    gider. Toplu gönderime başlamadan önce{" "}
                    <span className="font-mono">Email__MarketingSmtp__Host</span> tanımlanmalı.
                  </span>
                )}
              </Row>
            </dl>
          )}

          {configuration.email.abandonedCount > 0 && (
            <p
              role="alert"
              className="mt-3 rounded border border-status-danger-fg/30 bg-status-danger-bg px-3 py-2 text-[12px] leading-5 text-status-danger-fg"
            >
              <span className="font-semibold">
                {numberFormat.format(configuration.email.abandonedCount)} e-posta
                gönderilemedi.
              </span>{" "}
              Deneme hakkı bitti ya da geçerlilik süresi doldu. Kayıtlar silinmedi;
              hangi e-postanın ulaşmadığı veritabanındaki{" "}
              <span className="font-mono">OutboundEmails</span> tablosundan görülebilir.
            </p>
          )}

          {configuration.email.lastError && (
            <p className="mt-3 rounded border border-border-light bg-surface-subtle px-3 py-2 font-mono text-[11px] leading-5 text-text-muted">
              Son hata: {configuration.email.lastError}
            </p>
          )}
        </SectionCard>

        {/* ── Site haritası ── */}
        <SectionCard
          id="site-haritasi"
          title="Site haritası"
          description="Arama motorlarına sunulan /sitemap.xml — yayındaki kayıtlardan otomatik üretilir, elle yönetilmez."
        >
          {sitemap.siteUrl === null ? (
            <p className="rounded border border-status-warning-fg/30 bg-status-warning-bg px-3 py-2.5 text-[12px] leading-6 text-status-warning-fg">
              <span className="font-semibold">Yayın adresi tanımlı değil.</span> Site
              haritası mutlak adres ister; <span className="font-mono">SITE_URL</span>{" "}
              tanımlanana kadar <span className="font-mono">/sitemap.xml</span> boş döner
              ve <span className="font-mono">robots.txt</span> haritayı işaret etmez.
              Uydurma bir alan adı yazmak, var olmayan sayfaları arama motoruna bildirmek
              olurdu. Yayına çıkarken sunucunun ortam değişkenlerine{" "}
              <span className="font-mono">SITE_URL=https://…</span> eklenmeli.
            </p>
          ) : (
            <dl className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
              <Row term="Yayın adresi" mono>
                {sitemap.siteUrl}
              </Row>
              <Row
                term="Haritadaki adres sayısı"
                note="Dil alternatifleri (hreflang) bu sayıya dahil değildir; her adres dört dilde bildirilir."
              >
                <span className="text-[15px] font-semibold tabular-nums">
                  {numberFormat.format(sitemap.totalUrls)}
                </span>
                <span className="ms-2 text-text-muted">
                  {sitemap.staticCount} sabit sayfa · {sitemap.productCount} ürün ·{" "}
                  {sitemap.albumCount} albüm · {sitemap.pageCount} serbest sayfa ·{" "}
                  {sitemap.videoCount} video
                </span>
              </Row>
              <Row term="Adres" className="md:col-span-2">
                <a
                  href={`${sitemap.siteUrl}/sitemap.xml`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono text-[12px] text-sage-deep underline underline-offset-2"
                >
                  {sitemap.siteUrl}/sitemap.xml
                </a>
              </Row>
            </dl>
          )}

          {sitemap.degraded && (
            <p
              role="alert"
              className="mt-3 rounded border border-status-danger-fg/30 bg-status-danger-bg px-3 py-2 text-[12px] leading-5 text-status-danger-fg"
            >
              Harita verisi okunamadı; ürün ve albüm adresleri sayılamadı. Harita şu an
              yalnızca sabit sayfaları içeriyor — boş harita döndürmektense eksik ama
              doğru bir harita döndürülüyor.
            </p>
          )}

          <p className="mt-3 text-[11px] leading-5 text-text-muted">
            Harita saatte bir yenilenir; yeni yayınlanan bir ürün en geç bir saat içinde
            haritaya girer. Yayınlanmamış ürün, fotoğrafı olmayan albüm ve başlığı
            onaylanmamış albüm haritaya <span className="font-medium">girmez</span> —
            sitede görünmeyen bir adresi arama motoruna bildirmek çelişkili sinyal olurdu.
          </p>
        </SectionCard>

        {/* ── Sistem ayarları ── */}
        <SectionCard
          id="sistem"
          title="Sistem ayarları"
          description="Veritabanındaki SystemSettings satırı — biçimlendirme ve form davranışı."
        >
          {!configuration.hasSystemSettingsRow ? (
            <p className="rounded border border-border-light bg-surface-subtle px-3 py-6 text-center text-[13px] text-text-muted">
              SystemSettings tablosunda satır yok; site varsayılan değerlerle
              çalışıyor.
            </p>
          ) : (
            <dl className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
              <Row term="Saat dilimi" mono>
                {configuration.timeZoneId ?? <Unknown hint="Girilmemiş" />}
              </Row>
              <Row term="Para birimi" mono>
                {configuration.currencyCode ?? <Unknown hint="Girilmemiş" />}
              </Row>
              <Row term="Tarih biçimi" mono>
                {configuration.dateFormat ?? <Unknown hint="Girilmemiş" />}
              </Row>
              <Row term="Varsayılan içerik dili" mono>
                {configuration.defaultLanguageCode?.toUpperCase() ?? (
                  <Unknown hint="Girilmemiş" />
                )}
              </Row>
              <Row
                term="Teklif formu saatlik sınır"
                note="Aynı IP'den saatte kaç talep gönderilebilir."
              >
                {configuration.rfqRateLimitPerHour === null ? (
                  <Unknown hint="Girilmemiş" />
                ) : (
                  `${numberFormat.format(configuration.rfqRateLimitPerHour)} istek`
                )}
              </Row>
              <Row
                term="Google Analytics"
                mono
                note="Ölçüm public sitede toplanır; panele veri akışı yok."
              >
                {configuration.googleAnalyticsId ?? (
                  <Unknown hint="Tanımlanmamış" />
                )}
              </Row>
            </dl>
          )}
        </SectionCard>

        {/* ── Sunucu yapılandırması ── */}
        <SectionCard
          id="sunucu"
          title="Sunucu yapılandırması"
          description="Ortam değişkenlerinden gelir; veritabanında tutulmaz, panelden değişmez."
        >
          <dl className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
            <Row term=".NET sürümü" mono>
              {application.frameworkDescription}
            </Row>
            <Row
              term="Sunucu saat dilimi"
              mono
              note="İşletim sisteminin saati; yukarıdaki tercih ayarından ayrıdır."
            >
              {application.serverTimeZoneId}
            </Row>
            <Row
              term="İzin verilen kökenler (CORS)"
              note="Boşsa tarayıcıdan gelen çapraz köken istekleri reddedilir."
              className="md:col-span-2"
            >
              {configuration.corsAllowedOrigins.length === 0 ? (
                <span className="text-status-warning-fg">
                  Tanımlı değil — Cors__AllowedOrigins__0 ile verilmeli
                </span>
              ) : (
                <span className="flex flex-wrap gap-1.5">
                  {configuration.corsAllowedOrigins.map((origin) => (
                    <code
                      key={origin}
                      className="rounded-badge bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] text-text-main"
                    >
                      {origin}
                    </code>
                  ))}
                </span>
              )}
            </Row>
            <Row
              term="Ters vekil (X-Forwarded-For)"
              note="Kapalıyken hız sınırı ve KVKK kaydı vekilin IP'sine yazılır."
              className="md:col-span-2"
            >
              {configuration.forwardedHeadersEnabled ? (
                `Açık · ${numberFormat.format(configuration.trustedProxyCount)} güvenilen vekil tanımlı`
              ) : (
                <span className="text-text-muted">
                  Kapalı — ForwardedHeaders__TrustedProxies__0 tanımlı değil
                </span>
              )}
            </Row>
            <Row term="Depolama kökü" mono className="md:col-span-2">
              {configuration.storageRootPath ?? <Unknown hint="Okunamadı" />}
            </Row>
            <Row term="Public dosya öneki" mono className="md:col-span-2">
              {configuration.storagePublicUrlPrefix ?? <Unknown hint="Okunamadı" />}
            </Row>
          </dl>
        </SectionCard>

        {/* ── Firma künyesi ── */}
        <SectionCard
          id="firma"
          title="Firma künyesi"
          description="Sitenin altbilgisinde, iletişim sayfasında ve proforma belgelerinde kullanılan tek kaynak."
        >
          {company === null ? (
            <p className="rounded border border-border-light bg-surface-subtle px-3 py-6 text-center text-[13px] text-text-muted">
              CompanySettings tablosunda satır yok.
            </p>
          ) : (
            <dl className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
              <Row term="Ticari unvan">{company.legalTitle}</Row>
              <Row term="Görünen ad">{company.displayName}</Row>
              <Row term="Vergi dairesi">
                {company.taxOffice ?? <Unknown hint="Girilmemiş" />}
              </Row>
              <Row term="Vergi no" mono>
                {company.taxNumber ?? <Unknown hint="Girilmemiş" />}
              </Row>
              <Row term="Ticaret sicil no" mono>
                {company.tradeRegistryNo ?? <Unknown hint="Girilmemiş" />}
              </Row>
              <Row term="MERSİS no" mono>
                {company.mersisNo ?? <Unknown hint="Girilmemiş" />}
              </Row>
              <Row term="İhracatçı kodu" mono>
                {company.exporterRegistrationCode ?? <Unknown hint="Girilmemiş" />}
              </Row>
              <Row term="E-posta">
                {company.email ?? <Unknown hint="Girilmemiş" />}
              </Row>
              <Row term="Telefon">
                {company.phone1 ?? <Unknown hint="Girilmemiş" />}
                {company.phone2 && ` · ${company.phone2}`}
              </Row>
              {/* Sosyal hesaplar kendi ekranında (kasa: Sosyal-Medya). */}
              <Row term="Sosyal medya">
                <Link href="/admin/social" className="text-sage-deep underline underline-offset-2">
                  Sosyal Medya ekranında yönetilir
                </Link>
              </Row>
              <Row term="Adres" className="md:col-span-2">
                {formatAddress(company) ?? <Unknown hint="Girilmemiş" />}
              </Row>
            </dl>
          )}
        </SectionCard>

        <p className="text-[11px] text-text-faint">
          Ölçüm anı: {formatDateTime(statusResult.data.generatedAt)}
        </p>
      </main>
    </>
  );
}

/* ── Küçük parçalar ────────────────────────────────────────────────────── */

const numberFormat = new Intl.NumberFormat("tr-TR");

function Row({
  term,
  note,
  mono,
  className,
  children,
}: {
  term: string;
  note?: string;
  mono?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`border-b border-row-rule py-3 last:border-b-0 ${className ?? ""}`}>
      <dt className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
        {term}
      </dt>
      <dd
        className={[
          "mt-1 break-words text-[13px] text-text-main",
          mono ? "font-mono text-[12px]" : "",
        ].join(" ")}
      >
        {children}
      </dd>
      {note && <p className="mt-1 text-[11px] text-text-muted">{note}</p>}
    </div>
  );
}

/**
 * Değerin yokluğu. Boş bırakmak yerine SEBEBİ yazılır: "—" tek başına
 * "okunamadı" mı "girilmemiş" mi belli etmez, ikisi ayrı iştir.
 */
function Unknown({ hint }: { hint: string }) {
  return <span className="text-text-faint">{hint}</span>;
}

/** Rozet renk TAŞIMAZ tek başına: nokta + KELİME (DESIGN_SYSTEM.md §5.1). */
function StateBadge({
  ok,
  okLabel,
  failLabel,
}: {
  ok: boolean;
  okLabel: string;
  failLabel: string;
}) {
  return (
    <span
      className={[
        "inline-flex h-[22px] items-center gap-1.5 rounded-badge px-2 text-[11px] font-semibold",
        ok
          ? "bg-status-success-bg text-status-success-fg"
          : "bg-status-danger-bg text-status-danger-fg",
      ].join(" ")}
    >
      <span
        aria-hidden
        className={[
          "size-1.5 rounded-full",
          ok ? "bg-status-success-fg" : "bg-status-danger-fg",
        ].join(" ")}
      />
      {ok ? okLabel : failLabel}
    </span>
  );
}

/* ── Biçimlendiriciler ─────────────────────────────────────────────────── */

/**
 * "Microsoft.EntityFrameworkCore.SqlServer" → "SqlServer".
 * Tam ad ekranda üç kelimelik bir gürültü; ayırt eden son parçadır.
 */
function shortProvider(provider: string): string {
  const parts = provider.split(".");
  return parts.at(-1) ?? provider;
}

/**
 * Çalışma süresi. Başlangıç okunamadıysa "—": sıfır yazmak "az önce başladı"
 * demek olurdu ve bu yanlış bilgidir.
 */
function formatUptime(startedAtUtc: string | null, serverTimeUtc: string): string {
  if (!startedAtUtc) return "—";

  const started = Date.parse(startedAtUtc);
  const now = Date.parse(serverTimeUtc);
  if (Number.isNaN(started) || Number.isNaN(now)) return "—";

  const seconds = Math.max(0, Math.floor((now - started) / 1000));

  const days = Math.floor(seconds / 86400);
  if (days > 0) return `${numberFormat.format(days)} gün`;

  const hours = Math.floor(seconds / 3600);
  if (hours > 0) return `${hours} sa`;

  const minutes = Math.floor(seconds / 60);
  if (minutes > 0) return `${minutes} dk`;

  return `${seconds} sn`;
}

/** ISO damgayı gg.aa.yyyy SS:dd'ye çevirir. Ayrıştırılamayan değer olduğu gibi döner. */
function formatDateTime(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(iso);
  if (!match) return iso;

  const [, y, mo, d, h, mi] = match;
  return `${d}.${mo}.${y} ${h}:${mi}`;
}

function formatAddress(company: {
  addressLine: string | null;
  district: string | null;
  city: string | null;
  postalCode: string | null;
  countryCode: string;
}): string | null {
  const parts = [
    company.addressLine,
    company.district,
    [company.postalCode, company.city].filter(Boolean).join(" "),
    company.countryCode,
  ].filter((part): part is string => Boolean(part && part.trim()));

  return parts.length > 0 ? parts.join(", ") : null;
}
