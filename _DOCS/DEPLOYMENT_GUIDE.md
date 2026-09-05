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
| `ForwardedHeaders__TrustedProxies__0` | ✅ vekil arkasında | **Dizidir, indeksli.** Boşsa `X-Forwarded-For` hiç işlenmez (güvenli varsayılan) — bkz. tuzak 2 |
| `ForwardedHeaders__ForwardLimit` | — | Varsayılan 1. Tek nginx için doğrudur; CDN+nginx gibi iki hop varsa 2 yapın **ve** aradaki vekili de listeye ekleyin |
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

2. **Ters vekil arkasındaysanız `ForwardedHeaders:TrustedProxies` DOLDURULMALIDIR.** Hız sınırları ve KVKK rıza kaydındaki IP damgası `RemoteIpAddress`e dayanır; vekil arkasında bu vekilin adresidir.
   `UseForwardedHeaders` **kuruldu**, ama bilinçli olarak **koşulludur**: liste boşsa ara katman hiç eklenmez ve açılışta uyarı yazılır.
   ⚠ Sebebi ölçülmüş bir davranıştır (.NET 10.0.5): `KnownProxies` ve `KnownIPNetworks` **ikisi de boşken çerçeve güven denetimini hiç yapmaz** — boş listeyle eklenen ara katman "etkisiz" değil **tam açıktır**; istemci kendi `X-Forwarded-For`'unu uydurup hız sınırını atlar.
   Üretimde vekilin adresini yazın (dizidir, indeksli):
   ```
   ForwardedHeaders__TrustedProxies__0=172.18.0.2     # nginx ayrı konteyner
   ForwardedHeaders__TrustedProxies__0=127.0.0.0/8    # nginx aynı host…
   ForwardedHeaders__TrustedProxies__1=::1            # …::1 AYRI yazılmalı
   ```
   `ASPNETCORE_FORWARDEDHEADERS_ENABLED=true` **tanımlamayın** — güven listelerini temizler; uygulama bu değişkeni görürse açılışta hata verip durur.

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
- [ ] Ters vekil varsa: `x-forwarded-proto` iletiliyor ve `ForwardedHeaders__TrustedProxies__0` tanımlı (tuzak 2). Açılış logunda **"Ters vekil güveni AÇIK"** görünmeli; **"BOŞ"** uyarısı görünüyorsa liste tutmamıştır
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
| Vekil güveni: liste **boşken** sahte `X-Forwarded-For` | Yok sayıldı (kayda `::1` yazıldı) |
| Vekil güveni: liste **doluyken** `X-Forwarded-For` | İşlendi (kayda `203.0.113.9` yazıldı) |
