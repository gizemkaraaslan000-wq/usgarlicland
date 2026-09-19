import type { Metadata } from "next";
import { apiGet } from "@/lib/api";
import type {
  AuthenticatedUser,
  CatalogItem,
  LanguageDto,
  PhotoAlbumDetail,
  PhotoAlbumListItem,
} from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";
import { TabbedPanel, resolveSection, type TabSection } from "@/components/admin/SectionTabs";
import { AlbumManager, CatalogManager } from "@/components/admin/library/LibraryManager";

export const metadata: Metadata = {
  title: "Katalog ve Galeri · US Garlic Land",
};

/**
 * Katalog ve Galeri — /admin/library (kasa: Kataloglar, Foto-Galeri).
 *
 * İki modül tek ekranda, sekmeli: ikisi de medya kitaplığına dayanan dosya
 * koleksiyonları ve içerikçi ikisini aynı işin parçası olarak görüyor.
 *
 * Genişletilmiş albüm `?albom=` ile ADRESTE taşınır: fotoğraf ekledikten sonra
 * router.refresh() aynı albümü açık bırakır, operatör yerini kaybetmez.
 */

const SECTION_META = [
  { id: "katalog", label: "Kataloglar" },
  { id: "galeri", label: "Foto Galeri" },
] as const;

const DESCRIPTIONS: Record<string, string> = {
  katalog:
    "İndirilebilir katalog ve tanıtım dosyaları. Her katalog ya yüklediğiniz bir PDF'e ya da dış bir adrese gider. Dosyalar önce Medya ekranından yüklenir.",
  galeri:
    "Fotoğraf albümleri. Görseller medya kitaplığından seçilir; fotoğrafı olmayan albüm yayına alınamaz.",
};

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const activeSection = resolveSection(params.bolum, SECTION_META);

  const rawAlbum = Array.isArray(params.albom) ? params.albom[0] : params.albom;
  const expandedAlbumId = Number.parseInt(rawAlbum ?? "", 10);
  const hasExpanded = Number.isInteger(expandedAlbumId) && expandedAlbumId > 0;

  const [catalogResult, albumResult, languagesResult, meResult, detailResult] = await Promise.all([
    apiGet<CatalogItem[]>("/api/library/catalogs"),
    apiGet<PhotoAlbumListItem[]>("/api/library/albums"),
    apiGet<LanguageDto[]>("/api/languages"),
    apiGet<AuthenticatedUser>("/api/auth/me"),
    // Genişletilmiş albümün fotoğrafları. Adreste albüm yoksa istek hiç atılmaz.
    hasExpanded
      ? apiGet<PhotoAlbumDetail>(`/api/library/albums/${expandedAlbumId}`)
      : Promise.resolve(null),
  ]);

  const userInitials = meResult.ok ? meResult.data.initials : "?";
  const catalogs = catalogResult.ok ? catalogResult.data : [];
  const albums = albumResult.ok ? albumResult.data : [];
  const detail = detailResult !== null && detailResult.ok ? detailResult.data : null;

  const languages = languagesResult.ok
    ? languagesResult.data
        .filter((l) => l.isActive)
        .map((l) => ({ id: l.id, code: l.code, name: l.nativeName }))
    : [];

  const failure = [catalogResult, albumResult].find((r) => !r.ok);

  const sections: TabSection[] = [
    { id: "katalog", label: "Kataloglar", badge: catalogResult.ok ? catalogs.length : undefined },
    { id: "galeri", label: "Foto Galeri", badge: albumResult.ok ? albums.length : undefined },
  ];

  return (
    <>
      <Topbar
        title="Katalog ve Galeri"
        crumbs={[{ label: "Panel", href: "/admin/dashboard" }, { label: "Katalog ve Galeri" }]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1100px] p-6">
        {failure && !failure.ok && (
          <p className="mb-4 rounded border border-status-danger-fg bg-status-danger-bg px-4 py-3 text-[13px] text-status-danger-fg">
            {failure.status === 403 ? "Bu ekran için yetkiniz yok." : `Liste yüklenemedi: ${failure.error}`}
          </p>
        )}

        <TabbedPanel
          sections={sections}
          activeId={activeSection}
          buildHref={(id) => (id === "katalog" ? "/admin/library" : `/admin/library?bolum=${id}`)}
          label="Katalog ve galeri bölümleri"
          description={DESCRIPTIONS[activeSection]}
        >
          {activeSection === "katalog" ? (
            <CatalogManager rows={catalogs} languages={languages} />
          ) : (
            <AlbumManager rows={albums} detail={detail} />
          )}
        </TabbedPanel>

        <p className="mt-4 text-[12px] leading-5 text-text-muted">
          Dosyalar bu ekrandan yüklenmez; Medya ekranından yüklenip buradan seçilir.
          Başlıklar yalnızca Türkçe girilir, çevirileri Çeviriler ekranından onaylanır.
        </p>
      </main>
    </>
  );
}
