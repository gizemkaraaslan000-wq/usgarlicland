import type { Metadata } from "next";
import { apiGet } from "@/lib/api";
import type { AuthenticatedUser, LanguageDto, TestimonialListItem } from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";
import { TestimonialEditor } from "@/components/admin/marketing/TestimonialEditor";
import { ScreenError } from "@/components/admin/marketing/shared";

export const metadata: Metadata = {
  title: "Müşteri Görüşleri · US Garlic Land",
};

/**
 * Müşteri görüşleri — kasa: Yorumlar. Yalnızca editöryal: ziyaretçi görüş
 * gönderemez, her kayıt buradan girilir.
 */
export default async function TestimonialsScreen() {
  const [meResult, listResult, languagesResult] = await Promise.all([
    apiGet<AuthenticatedUser>("/api/auth/me"),
    apiGet<TestimonialListItem[]>("/api/testimonials"),
    apiGet<LanguageDto[]>("/api/languages"),
  ]);

  const userInitials = meResult.ok ? meResult.data.initials : "?";
  const languages = languagesResult.ok ? languagesResult.data.filter((l) => l.isActive) : [];

  return (
    <>
      <Topbar
        title="Müşteri Görüşleri"
        crumbs={[{ label: "Panel", href: "/admin/dashboard" }, { label: "Müşteri Görüşleri" }]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1100px] space-y-5 p-6">
        <p className="rounded border border-border-light bg-surface-subtle px-4 py-2.5 text-[12px] leading-6 text-text-muted">
          Görüşler ana sayfada <span className="font-medium text-text-main">SSS bölümünün
          altında</span> kart olarak çıkar. Yalnızca gerçek alıcılardan, yayın izni alınmış
          görüşleri girin. Yıldız puanı bilerek yok: B2B görüşlerinde puan anlam taşımıyor.
        </p>

        {!listResult.ok ? (
          <ScreenError title="Görüş listesi okunamadı" detail={listResult.error} />
        ) : languages.length === 0 ? (
          <ScreenError title="Dil listesi okunamadı" detail="Dil listesi olmadan form açılmaz." />
        ) : (
          <TestimonialEditor items={listResult.data} languages={languages} />
        )}
      </main>
    </>
  );
}
