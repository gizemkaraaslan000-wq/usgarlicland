# ROADMAP.md — Geliştirme Yol Haritası

**Proje:** US GARLIC LAND — B2B İhracat Portalı
**Stack:** .NET Core Web API + EF Core + MS SQL Server · Next.js (App Router) + TypeScript + Tailwind
**Yaklaşım:** Önce migration → sonra API → paralelde frontend
**Durum:** ✅ **Faz 0 → Faz 6 tamamlandı** (bu sözleşmenin kapsamı).
Teslim edilen ve edilmeyen modüllerin kanıtlı dökümü için bkz. §"TESLİM DURUMU" (dosya sonu).

> **Onaylanan geliştirme sırası (müşteri kararı):**
> Backend API → i18n altyapısı → Admin Paneli → **Public site en son.**
> Gerekçe: müşteri gerçek verileri (dokuz lojistik alanı, sertifika taramaları,
> çeviriler) admin panelinden girsin, public site yayına hazır veriyle açılsın.
> Bu, aşağıdaki Faz 4 / Faz 5 sırasını **tersine çevirir**.

---

## 0. Faz Özeti

| Faz | Ad | Odak | Çıktı |
|---|---|---|---|
| 0 | Kick-off & Hazırlık | Repo, ortam, açık soruların kapatılması | Çalışır iskelet |
| 1 | Veri Katmanı | EF Core migration'ları, seed | Ayakta veritabanı |
| 2 | Backend Çekirdek | Auth, katalog, i18n, medya API'leri | Swagger'da çalışan API |
| 3 | Frontend Temel | Layout, tasarım sistemi, i18n altyapısı | Navbar/Footer + 4 dil |
| 4 | Public Site | 7 onaylı sayfa | Yayına hazır public site |
| 5 | Admin Panel | 5 yönetim ekranı | Müşteri veri girebiliyor |
| 6 | Entegrasyon & Sertleştirme | E-posta, SEO, güvenlik, performans | Prod'a hazır |
| 7 | UAT & Canlıya Alma | Müşteri testi, içerik girişi, go-live | Canlı sistem |

---

## FAZ 0 — KICK-OFF & HAZIRLIK

**Bloklayıcı:** `DATA_MODELS.md` §10'daki 8 açık soru müşteriyle kapatılmalı. Özellikle resmi ünvan/VKN, gerçek sertifika listesi ve selenyum birimi Faz 1'i etkiler.

| # | Adım | Not |
|---|---|---|
| 0.1 | Monorepo yapısı: `/backend`, `/frontend`, `/_DOCS`, `/_stitch_referanslari` | |
| 0.2 | Git akışı: `main` korumalı, `develop`, `feature/*`, PR zorunlu | |
| 0.3 | Backend iskelet: Web API + katmanlar (`Api`, `Application`, `Domain`, `Infrastructure`) | Clean Architecture |
| 0.4 | Frontend iskelet: Next.js App Router + TS + Tailwind | |
| 0.5 | `tailwind.config.ts` → `DESIGN_SYSTEM.md` §9 token'ları | |
| 0.6 | SQL Server (Docker) + `appsettings.Development.json` | Secret'lar user-secrets'ta |
| 0.7 | Lint/format: ESLint + Prettier · EditorConfig + `dotnet format` | |
| 0.8 | CI: build + test + lint (GitHub Actions) | |
| 0.9 | **Fraunces kararı** — public başlıklar serif mi kalacak? | `DESIGN_SYSTEM.md` §4.1 |

**Çıktı:** Boş ama derlenen, CI'dan geçen iki proje.

---

## FAZ 1 — VERİ KATMANI (Migration'lar) ✅ TAMAMLANDI

