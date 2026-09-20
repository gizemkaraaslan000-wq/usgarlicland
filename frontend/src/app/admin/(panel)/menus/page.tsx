import type { Metadata } from "next";
import { apiGet } from "@/lib/api";
import type {
  AuthenticatedUser,
  LanguageDto,
  MenuTargetCatalog,
  MenuTree,
} from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";
import { SectionCard } from "@/components/admin/products/FormField";
import { MenuEditor } from "@/components/admin/menus/MenuEditor";

export const metadata: Metadata = {
  title: "Menüler · US Garlic Land",
};

/**
 * Header ve Footer menüleri — kasa: Header-Menu §6, Footer-Menu §6.
 *
 * ── İKİ MENÜ TEK EKRANDA ─────────────────────────────────────────────────
 * Kasa ikisini ayrı modül yazıyor ama yönetim yüzeyi aynı ve ikisi birlikte
 * düşünülür: üst menüye koyulmayan bir sayfa genelde altbilgiye konur. Ayrı
 * iki ekran, operatörü ileri geri gezdirirdi.
 */
export default async function MenusScreen() {
  const [meResult, headerResult, footerResult, targetsResult, languagesResult] =
    await Promise.all([
      apiGet<AuthenticatedUser>("/api/auth/me"),
      apiGet<MenuTree>("/api/menus/Header"),
      apiGet<MenuTree>("/api/menus/Footer"),
      apiGet<MenuTargetCatalog>("/api/menus/targets"),
      apiGet<LanguageDto[]>("/api/languages"),
    ]);

  const userInitials = meResult.ok ? meResult.data.initials : "?";
  const languages = languagesResult.ok
    ? languagesResult.data.filter((l) => l.isActive)
    : [];

  const canEdit = targetsResult.ok && languages.length > 0;

  return (
    <>
      <Topbar
        title="Menüler"
        crumbs={[{ label: "Panel", href: "/admin/dashboard" }, { label: "Menüler" }]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1100px] space-y-6 p-6">
        <p className="rounded border border-border-light bg-surface-subtle px-4 py-2.5 text-[12px] leading-6 text-text-muted">
          Menü öğesi <span className="font-medium text-text-main">adres saklamaz</span>;
          hedefi kimlikle tutar ve adres her gösterimde ondan üretilir. Bu yüzden bir
          sayfanın adresi değişince menü kendiliğinden güncel kalır ve bağlantısı olan
          bir sayfa silinmeye çalışıldığında uyarı çıkar.
        </p>

        {!canEdit && (
          <p
            role="alert"
            className="rounded border border-status-danger-fg/30 bg-status-danger-bg px-4 py-2.5 text-[12px] leading-5 text-status-danger-fg"
          >
            Hedef kataloğu ya da dil listesi okunamadı; düzenleme açılmadı. Yarım bir
            formla kaydetmek kırık menü öğesi üretirdi.
          </p>
        )}

        <SectionCard
          id="ust-menu"
          title="Üst menü"
          description="Sitenin ana navigasyonu. İki seviye: alt öğeler açılır menüde görünür."
        >
          {headerResult.ok && canEdit ? (
            <MenuEditor
              tree={headerResult.data}
              targets={targetsResult.data}
              languages={languages}
            />
          ) : (
            <Unavailable error={headerResult.ok ? null : headerResult.error} />
          )}
        </SectionCard>

        <SectionCard
          id="alt-menu"
          title="Alt menü"
          description="Altbilgi sütunları. Üst seviye her öğe BİR SÜTUNDUR; bağlantıları alt öğe olarak eklenir."
        >
          {footerResult.ok && canEdit ? (
            <MenuEditor
              tree={footerResult.data}
              targets={targetsResult.data}
              languages={languages}
            />
          ) : (
            <Unavailable error={footerResult.ok ? null : footerResult.error} />
          )}
        </SectionCard>

        <p className="text-[11px] leading-5 text-text-muted">
          Yasal sayfalar (gizlilik politikası, KVKK, çerez politikası) altbilgide
          bulunmalı — kasa Footer-Menu §4.5. Sayfaları Serbest Sayfalar ekranından
          oluşturup buraya &quot;Serbest sayfa&quot; hedefiyle ekleyin.
        </p>
      </main>
    </>
  );
}

function Unavailable({ error }: { error: string | null }) {
  return (
    <p className="rounded border border-border-light bg-surface-subtle px-3 py-6 text-center text-[13px] text-text-muted">
      {error ?? "Menü okunamadı."}
    </p>
  );
}
