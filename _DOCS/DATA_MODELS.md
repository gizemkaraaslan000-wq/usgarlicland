# DATA_MODELS.md — Veritabanı Mimarisi

**Proje:** US GARLIC LAND — B2B İhracat Portalı
**Stack:** .NET Core Web API · Entity Framework Core (Code First) · MS SQL Server
**Kaynak:** `_stitch_referanslari/` altındaki 11 ekranın form alanları, veri tabloları ve akışları
**Durum:** v1.1 — onaylandı, `InitialCreate` migration'ı uygulandı, seed tamamlandı

---

## 0. ÖNEMLİ UYARI — Stitch Mock Verisi vs. Gerçek Müşteri Verisi

Stitch çıktılarındaki **birçok değer uydurma mock veridir.** Şema bu alanları desteklemeli, ancak **seed/başlangıç verisi olarak asla kullanılmamalıdır.** Analizde tespit ettiğim çelişkiler:

| Alan | Stitch çıktısı | Müşteri PDF'indeki gerçek | Karar |
|---|---|---|---|
| E-posta | `export@usgarlicland.com` | `usgarlicland@gmail.com` | Müşteriye sorulacak |
| Telefon | `+90 366 417 28 00` | `+90 543 390 10 93` / `+90 545 768 84 62` | PDF esas |
| Ünvan | `... İHRACAT A.Ş.` | Bilinmiyor | Müşteriden alınacak |
| VKN / MERSİS / Sicil | `8920417532` vb. | Bilinmiyor | Uydurma — boş bırakılacak |
| Admin kullanıcı | `Ahmet Yılmaz` (3 ekranda) | Uğur Sönmez / Sefa Özel | PDF esas |
| Koli ölçüsü | `600×400×200 mm`, 48 koli/palet | **Müşteride yok** | Boş — panelden girilecek |
| GTİP | `0703.20.00.00.11` | Müşteride yok | Doğrulanacak |
| Sertifikalar | GlobalG.A.P. GGN, ISO 22000, Codex STAN 308R | **Hiçbiri yok** | Uydurma — doğrulanmadan yayınlanmayacak |
| Kalibre | `55–65 mm Ekstra Kalibre` | Sadece `25–70 mm` genel çap | Kalibre sınıfları müşteriden alınacak |
| Allicin | `min 3.8 mg/g` | Yok | Uydurma |
| Selenyum | `3.535–9.330 mg/kg` | PDF'de aynı | **Birim şüpheli — µg/kg olması muhtemel, laboratuvar teyidi şart** |

**Mimari sonuç:** Şemada `IsVerified` (bool) ve `SourceNote` (string) alanları taşıyan bir yapı kurulmalı; doğrulanmamış teknik iddialar public API'den yayınlanmamalı. Aşağıda `ProductClaim` entity'si bu amaçla tasarlanmıştır.

---

## 1. MİMARİ KARAR: Lojistik Verisi Nerede Duracak?

Görev tanımındaki kritik soru. Cevabım: **üçe bölünmeli.**

### Karar 1 — Fiziksel yükleme verisi: ayrı tablo (`ProductLogistics`, 1:1)

`Ürün ve Spesifikasyon Yönetimi` ekranında Lojistik bölümü **kendi tamamlanma yüzdesine (%30), kendi "Eksik Alanlar Var" rozetine ve kendi zorunluluk kümesine** sahip ayrı bir modül olarak kurgulanmış. Ayrıca:

- **Farklı sahiplik:** Medya ekranında Sefa Özel'in rolü "Kalite Kontrol & **Lojistik**", Uğur Sönmez'in rolü "İhracat Operasyonları". Lojistik verisini farklı kişi giriyor.
- **Farklı yaşam döngüsü:** Ürün adı/görseli yayında (%100) iken lojistik boş olabiliyor. Panel bu ürünü "Yayında" gösterip lojistiği ayrıca "Eksik" işaretliyor.
- **Sorgu ayrışması:** Public katalog listesi sadece ad/ağırlık/görsel okuyor. Koli ölçüsü/palet matrisi yalnızca ürün detay + RFQ akışında gerekiyor. Ayrı tablo, katalog sorgularını 9 nullable kolondan kurtarır.
- **Denetlenebilirlik:** Lojistik değişikliği gümrük/navlun etkisi taşır; ayrı tabloda versiyonlamak ve audit'lemek çok daha temiz.

