using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Dashboard;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Panel ana ekranının özet şeridi. Tek uç, tek çağrı.
///
/// NEDEN TEK UÇ: ana ekran açılışta beş ayrı sayıyı birden gösteriyor. Her metrik
/// için ayrı uç açmak, sayfanın ilk boyanmasını en yavaş çağrıya bağlar ve
/// metriklerin birbirine göre TUTARSIZ anlara ait olmasına yol açar (talep sayısı
/// bir andan, açık değer başka bir andan). Buradaki sayılar aynı istekte,
/// birbirini takip eden iki sorgudan üretilir.
///
/// SORGU BÜTÇESİ: iki sorgu (RFQ + ürün). RFQ tarafındaki tüm metrikler
/// (toplam, bekleyen, en eski bekleyenin yaşı, açık değer, ton hacmi, Won/Lost)
/// TEK gruplu sorgudan türetilir; ayrıntı GetMetrics içinde açıklanmıştır.
/// Soft-delete edilmiş kayıtlar global query filter tarafından zaten düşürülür.
///
/// DİL KAPSAMASI BURADA YOK: /api/translations/coverage aynı işi dil × durum
/// kırılımıyla zaten yapıyor. Panel iki ucu paralel çağırır; kopyalanmış bir
/// kapsama hesabı iki yerde ayrışırdı.
/// </summary>
[ApiController]
[Route("api/[controller]")]
// Public katalog uclari henuz yazilmadi: bu controller tamamen panel icidir.
[Authorize(Policy = AuthorizationPolicies.AdminPanel)]
public class DashboardController(AppDbContext db) : ControllerBase
{
    /// <summary>
    /// Kapanmamış durumlar. QuoteRequestsController'daki ClosedStatuses'ün tümleyeni;
    /// orada kapanış damgalanır, burada kapanmamışlar toplanır.
    /// </summary>
    private static readonly QuoteRequestStatus[] OpenStatuses =
    [
        QuoteRequestStatus.New,
        QuoteRequestStatus.UnderReview,
        QuoteRequestStatus.OnHold,
        QuoteRequestStatus.SampleSent,
        QuoteRequestStatus.Quoted
    ];

    /// <summary>
    /// "Sizde bekleyen" iş. AÇIK olmakla aynı şey değildir: numunesi gönderilmiş
    /// ya da teklifi verilmiş bir talep açıktır ama topu karşı taraftadır.
    /// Ana ekrandaki gecikme uyarısı yalnızca bu ikisine bakar.
    /// </summary>
    private static readonly QuoteRequestStatus[] PendingStatuses =
    [
        QuoteRequestStatus.New,
        QuoteRequestStatus.UnderReview
    ];

