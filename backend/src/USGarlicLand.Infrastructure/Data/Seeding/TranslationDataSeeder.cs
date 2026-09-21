using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Infrastructure.Data.Seeding;

/// <summary>
/// Anasayfanın anlatı dizeleri (Module = Marketing).
///
/// TÜRKÇE metinler MÜŞTERİ KATALOĞUNDAN doğrulanmıştır ve birebir seed edilir;
/// bu dosyada yeni sayı, oran, tarih veya iddia ÜRETİLMEZ (_DOCS/DATA_MODELS.md §0).
/// Sertifika numarası, laboratuvar değeri, iletişim bilgisi gibi doğrulanabilir
/// olgular buraya değil, kendi tablolarına yazılır ve /api/public/company ucundan gelir.
///
/// ── EN/AR KARŞILIKLARI HAKKINDA (önceki kural değişti) ──────────────────
/// Bu dosya önce YALNIZCA Türkçe seed ediyordu; gerekçe "makine çevirisi
/// seed edilmez" idi. Kural, çok dilli siteyi çalışır hâle getirmek için
/// bilinçli olarak değiştirildi — ama korumayla birlikte:
///
///   • Makine çevirileri Status = NeedsReview + IsMachineTranslated = true
///     olarak yazılır (bkz. TranslationSeedWriter).
///   • Public paket YALNIZCA Approved servis ettiği için bu satırlar bir
///     insan onaylayana kadar SİTEYE ÇIKMAZ; panelde "Doğrulanmadı"
///     rozetiyle bekler.
///   • Onay tek hamlede: POST /api/translations/bulk-status
///
/// ⚠ ÖLÇÜ VE SÜRE TAŞIYAN DİZELER: "200–220 dekar", "8–10 ay raf ömrü" gibi
/// değerler ticari iddiadır. Çevirilerde SAYILAR ve BİRİMLER birebir korundu;
/// birim dönüştürülmedi (dekar → decare/دونم, ikisi de 1000 m²). Yayına
/// almadan önce ana dil konuşuru gözden geçirmelidir.
///
/// Yer adları (Taşköprü, Kastamonu) ve kurum adı (Türk Patent ve Marka Kurumu)
/// çevrilmez; Arapçada arayüz sözlüğüyle (locale.ts → chrome) tutarlı
/// çevriyazım kullanılır: طاشكوپرو.
/// </summary>
internal static class TranslationDataSeeder
{
    internal static readonly TranslationSeedEntry[] HomeStrings =
    [
        /*
         * Sekme başlığı ve arama sonucu açıklaması da ziyaretçinin GÖRDÜĞÜ
         * metindir. /about, /taskopru ve /products'ta bu anahtarlar vardı ama
         * anasayfa, /contact, /quality ve /quote sabit Türkçe `metadata` ile
         * kalmıştı: site İngilizce gezilirken sekmede Türkçe başlık duruyordu.
         */
        new("home.meta.title", TranslationModule.Marketing,
            "Tarayıcı sekmesi ve arama sonucu başlığı. Marka adı çevrilmez; ürün adı çevrilir. Ayraç '—' korunur.",
            Tr: "US Garlic Land — Taşköprü Sarımsağı",
            En: "US Garlic Land — Taşköprü Garlic",
            Ar: "US Garlic Land — ثوم طاشكوپرو",
            De: "US Garlic Land — Taşköprü-Knoblauch"),

        new("home.meta.description", TranslationModule.Marketing,
            "Arama sonucu açıklaması (~155 karakter). 'Coğrafi işaret tescilli' ifadesi tescil belgesine dayanır, pazarlama iddiası değildir.",
            Tr: "Üç kuşaktır Taşköprü'de kendi tarlamızda yetiştirdiğimiz coğrafi işaret tescilli Taşköprü sarımsağı. B2B ihracat.",
            En: "Taşköprü garlic with protected designation of origin, grown on our own fields in Taşköprü for three generations. B2B export.",
            Ar: "ثوم طاشكوپرو المسجَّل كمؤشر جغرافي، نزرعه في أرضنا في طاشكوپرو منذ ثلاثة أجيال. تصدير بين الشركات.",
            De: "Taşköprü-Knoblauch mit eingetragener geografischer Angabe, seit drei Generationen auf unseren eigenen Feldern in Taşköprü angebaut. B2B-Export."),

        new("home.hero.headline", TranslationModule.Marketing,
            "Anasayfa açılış başlığı. Yer adı (Taşköprü) çevrilmez; sözlükte korunan terimdir.",
            Tr: "Taşköprü toprağında üç kuşak.",
            En: "Three generations in Taşköprü soil.",
            Ar: "ثلاثة أجيال في تربة طاشكوپرو.",
            De: "Drei Generationen auf Taşköprü-Boden."),

        new("home.hero.body", TranslationModule.Marketing,
            "Hero paragrafı. '200–220 dekar' ölçüdür: sayı ve birim BİREBİR korunur (1 dekar = 1000 m²).",
            Tr: "Üç kuşaktır aynı toprakta çalışıyoruz. Kendi 200–220 dekarlık tarlamızda yetiştirdiğimiz Taşköprü sarımsağını elle dikiyor, kendi depomuzda kurutuyor, kendi ekipmanımızla filelenip sevk edilene kadar hiçbir aşamasını başkasına bırakmıyoruz.",
            En: "We have worked the same soil for three generations. The Taşköprü garlic we grow on our own 200–220 decares is planted by hand, dried in our own store, and netted with our own equipment — no stage is handed to anyone else before shipment.",
            Ar: "نعمل في التربة نفسها منذ ثلاثة أجيال. ثوم طاشكوپرو الذي نزرعه في أرضنا البالغة 200–220 دونمًا يُزرع يدويًا، ويُجفَّف في مستودعنا، ويُعبَّأ في شِباك بمعداتنا الخاصة؛ ولا نُسلِّم أي مرحلة لجهة أخرى حتى الشحن.",
            De: "Seit drei Generationen bearbeiten wir denselben Boden. Den Taşköprü-Knoblauch von unseren eigenen 200–220 Dekar pflanzen wir von Hand, trocknen ihn in unserem eigenen Lager und verpacken ihn mit unserer eigenen Ausrüstung im Netz — bis zum Versand geben wir keinen Arbeitsschritt aus der Hand."),

        new("home.gi.eyebrow", TranslationModule.Marketing,
            "Coğrafi işaret bölümünün versal üst etiketi.",
            Tr: "Coğrafi İşaret",
            En: "Geographical Indication",
            Ar: "مؤشر جغرافي",
            De: "Geografische Angabe"),

        new("home.gi.heading", TranslationModule.Marketing,
            "Coğrafi işaret bölümü başlığı.",
            Tr: "Adı toprağına tescilli bir sarımsak.",
            En: "A garlic whose name is registered to its soil.",
            Ar: "ثوم اسمه مُسجَّل باسم تربته.",
            De: "Ein Knoblauch, dessen Name auf seinen Boden eingetragen ist."),

        new("home.gi.body1", TranslationModule.Marketing,
            "Menşe adı tescilinin ne olduğunu anlatır. Kurum adı (Türk Patent ve Marka Kurumu) çevrilmez, açıklaması eklenir.",
            Tr: "Coğrafi işaret, bir ürünün adını ait olduğu yere bağlar: menşe adı tescili yalnızca o yörede, o yöntemle üretilen ürüne verilir ve kayıt Türk Patent ve Marka Kurumu nezdinde tutulur.",
            En: "A geographical indication ties a product's name to the place it comes from: a designation of origin is granted only to goods produced in that locality by that method, and the record is held by the Turkish Patent and Trademark Office.",
            Ar: "يربط المؤشر الجغرافي اسم المنتج بالمكان الذي ينتمي إليه: لا تُمنح تسمية المنشأ إلا لمنتج يُصنع في تلك المنطقة وبتلك الطريقة، ويُحفظ السجل لدى الهيئة التركية للبراءات والعلامات التجارية.",
            De: "Eine geografische Angabe verknüpft den Namen eines Erzeugnisses mit dem Ort seiner Herkunft: Die Eintragung als Ursprungsbezeichnung erfolgt nur für Erzeugnisse, die in diesem Gebiet nach diesem Verfahren hergestellt werden, und das Register wird beim Türkischen Patent- und Markenamt geführt."),

        new("home.gi.body2", TranslationModule.Marketing,
            "Avrupa tescili sayısı (9) müşteri kataloğundan gelir; SAYI DEĞİŞTİRİLEMEZ.",
            Tr: "Taşköprü sarımsağı Türkiye'nin Avrupa'da coğrafi işaret tescilli 9 ürününden biridir.",
            En: "Taşköprü garlic is one of Türkiye's 9 products registered as geographical indications in Europe.",
            Ar: "ثوم طاشكوپرو واحد من 9 منتجات تركية مسجَّلة كمؤشرات جغرافية في أوروبا.",
            De: "Taşköprü-Knoblauch ist eines der 9 Erzeugnisse der Türkei, die in Europa als geografische Angabe eingetragen sind."),

        new("home.whyus.eyebrow", TranslationModule.Marketing,
            "Üretim bölümünün versal üst etiketi.",
            Tr: "Üretim",
            En: "Production",
            Ar: "الإنتاج",
            De: "Produktion"),

        new("home.whyus.heading", TranslationModule.Marketing,
            "Üretim bölümü başlığı — soru cümlesi, tonu korunmalı.",
            Tr: "Neden biz?",
            En: "Why us?",
            Ar: "لماذا نحن؟",
            De: "Warum wir?"),

        new("home.whyus.1.title", TranslationModule.Marketing,
            "Dört üretim kartından 1.'sinin başlığı.",
            Tr: "Kendi tarlamız", En: "Our own fields", Ar: "أرضنا الخاصة",
            De: "Unsere eigenen Felder"),

        new("home.whyus.1.body", TranslationModule.Marketing,
            "'200–220 dekar' ölçüdür, birebir korunur. Sulama yöntemi (yer altı hatları) doğrulanmış üretim bilgisidir.",
            Tr: "200–220 dekarlık kendi arazimizde üretiyoruz. Dikim elle yapılır, sulama yer altı hatlarından verilir.",
            En: "We grow on our own 200–220 decares. Planting is done by hand and irrigation is delivered through subsurface lines.",
            Ar: "ننتج في أرضنا البالغة 200–220 دونمًا. تتم الزراعة يدويًا، ويُوصَّل الري عبر خطوط تحت سطح التربة.",
            De: "Wir produzieren auf unseren eigenen 200–220 Dekar. Die Pflanzung erfolgt von Hand, die Bewässerung über unterirdische Leitungen."),

        new("home.whyus.2.title", TranslationModule.Marketing,
            "Dört üretim kartından 2.'sinin başlığı.",
            Tr: "Katkısız üretim", En: "No additives", Ar: "إنتاج بلا إضافات",
            De: "Produktion ohne Zusätze"),

        new("home.whyus.2.body", TranslationModule.Marketing,
            "Hormon kullanılmaması ve hayvansal gübre doğrulanmış üretim iddialarıdır.",
            Tr: "Hormon kullanılmaz. Toprağın beslenmesi hayvansal gübreyle sağlanır — üç kuşaktır aynı yöntem.",
            En: "No hormones are used. The soil is fed with animal manure — the same method for three generations.",
            Ar: "لا تُستخدم الهرمونات. تُغذَّى التربة بالسماد العضوي الحيواني — الطريقة نفسها منذ ثلاثة أجيال.",
            De: "Es werden keine Hormone eingesetzt. Die Nährstoffversorgung des Bodens erfolgt über tierischen Dünger — seit drei Generationen dasselbe Verfahren."),

        new("home.whyus.3.title", TranslationModule.Marketing,
            "Dört üretim kartından 3.'sünün başlığı.",
            Tr: "Uzun raf ömrü", En: "Long shelf life", Ar: "عمر تخزيني طويل",
            De: "Lange Haltbarkeit"),

        new("home.whyus.3.body", TranslationModule.Marketing,
            "'8–10 ay raf ömrü' TİCARİ İDDİADIR: sayı ve birim birebir korunur.",
            Tr: "Doğal kurutma ve havalandırmalı depolama sayesinde 8–10 ay raf ömrü; uzun deniz yoluna dayanır.",
            En: "Natural drying and ventilated storage give an 8–10 month shelf life; it withstands long sea freight.",
            Ar: "يمنحه التجفيف الطبيعي والتخزين المُهوَّى عمرًا تخزينيًا يتراوح بين 8 و10 أشهر؛ ويتحمَّل الشحن البحري الطويل.",
            De: "Dank natürlicher Trocknung und belüfteter Lagerung beträgt die Haltbarkeit 8–10 Monate; der Knoblauch übersteht lange Seetransporte."),

        new("home.whyus.4.title", TranslationModule.Marketing,
            "Dört üretim kartından 4.'sünün başlığı.",
            Tr: "Tam kontrol", En: "Full control", Ar: "سيطرة كاملة",
            De: "Vollständige Kontrolle"),

        new("home.whyus.4.body", TranslationModule.Marketing,
            "Dikey entegrasyon iddiası: dikimden ihracata kendi ekipman ve personel.",
            Tr: "Dikimden ihracata kadar her aşama kendi ekipmanımız ve kendi personelimizle yürütülür.",
            En: "Every stage from planting to export is carried out with our own equipment and our own staff.",
            Ar: "تُنفَّذ كل مرحلة من الزراعة حتى التصدير بمعداتنا وطاقمنا.",
            De: "Von der Pflanzung bis zum Export wird jeder Arbeitsschritt mit unserer eigenen Ausrüstung und unserem eigenen Personal ausgeführt."),

        new("home.cta.primary", TranslationModule.Marketing,
            "Anasayfadaki birincil eylem butonu. Kısa tutulmalı (buton genişliği).",
            Tr: "Teklif İsteyin", En: "Request a Quote", Ar: "اطلب عرض سعر",
            De: "Angebot anfordern"),
    ];

