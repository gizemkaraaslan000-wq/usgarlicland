import type { Metadata } from "next";
import { apiGet } from "@/lib/api";
import type { AuthenticatedUser, LanguageDto, VideoListItem } from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";
import { VideoEditor } from "@/components/admin/videos/VideoEditor";

export const metadata: Metadata = {
  title: "Videolar · US Garlic Land",
};

/**
 * Videolar — kasa: Videolar §6.
 *
 * Video DOSYASI barındırılmaz (kasa §1, §15 "Al": bant genişliği ve kodlama
 * derdi yok, doğru karar). Kayıt YouTube/Vimeo bağlantısından kurulur.
 */
export default async function VideosScreen() {
  const [meResult, videosResult, languagesResult] = await Promise.all([
    apiGet<AuthenticatedUser>("/api/auth/me"),
    apiGet<VideoListItem[]>("/api/videos"),
    apiGet<LanguageDto[]>("/api/languages"),
  ]);

  const userInitials = meResult.ok ? meResult.data.initials : "?";
  const languages = languagesResult.ok
    ? languagesResult.data.filter((l) => l.isActive)
    : [];

  return (
    <>
      <Topbar
        title="Videolar"
        crumbs={[{ label: "Panel", href: "/admin/dashboard" }, { label: "Videolar" }]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1100px] space-y-5 p-6">
        <p className="rounded border border-border-light bg-surface-subtle px-4 py-2.5 text-[12px] leading-6 text-text-muted">
          Videolar burada <span className="font-medium text-text-main">barındırılmaz</span>;
          YouTube veya Vimeo bağlantısı yapıştırılır ve oynatıcıyı uygulama kurar. Gömme kodu
          (iframe) kabul edilmez — bu, panele erişen birinin siteye script eklemesini yapısal
          olarak engeller.
        </p>

        <p className="rounded border border-border-light bg-surface-subtle px-4 py-2.5 text-[12px] leading-6 text-text-muted">
          Sitede oynatıcı <span className="font-medium text-text-main">tıklanana kadar
          yüklenmez</span>; ziyaretçi çerez onayı vermediyse hiç yüklenmez ve yerine videoyu
          platformda açan bir bağlantı görünür. İzlenme sayacı da yalnızca oynatmada artar,
          sayfa açılışında değil.
        </p>

        {!videosResult.ok || languages.length === 0 ? (
          <div className="rounded border border-border-light bg-card px-6 py-12 text-center">
            <p className="text-[15px] font-medium text-status-danger-fg">
              {videosResult.ok ? "Dil listesi okunamadı" : "Video listesi okunamadı"}
            </p>
            <p className="mx-auto mt-2 max-w-md rounded border border-border-light bg-surface-subtle p-3 font-mono text-[11px] text-text-muted">
              {videosResult.ok ? "Dil listesi olmadan form açılmaz." : videosResult.error}
            </p>
          </div>
        ) : (
          <VideoEditor videos={videosResult.data} languages={languages} />
        )}
      </main>
    </>
  );
}
