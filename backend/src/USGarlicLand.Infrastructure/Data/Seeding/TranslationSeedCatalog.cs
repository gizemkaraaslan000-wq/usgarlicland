using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Infrastructure.Data.Seeding;

/// <summary>
/// Public ürün kataloğunun, ürün detayının ve ürün kartının ARAYÜZ dizeleri.
///
/// Kapsam (frontend karşılıkları):
///   • app/(public)/products/page.tsx          → products.catalog.*
///   • app/(public)/products/[slug]/page.tsx   → products.detail.*
///   • components/public/ProductCard.tsx       → products.card.* · products.format.* · products.size.*
///   • ortak alan etiketleri                   → products.field.* · products.unit.*
///
/// ── BURADA NE YOK ────────────────────────────────────────────────────────
/// Ürün adı, SKU, menşe metni, coğrafi işaret kaydının değerleri (tescil no,
/// tarih, il, tescil sahibi) ve belge adları BURADA YOKTUR. Onlar müşteri
/// verisidir, kendi tablolarından ve kendi çeviri yollarından gelir
/// (PublicCatalogController). Bir veri alanını arayüz sözlüğüne kopyalamak
/// tek kaynağı ikiye böler ve panelden yapılan düzeltmeyi görünmez kılardı.
///
/// ── DURUM ────────────────────────────────────────────────────────────────
/// TranslationSeedWriter kaynak dili (tr) Approved, EN/AR karşılıklarını
/// NeedsReview + IsMachineTranslated = true yazar. Yani bu dosyadaki EN/AR
/// satırları bir insan onaylayana kadar SİTEYE ÇIKMAZ; panelde
/// "Doğrulanmadı" rozetiyle bekler. Toplu onay: POST /api/translations/bulk-status
///
/// ── YER TUTUCULAR ────────────────────────────────────────────────────────
/// Üç dize çalışma anında değer alır: {title}, {origin}, {reason}. Bunlar
/// SÜSLÜ PARANTEZLERİYLE BİRLİKTE korunmalıdır; çevirmen sözcük sırasını
/// değiştirebilir ama yer tutucu adını çevirmemelidir. Frontend tarafında
/// ada göre değiştirilirler (products/[slug]/page.tsx → fill()).
///
/// ── ÖLÇÜ VE BİRİM ────────────────────────────────────────────────────────
/// "baş" (bulb / رأس) sarımsağın anatomik birimidir; adet değerinin kendisi
/// (10, 400–500) sayfada Intl ile biçimlenir ve Latin rakamla kalır — Arapça
/// arayüz de Batı Arap rakamı kullanır (locale.ts → "ar-u-nu-latn").
/// Terim sözlüğü: baş → bulb/رأس, diş → clove/فص, file → net/شبكة.
/// </summary>
internal static class TranslationSeedCatalog
{
    internal static readonly TranslationSeedEntry[] Strings =
    [
        /* ═══════════ Katalog sayfası — /products ═══════════ */

        new("products.catalog.meta.title", TranslationModule.Marketing,
            "Katalog sayfasının tarayıcı sekmesi başlığı. Marka adı (US Garlic Land) çevrilmez.",
            Tr: "Ürün Kataloğu · US Garlic Land",
            En: "Product Catalogue · US Garlic Land",
            Ar: "كتالوج المنتجات · US Garlic Land",
            De: "Produktkatalog · US Garlic Land"),

        new("products.catalog.meta.description", TranslationModule.Marketing,
            "Katalog sayfasının arama motoru açıklaması. Yer adı Taşköprü çevrilmez.",
            Tr: "Taşköprü coğrafi işaretli sarımsak ürünleri: ambalaj formatları, boy sınıfları ve net ağırlık aralıkları.",
            En: "Taşköprü garlic products with geographical indication: packaging formats, size grades and net weight ranges.",
            Ar: "منتجات ثوم طاشكوپرو ذات المؤشر الجغرافي: صيغ التعبئة وفئات الحجم ونطاقات الوزن الصافي.",
            De: "Taşköprü-Knoblauchprodukte mit geografischer Angabe: Verpackungsformate, Größenklassen und Nettogewichtsbereiche."),

        new("products.catalog.eyebrow", TranslationModule.Marketing,
            "Katalog sayfasının versal üst etiketi. Tek sözcük, kısa kalmalı.",
            Tr: "Katalog", En: "Catalogue", Ar: "الكتالوج",
            De: "Katalog"),

        new("products.catalog.heading", TranslationModule.Marketing,
            "Katalog sayfasının H1 başlığı. Taşköprü yer adıdır, çevrilmez.",
            Tr: "Taşköprü sarımsağı ürün kataloğu",
            En: "Taşköprü garlic product catalogue",
            Ar: "كتالوج منتجات ثوم طاشكوپرو",
            De: "Produktkatalog für Taşköprü-Knoblauch"),

        new("products.catalog.intro", TranslationModule.Marketing,
            "H1 altındaki giriş paragrafı. Neyin listelendiğini ve neyin ürün sayfasında olduğunu söyler.",
            Tr: "Ambalaj formatı, boy sınıfı ve net ağırlık aralığı yayınlanmış her ürün burada listelenir. Teknik belgeler ve yükleme bilgileri ürün sayfalarında yer alır.",
            En: "Every product whose packaging format, size grade and net weight range has been published is listed here. Technical documents and loading information appear on the product pages.",
            Ar: "تُدرَج هنا كل المنتجات التي نُشرت صيغة تعبئتها وفئة حجمها ونطاق وزنها الصافي. أما المستندات الفنية ومعلومات التحميل فترد في صفحات المنتجات.",
            De: "Hier wird jedes Produkt aufgeführt, dessen Verpackungsformat, Größenklasse und Nettogewichtsbereich veröffentlicht sind. Technische Dokumente und Ladeinformationen finden Sie auf den Produktseiten."),

        new("products.catalog.count.unit", TranslationModule.ProductCatalog,
            "Ürün sayacının birimi: sayfada '7 ürün' biçiminde, sayının ARDINDAN basılır. Sayı ayrı bir metin düğümüdür; yalnızca birim sözcüğü çevrilir.",
            Tr: "ürün", En: "products", Ar: "منتجات",
            De: "Produkte"),

        new("products.catalog.empty.heading", TranslationModule.Marketing,
            "Yayınlanmış ürün olmadığında gösterilen boş durum başlığı. 'Katalog boş' DEĞİL — henüz yayınlanmadı.",
            Tr: "Katalog henüz yayınlanmadı",
            En: "The catalogue has not been published yet",
            Ar: "لم يُنشر الكتالوج بعد",
            De: "Der Katalog wurde noch nicht veröffentlicht"),

        new("products.catalog.empty.body", TranslationModule.Marketing,
            "Boş durum açıklaması. 'Yönetim paneli' sitenin admin arayüzüdür.",
            Tr: "Ürünler yönetim panelinden yayına alındığında burada listelenecek.",
            En: "Products will be listed here once they are published from the admin panel.",
            Ar: "ستُدرج المنتجات هنا بمجرد نشرها من لوحة الإدارة.",
            De: "Sobald Produkte über den Verwaltungsbereich veröffentlicht sind, werden sie hier aufgeführt."),

        new("products.catalog.error.heading", TranslationModule.Marketing,
            "Veri alınamadığında gösterilen başlık. Boş durumdan AYRIDIR: burada ürün yok denmez.",
            Tr: "Katalog şu anda görüntülenemiyor",
            En: "The catalogue cannot be displayed right now",
            Ar: "لا يمكن عرض الكتالوج في الوقت الحالي",
            De: "Der Katalog kann derzeit nicht angezeigt werden"),

        new("products.catalog.error.body", TranslationModule.Marketing,
            "Veri alınamadığında gösterilen açıklama. Ham hata metni alıcıya gösterilmez; bu cümle onun yerine geçer.",
            Tr: "Ürün verisi alınamadı. Lütfen birazdan tekrar deneyin; sorun sürerse bizimle iletişime geçebilirsiniz.",
            En: "Product data could not be retrieved. Please try again shortly; if the problem persists you can contact us.",
            Ar: "تعذَّر جلب بيانات المنتجات. يُرجى المحاولة بعد قليل؛ وإذا استمرت المشكلة يمكنكم التواصل معنا.",
            De: "Die Produktdaten konnten nicht abgerufen werden. Bitte versuchen Sie es in Kürze erneut; falls das Problem weiterhin besteht, können Sie uns kontaktieren."),

        /* ═══════════ Ambalaj formatı sözlüğü (enum) ═══════════
         * Kaynak: Domain/Enums → PackagingFormat. Sabit sayıda teknik terim;
         * ürüne özgü iddia içermez. 'file' ambalaj ağıdır (net/شبكة).
         */

        new("products.format.withStalk", TranslationModule.ProductCatalog,
            "PackagingFormat.WithStalk — sapı kesilmemiş, örülebilir sarımsak.",
            Tr: "Saplı Sarımsak", En: "Garlic with Stalk", Ar: "ثوم بساق",
            De: "Knoblauch mit Stiel"),

        new("products.format.stemless", TranslationModule.ProductCatalog,
            "PackagingFormat.Stemless — sapı kesilmiş, file (ağ) torbada sarımsak.",
            Tr: "Sapsız Fileli Sarımsak", En: "Stemless Garlic in Net", Ar: "ثوم بلا ساق في شبكة",
            De: "Knoblauch ohne Stiel im Netz"),

        new("products.format.peeled", TranslationModule.ProductCatalog,
            "PackagingFormat.Peeled — kabuğu ayrılmış diş sarımsak.",
            Tr: "Soyulmuş Sarımsak", En: "Peeled Garlic", Ar: "ثوم مقشَّر",
            De: "Geschälter Knoblauch"),

        new("products.format.powder", TranslationModule.ProductCatalog,
            "PackagingFormat.Powder — öğütülmüş sarımsak.",
            Tr: "Sarımsak Tozu", En: "Garlic Powder", Ar: "مسحوق الثوم",
            De: "Knoblauchpulver"),

        /* ═══════════ Boy sınıfı sözlüğü (enum) ═══════════
         * SizeGrade.NotApplicable'ın anahtarı YOKTUR: o değerde etiket hiç
         * basılmaz (boş dize). Boş bir çeviri satırı açmak, çevirmene
         * doldurulacak bir şey varmış izlenimi verirdi.
         */

        new("products.size.large", TranslationModule.ProductCatalog,
            "SizeGrade.Large — sarımsak baş çapına göre boy sınıfı.",
            Tr: "Büyük", En: "Large", Ar: "كبير",
            De: "Groß"),

        new("products.size.medium", TranslationModule.ProductCatalog,
            "SizeGrade.Medium — sarımsak baş çapına göre boy sınıfı.",
            Tr: "Orta", En: "Medium", Ar: "متوسط",
            De: "Mittel"),

        new("products.size.small", TranslationModule.ProductCatalog,
            "SizeGrade.Small — sarımsak baş çapına göre boy sınıfı.",
            Tr: "Küçük", En: "Small", Ar: "صغير",
            De: "Klein"),

        /* ═══════════ Birim ve alan etiketleri ═══════════ */

        new("products.unit.bulb", TranslationModule.ProductCatalog,
            "Sarımsak BAŞI birimi; sayının ardından basılır ('10 baş'). Sarımsağın DİŞİ değildir (clove/فص).",
            Tr: "baş", En: "bulb", Ar: "رأس",
            De: "Knollen"),

        new("products.field.bulbsPerPack", TranslationModule.ProductCatalog,
            "Ambalajdaki sarımsak başı adedi — kart ve özet tablosunun satır etiketi.",
            Tr: "Baş adedi", En: "Bulb count", Ar: "عدد الرؤوس",
            De: "Knollenanzahl"),

        new("products.field.netWeight", TranslationModule.ProductCatalog,
            "Ambalajın net ağırlık aralığı — satır etiketi. Değer ('400–500 g') çevrilmez.",
            Tr: "Net ağırlık", En: "Net weight", Ar: "الوزن الصافي",
            De: "Nettogewicht"),

        new("products.field.origin", TranslationModule.ProductCatalog,
            "Menşe satırının etiketi. Değerin kendisi (yer adı) API'den gelir ve çevrilmez.",
            Tr: "Menşe", En: "Origin", Ar: "المنشأ",
            De: "Ursprung"),

        new("products.field.packagingFormat", TranslationModule.ProductCatalog,
            "Ambalaj formatı satırının etiketi; değeri products.format.* sözlüğünden gelir.",
            Tr: "Ambalaj formatı", En: "Packaging format", Ar: "صيغة التعبئة",
            De: "Verpackungsformat"),

        new("products.field.sizeGrade", TranslationModule.ProductCatalog,
            "Boy sınıfı satırının etiketi; değeri products.size.* sözlüğünden gelir.",
            Tr: "Boy sınıfı", En: "Size grade", Ar: "فئة الحجم",
            De: "Größenklasse"),

        new("products.field.harvestSeason", TranslationModule.ProductCatalog,
            "Hasat dönemi satırının etiketi. Değer (ay/dönem metni) API'den gelir.",
            Tr: "Hasat dönemi", En: "Harvest season", Ar: "موسم الحصاد",
            De: "Erntezeitraum"),

        /* ═══════════ Ürün kartı ═══════════ */

        new("products.card.untranslatedName", TranslationModule.ProductCatalog,
            "Ürünün adı o dilde yayınlanmamışken kartta çıkan dürüstlük notu. Başlığın ambalaj + boy alanlarından kurulduğunu söyler.",
            Tr: "Ürün adı bu dilde henüz yayınlanmadı; başlık ambalaj ve boy bilgisinden kurulmuştur.",
            En: "The product name has not been published in this language yet; the title is built from the packaging and size information.",
            Ar: "لم يُنشر اسم المنتج بهذه اللغة بعد؛ وقد صيغ العنوان من معلومات التعبئة والحجم.",
            De: "Der Produktname wurde in dieser Sprache noch nicht veröffentlicht; der Titel wurde aus den Angaben zu Verpackung und Größe gebildet."),

        new("products.card.detailsLink", TranslationModule.Marketing,
            "Karttan ürün detayına giden bağlantının metni. Kısa tutulmalı — yanında bir ok işareti var.",
            Tr: "Detayları görün", En: "View details", Ar: "عرض التفاصيل",
            De: "Details ansehen"),

        new("products.card.imageMissing", TranslationModule.ProductCatalog,
            "Ürün görseli yayınlanmadığında yer tutucunun etiketi; ekran okuyucuya da bu okunur. Stok fotoğraf KULLANILMAZ.",
            Tr: "Görsel yüklenmedi", En: "No image uploaded", Ar: "لم تُرفع صورة",
            De: "Kein Bild hochgeladen"),

        /* ═══════════ Ürün detayı — /products/[slug] ═══════════ */

        new("products.detail.meta.fallbackTitle", TranslationModule.Marketing,
            "Ürün verisi alınamadığında sekme başlığı. Ürün adı bilinmediği için genel sözcük kullanılır. Marka adı çevrilmez.",
            Tr: "Ürün · US Garlic Land",
            En: "Product · US Garlic Land",
            Ar: "منتج · US Garlic Land",
            De: "Produkt · US Garlic Land"),

        new("products.detail.meta.description", TranslationModule.Marketing,
            "Ürün detayının arama motoru açıklaması. {title} ürün adı, {origin} menşe metnidir; İKİSİ DE ÇALIŞMA ANINDA DOLAR — süslü parantezleriyle korunmalı, sözcük sırası dile göre değişebilir.",
            Tr: "{origin} menşeli {title}. Ambalaj, çeşit özellikleri ve kalite belgeleri.",
            En: "{title}, originating from {origin}. Packaging, varietal specifications and quality documents.",
            Ar: "{title} من منشأ {origin}. التعبئة وخصائص الصنف ووثائق الجودة.",
            De: "{title} mit Ursprung {origin}. Verpackung, Sortenmerkmale und Qualitätsdokumente."),

        new("products.detail.error.heading", TranslationModule.Marketing,
            "Ürün verisi alınamadığında gösterilen başlık. '404 / böyle ürün yok' DEĞİLDİR.",
            Tr: "Ürün bilgileri şu anda görüntülenemiyor",
            En: "Product information cannot be displayed right now",
            Ar: "لا يمكن عرض معلومات المنتج في الوقت الحالي",
            De: "Die Produktinformationen können derzeit nicht angezeigt werden"),

        new("products.detail.error.body", TranslationModule.Marketing,
            "Hata açıklaması. {reason} teknik hata özetidir ve çalışma anında dolar — süslü parantezleriyle korunmalı, içeriği çevrilmez.",
            Tr: "Veri alınamadı ({reason}). Lütfen birazdan tekrar deneyin; sorun sürerse bizimle iletişime geçebilirsiniz.",
            En: "Data could not be retrieved ({reason}). Please try again shortly; if the problem persists you can contact us.",
            Ar: "تعذَّر جلب البيانات ({reason}). يُرجى المحاولة بعد قليل؛ وإذا استمرت المشكلة يمكنكم التواصل معنا.",
            De: "Die Daten konnten nicht abgerufen werden ({reason}). Bitte versuchen Sie es in Kürze erneut; falls das Problem weiterhin besteht, können Sie uns kontaktieren."),

        new("products.detail.breadcrumb.label", TranslationModule.Common,
            "Sayfa yolu gezintisinin aria-label'ı; ekranda GÖRÜNMEZ, ekran okuyucuya okunur.",
            Tr: "Sayfa yolu", En: "Breadcrumb", Ar: "مسار الصفحة",
            De: "Pfadnavigation"),

        new("products.detail.breadcrumb.catalog", TranslationModule.Marketing,
            "Sayfa yolundaki katalog bağlantısının metni.",
            Tr: "Katalog", En: "Catalogue", Ar: "الكتالوج",
            De: "Katalog"),

        new("products.detail.gallery.imageAlt", TranslationModule.ProductCatalog,
            "Küçük ürün görsellerinin alt metni. {title} ürün adıdır ve çalışma anında dolar — süslü parantezleriyle korunmalı.",
            Tr: "{title} — ürün görseli",
            En: "{title} — product image",
            Ar: "{title} — صورة المنتج",
            De: "{title} — Produktbild"),

        new("products.detail.untranslatedName", TranslationModule.ProductCatalog,
            "Ürün adının onaylı çevirisi yokken detay sayfasında çıkan dürüstlük notu. Karttakinin uzun biçimi.",
            Tr: "Ürün adının bu dildeki onaylı çevirisi henüz yayınlanmadı. Başlık, ambalaj formatı ve boy sınıfı alanlarından kurulmuştur.",
            En: "An approved translation of the product name has not been published in this language yet. The title is built from the packaging format and size grade fields.",
            Ar: "لم تُنشر بعد ترجمة معتمدة لاسم المنتج بهذه اللغة. وقد صيغ العنوان من حقلي صيغة التعبئة وفئة الحجم.",
            De: "Eine freigegebene Übersetzung des Produktnamens wurde in dieser Sprache noch nicht veröffentlicht. Der Titel wurde aus den Feldern Verpackungsformat und Größenklasse gebildet."),

        new("products.detail.cta.quote", TranslationModule.Marketing,
            "Ürün detayındaki birincil eylem butonu; teklif formunu o ürün işaretli açar. Kısa tutulmalı (buton genişliği).",
            Tr: "Bu ürün için teklif isteyin",
            En: "Request a quote for this product",
            Ar: "اطلب عرض سعر لهذا المنتج",
            De: "Angebot für dieses Produkt anfordern"),

        new("products.detail.cta.note", TranslationModule.Marketing,
            "Teklif butonunun altındaki güvence satırı: talep ulaştığında ekranda referans numarası çıkar.",
            Tr: "Talebiniz ulaştığında ekranda bir referans numarası göreceksiniz.",
            En: "Once your request reaches us you will see a reference number on screen.",
            Ar: "عند وصول طلبكم سيظهر على الشاشة رقم مرجعي.",
            De: "Sobald Ihre Anfrage bei uns eingegangen ist, sehen Sie auf dem Bildschirm eine Referenznummer."),

        new("products.detail.tech.heading", TranslationModule.Marketing,
            "Sekmeli teknik bölümün H2 başlığı.",
            Tr: "Teknik dosya", En: "Technical file", Ar: "الملف الفني",
            De: "Technische Unterlagen"),

        new("products.detail.tech.intro", TranslationModule.Marketing,
            "Teknik bölümün giriş paragrafı. İkinci cümle bir YAYIN İLKESİDİR: doğrulanmamış değer yayımlanmaz.",
            Tr: "Yükleme bilgileri, kalite belgeleri ve doğrulanmış teknik iddialar. Doğrulanmamış hiçbir değer bu sayfada yayınlanmaz.",
            En: "Loading information, quality documents and verified technical claims. No unverified value is published on this page.",
            Ar: "معلومات التحميل ووثائق الجودة والادعاءات الفنية المُوثَّقة. لا تُنشر في هذه الصفحة أي قيمة غير مُوثَّقة.",
            De: "Ladeinformationen, Qualitätsdokumente und verifizierte technische Angaben. Auf dieser Seite wird kein unverifizierter Wert veröffentlicht."),

        new("products.detail.gi.eyebrow", TranslationModule.Marketing,
            "Coğrafi işaret mührünün üst etiketi. Yanına API'den gelen tescil türü ('Menşe Adı') eklenir; O DEĞER BURADA DEĞİLDİR.",
            Tr: "Coğrafi İşaret", En: "Geographical Indication", Ar: "مؤشر جغرافي",
            De: "Geografische Angabe"),

        new("products.detail.gi.registrationNo", TranslationModule.ProductCatalog,
            "Tescil numarası etiketi; ardından API'den gelen numara basılır. Numara çevrilmez.",
            Tr: "Tescil No", En: "Registration No", Ar: "رقم التسجيل",
            De: "Registriernummer"),

        new("products.detail.gi.holder", TranslationModule.ProductCatalog,
            "Tescil sahibi etiketi; ardından API'den gelen kurum adı basılır. Kurum adı çevrilmez. İKİ NOKTA korunur.",
            Tr: "Tescil sahibi:", En: "Registration holder:", Ar: "صاحب التسجيل:",
            De: "Registrierungsinhaber:"),
    ];
}
