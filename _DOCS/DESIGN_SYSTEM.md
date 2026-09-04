# DESIGN_SYSTEM.md — Tasarım Sistemi ve Token'lar

**Proje:** US GARLIC LAND — B2B İhracat Portalı
**Frontend:** Next.js (App Router) · TypeScript · Tailwind CSS
**Kaynak:** `_stitch_referanslari/` altındaki 11 `code.html` dosyasından çıkarılan gerçek HEX kodları + onaylanmış marka paleti

---

## 0. Metodoloji

Renkler **iki kaynaktan** doğrulandı:

1. **HTML kanıtı** — 11 Stitch çıktısındaki tüm HEX kodları frekans analiziyle tarandı.
2. **Marka kaynağı** — müşterinin kendi katalog PDF'inden piksel örneklemesiyle alınan orijinal palet.

Aşağıdaki tablolarda `Frekans` sütunu, o rengin Stitch HTML'lerinde kaç kez geçtiğini gösterir. Bu, hangi tonun fiilen sistem rengi olduğunun kanıtıdır.

⚠ **Kritik bulgu:** Stitch çıktıları, Material Design'ın otomatik ürettiği ~45 token'lık bir palet de içeriyor (`#f8faf1`, `#dae8c0`, `#becba7`, `#ba1a1a` vb.). **Bunlar marka rengi değildir, Stitch'in tema motorunun ürünüdür ve Tailwind config'e alınmayacaktır.** Aşağıda yalnızca marka paleti ve fiilen kullanılan sistem renkleri listelenmiştir.

---

## 1. Renk Paleti — Çekirdek Marka

