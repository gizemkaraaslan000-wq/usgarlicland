import type { Metadata } from "next";
import { apiGet } from "@/lib/api";
import type { AuthenticatedUser, LanguageDto } from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";
import { PageForm } from "@/components/admin/pages/PageForm";

export const metadata: Metadata = {
  title: "Yeni sayfa · US Garlic Land",
};

/** Yeni serbest sayfa — kasa: HTML-Sayfalar §6. */
export default async function NewPageScreen() {
  const [meResult, languagesResult] = await Promise.all([
    apiGet<AuthenticatedUser>("/api/auth/me"),
    apiGet<LanguageDto[]>("/api/languages"),
  ]);

  const userInitials = meResult.ok ? meResult.data.initials : "?";
  const languages = languagesResult.ok
    ? languagesResult.data.filter((l) => l.isActive)
    : [];

  return (
    <>
      <Topbar
        title="Yeni sayfa"
        crumbs={[
          { label: "Panel", href: "/admin/dashboard" },
          { label: "Serbest Sayfalar", href: "/admin/pages" },
          { label: "Yeni" },
        ]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1100px] p-6">
        {languages.length === 0 ? (
          // Dil listesi okunamadıysa form ÇİZİLMEZ: dilsiz bir form hiçbir
          // metin alanı gösteremez ve kaydedilse boş sayfa üretirdi.
          <div className="rounded border border-border-light bg-card px-6 py-12 text-center">
            <p className="text-[15px] font-medium text-status-danger-fg">Dil listesi okunamadı</p>
            <p className="mt-2 text-[13px] text-text-muted">
              Sayfa formu dillere bağlı; liste gelmeden form açılmaz.
            </p>
          </div>
        ) : (
          <PageForm page={null} languages={languages} references={[]} />
        )}
      </main>
    </>
  );
}
