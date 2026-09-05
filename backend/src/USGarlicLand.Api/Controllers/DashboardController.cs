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