    /// <summary>
    /// Ana ekranın tüm sayıları.
    /// </summary>
    [HttpGet("metrics")]
    [ProducesResponseType(typeof(DashboardMetricsDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<DashboardMetricsDto>> GetMetrics(CancellationToken ct)
    {
        // ── SORGU 1/2: RFQ tarafının TAMAMI ──
        //
        // (Status, VolumeUnit) ikilisine göre gruplanır. İkinci boyut hacim metriği
        // için zorunlu: yalnızca MetricTon satırları toplanabiliyor (bkz.
        // DashboardPendingVolumeDto), yani birim kırılımı olmadan "ton toplamı" ile
        // "farklı birimdeki talep sayısı" ayrıştırılamaz.
        //
        // Gruplama iki boyutlu olsa da satır sayısı en fazla 8 durum × 4 birim = 32'dir;
        // SQL Server tarafında tek GROUP BY taraması, ağda 32 küçük satır. Alternatif
        // olan "metrik başına bir sorgu" altı ayrı tam tablo taraması demekti.
        //
        // Aynı sorgudan çıkan Min(CreatedAt), en eski bekleyenin yaşını da veriyor;
        // ayrıca bir MIN sorgusu atmaya gerek kalmıyor.
        var rfqBuckets = await db.QuoteRequests.AsNoTracking()
            .GroupBy(x => new { x.Status, x.VolumeUnit })
            .Select(g => new RfqBucket(
                g.Key.Status,
                g.Key.VolumeUnit,
                g.Count(),
                // SQL SUM null'ları atlar: değeri girilmemiş talep toplamı 0'a çekmez.
                g.Sum(x => x.EstimatedValueEur),
                // Toplamı KAÇ talebin beslediği. Count(predicate) yerine koşullu toplam:
                // her sağlayıcıda SUM(CASE WHEN ... THEN 1 ELSE 0 END) olarak çevrilir.
                g.Sum(x => x.EstimatedValueEur != null ? 1 : 0),
                g.Sum(x => x.VolumeAmount),
                g.Min(x => x.CreatedAt)))
            .ToListAsync(ct);

        // ── SORGU 2/2: ürün durum dağılımı ──
        // Ürünün global query filter'ı soft-delete edilmişleri ve silinmiş kategoriye
        // bağlı olanları zaten düşürüyor (AppDbContext.ExplicitlyFilteredTypes).
        var productBuckets = await db.Products.AsNoTracking()
            .GroupBy(p => p.Status)
            .Select(g => new { Status = g.Key, Count = g.Count() })
            .ToListAsync(ct);

        // ── Buradan sonrası bellek içi toplama: 32 satırın üzerinde dolaşmak ──

        var openBuckets = rfqBuckets.Where(b => OpenStatuses.Contains(b.Status)).ToList();
        var pendingBuckets = rfqBuckets.Where(b => PendingStatuses.Contains(b.Status)).ToList();

        int CountOf(QuoteRequestStatus status) =>
            rfqBuckets.Where(b => b.Status == status).Sum(b => b.Count);

        // Bekleyen talep yoksa "0 gün" DEĞİL, null döner: sıfır gün "bugün geldi"
        // demektir, "bekleyen yok" demek değildir. İstemci null'ı "—" olarak basar.
        var oldestPendingCreatedAt = pendingBuckets.Count == 0
            ? (DateTime?)null
            : pendingBuckets.Min(b => b.OldestCreatedAt);

        var rfq = new DashboardRfqMetricsDto(
            TotalCount: rfqBuckets.Sum(b => b.Count),
            NewCount: CountOf(QuoteRequestStatus.New),
            PendingCount: pendingBuckets.Sum(b => b.Count),
            OldestPendingCreatedAt: oldestPendingCreatedAt,
            // Yaş sunucu saatiyle ölçülür; CreatedAt de UTC damgalıdır.
            OldestPendingAgeInDays: oldestPendingCreatedAt is { } oldest
                ? (int)(DateTime.UtcNow - oldest).TotalDays
                : null,
            // Sekiz durumun tamamı, adedi sıfır olanlar dahil, enum tanım
            // (= yaşam döngüsü) sırasında.
            StatusBreakdown: Enum.GetValues<QuoteRequestStatus>()
                .Select(s => new DashboardStatusCountDto(s, CountOf(s)))
                .ToList(),
            WonCount: CountOf(QuoteRequestStatus.Won),
            LostCount: CountOf(QuoteRequestStatus.Lost),
            IrrelevantCount: CountOf(QuoteRequestStatus.Irrelevant));

        var pipeline = new DashboardPipelineMetricsDto(
            OpenCount: openBuckets.Sum(b => b.Count),
            // Hiç değer girilmemişse toplam 0'dır; ValuedOpenCount da 0 olacağı için
            // istemci tutar yerine "—" gösterebilir.
            EstimatedValueEur: openBuckets.Sum(b => b.EstimatedValueSum ?? 0m),
            ValuedOpenCount: openBuckets.Sum(b => b.ValuedCount));

        // Hacim: SADECE ton cinsinden girilmiş açık talepler toplanır.
        // Kg/FCL satırları çevrilmez, sayı olarak ayrıca taşınır — gerekçe
        // DashboardPendingVolumeDto özetinde.
        var tonBuckets = openBuckets.Where(b => b.VolumeUnit == VolumeUnit.MetricTon).ToList();

        var pendingVolume = new DashboardPendingVolumeDto(
            MetricTonTotal: tonBuckets.Sum(b => b.VolumeAmountSum),
            MetricTonRequestCount: tonBuckets.Sum(b => b.Count),
            OtherUnitRequestCount: openBuckets
                .Where(b => b.VolumeUnit != VolumeUnit.MetricTon)
                .Sum(b => b.Count));

        int ProductCountOf(ProductStatus status) =>
            productBuckets.FirstOrDefault(b => b.Status == status)?.Count ?? 0;

        var products = new DashboardProductMetricsDto(
            TotalCount: productBuckets.Sum(b => b.Count),
            DraftCount: ProductCountOf(ProductStatus.Draft),
            PublishedCount: ProductCountOf(ProductStatus.Published),
            ArchivedCount: ProductCountOf(ProductStatus.Archived));

        return Ok(new DashboardMetricsDto(rfq, pipeline, pendingVolume, products, DateTime.UtcNow));
    }

    /// <summary>
    /// Analitik bölümü: eğilim, ürün talebi, ülke ve dil dağılımı.
    ///
    /// SORGU BÜTÇESİ: dört sorgu, hepsi son 12 ayla sınırlı.
    ///   1. Penceredeki taleplerin (CreatedAt, CountryId, SubmittedLanguageId)
    ///      üçlüsü — eğilim, ülke ve dil dağılımı bu TEK listeden bellekte
    ///      türetilir. Talep tablosu küçüktür (yılda birkaç yüz kayıt), üç ayrı
    ///      GROUP BY sorgusu yerine bir taramanın üzerinde dolaşmak daha ucuz
    ///      ve üç metrik aynı ANIN görüntüsü olur.
    ///   2. Ürün kalemleri gruplu (ürün başına talep adedi, ilk 5).
    ///   3–4. Ülke ve dil adları — yalnızca dağılımda geçen kimlikler için.
    ///
    /// NEDEN 12 AY: panelin sorusu "son dönemde ne oluyor"; tüm zamanların
    /// toplamı zaten /metrics'te. Pencere sabit, çünkü tarih aralığını
    /// parametre yapmak filtre arayüzü ister ve o arayüz henüz yok.
    /// </summary>
    [HttpGet("analytics")]
    [ProducesResponseType(typeof(DashboardAnalyticsDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<DashboardAnalyticsDto>> GetAnalytics(CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var today = DateOnly.FromDateTime(now);

        // Aylık eksen: bu ay dahil geriye 12 ay. Haftalık: bu hafta dahil 12 hafta.
        // Pencere başı, iki eksenin daha erken olanıdır ki tek sorgu ikisini de beslesin.
        var monthStart = new DateOnly(today.Year, today.Month, 1).AddMonths(-11);
        var weekStart = StartOfIsoWeek(today).AddDays(-7 * 11);
        var windowStart = monthStart < weekStart ? monthStart : weekStart;
        var windowStartUtc = windowStart.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);

        // ── SORGU 1/4: penceredeki talepler ──
        var requests = await db.QuoteRequests.AsNoTracking()
            .Where(q => q.CreatedAt >= windowStartUtc)
            .Select(q => new RequestStamp(q.CreatedAt, q.CountryId, q.SubmittedLanguageId))
            .ToListAsync(ct);

        // ── Eğilim: her dönem, sıfırlar dahil ──
        var weekly = Enumerable.Range(0, 12)
            .Select(i => weekStart.AddDays(7 * i))
            .Select(start =>
            {
                var end = start.AddDays(7);
                var count = requests.Count(r =>
                    DateOnly.FromDateTime(r.CreatedAt) >= start &&
                    DateOnly.FromDateTime(r.CreatedAt) < end);
                return new DashboardTrendPointDto(start, count);
            })
            .ToList();

        var monthly = Enumerable.Range(0, 12)
            .Select(i => monthStart.AddMonths(i))
            .Select(start =>
            {
                var end = start.AddMonths(1);
                var count = requests.Count(r =>
                    DateOnly.FromDateTime(r.CreatedAt) >= start &&
                    DateOnly.FromDateTime(r.CreatedAt) < end);
                return new DashboardTrendPointDto(start, count);
            })
            .ToList();

        // Ülke/dil dağılımı ile ürün sıralaması AYLIK pencereye göre: haftalık
        // pencere daha dar ve "son 12 ayda en çok isteyen ülke" sorusunun
        // doğal kapsamı 12 aydır.
        var inMonthlyWindow = requests
            .Where(r => DateOnly.FromDateTime(r.CreatedAt) >= monthStart)
            .ToList();

        // ── SORGU 2/4: ürün talebi ──
        // Bir talepte aynı ürün iki kez seçilemez (form onay kutusu), dolayısıyla
        // kalem adedi = o ürünü isteyen talep adedi.
        var monthStartUtc = monthStart.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
        // Gruplu projeksiyon ANONİM tipe: EF Core, GroupBy sonucunu konumsal
        // record kurucusuna çeviremiyor (ölçüldü: "could not be translated").
        // DTO bellekte kurulur; SQL'e giden şey yalnızca gruplama ve sayım.
        var topProductRows = await db.QuoteRequestItems.AsNoTracking()
            .Where(i => i.QuoteRequest.CreatedAt >= monthStartUtc)
            .GroupBy(i => new { i.ProductId, i.Product.Sku, i.Product.Slug })
            .Select(g => new
            {
                g.Key.ProductId,
                g.Key.Sku,
                g.Key.Slug,
                RequestCount = g.Count(),
            })
            .OrderByDescending(p => p.RequestCount)
            .ThenBy(p => p.Sku)
            .Take(5)
            .ToListAsync(ct);

        var topProducts = topProductRows
            .Select(p => new DashboardProductDemandDto(p.ProductId, p.Sku, p.Slug, p.RequestCount))
            .ToList();

        // ── Ülke dağılımı ──
        var countryCounts = inMonthlyWindow
            .GroupBy(r => r.CountryId)
            .ToDictionary(g => g.Key, g => g.Count());

        // ── SORGU 3/4: ülke adları (yalnızca geçenler) ──
        var countryIds = countryCounts.Keys.ToArray();
        var countryNames = countryIds.Length == 0
            ? []
            : await db.Countries.AsNoTracking()
                .Where(c => countryIds.Contains(c.Id))
                .Select(c => new { c.Id, c.IsoAlpha2, c.NameTr })
                .ToListAsync(ct);

        var countries = countryNames
            .Select(c => new DashboardCountryDemandDto(c.Id, c.IsoAlpha2, c.NameTr, countryCounts[c.Id]))
            .OrderByDescending(c => c.RequestCount)
            .ThenBy(c => c.NameTr)
            .ToList();

        // ── Dil dağılımı ──
        // SubmittedLanguageId null olabilir (eski/elle girilmiş kayıt). O satır
        // "?" koduyla taşınır ve panelde "bilinmiyor" diye görünür — düşürülürse
        // dağılım toplamı talep toplamıyla tutmaz ve okuyucu farkı açıklayamaz.
        // Sözlük yalnızca DOLU kimliklerle kurulur: Dictionary<int?,…> null
        // anahtarı ne eklemede ne aramada kabul eder (TryGetValue(null) bile
        // ArgumentNullException atıyor — ölçüldü). Bilinmeyen dil ayrı sayılır.
        var languageCounts = inMonthlyWindow
            .Where(r => r.SubmittedLanguageId.HasValue)
            .GroupBy(r => r.SubmittedLanguageId!.Value)
            .ToDictionary(g => g.Key, g => g.Count());

        var unknownLanguageCount = inMonthlyWindow.Count(r => !r.SubmittedLanguageId.HasValue);

        // ── SORGU 4/4: dil adları ──
        var languageIds = languageCounts.Keys.ToArray();
        var languageNames = languageIds.Length == 0
            ? []
            : await db.Languages.AsNoTracking()
                .Where(l => languageIds.Contains(l.Id))
                .Select(l => new { l.Id, l.Code, l.NativeName })
                .ToListAsync(ct);

        var languages = languageNames
            .Select(l => new DashboardLanguageDemandDto(l.Code, l.NativeName, languageCounts[l.Id]))
            .ToList();

        if (unknownLanguageCount > 0)
            languages.Add(new DashboardLanguageDemandDto("?", "Bilinmiyor", unknownLanguageCount));

        languages = languages
            .OrderByDescending(l => l.RequestCount)
            .ThenBy(l => l.Code)
            .ToList();

        return Ok(new DashboardAnalyticsDto(
            new DashboardTrendDto(weekly, monthly),
            topProducts,
            countries,
            languages,
            windowStartUtc,
            inMonthlyWindow.Count,
            now));
    }

    /// <summary>ISO 8601 hafta başı: pazartesi.</summary>
    private static DateOnly StartOfIsoWeek(DateOnly date)
    {
        // DayOfWeek: Sunday=0 … Saturday=6. Pazartesiden uzaklık: (gün + 6) % 7.
        var offset = ((int)date.DayOfWeek + 6) % 7;
        return date.AddDays(-offset);
    }

    /// <summary>Pencere sorgusunun satırı — dışarı sızmaz.</summary>
    private sealed record RequestStamp(DateTime CreatedAt, int CountryId, int? SubmittedLanguageId);

    /// <summary>
    /// Gruplu RFQ sorgusunun satırı — dışarı sızmaz, DTO değildir.
    /// EF projeksiyonunda kullanıldığı için konumsal record: sütun sırası
    /// SELECT sırasıyla birebir eşleşir.
    /// </summary>
    private sealed record RfqBucket(
        QuoteRequestStatus Status,
        VolumeUnit VolumeUnit,
        int Count,
        decimal? EstimatedValueSum,
        int ValuedCount,
        decimal VolumeAmountSum,
        DateTime OldestCreatedAt);
}
