using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Infrastructure.Data.Seeding;

/// <summary>
/// Ürün detayındaki üç sekmenin (Lojistik · Kalite Belgeleri · İddialar)
/// sabit arayüz dizeleri — kaynak: components/public/ProductTabs.tsx.
///
/// TÜRKÇE metinler bileşendeki hâlleriyle BİREBİR seed edilir; hiçbiri
/// düzeltilmedi, kısaltılmadı, yeniden yazılmadı. Frontend'de her çağrı
/// <c>tr("anahtar", "koddaki Türkçe")</c> biçimindedir: paket alınamazsa
/// (API kapalı) ekrana ikinci argüman basılır, yani buradaki Tr değeri ile
/// koddaki yedek metin AYNI kalmalıdır.
///
/// ── NE SEED EDİLMEZ ──────────────────────────────────────────────────────
/// Sunucudan gelen değerler (iddia etiketi, karşılaştırma etiketi, HS kodu,
/// dosya adı, renk/aroma metinleri, Incoterm kodları) burada YOKTUR; onlar
/// kendi tablolarından ve kendi çeviri yollarından gelir. Burada yalnızca
/// bileşene gömülü sabit metinler vardır.
///
/// ── ÖLÇÜ VE BİRİM ────────────────────────────────────────────────────────
/// Sekme değerleri sayı taşır ("400–500 g", "8–10 ay"). Birim adları burada
/// ayrı anahtarlardır ve SpecTable içinde <c>&lt;bdi dir="ltr"&gt;</c> ile
/// sayının yanına yazılır. Sembol birimler (mm, g, cm, °C, kg, MB, KB) ve
/// ölçü kodları (20ft, 40ft HQ, 1200 × 800 mm) BİREBİR KORUNUR; çevrilmez,
/// dönüştürülmez. Arapça rakamlar Batı Arapça (0-9) yazılır — sitenin geri
/// kalanı böyle (locale.ts: "ar-u-nu-latn").
///
/// EN/AR satırları makine çevirisidir: TranslationSeedWriter bunları
/// NeedsReview + IsMachineTranslated = true yazar ve public paket yalnızca
/// Approved servis ettiği için bir insan onaylayana kadar SİTEYE ÇIKMAZ.
/// </summary>
internal static class TranslationSeedProductTabs
{
    internal static readonly TranslationSeedEntry[] Strings =
    [
        /* ── Sekme kabuğu ───────────────────────────────────────────────── */

        new("product.tabs.ariaLabel", TranslationModule.ProductCatalog,
            "Sekme şeridinin ekran okuyucu etiketi (role=tablist aria-label). Ekranda görünmez.",
            Tr: "Ürün teknik bilgileri",
            En: "Product technical information",
            Ar: "المعلومات الفنية للمنتج",
            De: "Technische Produktinformationen"),

        new("product.tabs.logistics", TranslationModule.ProductCatalog,
            "1. sekmenin adı. Buton genişliği dar — kısa tutulmalı.",
            Tr: "Lojistik",
            En: "Logistics",
            Ar: "الخدمات اللوجستية",
            De: "Logistik"),

        new("product.tabs.documents", TranslationModule.ProductCatalog,
            "2. sekmenin adı. Buton genişliği dar — kısa tutulmalı.",
            Tr: "Kalite Belgeleri",
            En: "Quality Documents",
            Ar: "وثائق الجودة",
            De: "Qualitätsdokumente"),

        new("product.tabs.claims", TranslationModule.ProductCatalog,
            "3. sekmenin adı. Bağımsız laboratuvar raporuyla doğrulanmış teknik iddialar kastedilir.",
            Tr: "İddialar",
            En: "Claims",
            Ar: "الادعاءات",
            De: "Technische Angaben"),

        /* ── 01 · Lojistik: tablo etiketleri ────────────────────────────── */

        new("product.logistics.caption", TranslationModule.ProductCatalog,
            "Lojistik tablosunun üstündeki küçük başlık (SpecTable caption).",
            Tr: "Yükleme ve sevkiyat",
            En: "Loading and shipment",
            Ar: "التحميل والشحن",
            De: "Verladung und Versand"),

        new("product.logistics.cartonDimensions", TranslationModule.ProductCatalog,
            "Satır etiketi. Değeri 'uzunluk × genişlik × yükseklik cm' biçiminde kod üretir.",
            Tr: "Koli ölçüleri",
            En: "Carton dimensions",
            Ar: "أبعاد الكرتون",
            De: "Kartonmaße"),

        new("product.logistics.unitsPerCarton", TranslationModule.ProductCatalog,
            "Satır etiketi. Bir kolinin içindeki file/paket adedi.",
            Tr: "Koli içi adet",
            En: "Units per carton",
            Ar: "عدد الوحدات في الكرتون",
            De: "Einheiten pro Karton"),

        new("product.logistics.cartonsPerPallet", TranslationModule.ProductCatalog,
            "Satır etiketi. Bir palete istiflenen koli sayısı.",
            Tr: "Palet başına koli",
            En: "Cartons per pallet",
            Ar: "عدد الكراتين على المنصة",
            De: "Kartons pro Palette"),

        new("product.logistics.palletType", TranslationModule.ProductCatalog,
            "Satır etiketi. Değer palet sözlüğünden gelir (Euro / ISO).",
            Tr: "Palet tipi",
            En: "Pallet type",
            Ar: "نوع المنصة",
            De: "Palettentyp"),

        new("product.logistics.palletsPer20ft", TranslationModule.ProductCatalog,
            "Satır etiketi. '20ft' konteyner ölçü kodudur: BİREBİR korunur, çevrilmez.",
            Tr: "20ft konteyner",
            En: "20ft container",
            Ar: "حاوية 20ft",
            De: "20ft-Container"),

        new("product.logistics.palletsPer40ftHq", TranslationModule.ProductCatalog,
            "Satır etiketi. '40ft HQ' konteyner ölçü kodudur: BİREBİR korunur, çevrilmez.",
            Tr: "40ft HQ konteyner",
            En: "40ft HQ container",
            Ar: "حاوية 40ft HQ",
            De: "40ft-HQ-Container"),

        new("product.logistics.moq", TranslationModule.ProductCatalog,
            "Satır etiketi. 'MOQ' uluslararası ticaret kısaltmasıdır, parantez içinde korunur.",
            Tr: "Asgari sipariş (MOQ)",
            En: "Minimum order (MOQ)",
            Ar: "الحد الأدنى للطلب (MOQ)",
            De: "Mindestbestellmenge (MOQ)"),

        new("product.logistics.leadTime", TranslationModule.ProductCatalog,
            "Satır etiketi. Değer 'gün' birimiyle aralık olarak basılır.",
            Tr: "Tedarik süresi",
            En: "Lead time",
            Ar: "مدة التوريد",
            De: "Lieferzeit"),

        new("product.logistics.storageTemp", TranslationModule.ProductCatalog,
            "Satır etiketi. Değer °C aralığıdır; birim sembolü çevrilmez.",
            Tr: "Depolama sıcaklığı",
            En: "Storage temperature",
            Ar: "درجة حرارة التخزين",
            De: "Lagertemperatur"),

        new("product.logistics.reefer", TranslationModule.ProductCatalog,
            "Satır etiketi. Soğutmalı (reefer) konteyner gerekip gerekmediği.",
            Tr: "Soğutmalı konteyner",
            En: "Reefer container",
            Ar: "حاوية مبرَّدة",
            De: "Kühlcontainer"),

        new("product.logistics.reefer.required", TranslationModule.ProductCatalog,
            "requiresReefer = true değeri. 'reefer' sektör terimidir, parantez içinde korunur.",
            Tr: "Gerekli (reefer)",
            En: "Required (reefer)",
            Ar: "مطلوبة (reefer)",
            De: "Erforderlich (Reefer)"),

        new("product.logistics.reefer.notRequired", TranslationModule.ProductCatalog,
            "requiresReefer = false değeri. Uzun tire (—) korunur.",
            Tr: "Gerekmiyor — havalandırmalı kuru konteyner yeterli",
            En: "Not required — a ventilated dry container is sufficient",
            Ar: "غير مطلوبة — تكفي حاوية جافة مُهوَّاة",
            De: "Nicht erforderlich — belüfteter Trockencontainer ausreichend"),

        /* ── 01 · Lojistik: anlatı ve boş durum ─────────────────────────── */

        new("product.logistics.empty.title", TranslationModule.Marketing,
            "Lojistik verisi yayınlanmadığında gösterilen blok başlığı. Backend Kural 4: dokuz zorunlu alan tamamlanmadan hiçbir lojistik değeri dönmez.",
            Tr: "Konteyner yükleme ve palet bilgileri henüz yayınlanmadı",
            En: "Container loading and pallet information has not been published yet",
            Ar: "لم تُنشر بعد معلومات تحميل الحاويات والمنصات",
            De: "Angaben zur Containerbeladung und zu Paletten wurden noch nicht veröffentlicht"),

        new("product.logistics.empty.body", TranslationModule.Marketing,
            "Boş lojistik bloğunun açıklaması. İki uzun tire (—) araya alınmış liste sınırıdır, korunur.",
            Tr: "Bu ürün için lojistik detaylarını — koli ölçüleri, palet konfigürasyonu, konteyner kapasitesi ve asgari sipariş miktarı — teklif talebiyle birlikte paylaşıyoruz.",
            En: "For this product we share the logistics details — carton dimensions, pallet configuration, container capacity and minimum order quantity — together with the quote request.",
            Ar: "نشارك التفاصيل اللوجستية لهذا المنتج — أبعاد الكرتون، وتنظيم المنصة، وسعة الحاوية، والحد الأدنى لكمية الطلب — مع طلب عرض السعر.",
            De: "Die logistischen Details zu diesem Produkt — Kartonmaße, Palettenkonfiguration, Containerkapazität und Mindestbestellmenge — stellen wir gemeinsam mit der Angebotsanfrage bereit."),

        new("product.logistics.incoterms.heading", TranslationModule.ProductCatalog,
            "Incoterm rozetlerinin üstündeki versal başlık. Kod harfleri (EXW/FOB/CIF) sunucudan gelir ve çevrilmez.",
            Tr: "Teslim şekilleri (Incoterms)",
            En: "Delivery terms (Incoterms)",
            Ar: "شروط التسليم (إنكوترمز)",
            De: "Lieferbedingungen (Incoterms)"),

        new("product.logistics.incoterms.note", TranslationModule.Marketing,
            "Incoterm rozetlerinin altındaki tek cümlelik not.",
            Tr: "Yükleme limanı ve varış limanı teklif aşamasında netleşir.",
            En: "The port of loading and the port of discharge are settled at the quotation stage.",
            Ar: "يُحدَّد ميناء التحميل وميناء الوصول في مرحلة عرض السعر.",
            De: "Verladehafen und Entladehafen werden in der Angebotsphase festgelegt."),

        new("product.logistics.hsCodes.heading", TranslationModule.ProductCatalog,
            "Gümrük tarife kodu tablosunun versal başlığı. Kodların kendisi sunucudan gelir.",
            Tr: "Gümrük tarife kodları",
            En: "Customs tariff codes",
            Ar: "رموز التعريفة الجمركية",
            De: "Zolltarifnummern"),

        new("product.logistics.hsCodes.note", TranslationModule.Marketing,
            "Tarife kodu tablosunun altındaki iki cümlelik uyarı.",
            Tr: "Yalnızca doğrulanmış kodlar listelenir. Varış ülkesinin güncel tarifesi yükleme öncesi ayrıca teyit edilir.",
            En: "Only verified codes are listed. The destination country's current tariff is separately confirmed before loading.",
            Ar: "تُدرَج الرموز المُتحقَّق منها فقط. وتُؤكَّد التعريفة السارية في بلد الوصول بشكل منفصل قبل التحميل.",
            De: "Es werden ausschließlich verifizierte Nummern aufgeführt. Der aktuelle Tarif des Bestimmungslandes wird vor der Verladung gesondert bestätigt."),

        /* ── Palet tipi sözlüğü ─────────────────────────────────────────── */

        new("product.pallet.euro1200x800", TranslationModule.ProductCatalog,
            "PalletType.Euro1200x800 etiketi. Ölçüler ve 'mm' sembolü BİREBİR korunur, dönüştürülmez.",
            Tr: "Euro palet (1200 × 800 mm)",
            En: "Euro pallet (1200 × 800 mm)",
            Ar: "منصة يورو (1200 × 800 mm)",
            De: "Europalette (1200 × 800 mm)"),

        new("product.pallet.iso1200x1000", TranslationModule.ProductCatalog,
            "PalletType.Iso1200x1000 etiketi. 'ISO' kurum kısaltmasıdır, ölçüler BİREBİR korunur.",
            Tr: "ISO palet (1200 × 1000 mm)",
            En: "ISO pallet (1200 × 1000 mm)",
            Ar: "منصة ISO (1200 × 1000 mm)",
            De: "ISO-Palette (1200 × 1000 mm)"),

        /* ── MOQ birim sözlüğü ──────────────────────────────────────────── */

        new("product.moq.unit.kg", TranslationModule.ProductCatalog,
            "MoqUnit.Kg. SI sembolü — hiçbir dilde çevrilmez, birebir korunur.",
            Tr: "kg",
            En: "kg",
            Ar: "kg",
            De: "kg"),

        new("product.moq.unit.metricTon", TranslationModule.ProductCatalog,
            "MoqUnit.MetricTon. Metrik ton; birim dönüştürülmez.",
            Tr: "ton",
            En: "tonne",
            Ar: "طن",
            De: "Tonnen"),

        new("product.moq.unit.carton", TranslationModule.ProductCatalog,
            "MoqUnit.Carton. Sayının ardından tekil olarak basılır: '50 koli'.",
            Tr: "koli",
            En: "carton",
            Ar: "كرتون",
            De: "Karton"),

        new("product.moq.unit.fcl", TranslationModule.ProductCatalog,
            "MoqUnit.Fcl. 'FCL' (Full Container Load) ticaret kısaltmasıdır, çevrilmez.",
            Tr: "konteyner (FCL)",
            En: "container (FCL)",
            Ar: "حاوية (FCL)",
            De: "Container (FCL)"),

        /* ── Belge türü sözlüğü ─────────────────────────────────────────── */

        new("product.doctype.phytosanitary", TranslationModule.ProductCatalog,
            "DocumentType.Phytosanitary — resmî bitki sağlığı belgesinin adı.",
            Tr: "Bitki Sağlık Sertifikası",
            En: "Phytosanitary Certificate",
            Ar: "شهادة الصحة النباتية",
            De: "Pflanzengesundheitszeugnis"),

        new("product.doctype.mrlAnalysis", TranslationModule.ProductCatalog,
            "DocumentType.MrlAnalysis. 'MRL' (Maximum Residue Level) kısaltması korunur.",
            Tr: "Pestisit Kalıntı (MRL) Analizi",
            En: "Pesticide Residue (MRL) Analysis",
            Ar: "تحليل متبقيات المبيدات (MRL)",
            De: "Pestizidrückstandsanalyse (MRL)"),

        new("product.doctype.globalGap", TranslationModule.ProductCatalog,
            "DocumentType.GlobalGap. 'GLOBALG.A.P.' tescilli standart adıdır: harf ve noktalar BİREBİR korunur.",
            Tr: "GLOBALG.A.P. Sertifikası",
            En: "GLOBALG.A.P. Certificate",
            Ar: "شهادة GLOBALG.A.P.",
            De: "GLOBALG.A.P.-Zertifikat"),

        new("product.doctype.certificateOfOrigin", TranslationModule.ProductCatalog,
            "DocumentType.CertificateOfOrigin — menşe şahadetnamesi.",
            Tr: "Menşe Şahadetnamesi",
            En: "Certificate of Origin",
            Ar: "شهادة المنشأ",
            De: "Ursprungszeugnis"),

        new("product.doctype.eur1", TranslationModule.ProductCatalog,
            "DocumentType.Eur1. 'EUR.1' belge kodudur: harf, rakam ve nokta BİREBİR korunur.",
            Tr: "EUR.1 Dolaşım Belgesi",
            En: "EUR.1 Movement Certificate",
            Ar: "شهادة نقل EUR.1",
            De: "Warenverkehrsbescheinigung EUR.1"),

        new("product.doctype.specSheet", TranslationModule.ProductCatalog,
            "DocumentType.SpecSheet — ürün spesifikasyon formu.",
            Tr: "Ürün Spesifikasyon Formu",
            En: "Product Specification Sheet",
            Ar: "نموذج مواصفات المنتج",
            De: "Produktspezifikationsblatt"),

        new("product.doctype.labAnalysis", TranslationModule.ProductCatalog,
            "DocumentType.LabAnalysis — laboratuvar analiz raporu.",
            Tr: "Laboratuvar Analiz Raporu",
            En: "Laboratory Analysis Report",
            Ar: "تقرير تحليل مخبري",
            De: "Laboranalysebericht"),

        /* ── 02 · Kalite Belgeleri ──────────────────────────────────────── */

        new("product.documents.heading", TranslationModule.ProductCatalog,
            "İndirilebilir belge listesinin versal başlığı.",
            Tr: "İndirilebilir belgeler",
            En: "Downloadable documents",
            Ar: "وثائق قابلة للتنزيل",
            De: "Dokumente zum Herunterladen"),

        new("product.documents.download", TranslationModule.ProductCatalog,
            "Her belge satırındaki indirme butonu. Çok kısa tutulmalı — buton dar.",
            Tr: "İndir",
            En: "Download",
            Ar: "تنزيل",
            De: "Download"),

        new("product.documents.empty", TranslationModule.Marketing,
            "Yüklenmiş belge yokken gösterilen tek cümle.",
            Tr: "Kalite belgeleri talep üzerine paylaşılır.",
            En: "Quality documents are shared on request.",
            Ar: "تُشارَك وثائق الجودة عند الطلب.",
            De: "Qualitätsdokumente werden auf Anfrage bereitgestellt."),

        new("product.documents.spec.heading", TranslationModule.ProductCatalog,
            "Çeşit özellikleri tablosunun versal başlığı.",
            Tr: "Çeşit özellikleri",
            En: "Varietal characteristics",
            Ar: "خصائص الصنف",
            De: "Sortenmerkmale"),

        new("product.documents.spec.note", TranslationModule.Marketing,
            "Çeşit tablosunun üstündeki dürüstlük notu: değerler kayıtlı çeşit tanımından gelir, parti ölçümü değildir. Yer adı (Taşköprü) çevrilmez.",
            Tr: "Aşağıdaki değerler Taşköprü sarımsağının kayıtlı çeşit tanımından gelir; her ürün için ayrıca ölçülen parti değerleri değildir.",
            En: "The values below come from the registered varietal definition of Taşköprü garlic; they are not batch values measured separately for each product.",
            Ar: "القيم أدناه مأخوذة من التعريف المُسجَّل لصنف ثوم طاشكوپرو؛ وليست قيم دفعات تُقاس على حدة لكل منتج.",
            De: "Die nachfolgenden Werte stammen aus der eingetragenen Sortenbeschreibung des Taşköprü-Knoblauchs; es handelt sich nicht um Chargenwerte, die für jedes Produkt gesondert gemessen werden."),

        new("product.documents.spec.empty", TranslationModule.Marketing,
            "Çeşit tablosunda tek dolu alan yoksa gösterilen cümle.",
            Tr: "Çeşit özellikleri henüz yayınlanmadı.",
            En: "Varietal characteristics have not been published yet.",
            Ar: "لم تُنشر خصائص الصنف بعد.",
            De: "Die Sortenmerkmale wurden noch nicht veröffentlicht."),

        /* ── Çeşit özellikleri: satır etiketleri ────────────────────────── */

        new("product.spec.bulbDiameter", TranslationModule.ProductCatalog,
            "Satır etiketi. 'baş' = sarımsak başı (bulb), diş değil. Değer mm aralığıdır.",
            Tr: "Baş çapı",
            En: "Bulb diameter",
            Ar: "قطر الرأس",
            De: "Knollendurchmesser"),

        new("product.spec.bulbWeight", TranslationModule.ProductCatalog,
            "Satır etiketi. Değer g aralığıdır; birim sembolü çevrilmez.",
            Tr: "Baş ağırlığı",
            En: "Bulb weight",
            Ar: "وزن الرأس",
            De: "Knollengewicht"),

        new("product.spec.clovesPerBulb", TranslationModule.ProductCatalog,
            "Satır etiketi. 'diş' = clove/فص (tooth DEĞİL); 'baş' = bulb/رأس.",
            Tr: "Baş başına diş sayısı",
            En: "Cloves per bulb",
            Ar: "عدد الفصوص في الرأس",
            De: "Zehen pro Knolle"),

        new("product.spec.protectiveScales", TranslationModule.ProductCatalog,
            "Satır etiketi. Başı saran koruyucu kabuk katmanı sayısı.",
            Tr: "Koruyucu dış kabuk",
            En: "Protective outer scales",
            Ar: "القشور الخارجية الواقية",
            De: "Schützende Außenschalen"),

        new("product.spec.avgCloveWeight", TranslationModule.ProductCatalog,
            "Satır etiketi. 'diş' = clove/فص. Değer ondalıklı g aralığıdır.",
            Tr: "Ortalama diş ağırlığı",
            En: "Average clove weight",
            Ar: "متوسط وزن الفص",
            De: "Durchschnittliches Zehengewicht"),

        new("product.spec.shelfLife", TranslationModule.ProductCatalog,
            "Satır etiketi. Değer ay aralığıdır ve TİCARİ İDDİADIR: sayı birebir korunur.",
            Tr: "Raf ömrü",
            En: "Shelf life",
            Ar: "عمر تخزيني",
            De: "Haltbarkeit"),

        new("product.spec.bulbScaleColor", TranslationModule.ProductCatalog,
            "Satır etiketi. Renk değerinin kendisi sunucudan gelir, burada seed edilmez.",
            Tr: "Baş kabuk rengi",
            En: "Bulb scale color",
            Ar: "لون قشرة الرأس",
            De: "Farbe der Knollenschale"),

        new("product.spec.cloveScaleColor", TranslationModule.ProductCatalog,
            "Satır etiketi. 'diş' = clove/فص.",
            Tr: "Diş kabuk rengi",
            En: "Clove scale color",
            Ar: "لون قشرة الفص",
            De: "Farbe der Zehenschale"),

        new("product.spec.fleshColor", TranslationModule.ProductCatalog,
            "Satır etiketi. Türkçesi 'diş eti rengi' olsa da kastedilen dişin İÇ ETİDİR (clove flesh), damak eti değil.",
            Tr: "Diş eti rengi",
            En: "Clove flesh color",
            Ar: "لون لُبّ الفص",
            De: "Farbe des Zehenfleisches"),

        new("product.spec.anthocyanin", TranslationModule.ProductCatalog,
            "Satır etiketi. Antosiyanin = kabuktaki mor pigment.",
            Tr: "Antosiyanin dağılımı",
            En: "Anthocyanin distribution",
            Ar: "توزُّع الأنثوسيانين",
            De: "Anthocyanverteilung"),

        new("product.spec.aroma", TranslationModule.ProductCatalog,
            "Satır etiketi. Değer sunucudan gelen serbest metindir.",
            Tr: "Aroma profili",
            En: "Aroma profile",
            Ar: "الملف العطري",
            De: "Aromaprofil"),

        new("product.spec.dryMatter", TranslationModule.ProductCatalog,
            "Satır etiketi. Kuru madde oranı — raf ömrü ve taşıma dayanımıyla ilişkilidir.",
            Tr: "Kuru madde",
            En: "Dry matter",
            Ar: "المادة الجافة",
            De: "Trockenmasse"),

        new("product.spec.transportResistance", TranslationModule.ProductCatalog,
            "Satır etiketi. Uzun deniz yolu taşımasına dayanıklılık.",
            Tr: "Taşımaya dayanıklılık",
            En: "Transport resistance",
            Ar: "مقاومة النقل",
            De: "Transportfestigkeit"),

        /* ── Sayının ardından basılan birim adları ──────────────────────── */

        new("product.unit.piece", TranslationModule.ProductCatalog,
            "Sayının ardına eklenir: '10 adet'. Sembol değil, sözcüktür — çevrilir.",
            Tr: "adet",
            En: "units",
            Ar: "وحدة",
            De: "Stück"),

        new("product.unit.carton", TranslationModule.ProductCatalog,
            "Sayının ardına eklenir: '60 koli'.",
            Tr: "koli",
            En: "cartons",
            Ar: "كرتون",
            De: "Kartons"),

        new("product.unit.pallet", TranslationModule.ProductCatalog,
            "Sayının ardına eklenir: '20 palet'.",
            Tr: "palet",
            En: "pallets",
            Ar: "منصة نقالة",
            De: "Paletten"),

        new("product.unit.day", TranslationModule.ProductCatalog,
            "Tedarik süresi aralığının ardına eklenir: '7–14 gün'.",
            Tr: "gün",
            En: "days",
            Ar: "يوم",
            De: "Tage"),

        new("product.unit.clove", TranslationModule.ProductCatalog,
            "Diş sayısı aralığının ardına eklenir: '8–12 diş'. clove/فص — 'tooth' DEĞİL.",
            Tr: "diş",
            En: "cloves",
            Ar: "فص",
            De: "Zehen"),

        new("product.unit.layer", TranslationModule.ProductCatalog,
            "Koruyucu kabuk sayısının ardına eklenir: '2–3 kat'.",
            Tr: "kat",
            En: "layers",
            Ar: "طبقة",
            De: "Schichten"),

        new("product.unit.month", TranslationModule.ProductCatalog,
            "Raf ömrü aralığının ardına eklenir: '8–10 ay'. Süre birimi dönüştürülmez.",
            Tr: "ay",
            En: "months",
            Ar: "أشهر",
            De: "Monate"),

        new("product.unit.page", TranslationModule.ProductCatalog,
            "Belge sayfa sayısının ardına eklenir: '12 sayfa'.",
            Tr: "sayfa",
            En: "pages",
            Ar: "صفحة",
            De: "Seiten"),

        /* ── 03 · İddialar ──────────────────────────────────────────────── */

        new("product.claims.empty.title", TranslationModule.Marketing,
            "Doğrulanmış iddia yokken gösterilen blok başlığı. Backend Kural 2: API yalnızca IsVerified = true iddiaları döndürür.",
            Tr: "Bağımsız laboratuvar raporuyla doğrulanmış teknik iddia henüz yayınlanmadı",
            En: "No technical claim verified by an independent laboratory report has been published yet",
            Ar: "لم يُنشر بعد أي ادعاء فني مُتحقَّق منه بتقرير مختبر مستقل",
            De: "Es wurde noch keine technische Angabe veröffentlicht, die durch einen unabhängigen Laborbericht verifiziert ist"),

        new("product.claims.empty.body", TranslationModule.Marketing,
            "Boş iddia bloğunun açıklaması — doğrulanmamış hiçbir sayının gösterilmediğini söyler.",
            Tr: "Bu bölümde yalnızca arkasında bağımsız analiz raporu bulunan değerler yayınlanır. Doğrulama tamamlanmadan hiçbir sayı gösterilmez.",
            En: "Only values backed by an independent analysis report are published in this section. No figure is shown before verification is complete.",
            Ar: "لا تُنشر في هذا القسم إلا القيم المدعومة بتقرير تحليل مستقل. ولا يُعرض أي رقم قبل اكتمال التحقق.",
            De: "In diesem Abschnitt werden ausschließlich Werte veröffentlicht, die durch einen unabhängigen Analysebericht belegt sind. Vor Abschluss der Verifizierung wird keine Zahl angezeigt."),

        new("product.claims.note", TranslationModule.Marketing,
            "Dolu iddia listesinin üstündeki dürüstlük notu.",
            Tr: "Aşağıdaki her değerin arkasında yüklenmiş bir kaynak belge vardır; doğrulanmamış iddialar bu sayfada yer almaz.",
            En: "Every value below is backed by an uploaded source document; unverified claims do not appear on this page.",
            Ar: "لكل قيمة أدناه وثيقة مصدر مرفوعة؛ ولا تظهر الادعاءات غير المُتحقَّق منها في هذه الصفحة.",
            De: "Jeder der nachfolgenden Werte ist durch ein hochgeladenes Quelldokument belegt; nicht verifizierte Angaben erscheinen auf dieser Seite nicht."),
    ];

    public static Task<int> SeedAsync(AppDbContext db, CancellationToken ct) =>
        TranslationSeedWriter.WriteAsync(db, Strings, ct);
}
