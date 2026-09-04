import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { getPublicCompany } from "@/lib/public-api";
import { isRtl, type LocaleCode } from "@/lib/locale";

/**
 * Public sitenin sayfa kabuğu: yön + başlık + gövde + altbilgi.
 *
 * NEDEN LAYOUT'TA DEĞİL DE BURADA:
 * Next.js layout'lara `searchParams` geçmiyor, dolayısıyla (public)/layout.tsx
 * hangi dilde olduğumuzu BİLEMEZ. Dil bilinmeden `dir` ve `lang` verilemez;
 * verilirse Arapça sayfa soldan sağa akar.
 *
 * Bu yüzden kabuk bir BİLEŞEN. Her sayfa dili kendi searchParams'ından okuyup
 * buraya geçirir. Kabuğun tek bir yerde toplanmış olması, ilk yazımda katalog
 * ve ürün detayının başlıksız/altbilgisiz kalmasına yol açan hatayı yapısal
 * olarak imkânsız kılar: yeni bir public sayfa bu bileşeni kullanmadan
 * yazılamaz, kullanınca da yönü ve navigasyonu otomatik devralır.
 */
export async function PublicShell({
  lang,
  children,
}: {
  lang: LocaleCode;
  children: React.ReactNode;
}) {
  // Altbilgi iletişim bilgilerini ve CI kaydını API'den alır; ulaşılamazsa
  // null döner ve SiteFooter kendi indirgenmiş halini gösterir.
  const company = await getPublicCompany();

  return (
    <div
      dir={isRtl(lang) ? "rtl" : "ltr"}
      lang={lang}
      className="flex min-h-screen flex-col"
    >
      <SiteHeader lang={lang} />
      <main className="flex-1">{children}</main>
      <SiteFooter lang={lang} company={company} />
    </div>
  );
}
