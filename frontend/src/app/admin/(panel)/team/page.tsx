import type { Metadata } from "next";
import { apiGet } from "@/lib/api";
import type { AuthenticatedUser, LanguageDto, TeamMemberListItem } from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";
import { TeamEditor } from "@/components/admin/team/TeamEditor";

export const metadata: Metadata = {
  title: "Ekip · US Garlic Land",
};

/**
 * Ekip — kasa: Ekipler §6.
 *
 * `TeamMembers` tablosu ve iki kayıt baştan beri vardı; ama hiçbir uç onu
 * yazmıyordu ve hiçbir public yüzeyde çizilmiyordu. Bu ekran ve /about'taki
 * bölüm o boşluğu kapatıyor.
 */
export default async function TeamScreen() {
  const [meResult, membersResult, languagesResult] = await Promise.all([
    apiGet<AuthenticatedUser>("/api/auth/me"),
    apiGet<TeamMemberListItem[]>("/api/team"),
    apiGet<LanguageDto[]>("/api/languages"),
  ]);

  const userInitials = meResult.ok ? meResult.data.initials : "?";
  const languages = languagesResult.ok
    ? languagesResult.data.filter((l) => l.isActive)
    : [];

  return (
    <>
      <Topbar
        title="Ekip"
        crumbs={[{ label: "Panel", href: "/admin/dashboard" }, { label: "Ekip" }]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1100px] space-y-5 p-6">
        <p className="rounded border border-border-light bg-surface-subtle px-4 py-2.5 text-[12px] leading-6 text-text-muted">
          Ekip kartları <span className="font-medium text-text-main">Hikayemiz</span>{" "}
          sayfasında çıkar. Ad soyad dilden bağımsızdır; pozisyon ve tanıtım metni{" "}
          <span className="font-medium text-text-main">çeviri sisteminden</span> gelir.
          E-posta ve telefon alanları <span className="font-medium text-text-main">sitede
          yayınlanmaz</span> — yalnızca iç rehberdir.
        </p>

        {membersResult.ok && languages.length > 0 ? (
          <TeamEditor members={membersResult.data} languages={languages} />
        ) : (
          <div className="rounded border border-border-light bg-card px-6 py-12 text-center">
            <p className="text-[15px] font-medium text-status-danger-fg">
              {membersResult.ok ? "Dil listesi okunamadı" : "Ekip listesi okunamadı"}
            </p>
            <p className="mx-auto mt-2 max-w-md rounded border border-border-light bg-surface-subtle p-3 font-mono text-[11px] text-text-muted">
              {membersResult.ok ? "Dil listesi olmadan form açılmaz." : membersResult.error}
            </p>
          </div>
        )}

        <p className="text-[11px] leading-5 text-text-muted">
          Kişi sıralaması elle düzenlenir: alfabetik sıra bir ekipteki rolleri anlatmaz.
          Sitede yalnızca yayında olan ve o dilde pozisyonu girilmiş kişiler görünür.
        </p>
      </main>
    </>
  );
}
