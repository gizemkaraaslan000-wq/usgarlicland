import type { Metadata } from "next";
import { apiGet } from "@/lib/api";
import { CATALOG_WRITE_ROLES, type AuthenticatedUser, type CategoryNode } from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";
import { ProductCreateForm } from "@/components/admin/products/ProductCreateForm";

export const metadata: Metadata = {
  title: "Yeni ürün · US Garlic Land",
};

/** Yeni ürün — kasa Urunler §6. Önceden panelde ürün eklemenin yolu yoktu. */
export default async function NewProductPage() {
  const [meResult, categoriesResult, varietalsResult] = await Promise.all([
    apiGet<AuthenticatedUser>("/api/auth/me"),
    apiGet<CategoryNode[]>("/api/categories"),
    apiGet<{ id: number; name: string }[]>("/api/products/varietals"),
  ]);

  const canWrite =
    meResult.ok && meResult.data.roles.some((r) => (CATALOG_WRITE_ROLES as readonly string[]).includes(r));

  const flatten = (nodes: CategoryNode[], depth: number): { id: number; label: string }[] =>
    nodes.flatMap((n) => [
      { id: n.id, label: `${"— ".repeat(depth)}${n.title ?? n.slug}` },
      ...flatten(n.children, depth + 1),
    ]);

  const categories = categoriesResult.ok ? flatten(categoriesResult.data, 0) : [];
  const varietals = varietalsResult.ok ? varietalsResult.data : [];

  return (
    <>
      <Topbar
        title="Yeni ürün"
        crumbs={[
          { label: "Panel", href: "/admin/dashboard" },
          { label: "Ürünler", href: "/admin/products" },
          { label: "Yeni ürün" },
        ]}
        userInitials={meResult.ok ? meResult.data.initials : "?"}
      />

      <main className="mx-auto max-w-[900px] p-6">
        {!canWrite ? (
          <p className="rounded border border-border-light bg-surface-subtle px-4 py-3 text-[13px] text-text-muted">
            Ürün eklemeyi yalnızca Yönetici, Kalite/Lojistik ve İçerik Editörü yapabilir.
          </p>
        ) : categories.length === 0 || varietals.length === 0 ? (
          <p className="rounded border border-border-light bg-card px-4 py-3 text-[13px] text-status-danger-fg">
            {categories.length === 0 ? "Kategori listesi okunamadı" : "Çeşit listesi okunamadı"} — form açılamıyor.
          </p>
        ) : (
          <ProductCreateForm categories={categories} varietals={varietals} />
        )}
      </main>
    </>
  );
}
