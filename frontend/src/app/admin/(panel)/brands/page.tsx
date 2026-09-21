import type { Metadata } from "next";
import { apiGet } from "@/lib/api";
import type { AuthenticatedUser, BrandItem } from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";
import { BrandEditor } from "@/components/admin/marketing/BrandEditor";
import { ScreenError } from "@/components/admin/marketing/shared";

export const metadata: Metadata = {
  title: "Markalar · US Garlic Land",
};

/** Markalar — kasa: Markalar. Referans / iş ortağı logo şeridi. */
export default async function BrandsScreen() {
  const [meResult, listResult] = await Promise.all([
    apiGet<AuthenticatedUser>("/api/auth/me"),
    apiGet<BrandItem[]>("/api/brands"),
  ]);

  const userInitials = meResult.ok ? meResult.data.initials : "?";

  return (
    <>
      <Topbar
        title="Markalar"
        crumbs={[{ label: "Panel", href: "/admin/dashboard" }, { label: "Markalar" }]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1000px] space-y-5 p-6">
        <p className="rounded border border-border-light bg-surface-subtle px-4 py-2.5 text-[12px] leading-6 text-text-muted">
          Logolar ana sayfada <span className="font-medium text-text-main">sertifikalar şeridinin
          altında</span> çıkar. Üç ve daha fazla logo varsa şerit yavaşça kayar (üzerine gelince
          durur; hareket azaltma tercihi olan ziyaretçide hiç kaymaz). Yalnızca izni olan
          firmaların logosunu ekleyin.
        </p>

        {listResult.ok ? (
          <BrandEditor brands={listResult.data} />
        ) : (
          <ScreenError title="Marka listesi okunamadı" detail={listResult.error} />
        )}
      </main>
    </>
  );
}
