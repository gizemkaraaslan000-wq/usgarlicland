"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Panel navigasyonu.
 *
 * Yapı Stitch admin referansından (sabit sidebar, üstte marka, ortada nav,
 * altta kullanıcı bloğu), DEĞERLER _DOCS/DESIGN_SYSTEM.md'den geliyor —
 * Stitch'in Material token'ları (bg-secondary, text-on-primary) projeye alınmadı.
 *
 * Aktif öğe zeminden KOYU doldurulur (#5B6749 üzerine #707D5C değil) ve soluna
 * canvas rengiyle 3px'lik bir ray çekilir: canvas rengi sidebar'ın içine uzanır.
 * Bu, "seçili" hissini ışık yerine basınçla verir — panelin imza hareketi.
 */

interface NavItem {
  href: string;
  label: string;
  /** İleride yazılacak ekranlar; tıklanabilir değil. */
  disabled?: boolean;
  /** Yalnızca Admin rolüne çizilir (uçları SettingsWrite altında). */
  adminOnly?: boolean;
  badge?: number;
}

/**
 * Sıra iş akışına göre: gelen talep → ürün → içerik → çeviri → dosya → ayar.
 *
 * "İçerik ve Sayfalar" ARTIK DEVRE DIŞI DEĞİL. Daha önce `disabled: true` idi
 * ve /admin/content diye bir rota yoktu; tıklayan operatör hiçbir yere
 * gidemiyordu. Ekran artık public sayfaların dizinini gösterip her sayfanın
 * içeriğinin düzenlendiği yere yönlendiriyor.
 */
const NAV_ITEMS: NavItem[] = [
  { href: "/admin/dashboard", label: "Panel" },
  { href: "/admin/quote-requests", label: "Teklif Talepleri" },
  // Rozet: okunmamış mesaj (kasa Mesajlar §4.6). Sayı layout'tan gelir;
  // rol görmüyorsa öğe hiç çizilmez (aşağıda `hidden`).
  { href: "/admin/messages", label: "Mesajlar" },
  { href: "/admin/products", label: "Ürünler" },
  { href: "/admin/categories", label: "Kategoriler" },
  { href: "/admin/content", label: "İçerik ve Sayfalar" },
  // Kendi modülü olmayan metin sayfaları: yasal metinler, "neden biz" …
  // "İçerik ve Sayfalar"dan farkı: orası bir DİZİN, burası bir EDİTÖR.
  { href: "/admin/pages", label: "Serbest Sayfalar" },
  { href: "/admin/menus", label: "Menüler" },
  { href: "/admin/team", label: "Ekip" },
  { href: "/admin/certificates", label: "Belgeler" },
  { href: "/admin/social", label: "Sosyal Medya" },
  { href: "/admin/page-headers", label: "Sayfa Başlıkları" },
  // Pazarlama şeritleri (kasa: Markalar, Yorumlar, Tetikleyiciler).
  { href: "/admin/brands", label: "Markalar" },
  { href: "/admin/testimonials", label: "Müşteri Görüşleri" },
  { href: "/admin/cta", label: "Duyuru Şeridi" },
  { href: "/admin/videos", label: "Videolar" },
  // Abone listesi SAF KİŞİSEL VERİ (kasa E-Bulten §5): uçlar SettingsWrite
  // altında, yani yalnızca Admin. Öğe de yalnızca Admin'e çizilir.
  { href: "/admin/newsletter", label: "Bülten", adminOnly: true },
  { href: "/admin/showcase", label: "Vitrin İçeriği" },
  { href: "/admin/library", label: "Katalog ve Galeri" },
  { href: "/admin/translations", label: "Çeviriler" },
  { href: "/admin/media", label: "Medya" },
  // Yalnızca Admin görür (UserManage) — layout `canManageUsers` ile karar verir.
  { href: "/admin/users", label: "Kullanıcılar" },
  { href: "/admin/settings", label: "Ayarlar" },
];

interface SidebarProps {
  /** Teklif talepleri (RfqRead): içerik editörü ve çevirmen görmez. */
  canReadRfq?: boolean;
  userFullName: string;
  userInitials: string;
  userJobTitle: string | null;
  /**
   * Gelen kutusu: `null` = bu kullanıcı göremez (ContentEditor/Translator),
   * öğe çizilmez. Sayı = okunmamış adet; 0 ise rozet gösterilmez.
   * `undefined` = uç yanıt vermedi; öğe rozetsiz çizilir, uydurma sayı yazılmaz.
   */
  inboxNewCount?: number | null;
  /** Kullanıcı yönetimi (Admin). false ise öğe çizilmez — 403 alacak bağlantı sunulmaz. */
  canManageUsers?: boolean;
}

export function Sidebar({
  userFullName,
  userInitials,
  userJobTitle,
  inboxNewCount,
  canManageUsers = false,
  canReadRfq = false,
}: SidebarProps) {
  const pathname = usePathname();

  const navItems = NAV_ITEMS.flatMap<NavItem>((item) => {
    // Admin'e özel öğeler: yetkisi olmayana 403 alacak bir bağlantı sunulmaz.
    if (item.href === "/admin/users" || item.adminOnly) return canManageUsers ? [item] : [];
    if (item.href === "/admin/quote-requests") return canReadRfq ? [item] : [];
    if (item.href !== "/admin/messages") return [item];
    if (inboxNewCount === null) return [];
    return [{ ...item, badge: inboxNewCount && inboxNewCount > 0 ? inboxNewCount : undefined }];
  });

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-sidebar flex-col bg-sage-dark md:flex">
      {/* Marka — 20px hizası panelin omurgasıdır, her nav ikonu buna hizalanır */}
      <div className="flex h-topbar shrink-0 flex-col justify-center border-b border-white/12 px-5">
        <span className="text-[14px] font-semibold uppercase tracking-[0.08em] text-white">
          US Garlic Land
        </span>
        <span className="mt-0.5 text-[11px] text-[#D5DCC8]">
          İhracat Yönetim Portalı
        </span>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-3">
        <ul className="flex flex-col gap-0.5">
          {navItems.map((item) => {
            // Alt yollarda da aktif kalır: /admin/products/4 iken "Ürünler" vurgulu durur.
            const isActive =
              pathname === item.href || pathname.startsWith(item.href + "/");

            if (item.disabled) {
              return (
                <li key={item.href}>
                  <span
                    aria-disabled="true"
                    title="Bu ekran henüz yazılmadı"
                    className="flex h-10 cursor-not-allowed items-center rounded px-3 text-[14px] text-white/35"
                  >
                    {item.label}
                  </span>
                </li>
              );
            }

            return (
              <li key={item.href} className="relative">
                {isActive && (
                  <span
                    aria-hidden
                    className="absolute inset-y-0 -left-2 w-[3px] bg-canvas"
                  />
                )}
                <Link
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={[
                    "flex h-10 items-center rounded px-3 text-[14px] transition-colors duration-[120ms]",
                    isActive
                      ? "bg-sage-deep font-semibold text-white"
                      : "text-white/85 hover:bg-sage-hover hover:text-white",
                  ].join(" ")}
                >
                  <span className="flex-1">{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="rounded-badge bg-white/15 px-1.5 py-0.5 text-[11px] tabular-nums text-white">
                      {item.badge}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Kullanıcı bloğu */}
      <div className="shrink-0 border-t border-white/12 p-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-white/15 text-[11px] font-semibold text-white">
            {userInitials}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] text-white">
              {userFullName}
            </span>
            {userJobTitle && (
              <span className="block truncate text-[11px] text-[#D5DCC8]">
                {userJobTitle}
              </span>
            )}
          </span>
        </div>

        <Link href="/admin/sifre" className="mt-2 block text-[11px] text-[#D5DCC8] underline-offset-2 hover:text-white hover:underline">
          Şifremi değiştir
        </Link>

        {/* Panelin ARAYÜZ dili — sitenin dört içerik dilinden (TR/EN/DE/AR) ayrıdır */}
        <div className="mt-3">
          <span className="block text-[10px] uppercase tracking-wider text-[#D5DCC8]">
            Panel dili
          </span>
          <div className="mt-1 inline-flex overflow-hidden rounded border border-white/20">
            <span className="bg-white/15 px-2 py-0.5 text-[11px] font-medium text-white">
              TR
            </span>
            <span className="px-2 py-0.5 text-[11px] text-white/50">EN</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