`Product` içine gömülseydi 9 zorunlu-ama-boş kolon `Product` tablosunu kirletir ve "ürün yayında ama lojistik eksik" durumu tek satırda ifade edilemezdi.

### Karar 2 — GTİP / HS kodu: ayrı 1:N tablo (`ProductHsCode`)

Bu, tek başına en önemli tespit. Stitch iki farklı yerde **iki farklı kod** gösteriyor:
- Admin ürün ekranı: `0703.20.00.00.11` (12 haneli T.C. GTİP)
- Public ürün detayı: `0703.20.00` (uluslararası HS-8)

Ayrıca ürün ekranında **"Hedef Pazarlar: Almanya (EU) · BAE (GCC) · Birleşik Krallık"** var. GTİP/HS kodu ve gümrük tarifesi **varış ülkesine göre gerçekten değişir.** Tek kolon bu gerçeği taşıyamaz.

### Karar 3 — Teslim şekilleri (Incoterms): N:N (`ProductIncoterm`)

RFQ formunda 6 seçenek (CIF, FOB Mersin, FOB İstanbul/Ambarlı, EXW Taşköprü, CFR, DAP), ürün detayında "Incoterms available upon tender" listesi var. Ürün başına birden çok, Incoterm başına birden çok ürün → N:N.

---

## 2. ENTITY HARİTASI

```
Katalog                RFQ / CRM              İçerik & i18n          Sistem
────────               ─────────              ─────────────          ──────
Category               QuoteRequest           Page                   User
Product ──1:1── ProductLogistics              PageSection            Role
   │                   QuoteRequestItem       ProcessStep            CompanySettings
   ├──1:N── ProductHsCode                     TeamMember             SystemSettings
   ├──N:N── ProductIncoterm                   GeographicalIndication NotificationSetting
   ├──N:N── ProductMedia ──── MediaAsset      TranslationKey         AuditLog
   ├──1:N── ProductDocument                   TranslationValue       ContactMessage
   ├──1:N── ProductClaim                      Language
   └──N:1── VarietalSpecification                                    Country
                  │                                                  Port
            VarietalOverride                                         Incoterm
                                                                     CompanyCertificate
```

> **Not (v1.1):** `CompanyCertificate`, müşteriden gelen firma sertifikaları (GlobalG.A.P.,
> ISO 22000, İTU) üzerine eklendi. `ProductDocument` ürün bazlıdır (parti analizi, spesifikasyon
> föyü); sertifikalar ise tüm işletmeyi kapsar ve tek kayıttan her üründe gösterilir.

---

## 3. KATALOG MODÜLÜ

### 3.1 `VarietalSpecification` — Paylaşılan Çeşit Özellikleri

Admin ekranındaki en kritik tasarım kararı: bu değerler **tüm SKU'larda ortaktır**, ürün başına tekrar girilmez. Ayrı tabloda tutulur, `Product` bunu referanslar.

