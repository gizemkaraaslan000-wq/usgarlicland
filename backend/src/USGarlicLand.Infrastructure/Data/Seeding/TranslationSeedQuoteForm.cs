using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Infrastructure.Data.Seeding;

/// <summary>
/// Public teklif talebi (RFQ) sayfasının arayüz dizeleri — /quote.
///
/// Kapsam: sayfa başlığı ve girişi, form bölüm başlıkları, alan etiketleri,
/// ipuçları, enum sözlükleri (miktar birimi, talep sıklığı, sevkiyat zamanı),
/// KVKK rıza metni, başarı ekranı ve İSTEMCİDE üretilen hata metinleri.
///
/// ── KAPSAM DIŞI (bilinçli) ───────────────────────────────────────────────
///  • Sunucudan gelen DOĞRULAMA hata metinleri. Onlar C# tarafında üretilir
///    (ValidationProblemDetails) ve forma anahtar olarak değil, olduğu gibi
///    basılır. Buraya kopyalanmaları iki ayrı doğruluk kaynağı yaratırdı.
///  • Ülke, Incoterm ve ürün adları. Bunlar /api/public/quote-form-options
///    ucundan KENDİ çeviri yollarıyla gelir; arayüz dizesi değildir.
///  • Sayfa metadata'sı (sekme başlığı) ve "US GARLIC LAND · Taşköprü"
///    künyesi: marka ve yer adı, sözlükte çevrilmeyen terimlerdir.
///
/// ── YER TUTUCULAR ────────────────────────────────────────────────────────
/// İki dizede süslü parantezli yer tutucu vardır ve ÜÇ DİLDE DE KORUNUR;
/// istemci onları çalışma anında değiştirir:
///   quote.error.summary → {count}   (düzeltilecek madde sayısı)
///   quote.error.http    → {status}  (HTTP durum kodu)
/// Yer tutucu adı çevrilirse metin ham hâliyle ekrana düşer.
///
/// ── ÇEVİRİ KARARLARI ─────────────────────────────────────────────────────
///  • "Ton" → "Tonne" / "طن"; "(MT)", "(kg)", "(FCL)", "(spot)" ve Incoterm
///    kodları BİRİM/TERİM KODUDUR, çevrilmez.
///  • Konteyner ölçüsü ("20'", "40'") ve gün sayıları (15, 30) birebir korunur;
///    Arapçada rakamlar Batı Arapça (0-9) yazılır — site geneli böyle
///    (locale.ts → "ar-u-nu-latn").
///  • "Incoterm" → "إنكوترمز" (sözlük); "hasat" → "harvest" / "حصاد".
///  • Örnek isimler (Markus Weber) özel addır, çevrilmez.
///
/// EN/AR satırları TranslationSeedWriter tarafından NeedsReview +
/// IsMachineTranslated = true olarak yazılır; bir insan onaylayana kadar
/// public pakete girmez.
/// </summary>
internal static class TranslationSeedQuoteForm
{
    internal static readonly TranslationSeedEntry[] Strings =
    [
        /* ── Sekme başlığı ──────────────────────────────────────────── */
        // Sayfa sabit Türkçe `metadata` ile kalmıştı; form İngilizce
        // gelirken sekmede Türkçe başlık duruyordu.

        new("quote.meta.title", TranslationModule.Marketing,
            "Tarayıcı sekmesi başlığı. Marka adı çevrilmez; ayraç '·' korunur. İlk yarı menüdeki 'Teklif İsteyin' etiketiyle uyumlu olmalıdır.",
            Tr: "Teklif Talebi · US Garlic Land",
            En: "Request a Quote · US Garlic Land",
            Ar: "طلب عرض سعر · US Garlic Land",
            De: "Angebot anfordern · US Garlic Land"),

        new("quote.meta.description", TranslationModule.Marketing,
            "Arama sonucu açıklaması (~155 karakter). 'Coğrafi işaret' tescil belgesine dayanır.",
            Tr: "Taşköprü coğrafi işaretli sarımsak için teklif talebi: firma bilgileri, ürün seçimi ve hedef liman.",
            En: "Quote request for Taşköprü garlic with geographical indication: company details, product selection and discharge port.",
            Ar: "طلب عرض سعر لثوم طاشكوپرو ذي المؤشر الجغرافي: بيانات الشركة واختيار المنتج وميناء التفريغ.",
            De: "Angebotsanfrage für Taşköprü-Knoblauch mit geografischer Angabe: Firmenangaben, Produktauswahl und Bestimmungshafen."),

        /* ── Sayfa girişi ───────────────────────────────────────────── */

        new("quote.hero.heading", TranslationModule.Marketing,
            "Teklif sayfasının H1 başlığı. Kısa tutulmalı (18ch genişlik sınırı).",
            Tr: "Teklif talebi oluşturun.",
            En: "Create a quote request.",
            Ar: "أنشئ طلب عرض سعر.",
            De: "Angebotsanfrage erstellen."),

        new("quote.hero.body", TranslationModule.Marketing,
            "H1 altındaki giriş paragrafı. 'Yıldızlı alanlar' formdaki * işaretine gönderme yapar.",
            Tr: "Aşağıdaki üç bölümü doldurun; talebiniz ihracat ekibimize referans numarasıyla birlikte iletilsin. Yıldızlı alanlar zorunludur.",
            En: "Fill in the three sections below so that your request reaches our export team together with a reference number. Fields marked with an asterisk are required.",
            Ar: "املأ الأقسام الثلاثة أدناه ليصل طلبكم إلى فريق التصدير لدينا مع رقم مرجعي. الحقول المميَّزة بعلامة نجمية إلزامية.",
            De: "Füllen Sie die drei nachstehenden Abschnitte aus, damit Ihre Anfrage zusammen mit einer Referenznummer unser Exportteam erreicht. Mit einem Sternchen gekennzeichnete Felder sind Pflichtfelder."),

        new("quote.unavailable.heading", TranslationModule.Marketing,
            "Seçenek listeleri (ülke/ürün) alınamadığında formun yerine çizilen bloğun başlığı.",
            Tr: "Teklif formu şu anda görüntülenemiyor",
            En: "The quote form cannot be displayed at the moment",
            Ar: "لا يمكن عرض نموذج طلب عرض السعر في الوقت الحالي",
            De: "Das Angebotsformular kann derzeit nicht angezeigt werden"),

        new("quote.unavailable.body", TranslationModule.Marketing,
            "Aynı bloğun açıklaması. Alıcıya ne olduğunu ve ne yapabileceğini söyler.",
            Tr: "Form için gereken ülke ve ürün listeleri alınamadı. Lütfen birazdan tekrar deneyin; sorun sürerse sayfa altındaki iletişim bilgilerinden doğrudan bize ulaşabilirsiniz.",
            En: "The country and product lists required by the form could not be retrieved. Please try again shortly; if the problem persists, you can reach us directly using the contact details at the bottom of the page.",
            Ar: "تعذَّر جلب قائمتَي الدول والمنتجات اللازمتين للنموذج. يُرجى المحاولة بعد قليل؛ وإذا استمرت المشكلة، يمكنكم التواصل معنا مباشرة عبر بيانات الاتصال أسفل الصفحة.",
            De: "Die für das Formular erforderlichen Länder- und Produktlisten konnten nicht abgerufen werden. Bitte versuchen Sie es in Kürze erneut; besteht das Problem weiterhin, erreichen Sie uns direkt über die Kontaktdaten am Seitenende."),

        new("quote.unavailable.cta", TranslationModule.Marketing,
            "Aynı bloktaki katalog bağlantısının etiketi. Buton genişliği: kısa tutulmalı.",
            Tr: "Ürün kataloğuna gidin",
            En: "Go to the product catalogue",
            Ar: "انتقل إلى كتالوج المنتجات",
            De: "Zum Produktkatalog"),

        /* ── 01 · Firma bilgileri ───────────────────────────────────── */

        new("quote.section1.title", TranslationModule.Marketing,
            "Formun 01 numaralı bölüm başlığı.",
            Tr: "Firma Bilgileri",
            En: "Company Details",
            Ar: "بيانات الشركة",
            De: "Firmenangaben"),

        new("quote.field.company.label", TranslationModule.Marketing,
            "Zorunlu alan etiketi: firmanın ticaret sicilindeki tam adı.",
            Tr: "Firma ünvanı",
            En: "Company legal name",
            Ar: "الاسم القانوني للشركة",
            De: "Vollständiger Firmenname"),

        new("quote.field.contact.label", TranslationModule.Marketing,
            "Zorunlu alan etiketi: talebi yapan kişi ve görevi.",
            Tr: "İlgili kişi ve görevi",
            En: "Contact person and role",
            Ar: "الشخص المسؤول ومنصبه",
            De: "Ansprechpartner und Funktion"),

        new("quote.field.contact.hint", TranslationModule.Marketing,
            "Alan altındaki örnek. 'Markus Weber' özel addır, ÇEVRİLMEZ; yalnızca görev unvanı çevrilir.",
            Tr: "Örnek: Markus Weber, Satın Alma Müdürü",
            En: "Example: Markus Weber, Purchasing Manager",
            Ar: "مثال: Markus Weber، مدير المشتريات",
            De: "Beispiel: Markus Weber, Einkaufsleiter"),

        new("quote.field.email.label", TranslationModule.Marketing,
            "Zorunlu alan etiketi: kurumsal e-posta adresi.",
            Tr: "Kurumsal e-posta",
            En: "Corporate email",
            Ar: "البريد الإلكتروني المؤسسي",
            De: "Geschäftliche E-Mail-Adresse"),

        new("quote.field.country.label", TranslationModule.Marketing,
            "Zorunlu alan etiketi: alıcının ülkesi. Ülke ADLARI bu listeye değil, API'den gelir.",
            Tr: "Ülke",
            En: "Country",
            Ar: "الدولة",
            De: "Land"),

        new("quote.field.country.placeholder", TranslationModule.Marketing,
            "Ülke seçicisinin boş ilk seçeneği. Çok kısa tutulmalı.",
            Tr: "Seçiniz",
            En: "Select",
            Ar: "اختر",
            De: "Bitte wählen"),

        new("quote.field.phone.label", TranslationModule.Marketing,
            "İsteğe bağlı alan etiketi: telefon (alan kodu + numara iki ayrı kutudur).",
            Tr: "Telefon",
            En: "Phone",
            Ar: "الهاتف",
            De: "Telefon"),

        new("quote.field.phone.codearia", TranslationModule.Marketing,
            "Ekran okuyucu etiketi (aria-label): telefon ülke kodu kutusu. Ekranda GÖRÜNMEZ.",
            Tr: "Telefon ülke kodu",
            En: "Phone country code",
            Ar: "رمز الدولة للهاتف",
            De: "Ländervorwahl"),

        new("quote.field.phone.numberaria", TranslationModule.Marketing,
            "Ekran okuyucu etiketi (aria-label): telefon numarası kutusu. Ekranda GÖRÜNMEZ.",
            Tr: "Telefon numarası",
            En: "Phone number",
            Ar: "رقم الهاتف",
            De: "Telefonnummer"),

        new("quote.field.vat.label", TranslationModule.Marketing,
            "İsteğe bağlı alan etiketi: vergi numarası veya ticaret sicil numarası.",
            Tr: "Vergi / ticaret sicil numarası",
            En: "VAT / trade register number",
            Ar: "الرقم الضريبي / رقم السجل التجاري",
            De: "Steuernummer / Handelsregisternummer"),

        new("quote.field.website.label", TranslationModule.Marketing,
            "İsteğe bağlı alan etiketi: firmanın web sitesi.",
            Tr: "Web sitesi",
            En: "Website",
            Ar: "الموقع الإلكتروني",
            De: "Website"),

        /* ── 02 · Ürün seçimi ───────────────────────────────────────── */

        new("quote.section2.title", TranslationModule.Marketing,
            "Formun 02 numaralı bölüm başlığı.",
            Tr: "Ürün Seçimi",
            En: "Product Selection",
            Ar: "اختيار المنتجات",
            De: "Produktauswahl"),

        new("quote.section2.description", TranslationModule.Marketing,
            "Bölüm başlığı altındaki kural cümlesi: çoklu seçim serbest, en az bir ürün zorunlu.",
            Tr: "Birden fazla ürün seçebilirsiniz. En az bir ürün seçilmelidir.",
            En: "You may select more than one product. At least one product must be selected.",
            Ar: "يمكنكم اختيار أكثر من منتج. يجب اختيار منتج واحد على الأقل.",
            De: "Sie können mehrere Produkte auswählen. Mindestens ein Produkt muss ausgewählt werden."),

        new("quote.section2.empty", TranslationModule.ProductCatalog,
            "Ürün listesi boş geldiğinde onay kutularının yerine basılır.",
            Tr: "Katalog şu anda görüntülenemiyor. Talebinizi doğrudan e-posta ile iletebilirsiniz.",
            En: "The catalogue cannot be displayed at the moment. You can send us your request directly by email.",
            Ar: "لا يمكن عرض الكتالوج في الوقت الحالي. يمكنكم إرسال طلبكم إلينا مباشرة عبر البريد الإلكتروني.",
            De: "Der Katalog kann derzeit nicht angezeigt werden. Sie können uns Ihre Anfrage direkt per E-Mail senden."),

        new("quote.section2.legend", TranslationModule.ProductCatalog,
            "Ürün onay kutusu grubunun ekran okuyucu başlığı (sr-only). Ekranda GÖRÜNMEZ.",
            Tr: "Ürünler",
            En: "Products",
            Ar: "المنتجات",
            De: "Produkte"),

        new("quote.product.netweight", TranslationModule.ProductCatalog,
            "Ürün kartındaki net ağırlık etiketi. Sonundaki iki nokta korunur; DEĞER ayrı basılır.",
            Tr: "Net ağırlık:",
            En: "Net weight:",
            Ar: "الوزن الصافي:",
            De: "Nettogewicht:"),

        new("quote.field.volume.label", TranslationModule.ProductCatalog,
            "Zorunlu alan etiketi: talep edilen miktar (sayı kutusu + birim seçicisi).",
            Tr: "Talep edilen miktar",
            En: "Requested quantity",
            Ar: "الكمية المطلوبة",
            De: "Angefragte Menge"),

        new("quote.field.volume.unitaria", TranslationModule.ProductCatalog,
            "Ekran okuyucu etiketi (aria-label): miktar birimi seçicisi. Ekranda GÖRÜNMEZ.",
            Tr: "Miktar birimi",
            En: "Quantity unit",
            Ar: "وحدة الكمية",
            De: "Mengeneinheit"),

        new("quote.field.frequency.label", TranslationModule.ProductCatalog,
            "Alan etiketi: talebin tekrarlanma sıklığı.",
            Tr: "Talep sıklığı",
            En: "Request frequency",
            Ar: "تكرار الطلب",
            De: "Anfragehäufigkeit"),

        new("quote.field.shipment.label", TranslationModule.ProductCatalog,
            "Alan etiketi: sevkiyatın istendiği zaman aralığı.",
            Tr: "Sevkiyat zamanı",
            En: "Shipment window",
            Ar: "موعد الشحن",
            De: "Versandzeitraum"),

        /* ── Enum sözlüğü · miktar birimi ───────────────────────────── */

        new("quote.volumeunit.mt", TranslationModule.ProductCatalog,
            "VolumeUnit.MetricTon. '(MT)' birim kodudur, ÇEVRİLMEZ.",
            Tr: "Ton (MT)",
            En: "Tonne (MT)",
            Ar: "طن (MT)",
            De: "Tonne (MT)"),

        new("quote.volumeunit.kg", TranslationModule.ProductCatalog,
            "VolumeUnit.Kg. '(kg)' birim kodudur, ÇEVRİLMEZ.",
            Tr: "Kilogram (kg)",
            En: "Kilogram (kg)",
            Ar: "كيلوغرام (kg)",
            De: "Kilogramm (kg)"),

        new("quote.volumeunit.fcl20", TranslationModule.ProductCatalog,
            "VolumeUnit.Fcl20Reefer. \"20'\" konteyner ölçüsüdür ve '(FCL)' yük kodudur: ikisi de BİREBİR korunur.",
            Tr: "20' Reefer konteyner (FCL)",
            En: "20' Reefer container (FCL)",
            Ar: "حاوية مبرَّدة 20' (FCL)",
            De: "20' Reefer-Container (FCL)"),

        new("quote.volumeunit.fcl40", TranslationModule.ProductCatalog,
            "VolumeUnit.Fcl40Reefer. \"40'\" konteyner ölçüsüdür ve '(FCL)' yük kodudur: ikisi de BİREBİR korunur.",
            Tr: "40' Reefer konteyner (FCL)",
            En: "40' Reefer container (FCL)",
            Ar: "حاوية مبرَّدة 40' (FCL)",
            De: "40' Reefer-Container (FCL)"),

        /* ── Enum sözlüğü · talep sıklığı ───────────────────────────── */

        new("quote.frequency.spot", TranslationModule.ProductCatalog,
            "RequestFrequency.Spot. '(spot)' ticaret terimidir, ÇEVRİLMEZ.",
            Tr: "Tek seferlik (spot)",
            En: "One-off (spot)",
            Ar: "لمرة واحدة (spot)",
            De: "Einmalig (spot)"),

        new("quote.frequency.monthly", TranslationModule.ProductCatalog,
            "RequestFrequency.Monthly.",
            Tr: "Aylık",
            En: "Monthly",
            Ar: "شهري",
            De: "Monatlich"),

        new("quote.frequency.quarterly", TranslationModule.ProductCatalog,
            "RequestFrequency.Quarterly — üç aylık dönem.",
            Tr: "Üç aylık",
            En: "Quarterly",
            Ar: "ربع سنوي",
            De: "Vierteljährlich"),

        new("quote.frequency.annual", TranslationModule.ProductCatalog,
            "RequestFrequency.Annual.",
            Tr: "Yıllık",
            En: "Annual",
            Ar: "سنوي",
            De: "Jährlich"),

        /* ── Enum sözlüğü · sevkiyat zamanı ─────────────────────────── */

        new("quote.shipment.immediate", TranslationModule.ProductCatalog,
            "ShipmentWindow.Immediate.",
            Tr: "Hemen",
            En: "Immediate",
            Ar: "فوري",
            De: "Sofort"),

        new("quote.shipment.within15", TranslationModule.ProductCatalog,
            "ShipmentWindow.Within15Days. '15' gün sayısıdır: BİREBİR korunur, Batı Arapça rakamla yazılır.",
            Tr: "15 gün içinde",
            En: "Within 15 days",
            Ar: "خلال 15 يومًا",
            De: "Innerhalb von 15 Tagen"),

        new("quote.shipment.within30", TranslationModule.ProductCatalog,
            "ShipmentWindow.Within30Days. '30' gün sayısıdır: BİREBİR korunur, Batı Arapça rakamla yazılır.",
            Tr: "30 gün içinde",
            En: "Within 30 days",
            Ar: "خلال 30 يومًا",
            De: "Innerhalb von 30 Tagen"),

        new("quote.shipment.nextharvest", TranslationModule.ProductCatalog,
            "ShipmentWindow.NextHarvest. 'hasat' sözlükte: harvest / حصاد.",
            Tr: "Gelecek hasat döneminde",
            En: "In the next harvest season",
            Ar: "في موسم الحصاد القادم",
            De: "In der kommenden Erntesaison"),

        /* ── 03 · Hedef liman ve teslim şekli ───────────────────────── */

        new("quote.section3.title", TranslationModule.Marketing,
            "Formun 03 numaralı bölüm başlığı.",
            Tr: "Hedef Liman ve Teslim Şekli",
            En: "Destination Port and Delivery Terms",
            Ar: "ميناء الوصول وشروط التسليم",
            De: "Bestimmungshafen und Lieferbedingungen"),

        new("quote.field.port.label", TranslationModule.ProductCatalog,
            "İsteğe bağlı alan etiketi: yükün boşaltılacağı liman.",
            Tr: "Boşaltma limanı",
            En: "Discharge port",
            Ar: "ميناء التفريغ",
            De: "Entladehafen"),

        new("quote.field.port.hint", TranslationModule.ProductCatalog,
            "Alan altındaki örnek. Uzun tire (—) korunur; Hamburg örnek liman adıdır.",
            Tr: "Liman adı ve ülkesi — örnek: Hamburg, Almanya",
            En: "Port name and country — example: Hamburg, Germany",
            Ar: "اسم الميناء والدولة — مثال: هامبورغ، ألمانيا",
            De: "Hafenname und Land — Beispiel: Hamburg, Deutschland"),

        new("quote.field.incoterm.label", TranslationModule.ProductCatalog,
            "Alan etiketi. 'Incoterm' sözlükte: Incoterm / إنكوترمز. Kod harfleri (EXW/FOB/CIF) API'den gelir ve çevrilmez.",
            Tr: "Teslim şekli (Incoterm)",
            En: "Delivery terms (Incoterm)",
            Ar: "شروط التسليم (إنكوترمز)",
            De: "Lieferbedingungen (Incoterm)"),

        new("quote.field.incoterm.none", TranslationModule.ProductCatalog,
            "Incoterm seçicisinin boş ilk seçeneği: alıcı teslim şeklini belirtmek zorunda değildir.",
            Tr: "Belirtmek istemiyorum",
            En: "I prefer not to specify",
            Ar: "أفضّل عدم التحديد",
            De: "Ich möchte keine Angabe machen"),

        new("quote.field.notes.label", TranslationModule.Marketing,
            "İsteğe bağlı serbest metin alanının etiketi.",
            Tr: "Özel istekleriniz",
            En: "Your special requirements",
            Ar: "متطلباتكم الخاصة",
            De: "Ihre besonderen Anforderungen"),

        new("quote.field.notes.hint", TranslationModule.Marketing,
            "Serbest metin alanının ipucu: hangi konuların yazılabileceğini sayar.",
            Tr: "Ambalaj, etiketleme, sertifika veya analiz talepleriniz.",
            En: "Your packaging, labelling, certificate or analysis requests.",
            Ar: "طلباتكم بشأن التعبئة أو التوسيم أو الشهادات أو التحاليل.",
            De: "Ihre Anforderungen an Verpackung, Etikettierung, Zertifikate oder Analysen."),

        new("quote.option.catalogue", TranslationModule.Marketing,
            "Onay kutusu: ürün kataloğunun e-posta ile gönderilmesi isteği.",
            Tr: "Ürün kataloğunu e-posta ile almak istiyorum.",
            En: "I would like to receive the product catalogue by email.",
            Ar: "أرغب في استلام كتالوج المنتجات عبر البريد الإلكتروني.",
            De: "Ich möchte den Produktkatalog per E-Mail erhalten."),

        new("quote.option.samples", TranslationModule.Marketing,
            "Onay kutusu: numune talebi.",
            Tr: "Numune talep ediyorum.",
            En: "I would like to request samples.",
            Ar: "أطلب عينات.",
            De: "Ich möchte Muster anfordern."),

        new("quote.consent.label", TranslationModule.Marketing,
            "KVKK açık rıza metni — ZORUNLU onay kutusu. Sunucu bu kutu işaretlenmeden kaydı hiç açmaz; " +
            "hukuki metindir, anlam kaymasına izin verilmeden çevrilmelidir.",
            Tr: "Teklif talebimin değerlendirilmesi amacıyla paylaştığım kişisel verilerin işlenmesine açık rıza veriyorum.",
            En: "I give my explicit consent to the processing of the personal data I have shared for the purpose of evaluating my quote request.",
            Ar: "أمنح موافقتي الصريحة على معالجة البيانات الشخصية التي شاركتها لغرض تقييم طلب عرض السعر الخاص بي.",
            De: "Ich erteile meine ausdrückliche Einwilligung in die Verarbeitung der von mir mitgeteilten personenbezogenen Daten zum Zweck der Prüfung meiner Angebotsanfrage."),

        new("quote.submit.label", TranslationModule.Marketing,
            "Gönder butonunun etiketi. Kısa tutulmalı (buton genişliği).",
            Tr: "Teklif Talebini Gönder",
            En: "Send Quote Request",
            Ar: "إرسال طلب عرض السعر",
            De: "Angebotsanfrage senden"),

        new("quote.submit.sending", TranslationModule.Marketing,
            "Gönderim sürerken butonda görünen metin. Sondaki üç nokta (…) tek karakterdir, korunur.",
            Tr: "Gönderiliyor…",
            En: "Sending…",
            Ar: "جارٍ الإرسال…",
            De: "Wird gesendet…"),

        new("quote.submit.note", TranslationModule.Marketing,
            "Butonun yanındaki bilgi satırı: gönderimden sonra ne olacağını söyler.",
            Tr: "Talebiniz ulaştığında ekranda bir referans numarası göreceksiniz.",
            En: "Once your request reaches us, a reference number will appear on the screen.",
            Ar: "بمجرد وصول طلبكم، سيظهر رقم مرجعي على الشاشة.",
            De: "Sobald Ihre Anfrage bei uns eingeht, wird auf dem Bildschirm eine Referenznummer angezeigt."),

        /* ── Başarı ekranı ──────────────────────────────────────────── */

        new("quote.success.eyebrow", TranslationModule.Marketing,
            "Başarı panelinin versal üst etiketi. 'teklif talebi' sözlükte: quote request / طلب عرض سعر.",
            Tr: "Teklif Talebi",
            En: "Quote Request",
            Ar: "طلب عرض سعر",
            De: "Angebotsanfrage"),

        new("quote.success.heading", TranslationModule.Marketing,
            "Başarı panelinin başlığı — gönderim onaylandı.",
            Tr: "Talebiniz alındı.",
            En: "Your request has been received.",
            Ar: "تم استلام طلبكم.",
            De: "Ihre Anfrage ist eingegangen."),

        new("quote.success.body", TranslationModule.Marketing,
            "Başarı panelinin açıklaması: referans numarasının neden saklanması gerektiğini söyler.",
            Tr: "Talebiniz kayıt altına alındı ve ihracat ekibimize iletildi. Aşağıdaki referans numarasını saklayın; bizimle iletişime geçtiğinizde talebinizi bu numarayla buluruz.",
            En: "Your request has been recorded and forwarded to our export team. Please keep the reference number below; when you contact us we will find your request by that number.",
            Ar: "تم تسجيل طلبكم وإحالته إلى فريق التصدير لدينا. يُرجى الاحتفاظ بالرقم المرجعي أدناه؛ وعند تواصلكم معنا سنجد طلبكم بهذا الرقم.",
            De: "Ihre Anfrage wurde erfasst und an unser Exportteam weitergeleitet. Bitte bewahren Sie die nachstehende Referenznummer auf; wenn Sie sich an uns wenden, finden wir Ihre Anfrage anhand dieser Nummer."),

        new("quote.success.reference", TranslationModule.Marketing,
            "Makbuz hücresi etiketi. DEĞER (referans kodu) sunucudan gelir, çevrilmez.",
            Tr: "Referans numarası",
            En: "Reference number",
            Ar: "الرقم المرجعي",
            De: "Referenznummer"),

        new("quote.success.receivedat", TranslationModule.Marketing,
            "Makbuz hücresi etiketi: talebin sunucuya ulaştığı an. Tarih biçimi yerel ayardan gelir.",
            Tr: "Alınma zamanı",
            En: "Received at",
            Ar: "وقت الاستلام",
            De: "Eingegangen am"),

        new("quote.success.productcount", TranslationModule.Marketing,
            "Makbuz hücresi etiketi: talepte seçilen ürün sayısı. SAYI ayrı basılır.",
            Tr: "Talep edilen ürün",
            En: "Products requested",
            Ar: "المنتجات المطلوبة",
            De: "Angefragte Produkte"),

        new("quote.success.cta.products", TranslationModule.Marketing,
            "Başarı panelindeki birincil bağlantı — katalog. Buton genişliği: kısa tutulmalı.",
            Tr: "Ürünleri incelemeye devam edin",
            En: "Continue browsing products",
            Ar: "تابع تصفح المنتجات",
            De: "Produkte weiter ansehen"),

        new("quote.success.cta.home", TranslationModule.Marketing,
            "Başarı panelindeki ikincil bağlantı — anasayfa. Buton genişliği: kısa tutulmalı.",
            Tr: "Ana sayfaya dönün",
            En: "Return to the home page",
            Ar: "العودة إلى الصفحة الرئيسية",
            De: "Zurück zur Startseite"),

        /* ── İstemcide üretilen hata metinleri ──────────────────────────
         * Sunucunun DOĞRULAMA metinleri buraya girmez; onlar C# tarafında
         * üretilir ve olduğu gibi basılır. Aşağıdakiler yalnızca tarayıcının
         * kendi bildiği durumlardır: hız sınırı, beklenmeyen HTTP kodu,
         * ağ kesintisi ve hata özetinin başlığı.
         * ------------------------------------------------------------- */

        new("quote.error.summary", TranslationModule.Marketing,
            "Hata özetinin başlığı. {count} YER TUTUCUDUR — düzeltilecek madde sayısı çalışma anında yerleştirilir; adı çevrilmemelidir.",
            Tr: "Talep gönderilemedi. Lütfen aşağıdaki {count} maddeyi düzeltin.",
            En: "The request could not be sent. Please correct the {count} items listed below.",
            Ar: "تعذَّر إرسال الطلب. يُرجى تصحيح {count} من البنود المدرجة أدناه.",
            De: "Die Anfrage konnte nicht gesendet werden. Bitte korrigieren Sie die {count} unten aufgeführten Punkte."),

        new("quote.error.ratelimit", TranslationModule.Marketing,
            "HTTP 429 — aynı IP'den saatlik gönderim sınırı aşıldı. Gövde boş gelir, metin istemcide üretilir.",
            Tr: "Bu bağlantıdan kısa sürede çok sayıda talep gönderildi. Lütfen bir süre sonra tekrar deneyin veya doğrudan e-posta ile bize ulaşın.",
            En: "Too many requests have been sent from this connection in a short time. Please try again later, or contact us directly by email.",
            Ar: "تم إرسال عدد كبير من الطلبات من هذا الاتصال خلال وقت قصير. يُرجى المحاولة لاحقًا أو التواصل معنا مباشرة عبر البريد الإلكتروني.",
            De: "Von dieser Verbindung wurden in kurzer Zeit zu viele Anfragen gesendet. Bitte versuchen Sie es später erneut oder wenden Sie sich direkt per E-Mail an uns."),

        new("quote.error.http", TranslationModule.Marketing,
            "Beklenmeyen HTTP kodu, gövdede açıklama yok. {status} YER TUTUCUDUR — durum kodu çalışma anında yerleştirilir; 'HTTP' ve yer tutucu adı çevrilmez.",
            Tr: "Talep gönderilemedi (HTTP {status}). Lütfen birazdan tekrar deneyin.",
            En: "The request could not be sent (HTTP {status}). Please try again shortly.",
            Ar: "تعذَّر إرسال الطلب (HTTP {status}). يُرجى المحاولة بعد قليل.",
            De: "Die Anfrage konnte nicht gesendet werden (HTTP {status}). Bitte versuchen Sie es in Kürze erneut."),

        new("quote.error.network", TranslationModule.Marketing,
            "fetch() hiç yanıt alamadı: ağ kesintisi ya da sunucuya erişilemiyor.",
            Tr: "Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.",
            En: "The server could not be reached. Check your internet connection and try again.",
            Ar: "تعذَّر الوصول إلى الخادم. تحقَّقوا من اتصالكم بالإنترنت ثم حاولوا مرة أخرى.",
            De: "Der Server konnte nicht erreicht werden. Prüfen Sie Ihre Internetverbindung und versuchen Sie es erneut."),
    ];
}
