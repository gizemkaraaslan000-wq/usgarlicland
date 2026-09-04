import Script from "next/script";

/**
 * Google Tag Manager.
 *
 * Sunucu bileşenidir; gerekçe için bkz. GoogleAnalytics.tsx başlığı.
 *
 * ⚠ ÇİFT SAYIM UYARISI — İKİSİNİ BİRDEN AÇMAYIN.
 * GTM kuruluysa Google Analytics'i GTM arayüzünden etiket olarak
 * yapılandırın ve `NEXT_PUBLIC_GA_ID` değişkenini HİÇ TANIMLAMAYIN.
 * İki değişken birden tanımlanırsa aynı sayfa görüntülenmesi hem doğrudan
 * gtag'den hem GTM'in içindeki GA etiketinden gider ve tüm metrikler
 * ikiye katlanır. Her bileşen kendi değişkenine bakıp bağımsız karar
 * verdiği için hangisini istiyorsanız YALNIZCA onun değişkenini tanımlayın.
 */

const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID;

export function GoogleTagManagerScript() {
  if (!GTM_ID) return null;

  return (
    <Script id="gtm-init" strategy="afterInteractive">
      {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${GTM_ID}');`}
    </Script>
  );
}

/**
 * JavaScript kapalı ziyaretçiler için GTM yedeği.
 *
 * Bu bir Next.js gereksinimi DEĞİL, Google'ın kendi kurulum şartıdır;
 * Next dokümanında GTM noscript'i hiç geçmez. Metadata API ile de
 * üretilemez (`generate-metadata` → "Unsupported Metadata"), bu yüzden
 * JSX'e elle yazılır.
 *
 * `dangerouslySetInnerHTML` bilinçlidir: tarayıcı JavaScript açıkken
 * <noscript> içeriğini AYRIŞTIRMAZ ama React ağaçta bekler; ham metin
 * vermek bu hydration uyuşmazlığı sınıfını tamamen atlar. İçerik asla
 * çalıştırılmadığı ve değer derleme anındaki ortam değişkeninden geldiği
 * için burada XSS yüzeyi yoktur.
 */
export function GoogleTagManagerNoScript() {
  if (!GTM_ID) return null;

  return (
    <noscript
      dangerouslySetInnerHTML={{
        __html: `<iframe src="https://www.googletagmanager.com/ns.html?id=${GTM_ID}" height="0" width="0" style="display:none;visibility:hidden"></iframe>`,
      }}
    />
  );
}
