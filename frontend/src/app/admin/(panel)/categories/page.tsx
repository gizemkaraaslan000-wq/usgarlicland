import type { Metadata } from "next";
import { apiGet } from "@/lib/api";
import type { AuthenticatedUser, CategoryNode, LanguageDto } from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";
import { CategoryEditor } from "@/components/admin/categories/CategoryEditor";

export const metadata: Metadata = {
  title: "Kategoriler · US Garlic Land",
};

/**
 * Ürün kategorileri — kasa: Urun-Kategorileri §6.
 *
 * Tablo baştan beri vardı ve ürünler ona bağlıydı; ama hiçbir uç onu
 * yazmıyordu ve kategorilerin ADI BİLE yoktu. Bu ekran o boşluğu kapatıyor.
 */
export default async function CategoriesScreen() {
  const [meResult, treeResult, languagesResult] = await Promise.all([
    apiGet<AuthenticatedUser>("/api/auth/me"),
    apiGet<CategoryNode[]>("/api/categories"),
    apiGet<LanguageDto[]>("/api/languages"),
  ]);

  const userInitials = meResult.ok ? meResult.data.initials : "?";
  const languages = languagesResult.ok
    ? languagesResult.data.filter((l) => l.isActive)
    : [];

  return (
    <>
      <Topbar
        title="Kategoriler"
        crumbs={[{ label: "Panel", href: "/admin/dashboard" }, { label: "Kategoriler" }]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1100px] space-y-5 p-6">
        <p className="rounded border border-border-light bg-surface-subtle px-4 py-2.5 text-[12px] leading-6 text-text-muted">
          Kategori adı <span className="font-medium text-text-main">çeviri sisteminden</span>{" "}
          gelir; ağaç yapısı dilden bağımsızdır, yani dört dil için ayrı ağaç kurmaya gerek
          yok. Ürün sayısı <span className="font-medium text-text-main">alt kategoriler
          dahil</span> sayılır — sitede de aynı şekilde davranır.
        </p>

        {treeResult.ok && languages.length > 0 ? (
          <CategoryEditor tree={treeResult.data} languages={languages} />
        ) : (
          <div className="rounded border border-border-light bg-card px-6 py-12 text-center">
            <p className="text-[15px] font-medium text-status-danger-fg">
              {treeResult.ok ? "Dil listesi okunamadı" : "Kategori ağacı okunamadı"}
            </p>
            <p className="mx-auto mt-2 max-w-md rounded border border-border-light bg-surface-subtle p-3 font-mono text-[11px] text-text-muted">
              {treeResult.ok ? "Dil listesi olmadan form açılmaz." : treeResult.error}
            </p>
          </div>
        )}

        <p className="text-[11px] leading-5 text-text-muted">
          Alt kategorisi veya ürünü olan kategori silinemez — önce bağlı kayıtlar
          taşınmalı. Bir kategori kendi alt ağacındaki bir kategoriyi üst kategori olarak
          seçemez; ağaç en fazla 3 seviye olabilir.
        </p>
      </main>
    </>
  );
}
