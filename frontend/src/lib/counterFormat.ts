import type { LocaleCode } from "./locale";

/**
 * Sayaç değerinin gösterimi.
 *
 * ── NEDEN ORTAK DOSYA ────────────────────────────────────────────────────
 * Aynı kural hem panelde (önizleme) hem vitrinde geçerli. İki yerde ayrı
 * yazılsaydı biri düzeltilip diğeri unutulurdu.
 *
 * ── YIL BİÇİMLENDİRİLMEZ ─────────────────────────────────────────────────
 * Kasa §4.2 binlik ayracını yerele göre istiyor: Türkçe 1.250, İngilizce 1,250.
 * Ama bu kural YILA uygulanınca 2009 → "2.009" oluyor ve rakam saçmalıyor
 * (ölçüldü, panelde görüldü).
 *
 * Ayrımı `isAnimated` yapıyor. Kasa §4.4 o bayrağı "bu değer sıfırdan sayılacak
 * bir miktar mı, yoksa sabit bir yıl mı" sorusunun cevabı olarak tanımlıyor —
 * yani biçimlendirme sorusunun cevabı da aynı bayrakta. Sayaç: gruplanır.
 * Sabit değer: ham basılır.
 */
export function formatCounterValue(
  value: number,
  isAnimated: boolean,
  lang: LocaleCode,
): string {
  if (!isAnimated) return String(value);

  // Arapça sayfada bile Batı Arap rakamları: ürün kodları, tonaj ve fiyatlar
  // sitenin her yerinde bu rakamlarla yazılı, sayaçta değişmesi tutarsız olurdu.
  const locale = lang === "tr" ? "tr-TR" : lang === "de" ? "de-DE" : "en-US";
  return new Intl.NumberFormat(locale, { useGrouping: true }).format(value);
}