| Alan | Tip | Not |
|---|---|---|
| Id | int, PK | |
| Name | nvarchar(150) | "Taşköprü Coğrafi İşaretli (Allium sativum)" |
| BotanicalName | nvarchar(150) | `Allium sativum L. cv. Taşköprü` |
| BulbDiameterMinMm / MaxMm | int / int | 25 / 70 |
| BulbWeightMinG / MaxG | int / int | 15 / 65 |
| ClovesPerBulbMin / Max | int / int | 10 / 17 |
| ProtectiveScalesMin / Max | int / int | 5 / 10 |
| AvgCloveWeightMinG / MaxG | decimal(5,2) | 2 / 3 |
| ShelfLifeMinMonths / MaxMonths | int / int | 8 / 10 |
| BulbScaleColor | nvarchar(50) | "Beyaz" |
| CloveScaleColor | nvarchar(50) | "Pembe" |
| FleshColor | nvarchar(50) | "Krem-sarı" |
| AnthocyaninLevel | nvarchar(50) | "Az" |
| AromaProfile | nvarchar(200) | "Keskin, kendine özgü acılık" |
| DryMatterLevel | nvarchar(50) | "Yüksek" |
| TransportResistance | nvarchar(50) | "Yüksek" |
| GeographicalIndicationId | int, FK? | → `GeographicalIndication` |

> **Not:** Aralık (range) alanları `Min`/`Max` çift kolon olarak modellenmiştir. UI'daki tüm sayısal alanlar aralıktır (400–500 g, 25–70 mm, 10–17 diş). Tek `nvarchar` olarak saklamak filtreleme ve karşılaştırmayı imkânsız kılardı.

### 3.2 `VarietalOverride` — Ürün Bazlı İstisna

Bir SKU paylaşılan değerden saparsa. UI'da "Bu üründe geçersiz kıl" + zorunlu gerekçe alanı olarak tasarlandı.

| Alan | Tip | Not |
|---|---|---|
| Id | int, PK | |
| ProductId | int, FK | |
| FieldName | nvarchar(100) | Hangi özellik geçersiz kılındı |
| OverrideMinValue / MaxValue | decimal(10,2)? | |
| OverrideTextValue | nvarchar(200)? | Sayısal olmayan alanlar için |
| Reason | nvarchar(500) | **Zorunlu** — UI'da gerekçesiz override yok |
| CreatedByUserId, CreatedAt | int, datetime2 | |

### 3.3 `Category`

| Alan | Tip | Not |
|---|---|---|
| Id | int, PK | |
| Slug | nvarchar(80), unique | `taze-sarimsak`, `soyulmus`, `toz` |
| SortOrder | int | |
| IsActive | bit | |

Ad/açıklama `TranslationKey` üzerinden 4 dilde tutulur (bkz. §6).

### 3.4 `Product`

| Alan | Tip | Not |
|---|---|---|
| Id | int, PK | |
| Sku | nvarchar(50), unique | `GL-NET-500L` |
| Slug | nvarchar(150), unique | URL için, dil bağımsız |
| CategoryId | int, FK | |
| VarietalSpecificationId | int, FK | |
| PackagingFormat | nvarchar(30) | Enum: `WithStalk`, `Stemless`, `Peeled`, `Powder` |
| SizeGrade | nvarchar(20) | Enum: `Large`, `Medium`, `Small`, `NotApplicable` |
| BulbsPerPack | int? | 6 / 10 · toz ve soyulmuşta null |
| NetWeightMinG / MaxG | int? / int? | 400 / 500 |
| WeightTolerancePercent | decimal(4,1)? | UI'da "±15g Tolerans" |
| CaliberMinMm / MaxMm | int? / int? | ⚠ Stitch uydurması — müşteri teyidi şart |
| HarvestSeason | nvarchar(80)? | "2024 Temmuz Hasadı" |
| OriginText | nvarchar(150) | "Taşköprü / Kastamonu, Türkiye" |
| Status | nvarchar(20) | Enum: `Draft`, `Published`, `Archived` |
| CompletionPercent | int, computed | Dolu alan / toplam alan |
| PublishedVersion / DraftVersion | nvarchar(10) | UI: "v2.4 (Canlıda v2.3)" |
| CreatedAt / UpdatedAt / UpdatedByUserId | | |

**İlişkiler:** `Category` (N:1) · `VarietalSpecification` (N:1) · `ProductLogistics` (1:1) · `ProductHsCode` (1:N) · `ProductIncoterm` (N:N) · `ProductMedia` (N:N) · `ProductDocument` (1:N) · `VarietalOverride` (1:N) · `ProductClaim` (1:N) · `ProductTargetMarket` (N:N → `Country`)

