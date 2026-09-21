using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Infrastructure.Data.Seeding;

/// <summary>
/// Belgeler (kasa: Belgeler) — /belgeler sayfası, ana sayfa şeridi, /quality
/// bölümünün "tümü" bağlantısı ve belge ışık kutusunun düğmeleri.
/// Kalıp ve gerekçeler için bkz. <see cref="TranslationDataSeeder"/>.
///
/// BURADA YOK: belgelerin KENDİSİ — ad, standart, numara, veren kurum,
/// tarih. Onlar `/api/public/certificates` ucundan gelir ve çevrilmez
/// (kasa §11: belge başlıkları kurumsal ve sabittir, "ISO 22000:2018").
///
/// EN/DE/AR satırları NeedsReview yazılır; insan onaylayana kadar siteye
/// çıkmaz (TranslationSeedWriter).
/// </summary>
internal static class TranslationSeedCertificates
{
    public static IReadOnlyList<TranslationSeedEntry> Strings =>
    [
        new("certificates.meta.title", TranslationModule.Marketing,
            "Tarayıcı sekmesi ve arama sonucu başlığı. Marka adı çevrilmez.",
            Tr: "Belgeler · US Garlic Land",
            En: "Certificates · US Garlic Land",
            Ar: "الشهادات · US Garlic Land",
            De: "Zertifikate · US Garlic Land"),

        new("certificates.meta.description", TranslationModule.Marketing,
            "Arama sonucu açıklaması. Belge ADI veya SAYISI yazılmaz — liste veriden gelir.",
            Tr: "US Garlic Land'in kalite ve gıda güvenliği belgeleri: taramaları yüklenmiş, doğrulanabilir kayıtlar.",
            En: "US Garlic Land's quality and food safety certificates: verifiable records with the scanned documents.",
            Ar: "شهادات الجودة وسلامة الغذاء لدى US Garlic Land: سجلات قابلة للتحقق مرفقة بنسخها الممسوحة.",
            De: "Qualitäts- und Lebensmittelsicherheitszertifikate von US Garlic Land: überprüfbare Nachweise mit eingescannten Dokumenten."),

        new("certificates.intro.eyebrow", TranslationModule.Marketing,
            "Sayfa üst etiketi (versal). Marka adı çevrilmez.",
            Tr: "US GARLIC LAND · Belgeler",
            En: "US GARLIC LAND · Certificates",
            Ar: "US GARLIC LAND · الشهادات",
            De: "US GARLIC LAND · Zertifikate"),

        new("certificates.intro.heading", TranslationModule.Marketing,
            "Sayfa başlığı (h1). Vurgu: iddia değil, belgesi olan iddia.",
            Tr: "Belgesi olan iddialar.",
            En: "Claims backed by documents.",
            Ar: "ادعاءات تدعمها الوثائق.",
            De: "Aussagen mit Nachweis."),

        new("certificates.intro.body", TranslationModule.Marketing,
            "Giriş paragrafı. 'Tarama' = belgenin taranmış görüntüsü.",
            Tr: "Burada yalnızca taraması elimizde olan belgeler yer alır. Belgeye tıklayarak okunabilir boyutta açabilir, varsa PDF hâlini indirebilirsiniz.",
            En: "Only certificates we hold a scan of are listed here. Click a certificate to open it at a readable size, or download the PDF where available.",
            Ar: "تُدرج هنا فقط الشهادات التي نملك نسخة ممسوحة منها. انقر على الشهادة لفتحها بحجم مقروء، أو نزّل ملف PDF إن كان متاحًا.",
            De: "Hier sind nur Zertifikate aufgeführt, von denen uns ein Scan vorliegt. Klicken Sie auf ein Zertifikat, um es in lesbarer Größe zu öffnen, oder laden Sie das PDF herunter, sofern vorhanden."),

        new("quality.certificates.all", TranslationModule.Marketing,
            "/belgeler sayfasına giden bağlantı (ana sayfa şeridi ve Kalite sayfası).",
            Tr: "Tüm belgeler",
            En: "All certificates",
            Ar: "جميع الشهادات",
            De: "Alle Zertifikate"),

        new("home.certificates.eyebrow", TranslationModule.Marketing,
            "Ana sayfa belge şeridinin üst etiketi (versal).",
            Tr: "Belgeler",
            En: "Certificates",
            Ar: "الشهادات",
            De: "Zertifikate"),

        new("home.certificates.heading", TranslationModule.Marketing,
            "Ana sayfa belge şeridi başlığı. SAYI VERİLMEZ.",
            Tr: "Taramasıyla birlikte yayınlanan belgeler.",
            En: "Certificates published together with their scans.",
            Ar: "شهادات منشورة مع نسخها الممسوحة.",
            De: "Zertifikate, veröffentlicht mit ihren Scans."),

        new("certificates.lightbox.title", TranslationModule.Common,
            "Işık kutusu penceresinin erişilebilir adı (ekran okuyucu).",
            Tr: "Belgeyi büyüt",
            En: "Enlarge certificate",
            Ar: "تكبير الشهادة",
            De: "Zertifikat vergrößern"),

        new("certificates.lightbox.close", TranslationModule.Common,
            "Işık kutusunu kapatan düğme.",
            Tr: "Kapat", En: "Close", Ar: "إغلاق", De: "Schließen"),

        new("certificates.lightbox.previous", TranslationModule.Common,
            "Önceki belgeye geçen düğme.",
            Tr: "Önceki", En: "Previous", Ar: "السابق", De: "Zurück"),

        new("certificates.lightbox.next", TranslationModule.Common,
            "Sonraki belgeye geçen düğme.",
            Tr: "Sonraki", En: "Next", Ar: "التالي", De: "Weiter"),

        new("certificates.lightbox.openFull", TranslationModule.Common,
            "Orijinal görseli yeni sekmede açar (telefonda yakınlaştırmak için).",
            Tr: "Tam boyutta aç",
            En: "Open full size",
            Ar: "فتح بالحجم الكامل",
            De: "In voller Größe öffnen"),

        new("certificates.lightbox.downloadPdf", TranslationModule.Common,
            "Belgenin PDF hâlini indiren bağlantı.",
            Tr: "PDF indir",
            En: "Download PDF",
            Ar: "تنزيل PDF",
            De: "PDF herunterladen"),
    ];
}
