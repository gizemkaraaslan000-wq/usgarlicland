import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { apiGet } from "@/lib/api";
import type {
  AuthenticatedUser,
  LanguageDto,
  PageDetail,
  PageReference,
} from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";
import { PageForm } from "@/components/admin/pages/PageForm";

export const metadata: Metadata = {
  title: "Sayfa düzenle · US Garlic Land",
};

/** Serbest sayfa düzenleme — kasa: HTML-Sayfalar §6. */
export default async function EditPageScreen({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [meResult, pageResult, languagesResult, referencesResult] = await Promise.all([
    apiGet<AuthenticatedUser>("/api/auth/me"),
    apiGet<PageDetail>(`/api/pages/${id}`),
    apiGet<LanguageDto[]>("/api/languages"),
    apiGet<PageReference[]>(`/api/pages/${id}/references`),
  ]);

  if (!pageResult.ok && pageResult.status === 404) notFound();

  const userInitials = meResult.ok ? meResult.data.initials : "?";

  return (
    <>
      <Topbar
        title={pageResult.ok ? pageResult.data.internalName : "Sayfa"}
        crumbs={[
          { label: "Panel", href: "/admin/dashboard" },
          { label: "Serbest Sayfalar", href: "/admin/pages" },
          { label: pageResult.ok ? `/${pageResult.data.slug}` : "Sayfa" },
        ]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1100px] p-6">
        {!pageResult.ok ? (
          <div className="rounded border border-border-light bg-card px-6 py-12 text-center">
            <p className="text-[15px] font-medium text-status-danger-fg">Sayfa okunamadı</p>
            <p className="mx-auto mt-2 max-w-md rounded border border-border-light bg-surface-subtle p-3 font-mono text-[11px] text-text-muted">
              {pageResult.error}
            </p>
          </div>
        ) : (
          <PageForm
            page={pageResult.data}
            languages={languagesResult.ok ? languagesResult.data.filter((l) => l.isActive) : []}
            // Uç yanıt vermezse liste BOŞ gider ve silme açık kalır. Ters
            // karar (yanıt yoksa sil düğmesini kapat) yöneticiyi var olmayan
            // bir engelle karşılaştırırdı; asıl engel zaten sunucuda (409).
            references={referencesResult.ok ? referencesResult.data : []}
          />
        )}
      </main>
    </>
  );
}
