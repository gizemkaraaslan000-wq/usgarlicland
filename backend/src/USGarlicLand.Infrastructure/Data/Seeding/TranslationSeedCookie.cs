using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Infrastructure.Data.Seeding;

/// <summary>
/// Çerez rıza bandının metinleri — kasa: Cerez-Bandi §11 (dil başına metin).
///
/// ⚠ BU METİNLER HUKUKİ SONUÇ DOĞURUR. Rızanın geçerli olması için ziyaretçinin
/// neye onay verdiğini anlaması gerekir; çeviriler "kabul/reddet" ikilisini ve
/// zorunlu çerez ayrımını KORUMALIDIR. Pazarlama diline çevrilmemeli.
/// </summary>
internal static class TranslationSeedCookie
{
    internal static readonly TranslationSeedEntry[] Strings =
    [
        new("cookie.region", TranslationModule.Common,
            "Bandın ekran okuyucuya duyurulan adı. Ekranda GÖRÜNMEZ.",
            Tr: "Çerez tercihleri", En: "Cookie preferences",
            Ar: "تفضيلات ملفات تعريف الارتباط", De: "Cookie-Einstellungen"),

        new("cookie.body", TranslationModule.Common,
            "Bandın gövde metni. İKİ ŞEYİ birden söylemeli: analitik için onay isteniyor, "
            + "onay verilmezse yalnızca zorunlu çerezler kullanılıyor. Kasa §4.1 zorunlu "
            + "çerezlerin ayrı anlatılmasını şart koşuyor; bu cümle o şartı karşılıyor.",
            Tr: "Siteyi nasıl kullandığınızı ölçmek için analitik çerezleri kullanmak istiyoruz. Onay vermezseniz yalnızca sitenin çalışması için gereken zorunlu çerezler kullanılır.",
            En: "We would like to use analytics cookies to measure how you use the site. If you do not consent, only the essential cookies needed for the site to work are used.",
            Ar: "نرغب في استخدام ملفات تعريف الارتباط التحليلية لقياس طريقة استخدامكم للموقع. إن لم توافقوا، فلن تُستخدم سوى الملفات الضرورية لعمل الموقع.",
            De: "Wir möchten Analyse-Cookies einsetzen, um zu messen, wie Sie die Website nutzen. Ohne Ihre Einwilligung werden nur die für den Betrieb notwendigen Cookies verwendet."),

        new("cookie.accept", TranslationModule.Common,
            "Kabul düğmesi. Kısa ve net; 'Tamam' DEĞİL — onay verildiği anlaşılmalı.",
            Tr: "Kabul et", En: "Accept", Ar: "أوافق", De: "Akzeptieren"),

        new("cookie.reject", TranslationModule.Common,
            "Reddet düğmesi. Kasa §4.1: reddetmek kabul etmek kadar kolay olmalı; "
            + "metin de en az kabul kadar net olmalı, 'daha sonra' gibi belirsiz olmamalı.",
            Tr: "Reddet", En: "Reject", Ar: "أرفض", De: "Ablehnen"),

        new("cookie.policyLink", TranslationModule.Common,
            "Çerez politikası sayfasına bağlantı metni. Sayfa tanımlı değilse bağlantı hiç basılmaz.",
            Tr: "Çerez Politikası", En: "Cookie Policy",
            Ar: "سياسة ملفات تعريف الارتباط", De: "Cookie-Richtlinie"),
    ];
}
