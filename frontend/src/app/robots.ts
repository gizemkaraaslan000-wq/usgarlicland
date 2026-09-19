import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/sitemap";

/**
 * robots.txt — kasa Yöneticiler §9/§14: "Panel tamamen arama motoruna kapalıdır."
 *
 * İKİ KATMAN, ÇÜNKÜ robots.txt TEK BAŞINA YETMEZ: robots.txt taramayı
 * engeller, indekslemeyi değil. Bir yerden /admin/login'e bağlantı verilirse
 * arama motoru sayfayı taramadan da dizine alabilir. Asıl güvence
 * `app/admin/layout.tsx`'teki `noindex` meta etiketi; burası tarayıcıyı
 * daha kapıda çevirir.
 *
 * ⚠ BU BİR GÜVENLİK ÖNLEMİ DEĞİLDİR (kasa §4.8: "panel adresi gizlilik
 * değildir"). Gerçek koruma kimlik doğrulama, rol politikaları ve hız
 * sınırıdır; bu dosya yalnızca paneli arama sonuçlarından uzak tutar.
 *
 * Sitemap satırı YALNIZCA `SITE_URL` tanımlıyken yazılır (kasa Sitemap §4.7).
 * Tanımsızken uydurma bir alan adı yazmak, var olmayan bir dosyayı işaret
 * etmek olurdu; boş bırakmak ise yalnızca "harita henüz duyurulmadı" demek.
 */
export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin", // panel ve giriş ekranı
        "/api/", // BFF vekili — tarayıcıya açık ama taranacak içerik değil
      ],
    },
    ...(base ? { sitemap: `${base}/sitemap.xml` } : {}),
  };
}
