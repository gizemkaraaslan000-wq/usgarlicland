import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { CookieConsent } from "./CookieConsent";
import { GoogleAnalytics } from "@/components/analytics/GoogleAnalytics";
import { GoogleTagManagerScript } from "@/components/analytics/GoogleTagManager";
import {
  getPublicCompany,
  getPublicCookieConsent,
  getPublicMenus,
  getPublicSocial,
} from "@/lib/public-api";
import { SocialLinks } from "./SocialLinks";
import { isRtl, type LocaleCode } from "@/lib/locale";
import { getTranslations, translator } from "@/lib/translations";

/**
 * Public sitenin sayfa kabuğu: yön + başlık + gövde + altbilgi + rıza bandı.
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
 *
 * ── ÖLÇÜM DE BURADA ──────────────────────────────────────────────────────
 * Analitik ve GTM artık rıza kapısından geçiyor (kasa: Cerez-Bandi §4.2) ve
 * kapı üç şeyi birden bilmek zorunda: bandın açık olup olmadığı, ziyaretçinin
 * kararı, ve bandın hangi dilde yazılacağı. Bu üçünü bir arada bilen tek yer
 * burası; layout dili bilmiyor, bant metni de çeviriden geliyor.
 *
 * Ayar ucu yanıt vermezse bant AÇIK ve izleme KAPALI varsayılır: sunucu
 * sorusuna cevap alamadığımız için rıza olduğunu varsaymak yanlış olurdu.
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
  const [company, consent, bundle, menus, social] = await Promise.all([
    getPublicCompany(),
    getPublicCookieConsent(),
    getTranslations(lang),
    // Kasa Footer-Menu §10: iki menü TEK çağrıda. Uç yanıt vermezse `null`
    // döner ve bileşenler koddaki yedek navigasyona düşer.
    getPublicMenus(lang),
    // Kasa Sosyal-Medya §7, §13: tek kayıt kümesi, bir kez çekilir; başlık ve
    // altbilgi AYNI listeyi paylaşır (§10: aynı istekte iki kez okunmasın).
    getPublicSocial(),
  ]);

  const tr = translator(bundle);

  const bannerEnabled = consent?.isEnabled ?? true;
  const retentionMonths = consent?.retentionMonths ?? 12;
  const policySlug = consent?.policyPageSlug ?? null;

  return (
    <div
      dir={isRtl(lang) ? "rtl" : "ltr"}
      lang={lang}
      className="flex min-h-screen flex-col"
    >
      <SiteHeader
        lang={lang}
        menu={menus?.header}
        social={<SocialLinks accounts={social} lang={lang} size={16} />}
      />
      <main className="flex-1">{children}</main>
      <SiteFooter lang={lang} company={company} menu={menus?.footer} social={social} />

      {/*
        Metinler BURADA çözülür ve düz nesne olarak geçer. `tr` işlevini
        istemci bileşenine vermek Next tarafından reddediliyor (ölçüldü: 500).
      */}
      <CookieConsent
        lang={lang}
        texts={{
          region: tr("cookie.region", "Çerez tercihleri"),
          body: tr(
            "cookie.body",
            "Siteyi nasıl kullandığınızı ölçmek için analitik çerezleri kullanmak istiyoruz. Onay vermezseniz yalnızca sitenin çalışması için gereken zorunlu çerezler kullanılır.",
          ),
          accept: tr("cookie.accept", "Kabul et"),
          reject: tr("cookie.reject", "Reddet"),
          policyLink: tr("cookie.policyLink", "Çerez Politikası"),
        }}
        isEnabled={bannerEnabled}
        policySlug={policySlug}
        retentionMonths={retentionMonths}
      />

      {/* Onay verilmeden hiçbiri bir şey basmaz. */}
      <GoogleAnalytics isConsentRequired={bannerEnabled} retentionMonths={retentionMonths} />
      <GoogleTagManagerScript isConsentRequired={bannerEnabled} retentionMonths={retentionMonths} />
    </div>
  );
}
