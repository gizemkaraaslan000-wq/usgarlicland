import type { MetadataRoute } from "next";
import { buildSitemap } from "@/lib/sitemap";

/**
 * `/sitemap.xml` — kasa: Sitemap §7, §13.
 *
 * Next.js'in yerleşik desteği; kasa §15 "Atla" tam olarak bunu söylüyor:
 * "Hedef teknolojinin yerleşik desteği varken bu modülü kurmak." Buradaki
 * dosya yalnızca veriyi veriyor, XML'i Next üretiyor.
 *
 * Mantık `lib/sitemap.ts` içinde, çünkü panel de aynı sayıyı gösteriyor
 * (§6: "Panelde en değerli bilgi URL sayısıdır"). İki yerde iki ayrı liste,
 * ergeç birbirinden ayrı düşerdi.
 *
 * ── BAKIMDA 503 ──────────────────────────────────────────────────────────
 * Bakım modu açıkken bu adres de Next vekilinin bakım kapısından geçer ve
 * 503 döner. Doğrusu bu: bakımda "şu sayfalar burada" demek yanlış olur,
 * 503 ise arama motoruna "sonra tekrar gel" der.
 */
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return buildSitemap();
}