    /*
     * Public sitenin TÜM çevrilebilir dizeleri tek listede toplanır.
     *
     * Alan başına ayrı dosya: her sayfa grubu kendi metinlerini kendi
     * dosyasında tutar, birleştirme burada yapılır. Böylece bir sayfanın
     * metinlerini değiştirmek diğerlerinin dosyasına dokunmayı gerektirmez.
     *
     * Yazma mantığı TranslationSeedWriter'da: (anahtar, dil) bazında
     * idempotent, kaynak dil Approved, makine çevirileri NeedsReview.
     */
    private static IReadOnlyList<TranslationSeedEntry> AllStrings =>
    [
        .. HomeStrings,
        .. TranslationSeedAbout.Strings,
        .. TranslationSeedQualityContact.Strings,
        .. TranslationSeedCatalog.Strings,
        .. TranslationSeedQuoteForm.Strings,
        .. TranslationSeedProductTabs.Strings,
        .. TranslationSeedShowcase.Strings,
        .. TranslationSeedLibrary.Strings,
        .. TranslationSeedCookie.Strings,
        .. TranslationSeedCertificates.Strings,
    ];

    public static Task<int> SeedAsync(AppDbContext db, CancellationToken ct) =>
        TranslationSeedWriter.WriteAsync(db, AllStrings, ct);
}
