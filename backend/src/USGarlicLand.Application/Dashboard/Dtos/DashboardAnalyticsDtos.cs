namespace USGarlicLand.Application.Dashboard;

/// <summary>
/// Panel ana ekranının analitik bölümü: zaman içinde talep eğilimi, en çok
/// istenen ürünler ve talebin coğrafi/dil dağılımı.
///
/// ── KAPSAM KURALI — DashboardDtos ile aynı ──────────────────────────────
/// Buraya YALNIZCA arkasında gerçek bir kayıt olan sayı girer. Tahmin, trend
/// ekstrapolasyonu ("gelecek ay +%12") ya da ağırlıklı skor ÜRETİLMEZ: elde
/// yalnızca gelen talep kayıtları var ve "öngörü" bu kayıtların dürüst
/// dökümüdür — bir modelin uydurduğu sayı değil.
///
/// ── SIFIRLAR TAŞINIR ────────────────────────────────────────────────────
/// Eğilim serileri her dönemi DÖNDÜRÜR, adedi sıfır olanlar dahil. Boş
/// dönemler atlansaydı grafikte ay atlamaları görünmez olur ve okuyucu iki
/// komşu sütunu ardışık sanırdı.
/// </summary>
/// <param name="Trend">Haftalık ve aylık talep adetleri, en eskiden yeniye.</param>
/// <param name="TopProducts">En çok istenen ürünler, adede göre azalan. En fazla 5.</param>
/// <param name="Countries">Ülke başına talep adedi, azalan. Talep almamış ülke listelenmez.</param>
/// <param name="Languages">Formun gönderildiği dile göre adet, azalan.</param>
/// <param name="WindowStartUtc">Eğilim penceresinin başı — grafiğin "son 12 ay" alt yazısı buradan.</param>
/// <param name="TotalInWindow">Penceredeki toplam talep. Yüzde hesabının paydası.</param>
/// <param name="GeneratedAt">Sunucu okuma anı (UTC).</param>
public record DashboardAnalyticsDto(
    DashboardTrendDto Trend,
    IReadOnlyList<DashboardProductDemandDto> TopProducts,
    IReadOnlyList<DashboardCountryDemandDto> Countries,
    IReadOnlyList<DashboardLanguageDemandDto> Languages,
    DateTime WindowStartUtc,
    int TotalInWindow,
    DateTime GeneratedAt);

/// <summary>
/// İki çözünürlük, tek pencere: son 12 hafta ve son 12 ay. İkisi de aynı
/// kayıtlardan üretilir; panel sekmesi hangisini gösterirse göstersin
/// toplamlar tutarlıdır.
/// </summary>
public record DashboardTrendDto(
    IReadOnlyList<DashboardTrendPointDto> Weekly,
    IReadOnlyList<DashboardTrendPointDto> Monthly);

/// <param name="PeriodStart">Dönem başlangıcı (UTC gün). Hafta için pazartesi, ay için ayın 1'i.</param>
/// <param name="Count">O dönemde gelen talep adedi.</param>
public record DashboardTrendPointDto(DateOnly PeriodStart, int Count);

/// <param name="RequestCount">Bu ürünün geçtiği FARKLI talep sayısı — aynı talepte iki kez seçilemez, kalem sayısı = talep sayısı.</param>
public record DashboardProductDemandDto(
    int ProductId,
    string Sku,
    string Slug,
    int RequestCount);

public record DashboardCountryDemandDto(
    int CountryId,
    string IsoAlpha2,
    string NameTr,
    int RequestCount);

/// <param name="Code">Dil kodu; formun dili kaydedilmemişse "?" — o satır "bilinmiyor" olarak gösterilir, gizlenmez.</param>
public record DashboardLanguageDemandDto(
    string Code,
    string NativeName,
    int RequestCount);
