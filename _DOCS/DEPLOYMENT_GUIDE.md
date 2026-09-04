# DEPLOYMENT_GUIDE.md — Derleme ve Canlıya Alma

**Proje:** US GARLIC LAND — B2B İhracat Portalı
**Son doğrulama:** 2026-09-05 · Bu dosyadaki her komut ve değer gerçek dosyalardan okundu veya çalıştırılarak sınandı.

---

## 1. Bileşenler

| | Sürüm | Notlar |
|---|---|---|
| Backend | .NET 10 (`net10.0`) | Çözüm: `backend/USGarlicLand.slnx` (yeni format — eski araç zincirleri tanımaz) |
| ORM | EF Core 10.0.11 | `dotnet-ef` **yerel araçtır**, `dotnet tool restore` şart |
| Veritabanı | MS SQL Server | |
| Frontend | Next.js 16.3.4 · React 19.2.8 | App Router, Tailwind v4 (CSS-first, `tailwind.config.ts` YOK) |

⚠ `global.json` ve `package.json > engines` **yok**: SDK ve Node sürümleri sabitlenmemiş. Farklı sürümlü bir makine sessizce farklı derler. CI kurarken ikisini de sabitleyin.

---

## 2. Ortam değişkenleri

### Backend (`__` çift alt çizgi = iç içe anahtar)

| Değişken | Zorunlu | Not |
|---|---|---|
| `ASPNETCORE_ENVIRONMENT` | ✅ | `Production` olmalı |
| `ConnectionStrings__DefaultConnection` | ✅ | Varsayılan `localhost` + Windows kimlik doğrulaması — üretimde kullanılamaz |
| `Jwt__SigningKey` | ✅ | **En az 32 BAYT.** Kısa/eksikse uygulama açılmaz (`InvalidOperationException`). Bayt ≠ karakter: Türkçe harfler fazla bayt sayar |
| `Cors__AllowedOrigins__0` | ✅ | **Dizidir, indeksli yazılmalı.** `Cors__AllowedOrigins` tek başına bağlanmaz ve liste sessizce boş kalır |
| `Storage__RootPath` | ✅ | Kalıcı diskte **mutlak yol**. Varsayılan göreli `wwwroot/uploads` yayın dizinine çözülür → her dağıtımda yüklenen tüm görsel ve belgeler silinir |
| `Seed__AdminPassword` | seed'de | Yalnızca `--seed` çalışırken. **Boşsa kullanıcılar ŞİFRESİZ oluşturulur** ve komut yine başarılı görünür |
| `RateLimit__PublicFormPerHour` | — | Varsayılan 5/saat/IP (üretimde istenen budur) |
| `Jwt__Issuer` · `Jwt__Audience` · `Jwt__AccessTokenMinutes` (15) · `Jwt__RefreshTokenDays` (14) · `Jwt__MaxFailedLoginAttempts` (5) · `Jwt__LockoutMinutes` (15) · `Storage__PublicUrlPrefix` | — | Kod varsayılanları parantez içinde |

### Frontend

`frontend/.env.example` şablondur; kurulumda `cp .env.example .env.local`.

| Değişken | Zorunlu | Ne zaman okunur |
|---|---|---|
| `API_BASE_URL` | ✅ | **Çalışma zamanı.** Sunucudan sunucuya çağrılar; iç ağ adresi olabilir |
| `NEXT_PUBLIC_API_BASE_URL` | ✅ üretimde | **Derleme zamanı.** Tarayıcının gördüğü backend adresi — teklif formu POST'u ve belge indirme bağlantıları bunu kullanır |
| `NEXT_PUBLIC_GA_ID` / `NEXT_PUBLIC_GTM_ID` | — | Ölçümleme. Tanımsızsa hiçbir script basılmaz (doğrulandı) |

⚠ `NEXT_PUBLIC_*` değişkenleri **derleme sırasında pakete gömülür.** Çalışma zamanında tanımlamak yetmez; `npm run build` ÖNCESİNDE ortamda olmalı, değişirse yeniden derleme gerekir. Tek imajı birden çok ortama taşıyorsanız ortam başına ayrı derleme alın.

---

## 3. Derleme ve yayın

```bash
# ── Backend ──
cd backend
dotnet tool restore
dotnet restore
dotnet build USGarlicLand.slnx -c Release
dotnet publish src/USGarlicLand.Api/USGarlicLand.Api.csproj -c Release -o /yayin
ASPNETCORE_ENVIRONMENT=Production dotnet /yayin/USGarlicLand.Api.dll
# Sağlık: GET /health -> {"status":"ok"}
```

```bash
# ── Frontend ──
cd frontend
npm ci
npm run build      # NEXT_PUBLIC_* değişkenleri BU ADIMDA tanımlı olmalı
npm run start
```

---

## 4. Veritabanı

```bash
cd backend
dotnet tool restore
dotnet ef database update --project src/USGarlicLand.Infrastructure --startup-project src/USGarlicLand.Api
```

Sonra başlangıç verisi (sunucu açmaz, çalışır ve çıkar):

```bash
cd backend/src/USGarlicLand.Api
ASPNETCORE_ENVIRONMENT=Production Jwt__SigningKey='<32+ bayt>' Seed__AdminPassword='<güçlü şifre>' dotnet run -- --seed
```