> **Uygulamada sapma:** Plan 12 ayrı migration öngörüyordu. Şema henüz üretimde
> olmadığı ve hiçbir veri riski bulunmadığı için tek bir `InitialCreate` migration'ı
> ile ilerlendi — 40 tablo tek seferde oluşturuldu. Parçalı migration disiplini
> **bundan sonraki** şema değişiklikleri için geçerlidir.
>
> Seed, `HasData` yerine **seeder sınıflarıyla** yapıldı (`Data/Seeding/`):
> rowversion taşıyan entity'ler `HasData` ile sorun çıkarır, seed verisi müşteri
> girdisiyle evrilecek ve idempotent olması gerekiyor.
>
> Sonuç: 40 tablo · 4 dil · 13 ülke · 9 liman · 5 Incoterm · 5 rol · 2 kullanıcı ·
> 7 SKU (hepsinde boş lojistik satırı) · 5 doğrulanmamış iddia · 3 sertifika ·
> 7 üretim adımı · 7 günlük çalışma saati.

Aşağıdaki tablo özgün planı korur; ilerideki şema değişiklikleri bu sıraya göre parçalanacaktır.

| # | Migration | İçerik |
|---|---|---|
| 1.1 | `InitialIdentity` | `User`, `Role`, `UserRole` · ASP.NET Identity |
| 1.2 | `ReferenceData` | `Country`, `Port`, `Incoterm`, `Language` |
| 1.3 | `SystemSettings` | `CompanySettings`, `SystemSettings`, `BusinessHours`, `NotificationSetting` |
| 1.4 | `Media` | `MediaAsset`, `MediaAssetAltText`, `MediaTag`, `MediaAssetTag` |
| 1.5 | `Translations` | `TranslationKey`, `TranslationValue`, `TranslationGlossary` |
| 1.6 | `Catalog` | `GeographicalIndication`, `VarietalSpecification`, `Category`, `Product`, `VarietalOverride` |
| 1.7 | `ProductLogistics` | `ProductLogistics` (1:1), `ProductHsCode`, `ProductIncoterm`, `ProductTargetMarket`, `ProductMedia` |
| 1.8 | `ProductDocuments` | `ProductDocument`, `ProductClaim` |
| 1.9 | `Rfq` | `QuoteRequest`, `QuoteRequestItem`, `QuoteRequestStatusHistory` |
| 1.10 | `ContentPages` | `Page`, `PageSection`, `ProcessStep`, `TeamMember` |
| 1.11 | `ContactAndAudit` | `ContactMessage`, `AuditLog` |
| 1.12 | `IndexesAndConstraints` | `DATA_MODELS.md` §9'daki index'ler, rowversion, soft-delete filtreleri |

### Seed Verisi

| # | Adım | Kaynak |
|---|---|---|
| 1.13 | 4 dil (`tr` varsayılan, `ar` RTL) | Ayarlar ekranı |
| 1.14 | Ülkeler, limanlar, Incoterm'ler | RFQ formu seçenekleri |
| 1.15 | CI kaydı: `C2009/010` · No `135` · `15.06.2010` · Taşköprü Belediyesi | **Müşteri PDF'i — doğrulanmış** |
| 1.16 | `VarietalSpecification`: 25–70mm, 15–65g, 10–17 diş, 5–10 kabuk, 2–3g, 8–10 ay | **Müşteri PDF'i — doğrulanmış** |
| 1.17 | 7 SKU (5 fileli + soyulmuş + toz) · **lojistik alanları boş** | Müşteri PDF'i |
| 1.18 | 7 adımlı üretim döngüsü, 2 ekip üyesi | Kalite sayfası + PDF |
| 1.19 | Admin kullanıcıları: Uğur Sönmez (`US`), Sefa Özel (`SÖ`) | |

> ⚠ **Seed'e girmeyecekler:** Stitch'in uydurduğu VKN, MERSİS, sertifika numaraları, koli ölçüleri, kalibre değerleri, allicin oranı, `export@usgarlicland.com`, `+90 366 417 28 00`, `Ahmet Yılmaz`. Detay: `DATA_MODELS.md` §0.

**Çıktı:** `dotnet ef database update` ile sıfırdan kurulabilen, doğrulanmış veriyle dolu veritabanı.

---

## FAZ 2 — BACKEND API

Her modül: Entity → DTO → Validator (FluentValidation) → Service → Controller → Swagger → unit test.