### 3.5 `ProductLogistics` — 1:1

**Tüm alanlar nullable.** Müşteride bu verilerin hiçbiri yok; panel tam olarak bunları toplamak için var.

| Alan | Tip | Not |
|---|---|---|
| ProductId | int, PK + FK | 1:1 |
| CartonLengthCm / WidthCm / HeightCm | decimal(6,2)? | UI: "40×30×25 cm" |
| CartonMaterial | nvarchar(150)? | "5 katlı kraft oluklu" |
| UnitsPerCarton | int? | |
| CartonGrossWeightKg | decimal(7,2)? | |
| CartonsPerPallet | int? | |
| PalletType | nvarchar(40)? | Enum: `Euro1200x800`, `ISO1200x1000` |
| PalletsPer20ft / PalletsPer40ftHQ | int? | |
| MaxPayloadKg20ft / 40ftHQ | decimal(9,2)? | |
| MoqValue | decimal(10,2)? | |
| MoqUnit | nvarchar(20)? | Enum: `Kg`, `MetricTon`, `Carton`, `Fcl` |
| StorageTempMinC / MaxC | decimal(4,1)? | "-1,5°C ile 0°C" |
| StorageHumidityMinPct / MaxPct | int? | "%65-70" |
| RequiresReefer | bit | |
| LeadTimeMinDays / MaxDays | int? | |
| DefaultPortId | int?, FK | → `Port` |
| IsComplete | bit, computed | 9 zorunlu alanın hepsi dolu mu |