**Sıra önemlidir:** önce `database update`, sonra `--seed`. Seeder uygulanmamış migration görürse hiçbir şey yapmadan döner. `--seed` migration UYGULAMAZ.

DBA onayı gerekiyorsa SQL üretin:
`dotnet ef migrations script --idempotent --project src/USGarlicLand.Infrastructure --startup-project src/USGarlicLand.Api -o migrate.sql`

Mevcut migration'lar: `20260904122703_InitialCreate`, `20260904131408_AddAuthentication`
(konum: `src/USGarlicLand.Infrastructure/Data/Migrations/`)

---

## 5. Üretimde patlayacak tuzaklar

1. **`ASPNETCORE_ENVIRONMENT` yanlışlıkla `Development` kalırsa üç koruma birden düşer:** depoda açık duran geliştirme imzalama anahtarı devreye girer (herkes geçerli jeton üretir), hız sınırı 5/saat yerine 200/saat olur, OpenAPI şeması anonim yayınlanır.

2. **Ters vekil arkasında hız sınırı ve KVKK IP kaydı bozulur.** `login` (10/dk) ve `public-form` (5/saat) politikaları `RemoteIpAddress` ile bölümlenir ve projede `UseForwardedHeaders` **yapılandırması yoktur**. Vekil arkasında tüm dünya vekilin IP'siyle tek kovayı paylaşır — teklif formu kısa sürede herkese kapanır — ve teklif kayıtlarına damgalanan IP her satırda aynı olur, rıza kaydının delil değeri kalmaz.
   Çözüm `Program.cs`'te `UseForwardedHeaders`, **ama `KnownProxies`/`KnownNetworks` mutlaka doldurulmalı**: boş bırakılırsa istemci `X-Forwarded-For` başlığını uydurup hız sınırını tamamen atlar. Doğru değer dağıtım topolojinize bağlı olduğu için bilinçli olarak yazılmadı.

3. **`SystemSettings.RfqRateLimitPerHour` veritabanında duruyor ama okunmuyor.** Hız sınırı DI kurulurken, veritabanına erişilmeden yapılandırılıyor. Panelden değiştirmek gerçek limiti değiştirmez; `RateLimit__PublicFormPerHour` kullanın.

4. **Oturum çerezleri `Secure` bayrağını kaybedebilir.** `login/route.ts` ve `proxy.ts` protokolü isteğin kendisinden okur; TLS'i sonlandıran vekil arkasında Next isteği `http` görür ve çerezler `Secure` olmadan yazılır. Vekil `x-forwarded-proto` başlığını güvenilir biçimde iletmeli.

5. **Yükleme dizini korumasını bozmayın.** Çıplak `app.UseStaticFiles()` bilinçli olarak çağrılmıyor; çağrılsaydı `uploads/private` altındaki sertifika ve analiz belgeleri anonim servis edilirdi. Yalnızca `<RootPath>/public` açık. Private dosyaların tek yolu `GET /api/media/{id}/content` (yetki altında).

6. **`--seed` ve `dotnet ef` komutları jeton üretmeseler de `Jwt__SigningKey` ister** — anahtar kontrolü `builder.Build()`'dan önce çalışır. CI'daki migration adımı da anahtar ister.

7. **GA ve GTM'i birlikte açmayın.** İkisi de tanımlıysa aynı sayfa görüntülenmesi iki kez sayılır. GTM kuruluysa GA'yı GTM içinden etiket olarak yapılandırın.

---

## 6. Dağıtım kontrol listesi

- [ ] `ASPNETCORE_ENVIRONMENT=Production`
- [ ] `Jwt__SigningKey` üretilmiş (≥32 bayt, rastgele) ve sır yöneticisinde
- [ ] `ConnectionStrings__DefaultConnection` gerçek sunucuya işaret ediyor
- [ ] `Cors__AllowedOrigins__0` üretim alan adı (indeksli yazım)
- [ ] `Storage__RootPath` kalıcı diskte mutlak yol, yazma izni var
- [ ] `NEXT_PUBLIC_API_BASE_URL` **derlemeden önce** tanımlı
- [ ] `dotnet ef database update` çalıştı, ardından `--seed`
- [ ] Seed logunda "ŞİFRESİZ oluşturuldu" uyarısı **yok**
- [ ] Seed sonrası admin şifresi değiştirildi
- [ ] `GET /health` 200 dönüyor
- [ ] Ters vekil varsa: `x-forwarded-proto` iletiliyor, `UseForwardedHeaders` kararı verildi (tuzak 2)
- [ ] Panele giriş yapılıp bir ürün açılıyor; public sitede `/quote` gönderimi bir kez sınandı

---

## 7. Doğrulanmış davranışlar

| Kontrol | Sonuç |
|---|---|
| `dotnet build -c Release` | 0 hata |
| `npx tsc --noEmit` | 0 hata |
| `npm run build` | Başarılı, 13 rota |
| Yayın çıktısında `appsettings.Development.json` | **Yok** — `.csproj`'ta `CopyToPublishDirectory="Never"` ile dışlandı (önce çıktıya kopyalanıyordu; içinde geliştirme imzalama anahtarı ve seed şifresi vardı) |
| Ölçümleme: değişken tanımsızken | Hiçbir script basılmıyor |
| Ölçümleme: `/admin` altında | Basılmıyor (yalnızca public rotalar) |