> **Faz 2.1 / 2.2 uygulama notları:**
> • Migration `AddAuthentication` uygulandı: `RefreshTokens` tablosu + `Users` üzerinde
>   `FailedLoginAttempts`, `LockoutEndAt`, `MustChangePassword`.
> • Yenileme jetonunun yalnızca SHA-256 özeti saklanır; rotasyonludur. İptal edilmiş
>   bir jeton yeniden sunulursa o kullanıcının TÜM oturumları kapatılır.
> • Global `FallbackPolicy` açık: `[Authorize]` yazmayı unutan uç yine de kimlik ister.
>   Anonim erişim yalnızca `[AllowAnonymous]` ile bilinçli açılır (`/health`,
>   `/api/auth/login`, `/api/auth/refresh`).
> • Çeviri iş kuralları `Application/Localization/TranslationRules.cs` içinde tek
>   kaynakta toplandı — kapsama, yazma ve paket üretimi aynı mantığı kullanır.
> • Frontend paketi (`GET /api/translations/bundle/{lang}`) ETag döner ve
>   varsayılan olarak YALNIZCA onaylı çevirileri yayınlar; eksikler varsayılan dile düşer.

### 2.1 Altyapı
- JWT auth + refresh token · rol bazlı yetki
- Global exception handler → RFC 7807 ProblemDetails
- Serilog (dosya + konsol)
- AutoMapper profilleri
- Response caching + ETag (public uçlar)
- Rate limiting (RFQ ve iletişim formunda kritik)
- Health check uçları

### 2.2 API Modülleri — Uygulama Sırası

