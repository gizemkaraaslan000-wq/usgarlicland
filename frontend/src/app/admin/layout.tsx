import type { Metadata } from "next";

/**
 * /admin altındaki HER ŞEYİN ortak katmanı — giriş ekranı dahil.
 *
 * Görsel bir kabuk KURMAZ; panelin sidebar'ı `(panel)/layout.tsx`'te, giriş
 * ekranı ise bilinçli olarak kabuksuzdur. Bu dosyanın tek işi metadata:
 * `noindex, nofollow` (kasa Yöneticiler §9/§14).
 *
 * Neden burada: metadata alt segmentlerde ALAN BAZINDA birleşir. Alt sayfalar
 * yalnızca `title` veriyor, `robots` vermiyor; dolayısıyla buradaki kural
 * /admin/login'den /admin/users/3'e kadar hepsine iner ve yeni bir panel
 * ekranı eklenirken kimsenin hatırlaması gerekmez.
 *
 * robots.txt ile birlikte çalışır (bkz. app/robots.ts): o taramayı, bu
 * indekslemeyi engeller. İkisi de güvenlik önlemi değildir.
 */
export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false },
  },
};

export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
