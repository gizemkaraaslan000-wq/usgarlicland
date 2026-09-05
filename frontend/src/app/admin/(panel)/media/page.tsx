import type { Metadata } from "next";
import Link from "next/link";
import { apiGet } from "@/lib/api";
import type { AuthenticatedUser } from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";

export const metadata: Metadata = {
  title: "Medya Kütüphanesi · US Garlic Land",
};

/**
 * Medya kütüphanesi — YER TUTUCU.
 *
 * Sidebar bu rotaya bağlantı veriyordu ama sayfa yoktu; tıklayan operatör 404
 * görüyordu. "Sayfa bulunamadı" ile "ekran henüz yazılmadı" aynı şey değildir:
 * ilki bir hatadır, ikincisi bilinen bir eksik. Bu sayfa ikincisini söyler.
 *
 * Buradaki durum bilgisi UYDURULMAZ, koddan okunur: MediaController
 * (backend/src/USGarlicLand.Api/Controllers/MediaController.cs) yazılmış ve
 * uçları çalışıyor — eksik olan YALNIZCA arayüz. Operatöre bunu tersinden
 * söylemek ("altyapı yok") yanlış olurdu.
 */
export default async function MediaPage() {
  const meResult = await apiGet<AuthenticatedUser>("/api/auth/me");
  const userInitials = meResult.ok ? meResult.data.initials : "?";

  return (
    <>
      <Topbar
        title="Medya Kütüphanesi"
        crumbs={[{ label: "Panel", href: "/admin/dashboard" }, { label: "Medya" }]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1440px] p-6">
        <section className="mx-auto max-w-2xl rounded border border-border-light bg-card p-8">
          <MediaIcon />

          <h2 className="mt-4 text-[17px] font-semibold text-text-main">
            Bu ekran henüz yazılmadı
          </h2>

          <p className="mt-2 text-[13px] leading-relaxed text-text-muted">
            Medya kütüphanesi, panele yüklenmiş bütün görsel ve belgeleri tek bir
            ızgarada toplayacak: dosya adına ve etikete göre arama, dil bazlı
            alternatif metin düzenleme, dosyanın nerelerde kullanıldığını görme ve
            kullanılmayanları silme buradan yapılacak.
          </p>

          <dl className="mt-6 divide-y divide-border-light border-y border-border-light">
            <StatusRow label="Backend uçları" state="ready" stateLabel="Hazır">
              <p>
                <code className="font-mono text-[11px]">MediaController</code>{" "}
                yazılmış ve çalışıyor: listeleme{" "}
                <code className="font-mono text-[11px]">GET /api/media</code>,
                yükleme{" "}
                <code className="font-mono text-[11px]">
                  POST /api/media/upload
                </code>
                , etiket ve alternatif metin güncelleme, silme{" "}
                <code className="font-mono text-[11px]">
                  DELETE /api/media/&#123;id&#125;
                </code>
                .
              </p>
            </StatusRow>

            <StatusRow label="Panel arayüzü" state="missing" stateLabel="Yazılmadı">
              <p>
                Izgara, arama alanı, önizleme ve etiket düzenleyici için henüz bir
                bileşen yok. Uçlar hazır olduğu için bu ekran veri modeli
                beklemiyor; sıra kendisine geldiğinde yazılacak.
              </p>
            </StatusRow>
          </dl>

          <div className="mt-6">
            <h3 className="text-[13px] font-semibold text-text-main">
              O zamana kadar
            </h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-text-muted">
              Ürün belgeleri (spesifikasyon formu, analiz raporu, menşe belgesi) her
              ürünün detay ekranındaki yükleme alanından eklenebiliyor; oradan
              yüklenen her dosya aynı zamanda bir medya kaydı oluşturuyor. Görseller
              için panelde henüz yükleme alanı yok — bu ekran yazılana kadar görsel
              yüklemek yalnızca API üzerinden mümkün.
            </p>
            <Link
              href="/admin/products"
              className="mt-3 inline-flex h-9 items-center rounded bg-sage-deep px-3 text-[13px] font-semibold text-white transition-colors duration-[120ms] ease-out hover:bg-sage-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage-deep"
            >
              Ürünlere git
            </Link>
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
function MediaIcon() {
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
      <rect x="6" y="10" width="36" height="28" rx="2" />
      <circle cx="16.5" cy="19.5" r="3" />
      <path d="M6 32l9.5-9 7 6.5 6.5-5.5L42 34" />
    </svg>
  );
}
