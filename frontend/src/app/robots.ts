import type { MetadataRoute } from "next";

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
 * Sitemap satırı YOK: sitenin yayın adresi henüz belli değil ve uydurma bir
 * alan adı yazmak, var olmayan bir dosyayı işaret etmek demek olurdu.
 * Yayına çıkarken buraya gerçek adresle eklenir.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin", // panel ve giriş ekranı
        "/api/", // BFF vekili — tarayıcıya açık ama taranacak içerik değil
      ],
    },
  };
}
