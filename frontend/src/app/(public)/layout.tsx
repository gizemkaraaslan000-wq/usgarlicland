import type { Metadata } from "next";
import { headers } from "next/headers";
import { PUBLIC_LANG_HEADER, resolveLocale } from "@/lib/locale";
import { getPublicCompany } from "@/lib/public-api";

/**
 * Public site kabuğu.
 *
 * ⚠ `(public)` bir ROUTE GROUP'tur: parantezli klasör adı URL'e yansımaz.
 * `(public)/page.tsx` doğrudan `/` adresini karşılar.
 *
 * ── SEÇİLEN YOL: layout dilsizdir, yön (dir) sayfada verilir ──
 *
 * Dil `?lang=xx` query parametresiyle taşınıyor. Next.js'te `searchParams`
 * YALNIZCA `page` bileşenine geçer, `layout`'a geçmez — ve bu bilinçli bir
 * çerçeve kararıdır: layout'lar gezinme sırasında yeniden render edilmediği
 * için query'ye bakmaları güvenli olmaz.
 *
 * Dolayısıyla iki seçenek vardı:
 *   (a) Dili bir Context'e koyup layout'tan yaymak → layout dili bilemediği için
 *       Context'i yine sayfanın doldurması gerekir; araya gereksiz bir istemci
 *       sınırı ve "yanlış dilde takılı kalmış layout" riski girer.
 *   (b) Layout'u tamamen dilsiz tutmak; her sayfa kendi `searchParams`'ından dili
 *       okuyup KENDİ sarmalayıcısında `dir`/`lang` versin ve SiteHeader/SiteFooter'a
 *       `lang` prop'u geçsin.
 *
 * (b) seçildi. Layout burada yalnızca dikey iskeleti kurar: tam yükseklik ve
 * flex kolon, böylece footer kısa sayfalarda dibe yapışır (`mt-auto`).
 *
 * ⚠ `.admin-surface` sınıfı bu ağacın HİÇBİR yerinde kullanılmaz. O sınıf
 * h1-h4'ü Inter'a çevirir; public sitenin bütün başlıkları Fraunces olmalıdır.
 */
/* ── Ölçümleme (Faz 6.4) ──────────────────────────────────────────────────
 *
 * NEDEN KÖK LAYOUT'TA DEĞİL, BURADA:
 * `src/app/layout.tsx` hem public siteyi hem `/admin` panelini kapsar.
 * Ölçümlemeyi oraya koymak İKİ ayrı zarar verirdi:
 *
 *   1. Personelin panel oturumları ziyaretçi metriklerine karışır; müşteri
 *      kendi ekibinin trafiğini alıcı ilgisi sanar.
 *   2. Panel adresleri kayıt kimliği taşır (`/admin/products/3`,
 *      `/admin/quote-requests/17`). GA sayfa yolunu olduğu gibi gönderdiği
 *      için bu iç veri üçüncü tarafa akar.
 *
 * `(public)` route group'unun layout'u yalnızca public rotaları sarar,
 * dolayısıyla ayrım kendiliğinden doğru yerden geçer.
 *
 * ⚠ ÖLÇÜM ARTIK BURADA DEĞİL, PublicShell.TE.
 * İzleyiciler rıza kapısına bağlandı ve kapı hem bandın açık olup olmadığını
 * hem ziyaretçinin kararını bilmek zorunda. Layout searchParams almadığı için
 * dili de ayarı da bilemez; ikisini de bilen tek yer PublicShell.
 *
 * Her bileşen yine kendi ortam değişkenine bakar ve değişken tanımsızsa
 * HİÇBİR ŞEY basmaz.
 * ⚠ GA ve GTM.i BİRLİKTE açmayın: çift sayım olur (bkz. GoogleTagManager.tsx).
 * ------------------------------------------------------------------------ */
/**
 * Varsayılan meta açıklama — kasa Site-Ayarlari §9: "sayfa bazında değer
 * olmadığında kullanılır". Panelden dile göre girilir (yalnızca onaylı).
 *
 * Layout searchParams alamaz; dil proxy'nin doğrulayıp ilettiği başlıktan
 * okunur. Sayfanın kendi `description`'ı varsa o kazanır (Next metadata
 * birleştirmesi). Panel boşsa kök layout'taki koddaki metin kalır — kasa §3:
 * "boş alan için makul varsayılan".
 */
export async function generateMetadata(): Promise<Metadata> {
  const lang = resolveLocale((await headers()).get(PUBLIC_LANG_HEADER) ?? undefined).code;
  const company = await getPublicCompany(lang);

  return company?.metaDescription ? { description: company.metaDescription } : {};
}

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-screen flex-col bg-canvas">{children}</div>;
}
