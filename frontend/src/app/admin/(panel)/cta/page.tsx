import type { Metadata } from "next";
import { apiGet } from "@/lib/api";
import type { AuthenticatedUser, CallToActionListItem, LanguageDto } from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";
import { CtaEditor } from "@/components/admin/marketing/CtaEditor";
import { ScreenError } from "@/components/admin/marketing/shared";

export const metadata: Metadata = {
  title: "Duyuru Şeridi · US Garlic Land",
};

/** Duyuru şeridi — kasa: Tetikleyiciler. */
export default async function CtaScreen() {
  const [meResult, listResult, languagesResult] = await Promise.all([
    apiGet<AuthenticatedUser>("/api/auth/me"),
    apiGet<CallToActionListItem[]>("/api/calltoactions"),
    apiGet<LanguageDto[]>("/api/languages"),
  ]);

  const userInitials = meResult.ok ? meResult.data.initials : "?";
  const languages = languagesResult.ok ? languagesResult.data.filter((l) => l.isActive) : [];

  return (
    <>
      <Topbar
        title="Duyuru Şeridi"
        crumbs={[{ label: "Panel", href: "/admin/dashboard" }, { label: "Duyuru Şeridi" }]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1000px] space-y-5 p-6">
        <p className="rounded border border-border-light bg-surface-subtle px-4 py-2.5 text-[12px] leading-6 text-text-muted">
          Şerit tüm public sayfalarda çıkar: <span className="font-medium text-text-main">üst</span>{" "}
          konum başlığın üstünde, <span className="font-medium text-text-main">alt</span> konum
          altbilginin hemen üstünde. Sayfaya sabitlenmez, içeriği örtmez. Renkler sitenin
          paletinden gelir; ayrıca seçilmez.
        </p>

        {!listResult.ok ? (
          <ScreenError title="Şerit listesi okunamadı" detail={listResult.error} />
        ) : languages.length === 0 ? (
          <ScreenError title="Dil listesi okunamadı" detail="Dil listesi olmadan form açılmaz." />
        ) : (
          <CtaEditor items={listResult.data} languages={languages} />
        )}
      </main>
    </>
  );
}
