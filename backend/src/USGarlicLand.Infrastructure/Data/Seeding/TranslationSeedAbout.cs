using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Infrastructure.Data.Seeding;

/// <summary>
/// "Hikayemiz" (/about) ve "Taşköprü Farkı" (/taskopru) sayfalarının anlatı
/// dizeleri. Kalıp ve gerekçeler için bkz. <see cref="TranslationDataSeeder"/>.
///
/// ── NE BURADA, NE BURADA DEĞİL ──────────────────────────────────────────
/// BURADA VAR: sayfaların kendi anlatı metni, bölüm başlıkları, kart metinleri,
/// kapanış çağrısı ve metadata (sekme başlığı + arama sonucu açıklaması).
/// Tescil kartındaki ALAN ETİKETLERİ de buradadır (Module = ProductCatalog):
/// etiket bizim yazdığımız arayüz metnidir, veri değildir.
///
/// BURADA YOK: coğrafi işaret tescilinin KENDİSİ — tescil numarası, dosya
/// numarası, tarihler, il, başvuru sahibi, ürün adı. Hepsi
/// `/api/public/company` ucundan gelir; kayıt okunamazsa kart hiç çizilmez.
/// Bu dosya o değerlerin hiçbirini tekrar etmez, tahmin etmez, örneklemez.
///
/// BURADA YOK: arayüz kabuğunun sözlüğü (menü etiketleri, "Teklif İsteyin",
/// "Ürünleri İnceleyin", "Taşköprü Farkı", "Hikayemiz"). Onlar dört dilde
/// `frontend/src/lib/locale.ts → chrome()` içinde duruyor ve sayfalar onları
/// oradan okur; aynı metni ikinci bir kaynaktan yönetmek çevirmeni ikiye böler.
///
/// ── EN/AR KARŞILIKLARI ──────────────────────────────────────────────────
/// TranslationSeedWriter kaynak dili (tr) Approved, EN/AR satırlarını
/// NeedsReview + IsMachineTranslated = true yazar. Public paket yalnızca
/// Approved servis ettiği için bu satırlar bir insan onaylayana kadar SİTEYE
/// ÇIKMAZ. Toplu onay: POST /api/translations/bulk-status
///
/// ── SÖZLÜK (TranslationDataSeeder ile aynı) ─────────────────────────────
/// Taşköprü/Kastamonu yer adıdır, çevrilmez; Arapçada arayüz sözlüğüyle
/// tutarlı çevriyazım kullanılır (طاشكوپرو / كستامونو). "US Garlic Land"
/// markadır, üç dilde de Latin harfleriyle kalır. Terimler: sarımsak → garlic
/// / ثوم, coğrafi işaret → geographical indication / مؤشر جغرافي, menşe adı →
/// designation of origin / تسمية المنشأ, baş → bulb / رأس, diş → clove / فص
/// ("tooth" DEĞİL), file → net / شبكة, raf ömrü → shelf life / عمر تخزيني.
///
/// ⚠ Bu iki sayfa BİLİNÇLİ OLARAK SAYISIZDIR: dekar, kuruluş yılı, personel
/// sayısı, kalibre, oran ya da tarih iddia etmez (sayfa başlarındaki dürüstlük
/// notu). Dolayısıyla çevirilerde dönüştürülecek bir birim de yoktur; ileride
/// böyle bir dize eklenirse sayı ve birim BİREBİR korunmalıdır.
/// </summary>
internal static class TranslationSeedAbout
{
    internal static readonly TranslationSeedEntry[] Strings =
    [
        /* ═════════════════ /about — Hikayemiz ═════════════════ */

        new("about.meta.title", TranslationModule.Marketing,
            "Tarayıcı sekmesi ve arama sonucu başlığı. Marka adı çevrilmez; ayraç '·' korunur.",
            Tr: "Hikayemiz · US Garlic Land",
            En: "Our Story · US Garlic Land",
            Ar: "قصتنا · US Garlic Land",
            De: "Unsere Geschichte · US Garlic Land"),

        new("about.meta.description", TranslationModule.Marketing,
            "Arama sonucu açıklaması (~155 karakter). Sayı içermez; üç kuşak ifadesi doğrulanmış olgudur.",
            Tr: "Üç kuşaktır Taşköprü'de süren bir aile üretimi: kendi tarlamız, kendi depomuz, kendi ekipmanımız.",
            En: "A family operation that has run in Taşköprü for three generations: our own fields, our own store, our own equipment.",
            Ar: "إنتاج عائلي مستمر في طاشكوپرو منذ ثلاثة أجيال: أرضنا، ومستودعنا، ومعداتنا.",
            De: "Ein Familienbetrieb, der seit drei Generationen in Taşköprü besteht: eigene Felder, eigenes Lager, eigene Ausrüstung."),

        new("about.intro.headline", TranslationModule.Marketing,
            "Sayfa açılış başlığı (h1). Kısa ve eksiltili cümle; tonu korunmalı.",
            Tr: "Üç kuşaktır aynı toprakta.",
            En: "Three generations on the same soil.",
            Ar: "ثلاثة أجيال في التربة نفسها.",
            De: "Seit drei Generationen auf demselben Boden."),

        new("about.intro.body", TranslationModule.Marketing,
            "Giriş paragrafı. Mevsim adları takvim bilgisidir, kaydırılmaz: dikim sonbahar, hasat yaz başı.",
            Tr: "Taşköprü'de sarımsak yetiştirmek bir sezonluk iş değil. Dikim sonbaharda başlar, hasat yaz başında biter, ardından kurutma ve depolama gelir; yılın büyük bölümü ürünün başında geçer. Bu sayfada işi kimin yürüttüğünü ve hangi aşamayı kendimizin yaptığını anlatıyoruz.",
            En: "Growing garlic in Taşköprü is not a single-season job. Planting begins in autumn, the harvest ends in early summer, and drying and storage follow; most of the year is spent with the crop. On this page we set out who runs the work and which stage we carry out ourselves.",
            Ar: "زراعة الثوم في طاشكوپرو ليست عملًا موسميًا واحدًا. تبدأ الزراعة في الخريف، وينتهي الحصاد في أوائل الصيف، ثم يأتي التجفيف والتخزين؛ ويُقضى الجزء الأكبر من السنة إلى جانب المحصول. في هذه الصفحة نوضّح من يدير العمل وأي مرحلة ننفّذها بأنفسنا.",
            De: "Knoblauch in Taşköprü anzubauen ist keine Arbeit für eine einzige Saison. Die Pflanzung beginnt im Herbst, die Ernte endet im Frühsommer, danach folgen Trocknung und Lagerung; den größten Teil des Jahres verbringen wir bei der Ware. Auf dieser Seite legen wir dar, wer die Arbeit leitet und welche Stufe wir selbst übernehmen."),

        new("about.roots.eyebrow", TranslationModule.Marketing,
            "'Kökler' bölümünün versal üst etiketi. Tek kelime, dar sütunda durur.",
            Tr: "Kökler", En: "Roots", Ar: "الجذور",
            De: "Wurzeln"),

        new("about.roots.heading", TranslationModule.Marketing,
            "'Kökler' bölümü başlığı.",
            Tr: "Toprakla başlayan bir aile işi.",
            En: "A family business that begins with the soil.",
            Ar: "عمل عائلي يبدأ من التربة.",
            De: "Ein Familienbetrieb, der mit dem Boden beginnt."),

        new("about.roots.body1", TranslationModule.Marketing,
            "Kastamonu ve Taşköprü yer adıdır, çevrilmez. 'İlçe' idari birimdir: EN 'district', AR 'قضاء'.",
            Tr: "Kastamonu'nun Taşköprü ilçesinde sarımsak, ekilen ürünlerden yalnızca biri değildir; ilçenin adıyla anılan bir üründür. Ailemiz üç kuşaktır bu toprakta çalışıyor. Dedelerimizin ektiği tarlalarda bugün aynı takvimle, aynı el işçiliğiyle üretim sürüyor.",
            En: "In the Taşköprü district of Kastamonu, garlic is not merely one of the crops that get sown; it is the product the district is named after. Our family has worked this soil for three generations. On the fields our grandfathers sowed, production continues today on the same calendar and with the same handwork.",
            Ar: "في قضاء طاشكوپرو التابع لكستامونو، ليس الثوم مجرد محصول من المحاصيل المزروعة؛ بل هو المنتج الذي يُعرف القضاء باسمه. تعمل عائلتنا في هذه التربة منذ ثلاثة أجيال. وفي الحقول التي زرعها أجدادنا يستمر الإنتاج اليوم بالتقويم نفسه وبالعمل اليدوي نفسه.",
            De: "Im Landkreis Taşköprü der Provinz Kastamonu ist Knoblauch nicht bloß eine der angebauten Kulturen; er ist das Erzeugnis, das den Namen des Landkreises trägt. Unsere Familie arbeitet seit drei Generationen auf diesem Boden. Auf den Feldern, die unsere Großväter bestellt haben, geht die Erzeugung heute nach demselben Kalender und mit derselben Handarbeit weiter."),

        new("about.roots.body2", TranslationModule.Marketing,
            "Devralınan bilginin sözlü aktarımı. 'Kâğıtta değil' deyimdir; birebir değil, anlamıyla çevrilir.",
            Tr: "İşi devralmak, yalnızca tarlayı devralmak değil. Hangi tarlanın hangi yıl dinleneceğini, dikimin ne zaman başlayacağını, depodaki ürünün nasıl havalandırılacağını bilmek de devralınan şeyin parçası. Bu bilgi kâğıtta değil, sezonun içinde aktarılıyor.",
            En: "Taking over the business is not only taking over the land. Knowing which field rests in which year, when planting starts and how the crop in the store is ventilated is part of what is handed down as well. That knowledge is passed on not on paper but within the season.",
            Ar: "إن تولّي العمل ليس تولّي الأرض فحسب. فمعرفة أي حقل يُراح في أي سنة، ومتى تبدأ الزراعة، وكيف يُهوَّى المحصول في المستودع، هي أيضًا جزء مما يُورَّث. وهذه المعرفة لا تُنقل على الورق، بل داخل الموسم.",
            De: "Den Betrieb zu übernehmen heißt nicht nur, die Felder zu übernehmen. Zu wissen, welches Feld in welchem Jahr ruht, wann die Pflanzung beginnt und wie die Ware im Lager belüftet wird, gehört ebenso zum Übernommenen. Dieses Wissen wird nicht schriftlich weitergegeben, sondern im Lauf der Saison."),

        new("about.roots.pullquote", TranslationModule.Marketing,
            "Vurgu satırı. SAHTE bir referans ya da basın alıntısı DEĞİLDİR: kendi çalışma ilkemiz, bir kaynağa atfedilmez. Tırnak işareti eklenmez.",
            Tr: "Sarımsağın kalitesi hasatta değil, dikimden önce toprağa ne verdiğinizde belli olur.",
            En: "The quality of garlic is decided not at harvest but by what you give the soil before planting.",
            Ar: "لا تتحدَّد جودة الثوم عند الحصاد، بل بما تمنحه للتربة قبل الزراعة.",
            De: "Die Qualität des Knoblauchs entscheidet sich nicht bei der Ernte, sondern daran, was Sie dem Boden vor der Pflanzung geben."),

        new("about.chain.eyebrow", TranslationModule.Marketing,
            "'Üretim Zinciri' bölümünün versal üst etiketi.",
            Tr: "Üretim Zinciri", En: "Production Chain", Ar: "سلسلة الإنتاج",
            De: "Produktionskette"),

        new("about.chain.heading", TranslationModule.Marketing,
            "Dikey entegrasyon başlığı — 'zincir' eğretilemesi kartlarda sürdüğü için korunmalı.",
            Tr: "Zincirin her halkası bizim.",
            En: "Every link in the chain is ours.",
            Ar: "كل حلقة في السلسلة ملكٌ لنا.",
            De: "Jedes Glied der Kette gehört uns."),

        new("about.chain.body", TranslationModule.Marketing,
            "Zincir bölümünün giriş paragrafı. Fason üretim yapılmadığı iddiası doğrulanmıştır.",
            Tr: "Üretimi parçalara bölüp her parçayı başka bir yere yaptırmak mümkündü. Yapmadık: dikimden sevkiyata kadar aşamaların tamamı kendi imkânlarımızla yürüyor, çünkü ürünü kimin nasıl elleçlediğini bilmeden kalitesine kefil olunmaz.",
            En: "We could have split production into parts and had each part done elsewhere. We did not: every stage from planting to shipment runs on our own means, because you cannot vouch for a product's quality without knowing who handles it and how.",
            Ar: "كان بإمكاننا تقسيم الإنتاج إلى أجزاء وإسناد كل جزء إلى جهة أخرى. لم نفعل ذلك: فجميع المراحل من الزراعة حتى الشحن تجري بإمكاناتنا الخاصة، لأن المرء لا يضمن جودة منتج دون أن يعرف من يناوله وكيف.",
            De: "Wir hätten die Produktion in Teile zerlegen und jeden Teil auswärts vergeben können. Wir haben es nicht getan: Sämtliche Stufen von der Pflanzung bis zum Versand laufen mit eigenen Mitteln, denn ohne zu wissen, wer die Ware wie handhabt, lässt sich für ihre Qualität nicht einstehen."),

        new("about.chain.1.title", TranslationModule.Marketing,
            "Üretim zinciri kartlarından 1.'sinin başlığı (numara '01' koddadır, çevrilmez).",
            Tr: "Tarla", En: "Field", Ar: "الحقل",
            De: "Feld"),

        new("about.chain.1.body", TranslationModule.Marketing,
            "Elle dikim ve hayvansal gübre doğrulanmış üretim bilgisidir. Kartta SAYI YOKTUR: alan, kapasite ya da personel iddia edilmez.",
            Tr: "Ürettiğimiz sarımsak kendi arazimizde yetişir. Dikim elle yapılır; toprağın beslenmesi hayvansal gübreyle sağlanır.",
            En: "The garlic we produce grows on our own land. Planting is done by hand; the soil is fed with animal manure.",
            Ar: "ينمو الثوم الذي ننتجه في أرضنا الخاصة. تتم الزراعة يدويًا؛ وتُغذَّى التربة بالسماد العضوي الحيواني.",
            De: "Der Knoblauch, den wir erzeugen, wächst auf unserem eigenen Land. Die Pflanzung erfolgt von Hand; der Boden wird mit Stallmist genährt."),

        new("about.chain.2.title", TranslationModule.Marketing,
            "Üretim zinciri kartlarından 2.'sinin başlığı. 'Depo' burada kurutma/bekletme deposudur (EN store, AR مستودع).",
            Tr: "Depo", En: "Store", Ar: "المستودع",
            De: "Lager"),

        new("about.chain.2.body", TranslationModule.Marketing,
            "Doğal kurutma ve havalandırmalı depolama doğrulanmıştır. Nem/sıcaklık DEĞERİ verilmez.",
            Tr: "Hasat sonrası kurutma doğal yolla yapılır. Ürün kendi havalandırmalı depomuzda bekler, nemi ve havası izlenir.",
            En: "Drying after the harvest is done naturally. The crop waits in our own ventilated store, where its moisture and air are monitored.",
            Ar: "يجري التجفيف بعد الحصاد بطريقة طبيعية. ينتظر المحصول في مستودعنا المُهوَّى، وتُراقَب رطوبته وتهويته.",
            De: "Die Trocknung nach der Ernte erfolgt auf natürlichem Weg. Die Ware bleibt in unserem eigenen belüfteten Lager, ihre Feuchtigkeit und ihre Luft werden überwacht."),

        new("about.chain.3.title", TranslationModule.Marketing,
            "Üretim zinciri kartlarından 3.'sünün başlığı.",
            Tr: "Ekipman", En: "Equipment", Ar: "المعدات",
            De: "Ausrüstung"),

        new("about.chain.3.body", TranslationModule.Marketing,
            "Sözlük: 'fileleme' → netting / التعبئة في شِباك. 'Boylama' kalibrasyon değil, boy sınıfına ayırmadır (grading).",
            Tr: "Ayıklama, boylama ve fileleme kendi ekipmanımızla, kendi personelimizle yürütülür. Sevkiyata kadar ürün elimizden çıkmaz.",
            En: "Sorting, grading and netting are carried out with our own equipment and our own staff. The product does not leave our hands before shipment.",
            Ar: "يُنفَّذ الفرز والتدريج والتعبئة في شِباك بمعداتنا وطاقمنا. ولا يخرج المنتج من أيدينا قبل الشحن.",
            De: "Verlesen, Größensortierung und Abpacken in Netze werden mit eigener Ausrüstung und eigenem Personal durchgeführt. Bis zum Versand verlässt die Ware unsere Hände nicht."),

        new("about.method.eyebrow", TranslationModule.Marketing,
            "'Yöntem' bölümünün versal üst etiketi.",
            Tr: "Yöntem", En: "Method", Ar: "الطريقة",
            De: "Methode"),

        new("about.method.heading", TranslationModule.Marketing,
            "Yöntem bölümü başlığı. 'Kasıtlı olarak' vurgusu korunmalı: değişmemek bir tercihtir.",
            Tr: "Değişmeyen kısım, kasıtlı olarak değişmedi.",
            En: "The part that has not changed was deliberately left unchanged.",
            Ar: "الجزء الذي لم يتغيَّر بقي دون تغيير عن قصد.",
            De: "Was sich nicht verändert hat, blieb bewusst unverändert."),

        new("about.method.body1", TranslationModule.Marketing,
            "Sözlük: 'diş' → clove / فص ('tooth' DEĞİL). Derinlik ölçüsü VERİLMEZ, iddia edilmez.",
            Tr: "Elle dikim yavaştır ve makineyle yapılan dikimden daha çok işçilik ister. Buna rağmen sürdürüyoruz: dişin toprağa hangi derinlikte ve hangi yönde girdiği, bitkinin sonraki aylardaki gelişimini belirliyor. Aynı gerekçeyle toprağın beslenmesini hayvansal gübreyle sağlıyoruz.",
            En: "Planting by hand is slow and takes more labour than machine planting. We keep to it nonetheless: the depth and the direction at which the clove enters the soil determine how the plant develops in the months that follow. For the same reason we feed the soil with animal manure.",
            Ar: "الزراعة اليدوية بطيئة وتتطلَّب عمالة أكثر من الزراعة الآلية. ومع ذلك نواصلها: فعمق دخول الفص إلى التربة واتجاهه يحدِّدان نمو النبتة في الأشهر التالية. وللسبب نفسه نُغذِّي التربة بالسماد العضوي الحيواني.",
            De: "Die Pflanzung von Hand ist langsam und erfordert mehr Arbeitskraft als die maschinelle Pflanzung. Wir halten dennoch daran fest: In welcher Tiefe und in welcher Ausrichtung die Zehe in den Boden gelangt, bestimmt die Entwicklung der Pflanze in den folgenden Monaten. Aus demselben Grund nähren wir den Boden mit Stallmist."),

        new("about.method.body2", TranslationModule.Marketing,
            "Doğal kurutma tercihinin gerekçesi. Süre ve raf ömrü DEĞERİ bu sayfada verilmez.",
            Tr: "Hasattan sonra ürünü hızlandırılmış yöntemlerle kurutmuyoruz. Doğal kurutma daha uzun sürer, depoda daha çok yer kaplar; ancak kabuğun bütünlüğünü koruyan ve ürünün uzun yol dayanımını belirleyen aşama tam olarak burasıdır.",
            En: "After the harvest we do not dry the crop by accelerated methods. Natural drying takes longer and takes up more space in the store; yet this is precisely the stage that preserves the integrity of the skin and determines how well the product withstands a long journey.",
            Ar: "بعد الحصاد لا نُجفِّف المحصول بأساليب مُسرَّعة. فالتجفيف الطبيعي يستغرق وقتًا أطول ويشغل حيزًا أكبر في المستودع؛ غير أن هذه هي بالضبط المرحلة التي تحفظ سلامة القشرة وتحدِّد تحمُّل المنتج للنقل الطويل.",
            De: "Nach der Ernte trocknen wir die Ware nicht mit beschleunigten Verfahren. Die natürliche Trocknung dauert länger und beansprucht mehr Platz im Lager; doch genau diese Stufe erhält die Unversehrtheit der Schale und bestimmt, wie gut die Ware lange Transportwege übersteht."),

        new("about.method.note", TranslationModule.Marketing,
            "Taşköprü Farkı sayfasına yönlendirme. Sayfa adı arayüz sözlüğündeki menü etiketiyle AYNI olmalı (chrome().nav.difference): EN 'The Taşköprü Difference', AR «ما يميّز طاشكوپرو».",
            Tr: "Taşköprü sarımsağı coğrafi işaret tescillidir: bu adı yalnızca tanımlı coğrafyada, tanımlı yöntemlerle üretilen ürün taşıyabilir. Tescilin ne olduğu ve kaydın ayrıntıları Taşköprü Farkı sayfasında duruyor.",
            En: "Taşköprü garlic is registered as a geographical indication: only a product grown in the defined area by the defined methods may carry this name. What the registration is, and the details of the record, are set out on The Taşköprü Difference page.",
            Ar: "ثوم طاشكوپرو مسجَّل كمؤشر جغرافي: لا يجوز أن يحمل هذا الاسم إلا منتج يُنتَج في المنطقة المحدَّدة وبالطرق المحدَّدة. أما ماهية التسجيل وتفاصيل القيد فمعروضة في صفحة «ما يميّز طاشكوپرو».",
            De: "Taşköprü-Knoblauch ist als geografische Angabe eingetragen: Diesen Namen darf nur ein Erzeugnis tragen, das im festgelegten Gebiet nach den festgelegten Verfahren erzeugt wird. Was die Registrierung bedeutet und welche Einzelheiten der Eintrag enthält, steht auf der Seite „Der Taşköprü-Unterschied“."),

        new("about.team.eyebrow", TranslationModule.Marketing,
            "'Ekip' bölümünün versal üst etiketi.",
            Tr: "Ekip", En: "Our People", Ar: "فريقنا",
            De: "Unser Team"),

        new("about.team.heading", TranslationModule.Marketing,
            "Ekip bölümü başlığı. SAYI VERİLMEZ (çalışan sayısı doğrulanabilir bir veridir ve bu sayfada yazılmaz); kartların kendisi kaç kişi olduğunu zaten gösteriyor.",
            Tr: "İşin arkasındaki insanlar.",
            En: "The people behind the work.",
            Ar: "الأشخاص الذين يقفون خلف هذا العمل.",
            De: "Die Menschen hinter der Arbeit."),

        new("about.cta.heading", TranslationModule.Marketing,
            "Kapanış çağrısı başlığı — soru cümlesi, siz kipi (nazik/kurumsal).",
            Tr: "Ürettiğimizi görmek ister misiniz?",
            En: "Would you like to see what we produce?",
            Ar: "هل ترغب في الاطّلاع على ما ننتجه؟",
            De: "Möchten Sie sehen, was wir erzeugen?"),

        new("about.cta.body", TranslationModule.Marketing,
            "Kapanış çağrısı gövdesi. Ambalaj/boy/ağırlık DEĞERLERİ katalogdan gelir, burada sayı yoktur. Sayfa adı chrome().nav.difference ile aynı yazılır.",
            Tr: "Ambalaj formatları, boy sınıfları ve net ağırlık aralıkları ürün kataloğunda; tescil kaydının tamamı Taşköprü Farkı sayfasında.",
            En: "Packaging formats, size grades and net weight ranges are in the product catalogue; the full registration record is on The Taşköprü Difference page.",
            Ar: "صيغ التعبئة وفئات الحجم ونطاقات الوزن الصافي موجودة في كتالوج المنتجات؛ أما قيد التسجيل كاملًا ففي صفحة «ما يميّز طاشكوپرو».",
            De: "Verpackungsformate, Größenklassen und Nettogewichtsbereiche finden Sie im Produktkatalog; der vollständige Registrierungseintrag steht auf der Seite „Der Taşköprü-Unterschied“."),

        /* ═════════════════ /taskopru — Taşköprü Farkı ═════════════════ */

        new("taskopru.meta.title", TranslationModule.Marketing,
            "Tarayıcı sekmesi ve arama sonucu başlığı. Sayfa adı chrome().nav.difference ile AYNI; marka adı çevrilmez.",
            Tr: "Taşköprü Farkı · US Garlic Land",
            En: "The Taşköprü Difference · US Garlic Land",
            Ar: "ما يميّز طاشكوپرو · US Garlic Land",
            De: "Der Taşköprü-Unterschied · US Garlic Land"),

        new("taskopru.meta.description", TranslationModule.Marketing,
            "Arama sonucu açıklaması. 'Tek elden üretim' = zincirin tamamının bize ait olması.",
            Tr: "Taşköprü sarımsağının coğrafi işaret tescili ve farkın kaynağı: toprak, elle dikim, doğal kurutma, tek elden üretim.",
            En: "The geographical indication registration of Taşköprü garlic and the source of the difference: soil, hand planting, natural drying, production under one roof.",
            Ar: "تسجيل المؤشر الجغرافي لثوم طاشكوپرو ومصدر الفارق: التربة، والزراعة اليدوية، والتجفيف الطبيعي، والإنتاج من جهة واحدة.",
            De: "Registrierung als geografische Angabe für Taşköprü-Knoblauch und der Ursprung des Unterschieds: Boden, Handpflanzung, natürliche Trocknung, Produktion aus einer Hand."),

        new("taskopru.intro.headline", TranslationModule.Marketing,
            "Sayfa açılış başlığı (h1).",
            Tr: "Adını toprağından alan sarımsak.",
            En: "Garlic that takes its name from its soil.",
            Ar: "ثوم يستمدُّ اسمه من تربته.",
            De: "Knoblauch, der seinen Namen seinem Boden verdankt."),

        new("taskopru.intro.body", TranslationModule.Marketing,
            "Giriş paragrafı. 'Tanımlı coğrafya / tanımlı yöntem' tescil metninin diliyle uyumlu kalmalı.",
            Tr: "Taşköprü sarımsağı, adı tescille korunan bir üründür: bu adı yalnızca tanımlı coğrafyada, tanımlı yöntemlerle üretilen ürün taşıyabilir. Farkın nereden geldiğini ve tescilin ne anlama geldiğini bu sayfada anlatıyoruz.",
            En: "Taşköprü garlic is a product whose name is protected by registration: only a product grown in the defined area by the defined methods may carry this name. On this page we explain where the difference comes from and what the registration means.",
            Ar: "ثوم طاشكوپرو منتج اسمه محميّ بالتسجيل: لا يجوز أن يحمل هذا الاسم إلا منتج يُنتَج في المنطقة المحدَّدة وبالطرق المحدَّدة. في هذه الصفحة نوضّح مصدر الفارق ومعنى التسجيل.",
            De: "Der Name von Taşköprü-Knoblauch ist durch eine Registrierung geschützt: Diesen Namen darf nur ein Erzeugnis tragen, das im festgelegten Gebiet und nach den festgelegten Verfahren erzeugt wird. Auf dieser Seite erläutern wir, woher der Unterschied kommt und was die Registrierung bedeutet."),

        new("taskopru.registration.eyebrow", TranslationModule.Marketing,
            "Tescil bölümünün versal üst etiketi.",
            Tr: "Coğrafi İşaret", En: "Geographical Indication", Ar: "مؤشر جغرافي",
            De: "Geografische Angabe"),

        new("taskopru.registration.heading", TranslationModule.Marketing,
            "Tescil bölümü başlığı.",
            Tr: "Tescil, adı yere bağlar.",
            En: "Registration ties the name to the place.",
            Ar: "التسجيل يربط الاسم بالمكان.",
            De: "Die Registrierung bindet den Namen an den Ort."),

        new("taskopru.registration.body1", TranslationModule.Marketing,
            "Sözlük: coğrafi işaret → geographical indication / مؤشر جغرافي; menşe adı → designation of origin / تسمية المنشأ. 'Marka değildir' ayrımı hukuki, korunmalı.",
            Tr: "Coğrafi işaret bir marka değildir; bir ürünün adını ait olduğu yere ve o yerde uygulanan üretim yöntemine bağlar. Menşe adı tescili, tanımlı sınırların dışında yetişen ya da tanımlı yöntemin dışında üretilen bir ürünün o adı taşımasına izin vermez.",
            En: "A geographical indication is not a trademark; it ties a product's name to the place it belongs to and to the production method applied there. A designation of origin does not allow a product grown outside the defined boundaries, or produced outside the defined method, to carry that name.",
            Ar: "المؤشر الجغرافي ليس علامة تجارية؛ بل يربط اسم المنتج بالمكان الذي ينتمي إليه وبطريقة الإنتاج المتَّبعة فيه. ولا تسمح تسمية المنشأ لمنتج ينمو خارج الحدود المحدَّدة أو يُنتَج خارج الطريقة المحدَّدة بأن يحمل ذلك الاسم.",
            De: "Eine geografische Angabe ist keine Marke; sie bindet den Namen eines Erzeugnisses an den Ort, zu dem es gehört, und an das dort angewandte Herstellungsverfahren. Die Registrierung als Ursprungsbezeichnung lässt nicht zu, dass ein Erzeugnis, das außerhalb der festgelegten Grenzen wächst oder nicht nach dem festgelegten Verfahren erzeugt wird, diesen Namen trägt."),

        new("taskopru.registration.body2", TranslationModule.Marketing,
            "Kurum adı (Türk Patent ve Marka Kurumu) çevrilmez, resmî karşılığı kullanılır. 'Yandaki' kartın konumunu anlatır; RTL'de kart karşı tarafa geçer, bu yüzden yön belirten kelime nötr çevrilir.",
            Tr: "Taşköprü sarımsağının kaydı Türk Patent ve Marka Kurumu nezdinde tutulur. Yandaki kayıt bilgileri bu tescilden gelir; hiçbir alanı elle yazmıyoruz.",
            En: "The record for Taşköprü garlic is held by the Turkish Patent and Trademark Office. The registration details shown alongside come from that record; we type no field by hand.",
            Ar: "يُحفظ قيد ثوم طاشكوپرو لدى الهيئة التركية للبراءات والعلامات التجارية. وبيانات القيد المعروضة إلى جانب هذا النص مأخوذة من ذلك التسجيل؛ ولا نكتب أي حقل منها يدويًا.",
            De: "Der Eintrag für Taşköprü-Knoblauch wird beim Türkischen Patent- und Markenamt geführt. Die hier angezeigten Angaben stammen aus dieser Registrierung; kein Feld tragen wir von Hand ein."),

        new("taskopru.registration.cardTitle", TranslationModule.Marketing,
            "Tescil kartının üst etiketi. Kartın İÇİNDEKİ değerler API'den gelir, burada değildir.",
            Tr: "Tescil Kaydı", En: "Registration Record", Ar: "قيد التسجيل",
            De: "Registrierungseintrag"),

        new("taskopru.registration.label.type", TranslationModule.ProductCatalog,
            "Tescil kartı alan etiketi. DEĞER API'den gelir (menşe adı / mahreç işareti gibi).",
            Tr: "Tür", En: "Type", Ar: "النوع",
            De: "Art"),

        new("taskopru.registration.label.productGroup", TranslationModule.ProductCatalog,
            "Tescil kartı alan etiketi. Değer API'den gelir.",
            Tr: "Ürün Grubu", En: "Product Group", Ar: "مجموعة المنتج",
            De: "Produktgruppe"),

        new("taskopru.registration.label.fileNumber", TranslationModule.ProductCatalog,
            "Tescil kartı alan etiketi — başvuru dosya numarası. Kısaltma dar sütuna sığmalı.",
            Tr: "Dosya No", En: "File No.", Ar: "رقم الملف",
            De: "Aktenzeichen"),

        new("taskopru.registration.label.applicationDate", TranslationModule.ProductCatalog,
            "Tescil kartı alan etiketi. Tarih DEĞERİ API'den gelir ve yerel biçimde basılır.",
            Tr: "Başvuru Tarihi", En: "Application Date", Ar: "تاريخ الطلب",
            De: "Anmeldedatum"),

        new("taskopru.registration.label.registrationNumber", TranslationModule.ProductCatalog,
            "Tescil kartı alan etiketi. Kısaltma dar sütuna sığmalı.",
            Tr: "Tescil No", En: "Registration No.", Ar: "رقم التسجيل",
            De: "Registriernummer"),

        new("taskopru.registration.label.registrationDate", TranslationModule.ProductCatalog,
            "Tescil kartı alan etiketi.",
            Tr: "Tescil Tarihi", En: "Registration Date", Ar: "تاريخ التسجيل",
            De: "Registrierungsdatum"),

        new("taskopru.registration.label.province", TranslationModule.ProductCatalog,
            "Tescil kartı alan etiketi — Türkiye idari birimi 'il'. Değer API'den gelir (yer adı çevrilmez).",
            Tr: "İl", En: "Province", Ar: "المحافظة",
            De: "Provinz"),

        new("taskopru.registration.label.applicant", TranslationModule.ProductCatalog,
            "Tescil kartı alan etiketi — tescil başvurusunu yapan kurum. Değer API'den gelir.",
            Tr: "Başvuru Sahibi", En: "Applicant", Ar: "مقدّم الطلب",
            De: "Antragsteller"),

        new("taskopru.registration.unavailable", TranslationModule.Marketing,
            "Tescil kaydı API'den okunamadığında çıkan DÜRÜST satır. Örnek numara göstermemenin karşılığıdır; yumuşatılmaz, silinmez.",
            Tr: "Tescil kaydı şu anda görüntülenemiyor. Coğrafi işaret belgesinin tamamı talep üzerine paylaşılır.",
            En: "The registration record cannot be displayed right now. The full geographical indication certificate is shared on request.",
            Ar: "لا يمكن عرض قيد التسجيل في الوقت الحالي. وتُشارَك شهادة المؤشر الجغرافي كاملةً عند الطلب.",
            De: "Der Registrierungseintrag kann derzeit nicht angezeigt werden. Die vollständige Urkunde zur geografischen Angabe wird auf Anfrage bereitgestellt."),

        new("taskopru.difference.eyebrow", TranslationModule.Marketing,
            "'Farkın Kaynağı' bölümünün versal üst etiketi.",
            Tr: "Farkın Kaynağı", En: "Source of the Difference", Ar: "مصدر الفارق",
            De: "Ursprung des Unterschieds"),

        new("taskopru.difference.heading", TranslationModule.Marketing,
            "Bölüm başlığı — tescilin sebep değil sonuç olduğu tezini kurar.",
            Tr: "Fark, tescilden önce tarlada oluşur.",
            En: "The difference is formed in the field, before the registration.",
            Ar: "يتكوَّن الفارق في الحقل، قبل التسجيل.",
            De: "Der Unterschied entsteht auf dem Feld, vor der Registrierung."),

        new("taskopru.difference.body", TranslationModule.Marketing,
            "'Dört alışkanlık' sayısı altındaki kart sayısına bağlıdır (4 kart). Kart eklenirse bu sayı da güncellenmelidir.",
            Tr: "Tescil bir sonuçtur, sebep değil. Ürünü ayıran şey, tescil belgesinin arkasında duran ve her sezon aynı biçimde tekrarlanan dört alışkanlık.",
            En: "Registration is a result, not a cause. What sets the product apart are the four habits that stand behind the certificate and are repeated in the same way every season.",
            Ar: "التسجيل نتيجة لا سبب. وما يميّز المنتج هو أربع عادات تقف خلف شهادة التسجيل وتتكرَّر بالطريقة نفسها في كل موسم.",
            De: "Die Registrierung ist ein Ergebnis, keine Ursache. Was dieses Erzeugnis von anderen unterscheidet, sind vier Gewohnheiten, die hinter der Registrierungsurkunde stehen und in jeder Saison auf dieselbe Weise wiederholt werden."),

        new("taskopru.difference.1.title", TranslationModule.Marketing,
            "Farkın kaynağı kartlarından 1.'sinin başlığı.",
            Tr: "Toprak ve iklim", En: "Soil and climate", Ar: "التربة والمناخ",
            De: "Boden und Klima"),

        new("taskopru.difference.1.body", TranslationModule.Marketing,
            "Yer adı çevrilmez. İklim VERİSİ (sıcaklık, yağış) iddia edilmez.",
            Tr: "Sarımsağın burada aldığı karakterin kaynağı Taşköprü'nün toprağı ve iklimi. Tescil de tam olarak bu coğrafyayı tanımlıyor.",
            En: "The character the garlic takes on here comes from the soil and climate of Taşköprü. The registration defines precisely this area.",
            Ar: "مصدر الطابع الذي يكتسبه الثوم هنا هو تربة طاشكوپرو ومناخها. والتسجيل يحدِّد هذه المنطقة بالذات.",
            De: "Der Charakter, den der Knoblauch hier annimmt, stammt aus dem Boden und dem Klima von Taşköprü. Die Registrierung definiert genau dieses Gebiet."),

        new("taskopru.difference.2.title", TranslationModule.Marketing,
            "Farkın kaynağı kartlarından 2.'sinin başlığı.",
            Tr: "Elle dikim", En: "Hand planting", Ar: "الزراعة اليدوية",
            De: "Handpflanzung"),

        new("taskopru.difference.2.body", TranslationModule.Marketing,
            "Sözlük: 'diş' → clove / فص ('tooth' DEĞİL). Derinlik ölçüsü verilmez.",
            Tr: "Dişler tek tek, elle dikilir. Toprağa giriş derinliği ve yönü bitkinin sonraki aylardaki gelişimini belirlediği için bu aşama makineye bırakılmaz.",
            En: "The cloves are planted one by one, by hand. Because the depth and direction at which they enter the soil determine how the plant develops in the months that follow, this stage is not left to a machine.",
            Ar: "تُزرع الفصوص واحدًا واحدًا باليد. ولأن عمق دخولها إلى التربة واتجاهه يحدِّدان نمو النبتة في الأشهر التالية، لا تُترك هذه المرحلة للآلة.",
            De: "Die Zehen werden einzeln von Hand gepflanzt. Da die Tiefe und die Richtung, mit denen die Zehen in den Boden gelangen, die Entwicklung der Pflanze in den folgenden Monaten bestimmen, wird dieser Schritt keiner Maschine überlassen."),

        new("taskopru.difference.3.title", TranslationModule.Marketing,
            "Farkın kaynağı kartlarından 3.'sünün başlığı. Organik SERTİFİKA iddiası değildir, gübre türüdür.",
            Tr: "Hayvansal gübre", En: "Animal manure", Ar: "السماد العضوي الحيواني",
            De: "Tierischer Dünger"),

        new("taskopru.difference.3.body", TranslationModule.Marketing,
            "Nadas/dinlendirme sırası doğrulanmış üretim bilgisidir; dönüş süresi (yıl) iddia edilmez.",
            Tr: "Toprağın beslenmesi hayvansal gübreyle sağlanır. Üç kuşaktır aynı yöntem uygulanıyor; değişen tek şey tarlaların dinlenme sırası.",
            En: "The soil is fed with animal manure. The same method has been applied for three generations; the only thing that changes is the order in which the fields rest.",
            Ar: "تُغذَّى التربة بالسماد العضوي الحيواني. وتُطبَّق الطريقة نفسها منذ ثلاثة أجيال؛ والشيء الوحيد المتغيِّر هو ترتيب إراحة الحقول.",
            De: "Der Boden wird mit tierischem Dünger versorgt. Seit drei Generationen wird dieselbe Methode angewandt; das Einzige, was sich ändert, ist die Reihenfolge, in der die Felder ruhen."),

        new("taskopru.difference.4.title", TranslationModule.Marketing,
            "Farkın kaynağı kartlarından 4.'sünün başlığı.",
            Tr: "Doğal kurutma", En: "Natural drying", Ar: "التجفيف الطبيعي",
            De: "Natürliche Trocknung"),

        new("taskopru.difference.4.body", TranslationModule.Marketing,
            "Raf ömrü SÜRESİ bu sayfada verilmez (anasayfada verilir); burada yalnızca dayanım gerekçesi anlatılır.",
            Tr: "Hasat sonrası kurutma hızlandırılmadan, doğal yolla yapılır. Kabuğun bütünlüğünü ve ürünün uzun yol dayanımını belirleyen aşama budur.",
            En: "Drying after the harvest is done naturally, without acceleration. This is the stage that determines the integrity of the skin and how well the product withstands a long journey.",
            Ar: "يجري التجفيف بعد الحصاد بطريقة طبيعية دون تسريع. وهذه هي المرحلة التي تحدِّد سلامة القشرة وتحمُّل المنتج للنقل الطويل.",
            De: "Die Trocknung nach der Ernte erfolgt auf natürlichem Weg, ohne Beschleunigung. Dieser Schritt bestimmt die Unversehrtheit der Schale und die Widerstandsfähigkeit des Erzeugnisses auf langen Transportwegen."),

        new("taskopru.meaning.eyebrow", TranslationModule.Marketing,
            "'Alıcı İçin' bölümünün versal üst etiketi — buradaki alıcı B2B ithalatçıdır.",
            Tr: "Alıcı İçin", En: "For the Buyer", Ar: "للمشتري",
            De: "Für den Käufer"),

        new("taskopru.meaning.heading", TranslationModule.Marketing,
            "Bölüm başlığı — çift soru, tescilin sınırını da söylediği için ikinci yarısı düşürülmemeli.",
            Tr: "Tescil ne getirir, ne getirmez?",
            En: "What does registration bring, and what does it not?",
            Ar: "ماذا يمنح التسجيل وماذا لا يمنح؟",
            De: "Was bringt die Registrierung, und was nicht?"),

        new("taskopru.meaning.body1", TranslationModule.Marketing,
            "Tescilin alıcıya sağladığı doğrulanabilirlik. 'Üçüncü bir kaynak' = bizim dışımızdaki resmî kayıt; 'bağımsız' diye genelleştirilmez.",
            Tr: "Tescil, ürünün adının ve üretim yönteminin kayıtlı olduğunu gösterir: alıcı, ambalajın üzerindeki adın hangi coğrafyaya ve hangi tanıma karşılık geldiğini üçüncü bir kaynaktan doğrulayabilir. Bu, isim üzerinden yapılan taklidi zorlaştırır.",
            En: "Registration shows that the product's name and production method are on record: a buyer can verify from a third-party source which area and which definition the name on the packaging corresponds to. This makes imitation through the name harder.",
            Ar: "يُظهر التسجيل أن اسم المنتج وطريقة إنتاجه مُقيَّدان في السجل: إذ يستطيع المشتري أن يتحقَّق من مصدر ثالث من المنطقة والتعريف اللذين يقابلهما الاسم المدوَّن على العبوة. وهذا يجعل التقليد عبر الاسم أصعب.",
            De: "Die Registrierung zeigt, dass Name und Herstellungsverfahren des Erzeugnisses erfasst sind: Käufer können anhand einer dritten Quelle überprüfen, welchem Gebiet und welcher Definition der Name auf der Verpackung entspricht. Das erschwert die Nachahmung über den Namen."),

        new("taskopru.meaning.body2", TranslationModule.Marketing,
            "Tescilin SINIRI — dürüstlük satırı, yumuşatılmaz. Sözlük: baş → bulb / رأس, diş → clove / فص. 'Parti' sevkiyat partisidir (lot/batch).",
            Tr: "Tescil bir kalite derecesi ya da laboratuvar sonucu değildir; her partinin ölçüsünü de vermez. Baş çapı, diş sayısı ve net ağırlık gibi değerler ürüne göre değişir ve her ürünün kendi spesifikasyon tablosunda, doğrudan kayıttan yayınlanır.",
            En: "Registration is not a quality grade or a laboratory result; nor does it give the measurements of each lot. Values such as bulb diameter, clove count and net weight vary by product and are published in each product's own specification table, directly from the record.",
            Ar: "التسجيل ليس درجة جودة ولا نتيجة مختبرية؛ كما أنه لا يعطي قياسات كل إرسالية. فقيم مثل قطر الرأس وعدد الفصوص والوزن الصافي تختلف بحسب المنتج، وتُنشر في جدول المواصفات الخاص بكل منتج مباشرةً من السجل.",
            De: "Die Registrierung ist keine Qualitätsstufe und kein Laborergebnis; sie nennt auch nicht die Messwerte jeder Charge. Werte wie Knollendurchmesser, Anzahl der Zehen und Nettogewicht sind je nach Erzeugnis unterschiedlich und werden in der eigenen Spezifikationstabelle jedes Erzeugnisses direkt aus dem Eintrag veröffentlicht."),

        new("taskopru.cta.heading", TranslationModule.Marketing,
            "Kapanış çağrısı başlığı — 'format' ambalaj biçimidir (file, koli, palet).",
            Tr: "Hangi formatta ihtiyacınız var?",
            En: "Which format do you need?",
            Ar: "ما الصيغة التي تحتاجها؟",
            De: "Welches Format benötigen Sie?"),

        new("taskopru.cta.body", TranslationModule.Marketing,
            "Kapanış çağrısı gövdesi. 'Hedef limanı' teslim limanıdır (destination port / ميناء الوصول). Referans numarası teklif formunun ürettiği numaradır; burada örneği YAZILMAZ.",
            Tr: "Ambalaj formatları, boy sınıfları ve ürüne özel spesifikasyonlar katalogda. Miktar ve hedef limanı yazarsanız teklif ekibimize referans numarasıyla iletilir.",
            En: "Packaging formats, size grades and product-specific specifications are in the catalogue. If you enter the quantity and the destination port, your request reaches our quote team with a reference number.",
            Ar: "صيغ التعبئة وفئات الحجم والمواصفات الخاصة بكل منتج موجودة في الكتالوج. وإذا كتبت الكمية وميناء الوصول، يصل طلبك إلى فريق عروض الأسعار لدينا برقم مرجعي.",
            De: "Verpackungsformate, Größenklassen und produktspezifische Spezifikationen stehen im Katalog. Wenn Sie Menge und Bestimmungshafen angeben, wird Ihre Anfrage mit einer Referenznummer an unser Angebotsteam weitergeleitet."),
    ];
}
