using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Infrastructure.Data.Seeding;

/// <summary>
/// E-Katalog ve Foto Galeri sayfalarının SABİT arayüz dizeleri.
///
/// ⚠ İÇERİK BURADA DEĞİL: katalog başlıkları ve albüm adları panelden girilir
/// ve varlık bazlı çeviri anahtarlarına yazılır (EntityType = Catalog /
/// PhotoAlbum). Bu dosya yalnızca çerçeveyi taşır.
/// </summary>
internal static class TranslationSeedLibrary
{
    internal static readonly TranslationSeedEntry[] Strings =
    [
        // ═══════ /e-katalog ═══════

        new("catalog.meta.title", TranslationModule.Marketing,
            "Sekme ve arama sonucu başlığı. Site adı korunur.",
            Tr: "E-Katalog · US Garlic Land",
            En: "Catalogues · US Garlic Land",
            Ar: "الكتالوجات · US Garlic Land",
            De: "Kataloge · US Garlic Land"),

        new("catalog.meta.description", TranslationModule.Marketing,
            "Arama sonucu açıklaması.",
            Tr: "Ürün kataloglarımızı ve tanıtım dosyalarımızı indirin.",
            En: "Download our product catalogues and company brochures.",
            Ar: "حمّلوا كتالوجات منتجاتنا وملفاتنا التعريفية.",
            De: "Laden Sie unsere Produktkataloge und Unternehmensbroschüren herunter."),

        new("catalog.intro.eyebrow", TranslationModule.Marketing,
            "Sayfa üst etiketi. Site adı çevrilmez.",
            Tr: "US GARLIC LAND · E-Katalog",
            En: "US GARLIC LAND · Catalogues",
            Ar: "US GARLIC LAND · الكتالوجات",
            De: "US GARLIC LAND · Kataloge"),

        new("catalog.intro.heading", TranslationModule.Marketing,
            "Sayfa ana başlığı.",
            Tr: "Kataloglar ve dosyalar.",
            En: "Catalogues and files.",
            Ar: "الكتالوجات والملفات.",
            De: "Kataloge und Dateien."),

        new("catalog.intro.body", TranslationModule.Marketing,
            "Başlık altı açıklama. Fiyatın teklif formundan verildiğini söyler.",
            Tr: "Ürün kataloğumuz, ambalaj föyümüz ve tanıtım dosyalarımız burada. Fiyat için teklif formunu kullanın; fiyatlar sevkiyat koşullarına göre değişir.",
            En: "Our product catalogue, packaging sheet and company brochures are here. Use the quote form for pricing; prices depend on shipment terms.",
            Ar: "كتالوج منتجاتنا وورقة التعبئة والملفات التعريفية هنا. استخدموا نموذج عرض السعر للتسعير؛ تختلف الأسعار حسب شروط الشحن.",
            De: "Unser Produktkatalog, das Verpackungsblatt und unsere Broschüren finden Sie hier. Nutzen Sie für Preise das Angebotsformular; die Preise hängen von den Versandbedingungen ab."),

        new("catalog.card.external", TranslationModule.Marketing,
            "Kartta hedefin dış bağlantı olduğunu söyleyen etiket.",
            Tr: "Dış bağlantı", En: "External link",
            Ar: "رابط خارجي", De: "Externer Link"),

        new("catalog.card.pages", TranslationModule.Marketing,
            "Sayfa sayısı birimi, rakamdan SONRA gelir: '12 sayfa'.",
            Tr: "sayfa", En: "pages", Ar: "صفحة", De: "Seiten"),

        new("catalog.card.view", TranslationModule.Marketing,
            "Dosya hedefli katalogun butonu.",
            Tr: "Kataloğu görüntüleyin", En: "View catalogue",
            Ar: "عرض الكتالوج", De: "Katalog ansehen"),

        new("catalog.card.open", TranslationModule.Marketing,
            "Bağlantı hedefli katalogun butonu. Yeni sekmede açılır.",
            Tr: "Bağlantıyı açın", En: "Open link",
            Ar: "فتح الرابط", De: "Link öffnen"),

        new("catalog.empty", TranslationModule.Marketing,
            "Bu dilde yayımlanmış katalog yokken gösterilir.",
            Tr: "Bu dilde yayımlanmış katalog yok. Teklif formundan katalog talep edebilirsiniz.",
            En: "No catalogues have been published in this language. You can request one through the quote form.",
            Ar: "لا توجد كتالوجات منشورة بهذه اللغة. يمكنكم طلب كتالوج عبر نموذج عرض السعر.",
            De: "In dieser Sprache wurden keine Kataloge veröffentlicht. Sie können einen über das Angebotsformular anfordern."),

        new("catalog.error.unavailable", TranslationModule.Marketing,
            "Sunucu yanıt vermediğinde. Boş listeden AYRI bir durum.",
            Tr: "Kataloglar şu anda yüklenemiyor. Sayfayı birazdan yeniden açmayı deneyin.",
            En: "The catalogues cannot be loaded right now. Please try reopening the page shortly.",
            Ar: "تعذر تحميل الكتالوجات حالياً. يرجى إعادة فتح الصفحة بعد قليل.",
            De: "Die Kataloge können derzeit nicht geladen werden. Bitte öffnen Sie die Seite in Kürze erneut."),

        new("catalog.closing.body", TranslationModule.Marketing,
            "Sayfa sonundaki yönlendirme cümlesi.",
            Tr: "Aradığınız dosya burada yoksa bize yazın.",
            En: "If the file you need is not here, write to us.",
            Ar: "إن لم يكن الملف الذي تبحثون عنه هنا، راسلونا.",
            De: "Wenn die gesuchte Datei hier nicht steht, schreiben Sie uns."),

        new("catalog.closing.contact", TranslationModule.Marketing,
            "Yönlendirme butonu. Menüdeki 'İletişim' ile AYNI çevrilmeli.",
            Tr: "İletişim", En: "Contact", Ar: "اتصل بنا", De: "Kontakt"),

        // ═══════ /foto-galeri ve /galeri/<slug> ═══════

        new("gallery.meta.title", TranslationModule.Marketing,
            "Sekme ve arama sonucu başlığı.",
            Tr: "Foto Galeri · US Garlic Land",
            En: "Photo Gallery · US Garlic Land",
            Ar: "معرض الصور · US Garlic Land",
            De: "Fotogalerie · US Garlic Land"),

        new("gallery.meta.description", TranslationModule.Marketing,
            "Arama sonucu açıklaması.",
            Tr: "Taşköprü tarlalarımızdan, hasattan, depolama ve paketleme tesisimizden fotoğraflar.",
            En: "Photographs from our Taşköprü fields, the harvest, and our storage and packing facility.",
            Ar: "صور من حقولنا في طاشكوبرو ومن الحصاد ومن منشأة التخزين والتعبئة.",
            De: "Fotos von unseren Feldern in Taşköprü, von der Ernte sowie aus unserem Lager und der Packstation."),

        new("gallery.intro.eyebrow", TranslationModule.Marketing,
            "Sayfa üst etiketi. Site adı çevrilmez.",
            Tr: "US GARLIC LAND · Foto Galeri",
            En: "US GARLIC LAND · Photo Gallery",
            Ar: "US GARLIC LAND · معرض الصور",
            De: "US GARLIC LAND · Fotogalerie"),

        new("gallery.intro.heading", TranslationModule.Marketing,
            "Sayfa ana başlığı. Üretimin baştan sona izlendiğini anlatır.",
            Tr: "Tarladan konteynere.",
            En: "From the field to the container.",
            Ar: "من الحقل إلى الحاوية.",
            De: "Vom Feld bis in den Container."),

        new("gallery.intro.body", TranslationModule.Marketing,
            "Başlık altı açıklama; tesis ziyareti için iletişime yönlendirir.",
            Tr: "Üretim alanlarımızdan, hasattan, depolama ve paketleme aşamalarından fotoğraflar. Tesis ziyareti için iletişim formundan yazabilirsiniz.",
            En: "Photographs from our growing areas, the harvest, and the storage and packing stages. Write through the contact form to arrange a facility visit.",
            Ar: "صور من مناطق الإنتاج ومن الحصاد ومن مراحل التخزين والتعبئة. للترتيب لزيارة المنشأة راسلونا عبر نموذج الاتصال.",
            De: "Fotos aus unseren Anbauflächen, von der Ernte sowie aus Lagerung und Verpackung. Für eine Betriebsbesichtigung schreiben Sie über das Kontaktformular."),

        new("gallery.card.photos", TranslationModule.Marketing,
            "Fotoğraf sayısı birimi, rakamdan SONRA gelir: '12 fotoğraf'.",
            Tr: "fotoğraf", En: "photos", Ar: "صورة", De: "Fotos"),

        new("gallery.back", TranslationModule.Marketing,
            "Albüm detayından listeye dönüş bağlantısı.",
            Tr: "Tüm albümler", En: "All albums",
            Ar: "جميع الألبومات", De: "Alle Alben"),

        new("gallery.empty", TranslationModule.Marketing,
            "Bu dilde yayımlanmış albüm yokken gösterilir.",
            Tr: "Bu dilde yayımlanmış albüm yok.",
            En: "No albums have been published in this language.",
            Ar: "لا توجد ألبومات منشورة بهذه اللغة.",
            De: "In dieser Sprache wurden keine Alben veröffentlicht."),

        new("gallery.error.unavailable", TranslationModule.Marketing,
            "Sunucu yanıt vermediğinde.",
            Tr: "Albümler şu anda yüklenemiyor. Sayfayı birazdan yeniden açmayı deneyin.",
            En: "The albums cannot be loaded right now. Please try reopening the page shortly.",
            Ar: "تعذر تحميل الألبومات حالياً. يرجى إعادة فتح الصفحة بعد قليل.",
            De: "Die Alben können derzeit nicht geladen werden. Bitte öffnen Sie die Seite in Kürze erneut."),

        new("gallery.closing.body", TranslationModule.Marketing,
            "Albüm detayının sonundaki yönlendirme cümlesi.",
            Tr: "Tesisimizi yerinde görmek ister misiniz?",
            En: "Would you like to see our facility in person?",
            Ar: "هل ترغبون في زيارة منشأتنا على الطبيعة؟",
            De: "Möchten Sie unseren Betrieb vor Ort sehen?"),
    ];
}
