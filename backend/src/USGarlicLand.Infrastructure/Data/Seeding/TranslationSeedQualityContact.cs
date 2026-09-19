using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Infrastructure.Data.Seeding;

/// <summary>
/// Kalite ve İhracat (/quality) ile İletişim (/contact) sayfalarının sabit
/// arayüz ve anlatı dizeleri.
///
/// TÜRKÇE metinler sayfalardaki mevcut metinlerin BİREBİR kopyasıdır; bu
/// dosyada yeni sayı, sertifika adı, tarih veya iddia ÜRETİLMEZ. Sertifika
/// adı/numarası, adres, telefon, e-posta ve üretim adımı kayıtları buraya
/// yazılmaz — onlar /api/public/company ucundan gelir ve kendi çeviri
/// yollarını kullanır. Burada yalnızca ETİKETLER ve AÇIKLAMALAR vardır.
///
/// ── DURUM ────────────────────────────────────────────────────────────────
/// EN/AR karşılıkları TranslationSeedWriter tarafından NeedsReview +
/// IsMachineTranslated = true olarak yazılır; public paket yalnızca Approved
/// servis ettiği için bir insan onaylayana kadar SİTEYE ÇIKMAZLAR.
///
/// ── ÇEVİRİ KARARLARI (anasayfa sözlüğüyle tutarlı) ───────────────────────
///   Taşköprü / Kastamonu / US Garlic Land → çevrilmez (AR: طاشكوپرو، كستامونو)
///   sarımsak → garlic / ثوم          diş → clove / فص      baş → bulb / رأس
///   file → net / شبكة                koli → carton / كرتون
///   palet → pallet / منصة نقالة      raf ömrü → shelf life / عمر تخزيني
///   coğrafi işaret → geographical indication / مؤشر جغرافي
///   teklif talebi → quote request / طلب عرض سعر
///   "Kalite ve İhracat" başlığı arayüz kabuğuyla (locale.ts → chrome.nav)
///   aynı çevrilir: "Quality &amp; Export" / "الجودة والتصدير".
/// Arapça rakamlar BATI ARAPÇA (0-9) yazılır — sitenin geri kalanı böyle
/// (locale.ts: "ar-u-nu-latn"). Bu dosyadaki dizeler sayı taşımaz.
///
/// ── MODÜL SEÇİMİ ─────────────────────────────────────────────────────────
/// ProductCatalog: kayda/spesifikasyona ait sözlük etiketleri (üretim adımı
/// slug adları ve açıklamaları, sertifika alan başlıkları).
/// Marketing: sayfa anlatısı, form etiketleri ve eylem butonları.
/// </summary>
internal static class TranslationSeedQualityContact
{
    internal static readonly TranslationSeedEntry[] Strings =
    [
        // ═══════════════ Sekme başlıkları (metadata) ═══════════════
        // Bu iki sayfa sabit Türkçe `metadata` ile kalmıştı; site İngilizce
        // gezilirken sekmede Türkçe başlık duruyordu.

        new("quality.meta.title", TranslationModule.Marketing,
            "Tarayıcı sekmesi başlığı. Marka adı çevrilmez; ayraç '·' korunur. İlk yarı menüdeki 'Kalite ve İhracat' etiketiyle AYNI çevrilmelidir.",
            Tr: "Kalite ve İhracat · US Garlic Land",
            En: "Quality & Export · US Garlic Land",
            Ar: "الجودة والتصدير · US Garlic Land",
            De: "Qualität und Export · US Garlic Land"),

        new("quality.meta.description", TranslationModule.Marketing,
            "Arama sonucu açıklaması (~155 karakter). Sertifika adları (GlobalG.A.P., ISO 22000) çevrilmez.",
            Tr: "Kalite kontrol süreci, sertifikalar ve ihracat kabiliyeti: hasattan konteyner yüklemesine kadar her aşamanın kaydı tutulur.",
            En: "Quality control process, certifications and export capability: every stage from harvest to container loading is recorded.",
            Ar: "عملية مراقبة الجودة والشهادات والقدرة التصديرية: كل مرحلة من الحصاد حتى تحميل الحاوية موثَّقة.",
            De: "Qualitätskontrollprozess, Zertifikate und Exportfähigkeit: Jeder Schritt von der Ernte bis zur Containerverladung wird dokumentiert."),

        new("contact.meta.title", TranslationModule.Marketing,
            "Tarayıcı sekmesi başlığı. Marka adı çevrilmez; ayraç '·' korunur. İlk yarı menüdeki 'İletişim' etiketiyle AYNI çevrilmelidir.",
            Tr: "İletişim · US Garlic Land",
            En: "Contact · US Garlic Land",
            Ar: "اتصل بنا · US Garlic Land",
            De: "Kontakt · US Garlic Land"),

        new("contact.meta.description", TranslationModule.Marketing,
            "Arama sonucu açıklaması (~155 karakter). Yer adları (Taşköprü, Kastamonu) çevrilmez.",
            Tr: "Taşköprü, Kastamonu'daki merkezimize ulaşın: adres, telefon, e-posta ve çalışma saatleri.",
            En: "Reach our base in Taşköprü, Kastamonu: address, phone, e-mail and business hours.",
            Ar: "تواصل مع مقرنا في طاشكوپرو، كستامونو: العنوان والهاتف والبريد الإلكتروني وساعات العمل.",
            De: "Erreichen Sie unseren Standort in Taşköprü, Kastamonu: Adresse, Telefon, E-Mail und Geschäftszeiten."),

        // ═══════════════════ /quality · Giriş ═══════════════════

        new("quality.intro.eyebrow", TranslationModule.Marketing,
            "Kalite sayfasının versal üst etiketi. Marka adı (US GARLIC LAND) çevrilmez; ayraç '·' korunur. İkinci yarı, menüdeki 'Kalite ve İhracat' etiketiyle AYNI çevrilmelidir.",
            Tr: "US GARLIC LAND · Kalite ve İhracat",
            En: "US GARLIC LAND · Quality & Export",
            Ar: "US GARLIC LAND · الجودة والتصدير",
            De: "US GARLIC LAND · Qualität und Export"),

        new("quality.intro.heading", TranslationModule.Marketing,
            "Kalite sayfasının H1 başlığı. Tarla → konteyner karşıtlığı korunmalı.",
            Tr: "Kalite tarlada başlar, konteynerde biter.",
            En: "Quality begins in the field and ends in the container.",
            Ar: "تبدأ الجودة في الحقل وتنتهي في الحاوية.",
            De: "Qualität beginnt auf dem Feld und endet im Container."),

        new("quality.intro.body", TranslationModule.Marketing,
            "Kalite sayfası giriş paragrafı. Sayfanın ne anlattığını (ve ne anlatmadığını) söyler.",
            Tr: "İhracat, hasattan sonra başlayan ayrı bir iş değil; dikimde verilen kararların devamı. Bu sayfada ürünün hangi aşamalardan geçtiğini, hangi kayıtları yayınlayabildiğimizi ve sevkiyata nasıl hazırlandığını anlatıyoruz.",
            En: "Export is not a separate job that begins after the harvest; it is the continuation of the decisions made at planting. On this page we explain which stages the product passes through, which records we are able to publish, and how it is prepared for shipment.",
            Ar: "التصدير ليس عملًا منفصلًا يبدأ بعد الحصاد؛ بل هو امتداد للقرارات المتخذة عند الزراعة. في هذه الصفحة نشرح المراحل التي يمر بها المنتج، والسجلات التي يمكننا نشرها، وكيفية تجهيزه للشحن.",
            De: "Der Export ist keine gesonderte Aufgabe, die nach der Ernte beginnt; er ist die Fortsetzung der Entscheidungen, die bei der Pflanzung getroffen werden. Auf dieser Seite legen wir dar, welche Schritte das Produkt durchläuft, welche Datensätze wir veröffentlichen können und wie es für den Versand vorbereitet wird."),

        // ═══════ /quality · Üretim döngüsü adımları (slug sözlüğü) ═══════
        // Backend adımları slug olarak döndürür; görünen ad buradan gelir.

        new("quality.step.elle-dikim.label", TranslationModule.ProductCatalog,
            "Üretim döngüsü adımı 'elle-dikim' için görünen ad. Kısa etiket.",
            Tr: "Elle Dikim", En: "Hand Planting", Ar: "زراعة يدوية",
            De: "Pflanzung von Hand"),

        new("quality.step.yer-alti-sulama.label", TranslationModule.ProductCatalog,
            "Üretim döngüsü adımı 'yer-alti-sulama' için görünen ad. Kısa etiket.",
            Tr: "Yer Altı Sulama", En: "Subsurface Irrigation", Ar: "ري تحت سطح التربة",
            De: "Unterirdische Bewässerung"),

        new("quality.step.dogal-besleme.label", TranslationModule.ProductCatalog,
            "Üretim döngüsü adımı 'dogal-besleme' için görünen ad. Kısa etiket.",
            Tr: "Doğal Besleme", En: "Natural Feeding", Ar: "تغذية طبيعية",
            De: "Natürliche Düngung"),

        new("quality.step.hasat.label", TranslationModule.ProductCatalog,
            "Üretim döngüsü adımı 'hasat' için görünen ad. Kısa etiket.",
            Tr: "Hasat", En: "Harvest", Ar: "حصاد",
            De: "Ernte"),

        new("quality.step.depolama.label", TranslationModule.ProductCatalog,
            "Üretim döngüsü adımı 'depolama' için görünen ad. Kısa etiket.",
            Tr: "Depolama", En: "Storage", Ar: "تخزين",
            De: "Lagerung"),

        new("quality.step.isleme-ve-fileleme.label", TranslationModule.ProductCatalog,
            "Üretim döngüsü adımı 'isleme-ve-fileleme' için görünen ad. 'File' = ürünün sevk edildiği ağ torba (net / شبكة).",
            Tr: "İşleme ve Fileleme", En: "Processing and Netting", Ar: "المعالجة والتعبئة في شِباك",
            De: "Verarbeitung und Netzverpackung"),

        new("quality.step.ihracat.label", TranslationModule.ProductCatalog,
            "Üretim döngüsü adımı 'ihracat' için görünen ad. Kısa etiket.",
            Tr: "İhracat", En: "Export", Ar: "التصدير",
            De: "Export"),

        // ═══════ /quality · Adım açıklamaları ═══════

        new("quality.step.elle-dikim.note", TranslationModule.ProductCatalog,
            "'Elle Dikim' adımının açıklaması. 'Diş' = sarımsak dişi (clove / فص), 'tooth' DEĞİL.",
            Tr: "Dişler tek tek elle dikilir; toprağa giriş derinliği ve yönü sonraki ayların gelişimini belirler.",
            En: "The cloves are planted by hand one by one; the depth and orientation at which they enter the soil determine the growth of the months that follow.",
            Ar: "تُزرع الفصوص واحدًا واحدًا باليد؛ ويحدد عمق دخولها التربة واتجاهها نموَّ الأشهر التالية.",
            De: "Die Zehen werden einzeln von Hand gepflanzt; Tiefe und Ausrichtung beim Einbringen in den Boden bestimmen die Entwicklung der folgenden Monate."),

        new("quality.step.yer-alti-sulama.note", TranslationModule.ProductCatalog,
            "'Yer Altı Sulama' adımının açıklaması. Yöntem iddiasıdır: sulama yer altı hatlarından verilir.",
            Tr: "Su yer altı hatlarından verilir, böylece bitkinin yaprak ve kabuk yüzeyi ıslanmaz.",
            En: "Water is delivered through subsurface lines, so the leaf and skin surfaces of the plant do not get wet.",
            Ar: "يُوصَّل الماء عبر خطوط تحت سطح التربة، فلا تبتلّ أسطح أوراق النبات وقشرته.",
            De: "Das Wasser wird über unterirdische Leitungen zugeführt, sodass Blatt- und Schalenoberfläche der Pflanze nicht nass werden."),

        new("quality.step.dogal-besleme.note", TranslationModule.ProductCatalog,
            "'Doğal Besleme' adımının açıklaması. 'Üç kuşak' ifadesi anasayfadakiyle tutarlı çevrilmeli.",
            Tr: "Toprağın beslenmesi hayvansal gübreyle sağlanır — üç kuşaktır uygulanan yöntem.",
            En: "The soil is fed with animal manure — the method applied for three generations.",
            Ar: "تُغذَّى التربة بالسماد العضوي الحيواني — الطريقة المتَّبعة منذ ثلاثة أجيال.",
            De: "Die Nährstoffversorgung des Bodens erfolgt mit tierischem Dünger — ein seit drei Generationen angewandtes Verfahren."),

        new("quality.step.hasat.note", TranslationModule.ProductCatalog,
            "'Hasat' adımının açıklaması. 'Baş' = sarımsak başı (bulb / رأس).",
            Tr: "Hasat, başın kabuk yapısı tamamlandıktan sonra yapılır.",
            En: "Harvest takes place after the skin structure of the bulb is complete.",
            Ar: "يجري الحصاد بعد اكتمال بنية قشرة الرأس.",
            De: "Die Ernte erfolgt, nachdem die Schalenstruktur der Knolle vollständig ausgebildet ist."),

        new("quality.step.depolama.note", TranslationModule.ProductCatalog,
            "'Depolama' adımının açıklaması. 'Kendi depomuz' vurgusu korunmalı.",
            Tr: "Kurutma doğal yolla yapılır; ürün havalandırmalı kendi depomuzda bekletilir.",
            En: "Drying is done naturally; the product is held in our own ventilated store.",
            Ar: "يتم التجفيف بطريقة طبيعية؛ ويُحفظ المنتج في مستودعنا المُهوَّى.",
            De: "Die Trocknung erfolgt auf natürlichem Weg; das Produkt lagert in unserem eigenen belüfteten Lager."),

        new("quality.step.isleme-ve-fileleme.note", TranslationModule.ProductCatalog,
            "'İşleme ve Fileleme' adımının açıklaması. Boylama = boy sınıfına ayırma (grading).",
            Tr: "Ayıklama, boylama ve fileleme kendi ekipmanımızla, kendi personelimizle yürütülür.",
            En: "Sorting, grading and netting are carried out with our own equipment and our own staff.",
            Ar: "تُنفَّذ عمليات الفرز والتدريج والتعبئة في شِباك بمعداتنا وطاقمنا.",
            De: "Das Verlesen, die Größensortierung und die Netzverpackung erfolgen mit unserer eigenen Ausrüstung und unserem eigenen Personal."),

        new("quality.step.ihracat.note", TranslationModule.ProductCatalog,
            "'İhracat' adımının açıklaması. Ambalaj formatı siparişe göre değişir; burada SAYI YOK.",
            Tr: "Sevkiyat öncesi ürün siparişin formatına göre hazırlanır ve yüklemeye alınır.",
            En: "Before shipment the product is prepared according to the format of the order and taken to loading.",
            Ar: "قبل الشحن يُجهَّز المنتج وفق صيغة الطلب ويُنقل إلى التحميل.",
            De: "Vor dem Versand wird das Produkt nach dem Format des Auftrags vorbereitet und zur Verladung bereitgestellt."),

        // ═══════ /quality · Üretim döngüsü bölümü ═══════

        new("quality.process.eyebrow", TranslationModule.Marketing,
            "Üretim döngüsü bölümünün versal üst etiketi.",
            Tr: "Üretim Döngüsü", En: "Production Cycle", Ar: "دورة الإنتاج",
            De: "Produktionszyklus"),

        new("quality.process.heading", TranslationModule.Marketing,
            "Üretim döngüsü bölümünün başlığı.",
            Tr: "Ürünün geçtiği aşamalar.",
            En: "The stages the product passes through.",
            Ar: "المراحل التي يمر بها المنتج.",
            De: "Die Schritte, die das Produkt durchläuft."),

        new("quality.process.body", TranslationModule.Marketing,
            "Üretim döngüsü bölümünün açıklama paragrafı. Adımların üretim kaydından geldiğini söyler.",
            Tr: "Aşamaların sırası ve adları üretim kaydımızdan gelir. Hepsi kendi tarlamızda, kendi depomuzda ve kendi ekipmanımızla yürütülür.",
            En: "The order and the names of the stages come from our production record. All of them are carried out on our own fields, in our own store and with our own equipment.",
            Ar: "يأتي ترتيب المراحل وأسماؤها من سجل إنتاجنا. وتُنفَّذ جميعها في أرضنا وفي مستودعنا وبمعداتنا.",
            De: "Die Reihenfolge und die Bezeichnungen der Schritte stammen aus unserer Produktionsaufzeichnung. Alle werden auf unseren eigenen Feldern, in unserem eigenen Lager und mit unserer eigenen Ausrüstung durchgeführt."),

        // ═══════ /quality · Belgeler bölümü ═══════

        new("quality.certificates.eyebrow", TranslationModule.Marketing,
            "Belgeler bölümünün versal üst etiketi.",
            Tr: "Belgeler", En: "Documents", Ar: "الوثائق",
            De: "Dokumente"),

        new("quality.certificates.heading", TranslationModule.Marketing,
            "Belgeler bölümünün başlığı. 'Tarama' = belgenin taranmış nüshası.",
            Tr: "Yalnızca taraması elimizde olan kayıtlar.",
            En: "Only the records whose scans we hold.",
            Ar: "السجلات التي بحوزتنا نسخها الممسوحة فقط.",
            De: "Nur die Datensätze, deren Scan uns vorliegt."),

        new("quality.certificates.body", TranslationModule.Marketing,
            "Belgeler bölümünün dürüstlük açıklaması: listede olmayan belge iddia edilmez.",
            Tr: "Bu bölümde sadece doğrulanmış ve taraması yüklenmiş belgeler listelenir. Bir belge burada görünmüyorsa ya kaydı tamamlanmamıştır ya da yayınlanabilir değildir; adı yazılmış ama arkasında belgesi olmayan bir satır bu listede bulunmaz.",
            En: "Only documents that have been verified and whose scans have been uploaded are listed in this section. If a document does not appear here, either its record is incomplete or it is not publishable; a line with a name written on it but no document behind it is not found in this list.",
            Ar: "لا تُدرَج في هذا القسم إلا الوثائق المُتحقَّق منها والتي رُفعت نسخها الممسوحة. وإذا لم تظهر وثيقة هنا فإما أن سجلها غير مكتمل أو أنها غير قابلة للنشر؛ ولا يوجد في هذه القائمة سطر مكتوب باسم دون وثيقة خلفه.",
            De: "In diesem Abschnitt werden ausschließlich Dokumente aufgeführt, die geprüft sind und deren Scan hochgeladen wurde. Erscheint ein Dokument hier nicht, ist entweder sein Datensatz unvollständig oder es ist nicht veröffentlichungsfähig; eine Zeile, die nur einen Namen trägt, hinter dem kein Dokument steht, findet sich in dieser Liste nicht."),

        new("quality.certificates.empty", TranslationModule.Marketing,
            "Yayınlanabilir belge kaydı yokken (veya firma kaydı okunamazken) çıkan dürüst satır. Örnek belge adı UYDURULMAZ.",
            Tr: "Yayınlanabilir belge kaydı şu anda görüntülenemiyor. Belgelerin güncel hâli talep üzerine, teklif yazışması sırasında paylaşılır.",
            En: "No publishable document record can be displayed right now. The current version of the documents is shared on request, during the quote correspondence.",
            Ar: "لا يمكن عرض أي سجل وثائق قابل للنشر حاليًا. وتُشارَك النسخة الحالية من الوثائق عند الطلب أثناء مراسلات عرض السعر.",
            De: "Derzeit kann kein veröffentlichungsfähiger Dokumentendatensatz angezeigt werden. Der aktuelle Stand der Dokumente wird auf Anfrage im Rahmen der Angebotskorrespondenz übermittelt."),

        new("quality.certificate.number.label", TranslationModule.ProductCatalog,
            "Belge kartındaki alan başlığı. Değer API'den gelir; yalnızca ETİKET çevrilir. Kısa tutulmalı (versal, dar sütun).",
            Tr: "Belge No", En: "Document No", Ar: "رقم الوثيقة",
            De: "Dokument-Nr."),

        new("quality.certificate.issuer.label", TranslationModule.ProductCatalog,
            "Belge kartındaki alan başlığı: belgeyi veren kurum. Değer API'den gelir.",
            Tr: "Veren Kurum", En: "Issuing Body", Ar: "الجهة المانحة",
            De: "Ausstellende Stelle"),

        new("quality.certificate.validity.label", TranslationModule.ProductCatalog,
            "Belge kartındaki alan başlığı: geçerlilik tarihi. Değer API'den gelir ve dile göre biçimlenir.",
            Tr: "Geçerlilik", En: "Validity", Ar: "الصلاحية",
            De: "Gültigkeit"),

        new("quality.certificate.view", TranslationModule.Marketing,
            "Belge taramasını yeni sekmede açan bağlantının metni. Buton genişliği sınırlı, kısa tutun.",
            Tr: "Belgeyi görüntüleyin", En: "View the document", Ar: "اعرض الوثيقة",
            De: "Dokument ansehen"),

        // ═══════ /quality · İhracata hazırlık bölümü ═══════

        new("quality.export.eyebrow", TranslationModule.Marketing,
            "İhracat bölümünün versal üst etiketi.",
            Tr: "İhracat", En: "Export", Ar: "التصدير",
            De: "Export"),

        new("quality.export.heading", TranslationModule.Marketing,
            "İhracat bölümünün başlığı: sevkiyat siparişe göre kurulur.",
            Tr: "Sevkiyat, siparişin formatına göre kurulur.",
            En: "Shipment is set up according to the format of the order.",
            Ar: "يُبنى الشحن وفق صيغة الطلب.",
            De: "Der Versand richtet sich nach dem Format des Auftrags."),

        new("quality.export.body1", TranslationModule.Marketing,
            "İhracat bölümü 1. paragraf. 'Fileleme' = ağ torbaya koyma (netting), 'paletleme' = palete dizme (palletising). Boy sınıfı = size grade.",
            Tr: "Ürün, siparişte belirlenen ambalaj formatına ve boy sınıfına göre hazırlanır; fileleme ve paletleme sevkiyattan hemen önce yapılır ki ürün depoda kendi koşullarında beklesin. Uzun deniz yolu için belirleyici olan aşama, dikimde ve kurutmada verilen kararlardır.",
            En: "The product is prepared according to the packaging format and the size grade specified in the order; netting and palletising are done just before shipment so that the product waits in the store under its own conditions. The decisive stage for a long sea voyage is the decisions made at planting and drying.",
            Ar: "يُجهَّز المنتج وفق صيغة التعبئة وفئة الحجم المحددتين في الطلب؛ ويجري التعبئة في شِباك والتحميل على منصات نقالة قبيل الشحن مباشرة كي ينتظر المنتج في المستودع ضمن ظروفه الخاصة. والمرحلة الحاسمة للرحلة البحرية الطويلة هي القرارات المتخذة عند الزراعة والتجفيف.",
            De: "Das Produkt wird nach dem Verpackungsformat und der Größenklasse vorbereitet, die im Auftrag festgelegt sind; die Netzverpackung und das Palettieren erfolgen unmittelbar vor dem Versand, damit das Produkt im Lager unter seinen eigenen Bedingungen verbleibt. Ausschlaggebend für die lange Seereise sind die Entscheidungen, die bei der Pflanzung und bei der Trocknung getroffen werden."),

        new("quality.export.body2", TranslationModule.Marketing,
            "İhracat bölümü 2. paragraf. Bilinçli olarak SAYI YOKTUR: koli/palet/konteyner değerleri ürüne göre değişir ve ürün lojistik tablosunda yayınlanır. Çeviriye sayı EKLENMEZ.",
            Tr: "Koli ölçüsü, paletteki koli sayısı, konteyner çevrimi, asgari sipariş miktarı ve termin süresi ürüne göre değişir. Bu değerleri burada genel bir sayı olarak yazmıyoruz; her ürünün kendi lojistik tablosunda, kayıt tamamlandığı ölçüde yayınlanır.",
            En: "Carton dimensions, the number of cartons per pallet, the container turnaround, the minimum order quantity and the lead time vary by product. We do not write these values here as a general figure; they are published in each product's own logistics table, to the extent that the record is complete.",
            Ar: "تختلف أبعاد الكرتون وعدد الكراتين على المنصة النقالة ودورة الحاوية والحد الأدنى لكمية الطلب ومدة التسليم من منتج إلى آخر. ولا نكتب هذه القيم هنا كرقم عام؛ بل تُنشر في جدول اللوجستيات الخاص بكل منتج بقدر اكتمال السجل.",
            De: "Kartonmaß, Anzahl der Kartons je Palette, Containerumlauf, Mindestbestellmenge und Lieferzeit unterscheiden sich je nach Produkt. Wir geben diese Werte hier nicht als allgemeine Zahl an; sie werden in der Logistiktabelle des jeweiligen Produkts veröffentlicht, soweit der Datensatz vollständig ist."),

        new("quality.export.cta", TranslationModule.Marketing,
            "İhracat bölümünden ürün kataloğuna götüren buton metni.",
            Tr: "Ürün lojistik tablolarına gidin",
            En: "Go to the product logistics tables",
            Ar: "انتقل إلى جداول اللوجستيات للمنتجات",
            De: "Zu den Logistiktabellen der Produkte"),

        // ═══════ /quality · Kapanış ═══════

        new("quality.closing.heading", TranslationModule.Marketing,
            "Kalite sayfası kapanış kutusunun başlığı.",
            Tr: "Sevkiyat koşullarını konuşalım.",
            En: "Let's talk about shipment terms.",
            Ar: "لنتحدث عن شروط الشحن.",
            De: "Sprechen wir über die Versandbedingungen."),

        new("quality.closing.body", TranslationModule.Marketing,
            "Kapanış kutusunun açıklaması. 'Teslim şekli' Incoterm'e karşılık gelir; kod harfleri (EXW/FOB/CIF) burada geçmiyor.",
            Tr: "Miktarınızı, teslim şeklinizi ve hedef limanınızı yazın; talebiniz ihracat ekibimize referans numarasıyla iletilsin.",
            En: "Write your quantity, your delivery term and your destination port; let your request reach our export team with a reference number.",
            Ar: "اكتب الكمية وشرط التسليم وميناء الوصول؛ ليصل طلبك إلى فريق التصدير لدينا برقم مرجعي.",
            De: "Nennen Sie uns Ihre Menge, Ihre Lieferbedingung und Ihren Zielhafen; Ihre Anfrage erreicht unser Exportteam mit einer Referenznummer."),

        new("quality.closing.quote", TranslationModule.Marketing,
            "Kapanış kutusundaki birincil buton. Arayüz kabuğundaki 'Teklif İsteyin' ile AYNI çevrilmeli. Kısa tutun.",
            Tr: "Teklif İsteyin", En: "Request a Quote", Ar: "اطلب عرض سعر",
            De: "Angebot anfordern"),

        new("quality.closing.contact", TranslationModule.Marketing,
            "Kapanış kutusundaki ikincil buton: iletişim sayfasına gider. Menüdeki 'İletişim' ile AYNI çevrilmeli.",
            Tr: "İletişim", En: "Contact", Ar: "اتصل بنا",
            De: "Kontakt"),

        // ═══════════════════ /contact · Giriş ═══════════════════

        new("contact.intro.eyebrow", TranslationModule.Marketing,
            "İletişim sayfasının versal üst etiketi. Marka adı çevrilmez; ayraç '·' korunur.",
            Tr: "US GARLIC LAND · İletişim",
            En: "US GARLIC LAND · Contact",
            Ar: "US GARLIC LAND · اتصل بنا",
            De: "US GARLIC LAND · Kontakt"),

        new("contact.intro.heading", TranslationModule.Marketing,
            "İletişim sayfasının H1 başlığı.",
            Tr: "Bize doğrudan ulaşın.",
            En: "Reach us directly.",
            Ar: "تواصل معنا مباشرة.",
            De: "Erreichen Sie uns direkt."),

        new("contact.intro.body", TranslationModule.Marketing,
            "İletişim sayfası giriş paragrafı. Teklif formunun neden daha hızlı olduğunu söyler.",
            Tr: "Ürün, numune ve sevkiyat sorularınız için aşağıdaki kanallardan bize ulaşabilirsiniz. Miktar ve hedef liman içeren talepler için teklif formu daha hızlı sonuç verir: talebiniz referans numarasıyla kayda geçer.",
            En: "You can reach us through the channels below for your questions about products, samples and shipment. For requests that include a quantity and a destination port, the quote form gives a faster result: your request is recorded with a reference number.",
            Ar: "يمكنك التواصل معنا عبر القنوات أدناه لأسئلتك حول المنتجات والعينات والشحن. أما الطلبات التي تتضمن كمية وميناء وصول فيعطي نموذج طلب عرض السعر نتيجة أسرع: إذ يُسجَّل طلبك برقم مرجعي.",
            De: "Bei Fragen zu Produkten, Mustern und Versand können Sie uns über die folgenden Kanäle erreichen. Für Anfragen mit Menge und Zielhafen führt das Angebotsformular schneller zum Ergebnis: Ihre Anfrage wird mit einer Referenznummer erfasst."),

        // ═══════ /contact · İletişim bilgileri bölümü ═══════

        new("contact.details.eyebrow", TranslationModule.Marketing,
            "İletişim bilgileri bölümünün versal üst etiketi.",
            Tr: "Bilgiler", En: "Details", Ar: "المعلومات",
            De: "Angaben"),

        new("contact.details.address.label", TranslationModule.Marketing,
            "Adres kartının başlığı. Adresin KENDİSİ API'den gelir ve çevrilmez; yalnızca bu etiket çevrilir.",
            Tr: "Adres", En: "Address", Ar: "العنوان",
            De: "Adresse"),

        new("contact.details.quoteCta", TranslationModule.Marketing,
            "Firma kaydı okunamadığında gösterilen tek çalışan kanalın butonu: teklif formu.",
            Tr: "Teklif formuna gidin",
            En: "Go to the quote form",
            Ar: "انتقل إلى نموذج طلب عرض السعر",
            De: "Zum Angebotsformular gehen"),

        // ═══════ /contact · Mesaj formu (yalnızca arayüz) ═══════

        new("contact.form.eyebrow", TranslationModule.Marketing,
            "Mesaj formu bölümünün versal üst etiketi.",
            Tr: "Mesaj", En: "Message", Ar: "رسالة",
            De: "Nachricht"),

        new("contact.form.heading", TranslationModule.Marketing,
            "Form bölümünün başlığı. Form BİLİNÇLİ olarak devre dışıdır; başlık bunu söyler, yumuşatılmamalıdır.",
            Tr: "Mesaj formu henüz açık değil.",
            En: "The message form is not open yet.",
            Ar: "نموذج الرسالة غير مفعَّل بعد.",
            De: "Das Nachrichtenformular ist noch nicht freigeschaltet."),

        new("contact.form.notice", TranslationModule.Marketing,
            "Formun ÜSTÜNDEKİ uyarı kutusu: alanlar devre dışıdır ve mesaj göndermez. Anlam yumuşatılmamalı.",
            Tr: "Aşağıdaki alanlar formun tasarımını gösterir; şu anda devre dışıdır ve mesaj göndermez. Nedeni ve bu arada işleyen kanallar formun hemen altında yazıyor.",
            En: "The fields below show the design of the form; they are currently disabled and do not send a message. The reason, and the channels that work in the meantime, are written just below the form.",
            Ar: "تعرض الحقول أدناه تصميم النموذج؛ وهي معطَّلة حاليًا ولا تُرسل أي رسالة. والسبب والقنوات العاملة في هذه الأثناء مكتوبة أسفل النموذج مباشرة.",
            De: "Die folgenden Felder zeigen die Gestaltung des Formulars; sie sind derzeit deaktiviert und senden keine Nachricht. Der Grund und die Kanäle, die in der Zwischenzeit funktionieren, stehen direkt unter dem Formular."),

        new("contact.form.legend", TranslationModule.Marketing,
            "Ekran okuyucuya okunan form başlığı (sr-only <legend>). Ekranda görünmez ama sesli okunur.",
            Tr: "İletişim formu — devre dışı önizleme",
            En: "Contact form — disabled preview",
            Ar: "نموذج الاتصال — معاينة معطَّلة",
            De: "Kontaktformular — deaktivierte Vorschau"),

        new("contact.form.name", TranslationModule.Marketing,
            "Form alanı etiketi: kişinin adı ve soyadı. Kısa tutun.",
            Tr: "Ad Soyad", En: "Full Name", Ar: "الاسم واللقب",
            De: "Vor- und Nachname"),

        new("contact.form.company", TranslationModule.Marketing,
            "Form alanı etiketi: alıcının firması (kurumsal alıcı). Kısa tutun.",
            Tr: "Firma", En: "Company", Ar: "الشركة",
            De: "Firma"),

        new("contact.form.email", TranslationModule.Marketing,
            "Form alanı etiketi: e-posta adresi. Altbilgideki 'E-posta' etiketiyle AYNI çevrilmeli.",
            Tr: "E-posta", En: "E-mail", Ar: "البريد الإلكتروني",
            De: "E-Mail"),

        new("contact.form.subject", TranslationModule.Marketing,
            "Form alanı etiketi: mesajın konusu. Kısa tutun.",
            Tr: "Konu", En: "Subject", Ar: "الموضوع",
            De: "Betreff"),

        new("contact.form.message", TranslationModule.Marketing,
            "Form alanı etiketi: mesaj metni kutusu.",
            Tr: "Mesajınız", En: "Your Message", Ar: "رسالتك",
            De: "Ihre Nachricht"),

        new("contact.form.submitTitle", TranslationModule.Marketing,
            "Pasif Gönder butonunun title'ı — fare üzerine gelince çıkan ipucu. Cümledir, nokta korunur.",
            Tr: "Mesaj gönderimi henüz etkin değil.",
            En: "Message sending is not active yet.",
            Ar: "إرسال الرسائل غير مفعَّل بعد.",
            De: "Der Nachrichtenversand ist noch nicht aktiv."),

        new("contact.form.submit", TranslationModule.Marketing,
            "Gönder butonunun metni. Buton PASİFTİR; metin yine de doğru çevrilmeli. Tek kelime.",
            Tr: "Gönder", En: "Send", Ar: "إرسال",
            De: "Senden"),

        // ═══════ /contact · Neden gönderilemiyor + alternatifler ═══════

        new("contact.status.heading", TranslationModule.Marketing,
            "Formun altındaki açıklama kutusunun başlığı. Soru cümlesi, tonu korunmalı.",
            Tr: "Neden gönderemiyorsunuz?",
            En: "Why can't you send?",
            Ar: "لماذا لا يمكنك الإرسال؟",
            De: "Warum können Sie nicht senden?"),

        new("contact.status.body", TranslationModule.Marketing,
            "Formun neden kapalı olduğunun açıklaması. Teknik gerekçe: mesajları karşılayacak API ucu henüz yok.",
            Tr: "Mesajları karşılayacak sunucu ucu henüz yayına alınmadı. Formu çalışıyormuş gibi gösterip mesajınızı hiçbir yere ulaşmadan kaybetmektense, alanları kapatıp durumu söylemeyi tercih ettik. Yayına alındığında bu bölüm kaldırılacak.",
            En: "The server endpoint that will receive messages has not been released yet. Rather than showing the form as if it worked and losing your message before it reaches anywhere, we chose to close the fields and state the situation. This section will be removed once it is released.",
            Ar: "لم تُنشر بعد نقطة الخادم التي ستستقبل الرسائل. وبدلًا من عرض النموذج وكأنه يعمل ثم ضياع رسالتك دون أن تصل إلى أي جهة، فضّلنا تعطيل الحقول وبيان الوضع. وسيُزال هذا القسم عند نشرها.",
            De: "Der Server-Endpunkt, der die Nachrichten entgegennehmen wird, ist noch nicht in Betrieb. Anstatt das Formular als funktionsfähig darzustellen und Ihre Nachricht zu verlieren, ohne dass sie irgendwo ankommt, haben wir uns dafür entschieden, die Felder zu deaktivieren und den Sachverhalt zu benennen. Sobald der Endpunkt in Betrieb ist, wird dieser Abschnitt entfernt."),

        new("contact.status.meanwhile", TranslationModule.Marketing,
            "Alternatif kanalların listesinden önceki versal ara başlık.",
            Tr: "Bu arada", En: "In the meantime", Ar: "في هذه الأثناء",
            De: "In der Zwischenzeit"),

        new("contact.status.email", TranslationModule.Marketing,
            "Alternatif kanal 1: doğrudan e-posta. Adresin KENDİSİ API'den gelir ve hemen ardından yazılır; iki nokta üst üste korunur.",
            Tr: "Doğrudan e-posta yazabilirsiniz:",
            En: "You can write directly by e-mail:",
            Ar: "يمكنك المراسلة مباشرة عبر البريد الإلكتروني:",
            De: "Sie können uns direkt per E-Mail schreiben:"),

        new("contact.status.quote", TranslationModule.Marketing,
            "Alternatif kanal 2: teklif formu. 'Teslim şekli' Incoterm'e karşılık gelir.",
            Tr: "Miktar, teslim şekli ve hedef liman içeren talepler için teklif formu çalışıyor; talebiniz referans numarasıyla kayda geçer.",
            En: "For requests that include a quantity, a delivery term and a destination port, the quote form works; your request is recorded with a reference number.",
            Ar: "بالنسبة إلى الطلبات التي تتضمن كمية وشرط تسليم وميناء وصول، فإن نموذج طلب عرض السعر يعمل؛ ويُسجَّل طلبك برقم مرجعي.",
            De: "Für Anfragen mit Menge, Lieferbedingung und Zielhafen funktioniert das Angebotsformular; Ihre Anfrage wird mit einer Referenznummer erfasst."),

        new("contact.status.phone", TranslationModule.Marketing,
            "Alternatif kanal 3: telefon. Numara UYDURULMAZ; satır yalnızca numaranın nerede yazdığını söyler.",
            Tr: "Telefon numaralarımız bu sayfanın üst bölümünde ve altbilgide yazılı.",
            En: "Our telephone numbers are written in the upper section of this page and in the footer.",
            Ar: "أرقام هواتفنا مكتوبة في القسم العلوي من هذه الصفحة وفي تذييلها.",
            De: "Unsere Telefonnummern stehen im oberen Bereich dieser Seite und in der Fußzeile."),

        new("contact.status.cta", TranslationModule.Marketing,
            "Açıklama kutusundaki birincil buton: teklif formunu açar.",
            Tr: "Teklif Formunu Açın",
            En: "Open the Quote Form",
            Ar: "افتح نموذج طلب عرض السعر",
            De: "Angebotsformular öffnen"),

        // ═══════ /contact · Kapanış ═══════

        new("contact.closing.heading", TranslationModule.Marketing,
            "İletişim sayfası kapanış kutusunun başlığı. Soru cümlesi, tonu korunmalı.",
            Tr: "Önce ürünü mü görmek istersiniz?",
            En: "Would you rather see the product first?",
            Ar: "هل تفضّل رؤية المنتج أولًا؟",
            De: "Möchten Sie zuerst das Produkt sehen?"),

        new("contact.closing.body", TranslationModule.Marketing,
            "Kapanış açıklaması. 'Kalite ve İhracat' sayfa adıdır; menüdeki etiketle AYNI çevrilmeli. Boy sınıfı = size grade.",
            Tr: "Ambalaj formatları ve boy sınıfları katalogda; üretim yöntemimiz ve yayınlanabilir belgeler Kalite ve İhracat sayfasında.",
            En: "Packaging formats and size grades are in the catalogue; our production method and the publishable documents are on the Quality & Export page.",
            Ar: "صيغ التعبئة وفئات الحجم موجودة في الكتالوج؛ أما طريقة إنتاجنا والوثائق القابلة للنشر فموجودة في صفحة الجودة والتصدير.",
            De: "Verpackungsformate und Größenklassen finden Sie im Katalog; unsere Produktionsmethode und die veröffentlichungsfähigen Dokumente auf der Seite „Qualität und Export“."),

        new("contact.closing.products", TranslationModule.Marketing,
            "Kapanış kutusundaki birincil buton. Arayüz kabuğundaki 'Ürünleri İnceleyin' ile AYNI çevrilmeli.",
            Tr: "Ürünleri İnceleyin", En: "View Products", Ar: "تصفح المنتجات",
            De: "Produkte ansehen"),

        new("contact.closing.quality", TranslationModule.Marketing,
            "Kapanış kutusundaki ikincil buton: kalite sayfasına gider. Menüdeki 'Kalite ve İhracat' ile AYNI çevrilmeli.",
            Tr: "Kalite ve İhracat", En: "Quality & Export", Ar: "الجودة والتصدير",
            De: "Qualität und Export"),

        // ═══════ /contact · Çalışan iletişim formu (Mesajlar modülü) ═══════
        // contact.form.heading/notice/legend/submitTitle ve contact.status.* anahtarları
        // formun DEVRE DIŞI olduğu döneme aitti; form açıldığı için ekranda artık
        // kullanılmıyor. Veritabanında duruyorlar — panelden silinebilir.

        new("contact.form.title", TranslationModule.Marketing,
            "Form bloğunun başlığı. Kısa, davet edici; 'Bize yazın'.",
            Tr: "Bize yazın.", En: "Write to us.", Ar: "راسلونا.",
            De: "Schreiben Sie uns."),

        new("contact.form.intro", TranslationModule.Marketing,
            "Form başlığının altındaki bir cümlelik açıklama.",
            Tr: "Ürünler, belgeler veya tesis ziyareti hakkında sorularınız için formu doldurun; mesajınız doğrudan ihracat ekibine ulaşır.",
            En: "Use the form for questions about products, documents or a facility visit; your message goes straight to the export team.",
            Ar: "استخدموا النموذج للاستفسار عن المنتجات أو المستندات أو زيارة المنشأة؛ تصل رسالتكم مباشرة إلى فريق التصدير.",
            De: "Nutzen Sie das Formular für Fragen zu Produkten, Dokumenten oder einer Betriebsbesichtigung; Ihre Nachricht geht direkt an das Exportteam."),

        new("contact.form.phone", TranslationModule.Marketing,
            "Telefon alanı etiketi. Alan isteğe bağlıdır.",
            Tr: "Telefon", En: "Phone", Ar: "الهاتف", De: "Telefon"),

        new("contact.form.optional", TranslationModule.Marketing,
            "İsteğe bağlı alanların etiketine parantez içinde eklenen kelime.",
            Tr: "isteğe bağlı", En: "optional", Ar: "اختياري", De: "optional"),

        new("contact.form.subject.wholesaleExport", TranslationModule.Marketing,
            "Konu seçeneği 1/4.",
            Tr: "Toptan satış ve ihracat talebi", En: "Wholesale and export enquiry",
            Ar: "طلب بيع بالجملة وتصدير", De: "Großhandels- und Exportanfrage"),

        new("contact.form.subject.specsAndReports", TranslationModule.Marketing,
            "Konu seçeneği 2/4.",
            Tr: "Ürün spesifikasyonları ve analiz raporları", En: "Product specifications and analysis reports",
            Ar: "مواصفات المنتج وتقارير التحليل", De: "Produktspezifikationen und Analyseberichte"),

        new("contact.form.subject.facilityVisitSample", TranslationModule.Marketing,
            "Konu seçeneği 3/4.",
            Tr: "Tesis ziyareti ve numune isteği", En: "Facility visit and sample request",
            Ar: "زيارة المنشأة وطلب عينة", De: "Betriebsbesichtigung und Musteranfrage"),

        new("contact.form.subject.other", TranslationModule.Marketing,
            "Konu seçeneği 4/4.",
            Tr: "Diğer", En: "Other", Ar: "أخرى", De: "Sonstiges"),

        new("contact.form.consent", TranslationModule.Marketing,
            "KVKK onay kutusunun metni. Hukuki ifade; amaç sınırlaması ('bu mesaja yanıt vermek') korunmalı.",
            Tr: "Kişisel verilerimin bu mesaja yanıt vermek amacıyla işlenmesini kabul ediyorum.",
            En: "I consent to my personal data being processed for the purpose of replying to this message.",
            Ar: "أوافق على معالجة بياناتي الشخصية لغرض الرد على هذه الرسالة.",
            De: "Ich willige ein, dass meine personenbezogenen Daten zur Beantwortung dieser Nachricht verarbeitet werden."),

        new("contact.form.sending", TranslationModule.Marketing,
            "Gönder butonunun istek sürerkenki metni.",
            Tr: "Gönderiliyor…", En: "Sending…", Ar: "جارٍ الإرسال…", De: "Wird gesendet…"),

        new("contact.form.success.heading", TranslationModule.Marketing,
            "Başarılı gönderim sonrası başlık.",
            Tr: "Mesajınız alındı.", En: "Your message has been received.",
            Ar: "تم استلام رسالتكم.", De: "Ihre Nachricht ist eingegangen."),

        new("contact.form.success.body", TranslationModule.Marketing,
            "Başarılı gönderim sonrası açıklama. Telefon numaralarının sayfanın üstünde olduğuna atıf.",
            Tr: "En kısa sürede e-posta ile dönüş yapacağız. Acil konular için telefon numaralarımız sayfanın üst bölümünde.",
            En: "We will reply by e-mail as soon as possible. For urgent matters, our phone numbers are at the top of this page.",
            Ar: "سنرد عبر البريد الإلكتروني في أقرب وقت ممكن. للأمور العاجلة، تجدون أرقام هواتفنا في أعلى هذه الصفحة.",
            De: "Wir antworten so bald wie möglich per E-Mail. Für dringende Anliegen finden Sie unsere Telefonnummern oben auf dieser Seite."),

        new("contact.form.success.again", TranslationModule.Marketing,
            "Başarı panelindeki ikincil bağlantı: formu yeniden açar.",
            Tr: "Yeni mesaj yaz", En: "Write another message",
            Ar: "كتابة رسالة جديدة", De: "Neue Nachricht schreiben"),

        new("contact.form.error.summary", TranslationModule.Marketing,
            "Hata özeti başlığı. {count} yer tutucusu KORUNMALI.",
            Tr: "Mesaj gönderilemedi. Lütfen aşağıdaki {count} maddeyi düzeltin.",
            En: "The message could not be sent. Please correct the {count} item(s) below.",
            Ar: "تعذر إرسال الرسالة. يرجى تصحيح البنود أدناه ({count}).",
            De: "Die Nachricht konnte nicht gesendet werden. Bitte korrigieren Sie die {count} Punkte unten."),

        new("contact.form.error.ratelimit", TranslationModule.Marketing,
            "HTTP 429: aynı bağlantıdan saatlik sınır aşıldı.",
            Tr: "Bu bağlantıdan kısa sürede çok sayıda mesaj gönderildi. Lütfen bir süre sonra tekrar deneyin veya doğrudan e-posta yazın.",
            En: "Too many messages were sent from this connection in a short time. Please try again later or e-mail us directly.",
            Ar: "تم إرسال عدد كبير من الرسائل من هذا الاتصال خلال وقت قصير. يرجى المحاولة لاحقاً أو مراسلتنا مباشرة عبر البريد الإلكتروني.",
            De: "Von dieser Verbindung wurden in kurzer Zeit zu viele Nachrichten gesendet. Bitte versuchen Sie es später erneut oder schreiben Sie uns direkt per E-Mail."),

        new("contact.form.error.network", TranslationModule.Marketing,
            "Ağ hatası: sunucuya hiç ulaşılamadı.",
            Tr: "Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.",
            En: "The server could not be reached. Check your internet connection and try again.",
            Ar: "تعذر الوصول إلى الخادم. تحققوا من اتصال الإنترنت وحاولوا مجدداً.",
            De: "Der Server war nicht erreichbar. Prüfen Sie Ihre Internetverbindung und versuchen Sie es erneut."),

        new("contact.form.error.http", TranslationModule.Marketing,
            "Beklenmeyen HTTP durumu. {status} yer tutucusu KORUNMALI.",
            Tr: "Mesaj gönderilemedi (HTTP {status}). Lütfen birazdan tekrar deneyin.",
            En: "The message could not be sent (HTTP {status}). Please try again shortly.",
            Ar: "تعذر إرسال الرسالة (HTTP {status}). يرجى المحاولة بعد قليل.",
            De: "Die Nachricht konnte nicht gesendet werden (HTTP {status}). Bitte versuchen Sie es in Kürze erneut."),

        new("contact.form.error.name", TranslationModule.Marketing,
            "Alan hatası: ad boş.",
            Tr: "Adınızı yazın.", En: "Please enter your name.",
            Ar: "يرجى إدخال اسمكم.", De: "Bitte geben Sie Ihren Namen ein."),

        new("contact.form.error.email", TranslationModule.Marketing,
            "Alan hatası: e-posta boş ya da biçimi bozuk.",
            Tr: "Geçerli bir e-posta adresi yazın.", En: "Please enter a valid e-mail address.",
            Ar: "يرجى إدخال عنوان بريد إلكتروني صالح.", De: "Bitte geben Sie eine gültige E-Mail-Adresse ein."),

        new("contact.form.error.message", TranslationModule.Marketing,
            "Alan hatası: mesaj 10 karakterden kısa.",
            Tr: "Mesajınız en az 10 karakter olmalı.", En: "Your message must be at least 10 characters long.",
            Ar: "يجب ألا تقل الرسالة عن 10 أحرف.", De: "Ihre Nachricht muss mindestens 10 Zeichen lang sein."),

        new("contact.form.error.consent", TranslationModule.Marketing,
            "Alan hatası: KVKK kutusu işaretlenmedi.",
            Tr: "Devam etmek için açık rızanızı işaretleyin.", En: "Please tick the consent box to continue.",
            Ar: "يرجى تحديد خانة الموافقة للمتابعة.", De: "Bitte setzen Sie das Häkchen zur Einwilligung, um fortzufahren."),
    ];
}