> **Türetilmiş değerler (DB'de saklanmaz):** Konteyner başına toplam ürün, toplam tonaj. Servis katmanında hesaplanır ve **`IsComplete = false` iken API'den asla dönülmez.** Onaylı tasarım kararı: dokuz alan boşken hiçbir ekran konteyner çevrimi göstermez.

### 3.6 `ProductHsCode` — 1:N

| Alan | Tip | Not |
|---|---|---|
| Id | int, PK | |
| ProductId | int, FK | |
| CountryId | int?, FK | null = varsayılan/uluslararası |
| RegionCode | nvarchar(10)? | `EU`, `GCC`, `UK` |
| Code | nvarchar(20) | `0703.20.00.00.11` |
| CodeSystem | nvarchar(20) | Enum: `GTIP12`, `HS6`, `HS8`, `CN8`, `TARIC10` |
| DutyRatePercent | decimal(5,2)? | |
| IsVerified | bit | |

Unique index: `(ProductId, CountryId, CodeSystem)`

### 3.7 `ProductClaim` — Doğrulanmamış Teknik İddialar

Selenyum, allicin, sertifika numarası gibi **laboratuvar/belge teyidi gerektiren** iddialar. §0'daki risk bu tabloyla yönetilir.

| Alan | Tip | Not |
|---|---|---|
| Id, ProductId | int | |
| ClaimType | nvarchar(50) | `Selenium`, `Allicin`, `Nutrition`, `Certification` |
| MinValue / MaxValue | decimal(12,3)? | 3535 / 9330 |
| Unit | nvarchar(20) | ⚠ `mg/kg` mi `µg/kg` mı — teyit şart |
| IsVerified | bit, default 0 | **false ise public API'den dönmez** |
| SourceDocumentId | int?, FK | → `ProductDocument` |
| VerifiedAt / VerifiedByUserId | | |

### 3.8 `ProductDocument` — 1:N (Sürümlü)

Sürüklebırak alanı ve "Zorunlu Belge Listesi" bu tabloya yazar.

| Alan | Tip | Not |
|---|---|---|
| Id, ProductId | int | |
| DocumentType | nvarchar(50) | Enum: `Phytosanitary`, `MrlAnalysis`, `GlobalGap`, `CertificateOfOrigin`, `Eur1`, `SpecSheet`, `LabAnalysis` |
| LanguageId | int?, FK | Dil başına ayrı dosya (UI: TR v2, EN v3, DE eksik) |
| MediaAssetId | int, FK | Fiziksel dosya `MediaAsset`'te |
| Version | int | v1, v2, v3 |
| IsCurrent | bit | Aynı (Product, Type, Language) için tek `true` |
| ValidFrom / ValidUntil | date? | Sertifika geçerlilik takibi |
| Status | nvarchar(20) | `Missing`, `Uploaded`, `Expired`, `Rejected` |

---

## 4. RFQ / CRM MODÜLÜ

### 4.1 `QuoteRequest`

Alanlar birebir RFQ formundan çıkarıldı (`companyName`, `contactPerson`, `corporateEmail`, `countryCode`, `phoneWhatsApp`, `dischargePort`, `taxWebsite`, `volumeNumber`, `volumeUnit`, `incoterms`, `shipmentWindow`, `detailedSpecs` + 3 checkbox).

| Alan | Tip | Not |
|---|---|---|
| Id | int, PK | |
| ReferenceNo | nvarchar(20), unique | `DE-2024-8841` — `{ÜlkeISO}-{Yıl}-{Sıra}` |
| CompanyLegalName | nvarchar(200) | |
| ContactPerson | nvarchar(150) | Ad + ünvan tek alan (UI böyle) |
| CorporateEmail | nvarchar(200) | |
| PhoneCountryCode / PhoneNumber | nvarchar(8) / nvarchar(30) | |
| CountryId | int, FK | |
| DischargePortText | nvarchar(200) | Serbest metin — liman listesi kapalı değil |
| DischargePortId | int?, FK | Eşleşirse `Port`'a bağlanır |
| VatOrRegistrationNo | nvarchar(80)? | Opsiyonel |
| VolumeAmount | decimal(12,2) | |
| VolumeUnit | nvarchar(20) | Enum: `MetricTon`, `Kg`, `Fcl20Reefer`, `Fcl40Reefer` |
| Frequency | nvarchar(20) | Enum: `Spot`, `Monthly`, `Quarterly`, `Annual` |
| IncotermId | int, FK | |
| ShipmentWindow | nvarchar(40) | Enum: `Immediate`, `Within15Days`, `Within30Days`, `NextHarvest` |
| SpecialRequirements | nvarchar(max)? | |
| RequestsCatalogue / RequestsSamples | bit | |
| ConsentGiven / ConsentAt | bit / datetime2 | **KVKK — zaman damgası zorunlu** |
| Status | nvarchar(30) | Aşağıya bkz. |
| EstimatedValueEur | decimal(14,2)? | Panel metriği "€148.400" bunun toplamı |
| AssignedUserId | int?, FK | |
| Source | nvarchar(30) | `WebForm`, `Manual`, `Email` |
| CreatedAt / UpdatedAt | datetime2 | |
| IpAddress / UserAgent | | Spam analizi |

**Status enum (panel filtresi + tasarımdaki rozetler):**
`Yeni` → `İnceleniyor` → `Beklemede` → `NumuneGönderildi` → `TeklifVerildi` → `Kazanıldı` / `Kaybedildi` / `İlgisiz`

### 4.2 `QuoteRequestItem` — N:N

Formda çoklu ürün seçimi (7 checkbox) var.

| Alan | Tip |
|---|---|
| Id, QuoteRequestId, ProductId | int |
| RequestedVolume / VolumeUnit | decimal(12,2)? / nvarchar(20)? |
| Notes | nvarchar(500)? |

### 4.3 `QuoteRequestStatusHistory`

Detay çekmecesindeki "her durum değişikliğinin kim tarafından yapıldığı" zaman çizelgesi.

| Alan | Tip |
|---|---|
| Id, QuoteRequestId | int |
| FromStatus / ToStatus | nvarchar(30) |
| ChangedByUserId, ChangedAt | int, datetime2 |
| Note | nvarchar(500)? |

### 4.4 `ContactMessage` — Standart İletişim Formu

RFQ'dan **ayrı tablo.** Farklı amaç, farklı SLA, farklı alan kümesi.

| Alan | Tip | Not |
|---|---|---|
| Id, FullName, Email | | |
| Phone | nvarchar(30)? | Opsiyonel |
| Subject | nvarchar(50) | Enum: `WholesaleExport`, `SpecsAndReports`, `FacilityVisitSample`, `Other` |
| Message | nvarchar(max) | |
| KvkkConsent / ConsentAt | bit / datetime2 | |
| Status | nvarchar(20) | `New`, `Read`, `Replied`, `Spam` |
| CreatedAt | datetime2 | |

---

## 5. İÇERİK MODÜLÜ

| Entity | Amaç | Ana alanlar |
|---|---|---|
| `Page` | Hikayemiz, Kalite & İhracat, Anasayfa | Id, Slug, Template, Status, SortOrder |
| `PageSection` | Sayfa içi blok | Id, PageId, SectionType, SortOrder, MediaAssetId?, İçerik → `TranslationKey` |
| `ProcessStep` | 7 adımlı üretim döngüsü | Id, StepNumber (1–7), IconName, MediaAssetId? |
| `TeamMember` | Uğur Sönmez, Sefa Özel | Id, FullName, PhotoMediaAssetId?, SortOrder, Ünvan → `TranslationKey` |
| `GeographicalIndication` | CI tescil kaydı (tekil referans) | Type=`Menşe Adı`, FileNo=`C2009/010`, ApplicationDate=`28.05.2009`, RegistrationNo=`135`, RegistrationDate=`15.06.2010`, Province=`Kastamonu`, Applicant=`Taşköprü Belediyesi` |

> Tüm metinler `Page`/`PageSection` tablosunda **saklanmaz** — `TranslationKey` üzerinden 4 dilde tutulur. Bu, i18n editörünün tek kaynaktan çalışmasını sağlar.

---

## 6. i18n MODÜLÜ

### 6.1 `Language`

| Alan | Tip | Seed |
|---|---|---|
| Id, Code | int, nvarchar(5) | `tr`, `en`, `de`, `ar` |
| NativeName / EnglishName | nvarchar(60) | Türkçe / Turkish … |
| IsRtl | bit | **ar = true**, diğerleri false |
| IsDefault | bit | tr = true (Ayarlar ekranındaki radio) |
| IsActive | bit | |
| SortOrder | int | |

### 6.2 `TranslationKey`

| Alan | Tip | Not |
|---|---|---|
| Id | int, PK | |
| KeyName | nvarchar(200), unique | `hero_section_heritage_headline` |
| Module | nvarchar(60) | `Marketing`, `ProductCatalog`, `ProformaLogistics`, `Common` |
| ContextNote | nvarchar(500)? | Çevirmen için bağlam (UI'da var) |
| MaxLength | int? | Kısıtlı UI dizeleri için (buton = 16) |
| EntityType / EntityId | nvarchar(60)? / int? | Polimorfik bağ: `Product`/`Category`/`PageSection` |

### 6.3 `TranslationValue`

| Alan | Tip | Not |
|---|---|---|
| Id, TranslationKeyId, LanguageId | int | Unique: (KeyId, LanguageId) |
| Value | nvarchar(max) | |
| Status | nvarchar(20) | `Missing`, `Draft`, `NeedsReview`, `Outdated`, `Approved` |
| IsMachineTranslated | bit | UI'daki "Doğrulanmadı" rozeti |
| SourceUpdatedAt | datetime2? | Kaynak bundan sonra değiştiyse → `Outdated` |
| UpdatedByUserId / UpdatedAt | | |

> **Outdated tespiti:** Kaynak dilin (`tr`) `UpdatedAt` değeri, hedef dilin `SourceUpdatedAt` değerinden büyükse status otomatik `Outdated` olur. UI'daki "Kaynak 02.03.2026'da değişti · çeviri 18.02.2026" satırı bu karşılaştırmadan gelir.

### 6.4 `TranslationGlossary`

UI'daki "Tavsiye Edilen Terimler: طاشكوبرو (Taşköprü)" özelliği.

| Alan | Tip |
|---|---|
| Id, LanguageId | int |
| SourceTerm / TargetTerm | nvarchar(200) |
| IsProtected | bit — çevrilmemesi gereken marka adları |

---

## 7. MEDYA MODÜLÜ

### 7.1 `MediaAsset`

| Alan | Tip | Not |
|---|---|---|
| Id | int, PK | |
| FileName / OriginalFileName | nvarchar(255) | `taskopru_file_sarimsak_export_01.jpg` |
| StoragePath | nvarchar(500) | |
| MimeType | nvarchar(100) | |
| FileSizeBytes | bigint | UI: "1,8 MB" |
| MediaType | nvarchar(20) | Enum: `Image`, `Pdf`, `Document` |
| Width / Height | int? | UI: "2400×2400" |
| PageCount | int? | UI: "PDF · 3 sayfa" |
| Hash | nvarchar(64) | SHA-256 — mükerrer yükleme engeli |
| UploadedByUserId / UploadedAt | | |
| IsUsed | bit, computed | UI'daki "Kullanılmayanlar (6)" filtresi |

### 7.2 `MediaAssetAltText` — 1:N

UI'da her görselin dil başına alt metni var.

| Alan | Tip |
|---|---|
| Id, MediaAssetId, LanguageId | int |
| AltText | nvarchar(300) |

### 7.3 `MediaTag` + `MediaAssetTag` (N:N)

Arama "Dosya adı veya **etikete** göre" olduğu için etiket tablosu gerekli.

### 7.4 `ProductMedia` — N:N

| Alan | Tip | Not |
|---|---|---|
| ProductId, MediaAssetId | int | Composite PK |
| SortOrder | int | Sürükle-bırak sıralama |
| IsCover | bit | Ürün başına tek `true` |

---

## 8. SİSTEM MODÜLÜ

| Entity | Ana alanlar |
|---|---|
| `User` | Id, FullName, Email, PasswordHash, RoleId, Initials (`US`/`SÖ`), JobTitle, IsActive, LastLoginAt |
| `Role` | `Admin`, `ExportOperator`, `QualityLogistics`, `ContentEditor`, `Translator` |
| `CompanySettings` (tekil) | LegalTitle, TaxOffice, TaxNumber, TradeRegistryNo, MersisNo, ExporterRegistrationCode, Address, City, District, Email, Phone1, Phone2, InstagramHandle, LogoMediaAssetId, Latitude, Longitude |
| `CompanyCertificate` | Name, Standard, CertificateNumber, IssuingBody, ValidFrom, ValidUntil, ScanMediaAssetId, IsVerified, SourceNote, SortOrder, IsActive |
| `SystemSettings` (tekil) | TimeZone (`GMT+03:00`), Currency (`EUR`), DateFormat (`dd.MM.yyyy`), DefaultLanguageId |
| `BusinessHours` | Id, DayOfWeek, OpenTime, CloseTime, IsClosed, Note |
| `NotificationSetting` | Id, UserId?, NotificationType (`NewRfqEmail`, `DailyDigest`, `WeeklyReport`), IsEnabled, ScheduleTime |
| `AuditLog` | Id, EntityType, EntityId, Action, OldValues (json), NewValues (json), UserId, CreatedAt, IpAddress |
| `Country` | Id, IsoAlpha2 (`DE`), IsoAlpha3, NameTr, NameEn, Region (`EU`/`GCC`/`UK`/`Other`), PhoneCode, FlagAssetPath |
| `Port` | Id, CountryId, Name, UnLocode (`DEHAM`), IsOrigin |
| `Incoterm` | Id, Code (`CIF`), Version (`2020`), SortOrder, DefaultPortId? |

---

## 9. EF CORE KONVANSİYONLARI

- **Code First + explicit migration.** Otomatik migration kapalı.
- **Fluent API** ile konfigürasyon (`IEntityTypeConfiguration<T>`) — data annotation yerine.
- **Soft delete:** `IsDeleted` + global query filter (`Product`, `QuoteRequest`, `MediaAsset`).
- **Audit:** `BaseEntity` → `CreatedAt`, `CreatedByUserId`, `UpdatedAt`, `UpdatedByUserId`. `SaveChangesAsync` override ile doldurulur.
- **Concurrency:** `Product`, `ProductLogistics`, `TranslationValue` üzerinde `rowversion` — panelde iki kişi aynı anda çalışıyor.
- **Decimal precision:** Para `decimal(14,2)`, ağırlık `decimal(10,3)`, yüzde `decimal(5,2)`. Varsayılan bırakılmaz.
- **Enum'lar** `nvarchar` olarak saklanır (`HasConversion<string>()`) — DB okunabilirliği için.
- **Index'ler:** `QuoteRequest(Status, CreatedAt)`, `QuoteRequest(CountryId)`, `TranslationValue(LanguageId, Status)`, `Product(Slug)`, `MediaAsset(Hash)`.
- **Silme davranışı:** `MediaAsset` → `Restrict` (kullanımdaki dosya silinemez). `QuoteRequestItem` → `Cascade`.

---

## 10. AÇIK SORULAR — DURUM

### ✅ Kapandı (müşteri yanıtı alındı, seed edildi)

| # | Soru | Yanıt |
|---|---|---|
| 1a | Resmi ünvan | `US Garlic Land Tarım Ürünleri İhracat San. ve Tic. Ltd. Şti.` |
| 1b | Vergi dairesi / VKN | `Taşköprü VD.` / `8920555555` |
| 4 | Gerçek sertifikalar | GlobalG.A.P. (GGN `4059883726110`), ISO 22000:2018, Türkiye İTU |
| 8 | Kullanıcılar | Uğur Sönmez (Admin + İhracat), Sefa Özel (Kalite/Lojistik + İhracat) |

### ⏳ Hâlâ açık

| # | Soru | Engellediği iş |
|---|---|---|
| 1c | MERSİS no ve ticaret sicil no | Proforma/fatura şablonları · `CompanySettings` alanları boş |
| 2 | Kurumsal e-posta domaini | Sefa Özel şu an geçici `@usgarlicland.local` ile seed edildi |
| 3 | **Selenyum birimi** (`mg/kg` mı `µg/kg` mı) | `ProductClaim.IsVerified = false` — public API'den dönmüyor |
| 4b | **Sertifika taramaları (PDF)** | `ScanMediaAssetId` boş — sertifikalar public sitede gösterilmiyor |
| 5 | Kalibre sınıfları | `Product.CaliberMinMm/MaxMm` boş bırakıldı |
| 6 | Soyulmuş ve toz ürün spesifikasyonları | Bu iki SKU ağırlık/ambalaj verisi olmadan seed edildi |
| 7 | Fiyat verisi tutulacak mı | Şema fiyat taşımıyor; gerekirse ayrı `PriceList` modülü |
| 9 | **Dokuz lojistik alanı** | 7 ürünün tamamında boş — panelin ana toplama işi |

### ⚠️ Doğrulama notu — GlobalG.A.P. numarası

Müşteriden gelen GGN `4059883726110`, Stitch'in mock ekranında ürettiği numarayla **birebir aynı**. Bu numaranın gerçek sertifikadan mı yoksa mock ekrandan mı kopyalandığı teyit edilmelidir. GlobalG.A.P. numaraları alıcı tarafından herkese açık veritabanından doğrulanabilir; hatalı numara yayınlamak ticari güven kaybı yaratır.

Bu nedenle `CompanyCertificate` kaydı `IsVerified = true` (müşteri beyanı) ancak `ScanMediaAssetId = null` ile seed edildi ve **yayın kuralı** şudur: sertifika public sitede ancak taraması yüklendiğinde görünür.