| # | Modül | Uçlar | Öncelik |
|---|---|---|---|
| 2.1 | **Auth** ✅ | login, refresh (rotasyonlu), logout, me, şifre değiştir · JWT + kilitleme + hız sınırı | TAMAM |
| 2.2 | **Languages & Translations** ✅ | dil listesi, dize listesi (modül/durum/arama filtreli), değer upsert, toplu durum, kapsama, **frontend paketi (ETag'li)**, sözlük | TAMAM |
| 2.3 | **Media** | listele (tür/etiket/kullanım filtreli), yükle (chunked), sil, alt metin güncelle, etiket | P0 |
| 2.4 | **Catalog — Public** | kategori listesi, ürün listesi, ürün detayı (`slug` + `lang`) | P0 |
| 2.5 | **Catalog — Admin** | ürün CRUD, lojistik güncelle, HS kodu CRUD, override, taslak/yayınla, tamamlanma yüzdesi | P1 |
| 2.6 | **Product Documents** | yükle, sürüm oluştur, güncel işaretle, sil, zorunlu belge durumu | P1 |
| 2.7 | **RFQ — Public** ✅ | teklif talebi oluştur — `[AllowAnonymous]` + `[EnableRateLimiting("public-form")]` · KVKK zaman damgası + IP · ayrı **makbuz DTO**'su (panel alanları sızmaz) · `GET /api/public/quote-form-options` | TAMAM |
| 2.8 | **RFQ — Admin** | listele (arama/ülke/durum/kayıtlı görünüm), detay, durum değiştir, sahip ata, toplu işlem, CSV dışa aktar | P1 |
| 2.9 | **Contact** | mesaj gönder (public), listele/oku/yanıtla (admin) | P1 |
| 2.10 | **Content Pages** | sayfa + bölüm getir (`lang`), admin CRUD | P1 |
| 2.11 | **Settings** | firma bilgileri, sistem ayarları, çalışma saatleri, bildirim tercihleri | P2 |
| 2.12 | **Dashboard Metrics** | yeni RFQ, bekleyen, açık teklif değeri, bekleyen hacim, dil kapsaması, site görüntülenme | P2 |

**Çıktı:** Swagger'da eksiksiz, testli API.

---

## FAZ 3 — FRONTEND TEMEL

*Faz 2 ile paralel başlar — mock/MSW ile API beklemeden ilerler.*

| # | Adım |
|---|---|
| 3.1 | `next-intl` kurulumu · `[locale]` route segment · `tr/en/de/ar` |
| 3.2 | RTL altyapısı: `dir` attribute, Tailwind `rtl:` variant, logical properties |
| 3.3 | Font yükleme: `next/font` ile Inter (+ Fraunces, onaylanırsa) |
| 3.4 | Tasarım sistemi bileşenleri: Button, Input, Select, Textarea, Badge, Card, Table, Pill, Meter, Drawer, Modal, Toast |
| 3.5 | **Navbar** — responsive, dil değiştirici, "Teklif İsteyin" CTA |
| 3.6 | **Footer** — adres, telefonlar, e-posta, site haritası, dil |
| 3.7 | Admin shell: 264px sidebar + 56px topbar + 72px ikon rayı |
| 3.8 | API client (typed fetch + zod şema doğrulama) |
| 3.9 | Form altyapısı: react-hook-form + zod |
| 3.10 | Yükleniyor / boş / hata durum bileşenleri |

**Çıktı:** 4 dilde çalışan, AR'de doğru yansıyan iskelet layout.

---

## FAZ 4 — PUBLIC SİTE (Sayfa Sayfa)

| # | Sayfa | Bağımlılık | Stitch referansı |
|---|---|---|---|
| 4.1 | **Anasayfa** | Catalog Public, Content Pages | `us_garlic_land_premium_b2b...` |
| 4.2 | **Ürünler (liste)** | Catalog Public | Anasayfa "Our Export Range" |
| 4.3 | **Ürün Detay** | Catalog Public, Documents | `netted_bulb_garlic_stemless_large...` |
| 4.4 | **Taşköprü Farkı** | GI, VarietalSpec, Claims | Kalite sayfası "Protected by Registration" |
| 4.5 | **Hikayemiz** | Content, TeamMember, ProcessStep | `hikayemiz_us_garlic_land` |
| 4.6 | **Kalite & İhracat** | ProcessStep, Documents | `quality_export_process...` |
| 4.7 | **Teklif İste (RFQ)** | RFQ Public, Catalog | `request_a_commercial_quote...` |
| 4.8 | **İletişim** | Contact, Settings, BusinessHours | `i_leti_im_us_garlic_land` |
| 4.9 | Yasal sayfalar: KVKK, Gizlilik, Çerez | Content | — |

**Her sayfa için tanım:** 4 dilde çalışır · AR'de tam RTL · mobil 390 tasarlanmış · Lighthouse ≥ 90 · doğrulanmamış `ProductClaim` göstermez · lojistik boşken konteyner çevrimi yazmaz.

---

## FAZ 5 — ADMIN PANEL (Ekran Ekran)

| # | Ekran | Bağımlılık | Stitch referansı |
|---|---|---|---|
| 5.1 | **Giriş** | Auth | — |
| 5.2 | **Panel + Teklif Talepleri** | RFQ Admin, Metrics | `y_netim_paneli_us_garlic_land` |
| 5.3 | RFQ detay çekmecesi | RFQ Admin, StatusHistory | Aynı ekran |
| 5.4 | **Ürün ve Spesifikasyon Yönetimi** | Catalog Admin, Logistics, Documents | `r_n_ve_spesifikasyon_y_netimi...` |
| 5.5 | **Çeviriler (i18n)** | Translations | `eviriler_ve_ok_dilli...` |
| 5.6 | **Medya Kitaplığı** | Media | `medya_kitapl_us_garlic_land` |
| 5.7 | **Genel Ayarlar** | Settings | `genel_ayarlar_us_garlic_land` |
| 5.8 | İçerik ve Sayfalar | Content Pages | — |
| 5.9 | Kullanıcılar & roller | Auth | Ayarlar §4 |

**Kritik ekran 5.4 ve 5.5:** Bu ikisi projenin gerçek değer merkezi. 5.4 dokuz boş lojistik alanını toplar; 5.5 Arapça pazarı açar (şu an %12). Sprint planında öne alınmalı.

---

## FAZ 6 — ENTEGRASYON & SERTLEŞTİRME

| # | Adım |
|---|---|
| 6.1 | E-posta servisi (SMTP/SendGrid): RFQ bildirimi, iletişim bildirimi, günlük 08:30 özeti, haftalık rapor |
| 6.2 | E-posta şablonları — 4 dilde |
| 6.3 | SEO: `hreflang` (4 dil), sitemap.xml, robots.txt, OG/Twitter, JSON-LD (`Organization`, `Product`) |
| 6.4 | Analitik + "Site Görüntülenme" metriğinin gerçek veriye bağlanması |
| 6.5 | Güvenlik: OWASP taraması, CSP, HSTS, CORS, RFQ'da bot koruması, dosya yükleme MIME/boyut doğrulama |
| 6.6 | KVKK/GDPR: çerez onayı, aydınlatma metni, veri saklama politikası, onay zaman damgası denetimi |
| 6.7 | Performans: görsel optimizasyonu (`next/image`), CDN, DB sorgu profili, N+1 avı |
| 6.8 | Erişilebilirlik denetimi: kontrast, klavye navigasyonu, ekran okuyucu, RTL testi |
| 6.9 | Yedekleme + felaket kurtarma planı |
| 6.10 | Staging ortamı + deployment pipeline |

---

## FAZ 7 — UAT & CANLIYA ALMA

| # | Adım |
|---|---|
| 7.1 | Staging'e kurulum, müşteri erişimi |
| 7.2 | **Müşteri içerik girişi:** dokuz lojistik alanı, gerçek sertifikalar, firma bilgileri, ürün fotoğrafları |
| 7.3 | Çeviri tamamlama: EN %84→%100, DE %41→%100, AR %12→%100 |
| 7.4 | Uğur & Sefa'ya panel eğitimi (Türkçe kılavuz) |
| 7.5 | UAT + hata düzeltme turu |
| 7.6 | Domain, SSL, DNS, kurumsal e-posta |
| 7.7 | Prod deploy, smoke test |
| 7.8 | Go-live + 2 hafta yakın izleme |
| 7.9 | Devir dokümantasyonu + bakım anlaşması |

---

## Kritik Yol ve Riskler

**Kritik yol:** Faz 1 (migration) → 2.2 (Translations API) → 3.1–3.2 (i18n + RTL) → 4.x/5.x

`TranslationValue` her public sayfanın ve her admin ekranının bağımlılığı. Bu modül gecikirse tüm proje gecikir — **Faz 2'nin ilk işi olmalı.**

| Risk | Etki | Önlem |
|---|---|---|
| Müşteri lojistik verisini vermiyor | Ürün detay ve RFQ eksik kalır | Panel bu veriyi toplamak için tasarlandı; Faz 5.4 öne alınsın |
| Arapça çeviri kaynağı yok | AR pazarı açılamaz | Faz 0'da profesyonel çevirmen ayarlanmalı |
| Doğrulanmamış sağlık/sertifika iddiaları | **AB mevzuat riski** (Reg. 1924/2006) | `ProductClaim.IsVerified` kapısı — teyitsiz iddia yayınlanmaz |
| Selenyum birimi hatalı | Teknik güvenilirlik kaybı | Faz 0'da laboratuvar teyidi |
| Stitch mock verisinin seed'e sızması | Sahte kurumsal bilgi yayını | `DATA_MODELS.md` §0 kontrol listesi, PR'da zorunlu kontrol |
| Fraunces/Inter kararı gecikirse | Faz 3.3 ve 4.x bloke | Faz 0'da karara bağlanmalı |

---

## Onay Bekleyen Kararlar

1. `DATA_MODELS.md` §10'daki 8 açık soru
2. Public sitede başlık fontu: **Fraunces** mi, yalnız **Inter** mi?
3. Faz sıralaması: Public site (Faz 4) mi önce yayınlansın, yoksa admin panel (Faz 5) mi önce bitirilip müşteri veri girmeye başlasın?
4. Hosting tercihi: Azure / VPS / paylaşımlı?
5. Fiyat/teklif hesaplama modülü kapsama dahil mi? (Şu an hiçbir tasarımda fiyat yok)

---

**Bu doküman onaylandıktan sonra Faz 0.1 ile başlanacaktır. Onayınızı bekliyorum.**

---

## FAZ 5 — PUBLIC TEKLİF FORMU (/quote) ✅ TAMAMLANDI

**Tarih:** 2026-09-04

### Yapılanlar

| Katman | Değişiklik |
|---|---|
| API | `POST /api/quoterequests` → `[AllowAnonymous]` + `[EnableRateLimiting("public-form")]` |
| API | Yanıt `QuoteRequestDetailDto` yerine yeni **`QuoteRequestReceiptDto`** (referans no, alınma zamanı, ürün adedi) |
| API | `GET /api/public/quote-form-options` — ülke / Incoterm / ürün seçenekleri (panel uçları `[Authorize]` olduğu için ayrı public uç) |
| API | Doğrulama mesajları **Türkçe**'ye çevrildi — uç artık anonim, mesajları alıcı okuyor |
| API | Hız sınırı yapılandırmaya taşındı (`RateLimit:PublicFormPerHour`, üretim varsayılanı 5) |
| Frontend | `(public)/quote/page.tsx` — sunucu bileşeni, seçenekleri prop olarak indirir |
| Frontend | `components/public/QuoteForm.tsx` — 3 bölüm, çoklu ürün seçimi, makbuzlu başarı ekranı |
| Frontend | Anasayfa, ürün detayı, header (masaüstü + mobil) ve footer'daki pasif teklif bağlantıları AÇILDI |

### Kararlar

**1. Tarayıcı doğrudan backend'e POST eder; BFF vekili kullanılmaz.**
Vekil (`/api/backend/...`) jeton ister ve ziyaretçide jeton yoktur. Daha önemlisi,
vekilden geçen istekte backend'in gördüğü IP Next sunucusunun IP'sidir: hız sınırı
tüm dünya için tek sayaca düşer ve KVKK rıza kaydına damgalanan IP her satırda
aynı olur. Uç zaten anonim, CORS `Cors:AllowedOrigins` ile açık.

**2. Makbuz DTO'su ayrı.**
Admin detay DTO'sunu döndürmek, her anonim gönderene `InternalNotes`,
`AssignedUser`, `EstimatedValueEur` ve `StatusHistory` şeklini teslim ederdi.

**3. Doğrulama tek kaynakta — sunucuda.**
İstemci kuralları kopyalamaz; C#'tan dönen `ValidationProblemDetails` hem sayfa
başındaki özet listesinde hem ilgili alanın altında gösterilir.

### Açık kalanlar

- **Bidi kusuru (Faz 4'ten devam):** Anasayfa, katalog ve ürün detayında Arapça
  görünümde Türkçe cümlelerin son noktası satır başına kaçıyor; anasayfada
  coğrafi işaret tarihi ters okunuyor. `/quote` sayfasında `<bdi>` ile
  düzeltildi (bkz. `QuoteForm.tsx` → `BidiText`), **diğer public sayfalarda
  aynı geçiş yapılmalı.**
- Form etiketleri henüz yalnızca Türkçe; TR dışı dillerde sayfa bunu açıkça
  söylüyor (`chrome().fallbackNotice`). Çeviri i18n fazında.
- KVKK rıza hatası model doğrulamasından SONRA, action gövdesinde üretiliyor;
  bu yüzden diğer alanlar düzeltilene kadar görünmüyor (ikinci tur 400).

---

## FAZ 6 — ANALİTİK VE DEVİR TESLİM ✅ TAMAMLANDI

**Tarih:** 2026-09-05

### 6.1 · Bidi düzeltmeleri (Faz 4'ten devreden kusur kapatıldı)

Arapça görünümde Türkçe metinlerin Unicode bidi algoritmasıyla yanlış çizilmesi
giderildi. Kusurlar **tahminle değil ölçümle** bulundu: tarayıcıda her metin
düğümünün karakterleri `Range` API ile tek tek konumlandırılıp görsel sıranın
mantıksal sırayla aynı olup olmadığı sınandı.

| Sayfa | Önce | Sonra |
|---|---|---|
| Anasayfa | 10 kusur | **0** |
| Katalog | 7 kusur | **0** |
| Ürün detayı | 4 kusur | **0** |
| Ürün detayı — Lojistik / Belgeler / İddialar sekmeleri | ölçülemiyordu | **0** |

İki kusur sınıfı ayırt edildi:

- **Sınıf A — cümle sonu noktalaması satır başına kaçıyor.**
  `"Taşköprü toprağında üç kuşak."` → nokta `k`'nin soluna düşüyordu.
  Çözüm `<bdi>` (yön SABİTLENMEZ; metin Arapçaya çevrildiğinde aynı
  sarmalayıcı onu kendiliğinden RTL çözer).
- **Sınıf B — rakamla başlayan koşu tamamen ters dönüyor.**
  `"200–220 dekarlık"`, `"7 ürün"`. Bu kozmetik değil **bilgi hatasıdır**.
  Çözüm `<bdi dir="ltr">` (ölçü değerleri her dilde LTR okunmalı).

Toplam 32 sarmalayıcı eklendi, 18 aday gerekçesiyle atlandı (flex kaplarının
RTL'de aynalanması **doğru** davranıştır; `SpecTable` değerleri zaten korumalıydı).

**ÖNEMLİ — ilk kez çizilen kod yolları:** lojistik, kalite belgeleri ve teknik
iddia panelleri müşteri verisi olmadığı için bugüne kadar hiç render olmamıştı.
Geçici veri girilerek üçü de canlandırıldı, ölçüldü ve doğrulandı; veri sonra
silindi. En kritik satır — 22 punto ile basılan iddia değeri
`0,04–0,06 mg/kg` — mantıksal ve görsel sırası birebir aynı çıktı.

`Intl` ile üretilen tarihlerdeki `‏` işaretleri ICU'nun **kasıtlı** RLM'idir
(Arapça tarih konvansiyonu); bunlara dokunulmadı.

### 6.2 · Ölçümleme

`next/script` ile, ek bağımlılık olmadan (`@next/third-parties` kurulu değil ve
paketlenmiş doküman onu "experimental" diye niteliyor).

- `src/components/analytics/GoogleAnalytics.tsx` — gtag.js
- `src/components/analytics/GoogleTagManager.tsx` — GTM + `<noscript>` yedeği
- Bağlantı noktası: `src/app/(public)/layout.tsx`

**Kök layout'a DEĞİL, public layout'a bağlandı.** Kök layout `/admin`'i de
kapsıyor; oraya konsaydı (1) personelin panel oturumları ziyaretçi metriklerine
karışırdı, (2) `/admin/products/3` gibi kayıt kimliği taşıyan adresler sayfa
yolu olarak üçüncü tarafa akardı. Doğrulandı: public sayfada script basılıyor,
`/admin/login` altında **sıfır** geçiş.

Değişkenler `NEXT_PUBLIC_GA_ID` ve `NEXT_PUBLIC_GTM_ID`; tanımsızsa hiçbir şey
basılmaz (ölçüldü). Şablon: `frontend/.env.example` (`.gitignore`'a istisna
eklendi, şablon depoya girer).
⚠ İkisini birden tanımlamayın — çift sayım olur.

### 6.3 · Güvenlik düzeltmesi (denetim sırasında bulundu)

`dotnet publish -c Release` çıktısına `appsettings.Development.json`
**kopyalanıyordu**; içinde depoda açık duran JWT imzalama anahtarı ve seed admin
şifresi var. Sunucudaki dosyayı okuyan herkes geçerli jeton üretebilirdi.
`USGarlicLand.Api.csproj` içinde `CopyToPublishDirectory="Never"` ile dışlandı;
yeniden yayınlanıp doğrulandı (artık yalnızca `appsettings.json` çıkıyor).

### 6.4 · Dokümantasyon

`_DOCS/DEPLOYMENT_GUIDE.md` yazıldı: bileşen sürümleri, zorunlu ortam
değişkenleri, derleme/yayın/migration komutları, yedi üretim tuzağı ve dağıtım
kontrol listesi. Kılavuzdaki her komut ve değer gerçek dosyalardan okundu veya
çalıştırılarak sınandı.

---

## TESLİM DURUMU — kapsamda ne var, ne yok

Bu sözleşmenin altı fazı tamamlandı. Aşağıdaki tablo, **ROADMAP §2.2'de
planlanmış 12 API modülünün** gerçekte ne kadarının yazıldığını gösterir.
Durumlar controller ve rota dosyaları okunarak çıkarıldı, tahmin değildir.

| # | Modül | Durum |
|---|---|---|
| 2.1 | Auth | ✅ TAM |
| 2.2 | Languages & Translations | ✅ TAM |
| 2.7 | RFQ — Public (teklif formu) | ✅ TAM |
| 2.3 | Media | ◐ Kısmi |
| 2.4 | Catalog — Public | ◐ Kısmi |
| 2.5 | Catalog — Admin | ◐ Kısmi |
| 2.6 | Product Documents | ◐ Kısmi |
| 2.8 | RFQ — Admin | ◐ Kısmi |
| 2.9 | Contact | ✗ Yazılmadı |
| 2.10 | Content Pages | ✗ Yazılmadı |
| 2.11 | Settings | ✗ Yazılmadı |
| 2.12 | Dashboard Metrics | ✗ Yazılmadı |

### Yayında olan ekranlar (13 rota)

Public: `/` · `/products` · `/products/[slug]` · `/quote`
Panel: `/admin/login` · `/admin/dashboard` · `/admin/products` ·
`/admin/products/[id]` · `/admin/translations`
Servis: `/api/auth/login` · `/api/auth/logout` · `/api/backend/[...path]` · `/_not-found`

### Henüz yazılmamış ekranlar

Bunlar arayüzde **görünür ama pasiftir** — alıcıyı 404'e göndermemek için
bilinçli olarak sönük bırakıldı:

- **Public menü:** Taşköprü Farkı · Hikayemiz · Kalite ve İhracat · İletişim
- **Panel:** Teklif Talepleri · İçerik ve Sayfalar · Medya · Ayarlar
- **Panel aksiyonları:** "Sitede önizle", "Yayınla", "Bu üründe geçersiz kıl"
  butonları ve üst bar araması
- **Next.js özel dosyaları:** `not-found` / `error` / `loading` yazılmadı;
  şu an çerçevenin varsayılan ekranları görünüyor

### Bilinen açık maddeler

1. **Ters vekil arkasında hız sınırı ve KVKK IP kaydı bozulur.**
   `UseForwardedHeaders` yapılandırması yok. Doğru `KnownProxies` değeri
   dağıtım topolojisine bağlı olduğu için bilinçli olarak yazılmadı —
   boş bırakılırsa istemci `X-Forwarded-For` uydurup sınırı atlar.
   Ayrıntı: DEPLOYMENT_GUIDE.md tuzak 2.
2. **Proje sürüm kontrolünde değil.** Depo kökü kullanıcının ev dizini
   (`C:/Users/gizem`) ve projeden izlenen dosya yok. Backend'de `.gitignore`
   de yok. Depo kurulmadan önce ignore kuralları hazırlanmalı, yoksa
   `bin/`, `obj/` ve geliştirme sırları ilk commit'e girer.
3. **Arayüz metinleri yalnızca Türkçe.** Çeviri altyapısı (2.2) hazır ve
   panelde editör çalışıyor, ancak public sayfaların kendi etiketleri henüz
   sözlüğe alınmadı. TR dışı dillerde sayfalar bunu açıkça söylüyor
   (`chrome().fallbackNotice`).
4. **KVKK rıza hatası ikinci turda görünüyor** — model doğrulamasından sonra,
   action gövdesinde üretildiği için diğer alanlar düzeltilene kadar çıkmıyor.
5. `SystemSettings.RfqRateLimitPerHour` veritabanında duruyor ama hız sınırı
   tarafından okunmuyor (bkz. DEPLOYMENT_GUIDE.md tuzak 3).