| Token | HEX | Frekans | Rol |
|---|---|---|---|
| `canvas` | `#DEE1D8` | 19 | Uygulama zemini. Beyaz değil, gri değil — sage tonlu kırık beyaz |
| `card` | `#FFFFFF` | 75 | Tüm içerik kartları, tablolar, paneller, modallar |
| `sage-primary` | `#8E9A77` | — | Marka ana yeşili (katalog PDF'inden örneklendi) |
| `sage-dark` | `#707D5C` | 7 | Sidebar zemini, koyu bantlar, hover |
| `sage-deep` | `#5B6749` | **69** | **Fiili birincil aksiyon rengi.** Buton dolgusu, aktif nav, focus ring |
| `sage-secondary` | `#576243` | 22 | İkincil vurgu, koyu metin üzeri sage |
| `gold-accent` | `#8C8517` | — | Antik altın — CI mührü, premium onay anları |
| `gold-champagne` | `#F7E5A3` | — | Altın highlight (logo gradyanı) — çok seyrek |
| `text-main` | `#0F0F0F` | 19 | Gövde metni |
| `text-muted` | `#5A6250` | 30 | Etiket, açıklama, ikincil metin (sage tonlu gri) |
| `border-light` | `#C3CBB8` | 22 | Kart kenarlığı, input kenarlığı, ayraç |

### 1.1 Neden `#5B6749` birincil buton rengi?

`#8E9A77` marka yeşilidir ancak **beyaz metinle kontrast oranı 2.4:1** — WCAG AA'nın (4.5:1) çok altında. Stitch çıktıları bunu kendiliğinden çözmüş ve buton dolgusunda 69 kez `#5B6749` kullanmış (beyaz metinle **7.1:1**, AAA seviyesi).

**Karar:** `sage-primary #8E9A77` marka kimliği ve dekoratif yüzeyler için; `sage-deep #5B6749` tüm interaktif dolgular ve beyaz metin taşıyan yüzeyler için kullanılır.

---

## 2. Yardımcı Renkler (Türetilmiş)

Stitch'in Material paletinden değil, marka paletinden türetilmiştir.

| Token | HEX | Rol |
|---|---|---|
| `surface-subtle` | `#F1F3EC` | Referans alanı zemini, mono chip zemini, kod arka planı |
| `row-rule` | `#E4E8DC` | Tablo satır ayraçları (kart kenarlığından bir ton açık) |
| `sage-hover` | `#7C8968` | Sidebar nav hover |
| `sage-active` | `#5B6749` | Sidebar nav aktif (zeminden koyu — basılı görünüm) |
| `clove-pink` | `#E8CFC9` | Mikro aksan. Yalnız RTL/bidi chip'leri. Kaynak: "diş kabuk rengi pembe" |

---

## 3. Durum Renkleri (Status Ramp)

Tüm tonlar sage ile uyumlandırıldı. **Saf kırmızı yok** — tehlike rengi terracotta.

| Durum | Metin | Zemin | Kullanım |
|---|---|---|---|
| `info` / Yeni | `#2F5155` | `#E0EAEA` | Yeni RFQ, yeni çeviri taslağı |
| `warning` / Bekliyor | `#6B5510` | `#F6EDCF` | Alıcı yanıtı bekleniyor, eksik alan, override |
| `progress` / İşlemde | `#4E6B43` | `#EAEEE3` | Görüşülüyor, teklif verildi |
| `success` / Kazanıldı | `#3D5535` | `#E3EBDB` | Kazanıldı, onaylandı, tamamlandı |
| `danger` / Kaybedildi | `#7A3521` | `#F5E3DC` | Kaybedildi, hata, limit aşımı, güncel değil |
| `neutral` / Eksik | `#5A6250` | `#FFFFFF` + 1px `#C3CBB8` | Eksik dize, numune yolda — bilinçli renksiz |

> **Kural:** Renk hiçbir zaman tek taşıyıcı değildir. Her rozet 6px nokta + **kelimeyi** birlikte gösterir (erişilebilirlik).

---

## 4. Tipografi

### 4.1 Font Ailesi — HTML'den Doğrulanmış

| Kullanım | Font | Kanıt |
|---|---|---|
| **Tüm arayüz (gövde + başlık)** | **Inter** | 11 dosyanın 10'unda `fonts.googleapis.com/css2?family=Inter:wght@100..900` |
| İkonlar | Material Symbols Outlined | Tüm admin ekranlarında |
| Mono (kod/referans) | IBM Plex Mono | Tasarım kararı — GTİP, RFQ ref, UN/LOCODE |

⚠ **Tespit edilen sapma:** Onaylanmış public site yönü **Fraunces** (serif başlık) + Inter (gövde) idi. Stitch çıktılarının hiçbirinde Fraunces yok; bir anasayfa varyantı `playfairDisplay` + `plusJakartaSans` yüklemiş.

**Karar önerisi:** Public sitede başlıklar için **Fraunces** geri getirilsin (marka premium konumlandırmasının taşıyıcısı), admin panelde **yalnızca Inter** kalsın. Playfair Display kullanılmasın — onaylı yönde yok. Bu karar sizin onayınızı bekliyor.

### 4.2 Tip Skalası

| Token | Boyut / Satır | Ağırlık | Harf aralığı | Kullanım |
|---|---|---|---|---|
| `display-lg` | 32 / 40 | 600 | -0.02em | Metrik değerleri, sayfa H1 (admin) |
| `headline-lg` | 24 / 32 | 600 | -0.015em | Bölüm başlıkları |
| `headline-md` | 20 / 28 | 600 | -0.01em | Sayfa başlığı (topbar) |
| `title` | 15 / 22 | 600 | 0 | Kart başlığı, ürün adı |
| `body` | 14 / 20 | 400 | 0 | Gövde metni |
| `body-sm` | 13 / 18 | 400 | 0 | Tablo hücreleri |
| `label` | 11 / 16 | 600 | 0.06em, UPPERCASE | Form etiketi, tablo başlığı, overline |
| `caption` | 11 / 16 | 400 | 0 | Yardım metni, meta satırı |
| `body-ar` | **15** / 24 | 400 | 0 | **Arapça bir kademe büyük** — okunabilirlik |

### 4.3 Sayısal Kurallar — ZORUNLU

```
font-variant-numeric: tabular-nums lining-nums;
```

**Tüm sayılarda mecburi:** metrikler, ağırlıklar, ölçüler, tonaj, para, tarih, yüzde, karakter sayacı, dosya boyutu. Tablodaki her rakam sütunu dikey hizalanmalı — panelin tüm tipografik iddiası budur.

**Türkçe sayı formatı:** yüzde işareti önde (`%84`), binlik ayracı nokta (`1.240`), ondalık ayracı virgül (`%1,5` · `1,8 MB`), tarih `gg.aa.yyyy`.

---

## 5. Geometri ve Uzay

| Token | Değer |
|---|---|
| Radius — kart, input, buton | `6px` |
| Radius — sürükle-bırak alanı, modal | `8px` |
| Radius — rozet, chip | `4px` (**asla 999px değil**) |
| Spacing skalası | `4 · 8 · 12 · 16 · 20 · 24 · 32 · 40` |
| İçerik maks. genişlik | `1440px`, sayfa iç boşluğu `24px` |
| Form içerik kolonu | `720px` maks. |

### 5.1 Bileşen Ölçüleri

| Bileşen | Değer |
|---|---|
| Sidebar genişliği | `264px` (dar ekranda `72px` ikon rayı) |
| Topbar yüksekliği | `56px` |
| Nav öğesi | `40px`, radius 6, iki kenardan 8px içeri |
| Input yüksekliği | `40px` (admin) · `44px` (public form) |
| Textarea min | `96px`, otomatik büyür |
| Tablo satırı | `36 / 44 / 56px` (Sıkı / Normal / Rahat) |
| Tablo başlığı | `40px`, **beyaz zemin** (gri başlık bandı yok) |
| Rozet / pill | `22px` yükseklik, radius 4, 0 8px padding |
| Alt aksiyon barı | `56px` |
| Toplu seçim barı | `56px` |

---

## 6. Yükseklik (Elevation) Stratejisi

**Gölge kullanılmaz.** Kırık beyaz zemin (`#DEE1D8`) üzerinde beyaz kart (`#FFFFFF`) yeterli parlaklık farkı yaratır.

| Katman | Uygulama |
|---|---|
| Kart | `1px solid #C3CBB8`, gölge yok |
| Yapışkan topbar (kaydırılmamış) | Gölge yok |
| Yapışkan topbar (kaydırılmış) | `0 6px 8px -8px rgba(58,66,48,0.16)` — sadece bir fısıltı |
| Modal / çekmece | `20%` `#0F0F0F` scrim + 1px kenarlık |

---

## 7. Etkileşim Durumları

| Durum | Kural |
|---|---|
| **Focus (global tek kural)** | `2px solid #5B6749`, `2px` offset — istisnasız her yerde |
| Nav hover | `#7C8968` |
| Nav aktif | `#5B6749` + solda `3px` `#DEE1D8` tam boy ray |
| Tablo satır hover | `#F1F3EC` |
| Tablo satır seçili | `#F1F3EC` + kalınlaşan durum rayı |
| Buton birincil | Dolgu `#5B6749`, metin `#FFFFFF` |
| Buton ikincil | Beyaz, `1px #C3CBB8`, metin `#0F0F0F` |
| Buton hayalet | Şeffaf, metin `#5B6749` |
| Buton yıkıcı | Metin `#7A3521`, dolgu yok |
| Input boş-zorunlu | `1px dashed #C3CBB8` + etiket yanında ochre nokta |
| Input hata | `1px #7A3521` + terracotta yardım metni |
| Geçiş süresi | `120ms ease-out` |

---

## 8. Çok Dillilik (i18n) — Tasarım Kuralları

| Dil | Yön | Özel kural |
|---|---|---|
| TR | LTR | **Nokta/noktasız i:** `lang="tr"` şart. Yoksa `İSTANBUL` → `istanbul` bozulur |
| EN | LTR | — |
| DE | LTR | Başlık kutuları %35 daha geniş yer ayırmalı; sabit yükseklikli başlık bandı yasak |
| AR | **RTL** | Tam yansıma: nav, tablo sütun sırası, ikon yönü, form etiket hizası, sayaç konumu |

**RTL uygulaması:** yalnızca `direction: rtl` yetmez. `dir="rtl" lang="ar"` + logical properties (`margin-inline-start`, `padding-inline-end`, `border-inline-start`) kullanılacak. Tailwind'de `rtl:` variant'ı aktif edilecek.

**Bidi izolasyonu:** Arapça metin içine gömülen Latin ürün adları ve sayılar (`Netted Bulb Garlic`, `400–500 g`) `<bdi>` ile sarılacak; aksi halde cümle sırası bozulur.

**Rakamlar:** dört dilde de Batı Arapça rakamları (0–9), tabular hizalı.

---

## 9. Tailwind Konfigürasyon Token'ları

`tailwind.config.ts` içinde `theme.extend` altında tanımlanacak anahtarlar:

**colors**
`canvas` · `card` · `sage.primary` · `sage.dark` · `sage.deep` · `sage.secondary` · `sage.hover` · `gold.accent` · `gold.champagne` · `text.main` · `text.muted` · `border.light` · `surface.subtle` · `row.rule` · `clove.pink` · `status.info.{fg,bg}` · `status.warning.{fg,bg}` · `status.progress.{fg,bg}` · `status.success.{fg,bg}` · `status.danger.{fg,bg}`

**fontFamily**
`sans` → Inter · `display` → Fraunces *(public, onay bekliyor)* · `mono` → IBM Plex Mono

**borderRadius**
`DEFAULT: 6px` · `lg: 8px` · `badge: 4px`

**spacing** — standart skala + `sidebar: 264px` · `sidebar-collapsed: 72px` · `topbar: 56px` · `actionbar: 56px`

**boxShadow**
`none` varsayılan · `scrolled: 0 6px 8px -8px rgba(58,66,48,0.16)`

**screens**
`sm: 390` · `md: 900` · `lg: 1280` · `xl: 1440`

---

## 10. Yasaklar

Tasarım incelemesinde otomatik ret sebebi:

- ❌ Emoji — bayrak emojisi dahil (Windows'ta tutarsız render). Bayraklar **flat vector chip** olarak, `16×12px`, radius 2, `1px #C3CBB8` kenarlıkla
- ❌ `999px` / tam yuvarlak rozet — şablon görünümünün tek en büyük sebebi
- ❌ Gri tablo başlık bandı — başlık **beyaz**
- ❌ Zebra şeritli tablo
- ❌ Gradyan, glassmorphism, neon
- ❌ Karikatür sarımsak ikonu, maskot, illüstrasyon
- ❌ Ağır gölge
- ❌ Sayaç animasyonu (count-up)
- ❌ Bildirim çanında kırmızı nokta — günlük özet var, anlık ping yok
- ❌ Admin panelde serif — yalnızca etiketli "Site Önizlemesi" bloğunda serbest
- ❌ Saf kırmızı (`#FF0000`, `#BA1A1A`) — terracotta `#7A3521` kullanılır

---

## 11. Stitch Material Token'ları — Kullanılmayacak

Referans amaçlı kaydedilmiştir. `DESIGN.md` dosyalarındaki şu token ailesi **projeye alınmayacaktır:**

`surface-*` · `on-surface-*` · `primary-container` · `secondary-fixed-dim` · `tertiary-*` · `inverse-*` · `error-container` ve `#f8faf1`, `#dae8c0`, `#becba7`, `#d7e5bf`, `#ba1a1a`, `#93000a`, `#191d17`, `#e1e4db`, `#ecefe6`, `#f2f5eb` renkleri.

Bunlar Stitch'in Material Design 3 tema üreticisinin çıktısıdır, markanın değil. Yalnızca §1–§3'teki palet geçerlidir.
