using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Infrastructure.Data.Seeding;

/// <summary>
/// Vitrin içerik modüllerinin SABİT arayüz dizeleri: SSS sayfası, ana
/// sayfadaki özellik ve rakam şeritleri.
///
/// ⚠ BURADA İÇERİK YOKTUR. Soruların kendisi, özellik başlıkları ve sayaç
/// etiketleri panelden girilir ve varlık bazlı çeviri anahtarlarına yazılır
/// (EntityType = FaqItem / SiteFeature / SiteCounter). Bu dosya yalnızca
/// onların ETRAFINDAKİ metinleri taşır: başlık, üst etiket, boş durum,
/// hata satırı, buton.
///
/// Bu ayrım bilinçli: içerik değiştiğinde seed dosyasına dokunmak gerekmez,
/// seed dosyası değiştiğinde de kimsenin girdiği içerik ezilmez.
/// </summary>
internal static class TranslationSeedShowcase
{
    internal static readonly TranslationSeedEntry[] Strings =
    [
        // ═══════ /sss · sayfa çerçevesi ═══════

        new("faq.meta.title", TranslationModule.Marketing,
            "Tarayıcı sekmesi ve arama sonucu başlığı. Site adı korunur.",
            Tr: "Sık Sorulan Sorular · US Garlic Land",
            En: "Frequently Asked Questions · US Garlic Land",
            Ar: "الأسئلة الشائعة · US Garlic Land",
            De: "Häufige Fragen · US Garlic Land"),

        new("faq.meta.description", TranslationModule.Marketing,
            "Arama sonucu açıklaması. Alıcının aradığı konuları saymalı.",
            Tr: "Asgari sipariş miktarı, sevkiyat belgeleri, numune ve ödeme koşulları hakkında sık sorulan sorular.",
            En: "Frequently asked questions about minimum order quantity, shipping documents, samples and payment terms.",
            Ar: "الأسئلة الشائعة حول الحد الأدنى لكمية الطلب ومستندات الشحن والعينات وشروط الدفع.",
            De: "Häufige Fragen zu Mindestbestellmenge, Versanddokumenten, Mustern und Zahlungsbedingungen."),

        new("faq.intro.eyebrow", TranslationModule.Marketing,
            "Sayfa başındaki küçük üst etiket. Site adı çevrilmez.",
            Tr: "US GARLIC LAND · Sık Sorulan Sorular",
            En: "US GARLIC LAND · Frequently Asked Questions",
            Ar: "US GARLIC LAND · الأسئلة الشائعة",
            De: "US GARLIC LAND · Häufige Fragen"),

        new("faq.intro.heading", TranslationModule.Marketing,
            "Sayfanın ana başlığı. Kısa ve alıcıya dönük.",
            Tr: "Alıcıların en çok sorduğu şeyler.",
            En: "What buyers ask us most.",
            Ar: "أكثر ما يسأل عنه المشترون.",
            De: "Was Käufer uns am häufigsten fragen."),

        new("faq.intro.body", TranslationModule.Marketing,
            "Başlığın altındaki açıklama cümlesi.",
            Tr: "Sipariş miktarı, belgeler, numune ve ödeme koşulları hakkında en sık gelen sorular ve cevapları. Aradığınızı bulamazsanız bize yazın.",
            En: "The most common questions about order quantity, documents, samples and payment terms, with answers. If you cannot find what you need, write to us.",
            Ar: "أكثر الأسئلة شيوعاً حول كمية الطلب والمستندات والعينات وشروط الدفع مع إجاباتها. إن لم تجدوا ما تبحثون عنه، راسلونا.",
            De: "Die häufigsten Fragen zu Bestellmenge, Dokumenten, Mustern und Zahlungsbedingungen mit Antworten. Wenn Sie nicht finden, was Sie suchen, schreiben Sie uns."),

        new("faq.closing.heading", TranslationModule.Marketing,
            "Sayfa sonundaki yönlendirme kutusunun başlığı.",
            Tr: "Sorunuzun cevabı burada yok mu?",
            En: "Didn't find your answer here?",
            Ar: "لم تجدوا إجابتكم هنا؟",
            De: "Ihre Antwort nicht gefunden?"),

        new("faq.closing.body", TranslationModule.Marketing,
            "Yönlendirme kutusunun açıklaması: teklif formu ile iletişim formu arasındaki farkı anlatır.",
            Tr: "Miktar ve hedef liman içeren talepler için teklif formu daha hızlı sonuç verir; diğer her şey için iletişim formunu kullanın.",
            En: "For requests that include a quantity and a destination port, the quote form is faster; use the contact form for everything else.",
            Ar: "للطلبات التي تتضمن كمية وميناء وصول، يكون نموذج عرض السعر أسرع؛ استخدموا نموذج الاتصال لكل ما عدا ذلك.",
            De: "Für Anfragen mit Menge und Zielhafen führt das Angebotsformular schneller zum Ziel; für alles andere nutzen Sie das Kontaktformular."),

        new("faq.closing.contact", TranslationModule.Marketing,
            "Yönlendirme kutusundaki ikincil buton. Menüdeki 'İletişim' ile AYNI çevrilmeli.",
            Tr: "İletişim", En: "Contact", Ar: "اتصل بنا", De: "Kontakt"),

        new("faq.empty", TranslationModule.Marketing,
            "Bu dilde yayımlanmış soru yokken gösterilir. Bir arıza DEĞİL, içerik durumudur.",
            Tr: "Bu dilde henüz yayımlanmış soru yok. Sorularınızı iletişim formundan iletebilirsiniz.",
            En: "No questions have been published in this language yet. You can send your questions through the contact form.",
            Ar: "لم تُنشر أي أسئلة بهذه اللغة بعد. يمكنكم إرسال أسئلتكم عبر نموذج الاتصال.",
            De: "In dieser Sprache wurden noch keine Fragen veröffentlicht. Sie können Ihre Fragen über das Kontaktformular senden."),

        new("faq.error.unavailable", TranslationModule.Marketing,
            "Sunucu yanıt vermediğinde gösterilir. Boş listeden AYRI bir durumdur.",
            Tr: "Sorular şu anda yüklenemiyor. Sayfayı birazdan yeniden açmayı deneyin; acele bir konu varsa doğrudan bize yazabilirsiniz.",
            En: "The questions cannot be loaded right now. Please try reopening the page shortly; if your matter is urgent you can write to us directly.",
            Ar: "تعذر تحميل الأسئلة في الوقت الحالي. يرجى إعادة فتح الصفحة بعد قليل؛ وإن كان الأمر عاجلاً يمكنكم مراسلتنا مباشرة.",
            De: "Die Fragen können derzeit nicht geladen werden. Bitte öffnen Sie die Seite in Kürze erneut; bei dringenden Anliegen schreiben Sie uns direkt."),

        // ═══════ Ana sayfa · SSS şeridi ═══════

        new("faq.teaser.eyebrow", TranslationModule.Marketing,
            "Ana sayfadaki soru şeridinin üst etiketi.",
            Tr: "Sık Sorulan Sorular", En: "Frequently Asked Questions",
            Ar: "الأسئلة الشائعة", De: "Häufige Fragen"),

        new("faq.teaser.heading", TranslationModule.Marketing,
            "Ana sayfadaki soru şeridinin başlığı. /sss sayfasının başlığıyla AYNI olmalı.",
            Tr: "Alıcıların en çok sorduğu şeyler.",
            En: "What buyers ask us most.",
            Ar: "أكثر ما يسأل عنه المشترون.",
            De: "Was Käufer uns am häufigsten fragen."),

        new("faq.teaser.all", TranslationModule.Marketing,
            "Tüm sorulara giden bağlantı metni. Kısa tutulmalı.",
            Tr: "Tüm soruları görün", En: "See all questions",
            Ar: "عرض جميع الأسئلة", De: "Alle Fragen ansehen"),

        // ═══════ Ana sayfa · Özellikler ve sayaçlar ═══════

        new("features.eyebrow", TranslationModule.Marketing,
            "'Neden biz' kartlarının üst etiketi. Site adı çevrilmez.",
            Tr: "Neden US Garlic Land", En: "Why US Garlic Land",
            Ar: "لماذا US Garlic Land", De: "Warum US Garlic Land"),

        new("counters.heading", TranslationModule.Marketing,
            "Rakam şeridinin ekran okuyucu başlığı; ekranda GÖRÜNMEZ ama okunur.",
            Tr: "Rakamlarla US Garlic Land", En: "US Garlic Land in numbers",
            Ar: "US Garlic Land بالأرقام", De: "US Garlic Land in Zahlen"),
    ];
}
