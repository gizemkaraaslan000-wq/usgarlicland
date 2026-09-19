using Microsoft.EntityFrameworkCore;
using USGarlicLand.Infrastructure.Data;

namespace USGarlicLand.Api.Infrastructure;

/// <summary>
/// Bakım modunda public API'yi kapatır — kasa: Bakim-Modu §8.
///
/// ── NEDEN API DE KAPANIYOR ───────────────────────────────────────────────
/// Kasa §8: "Tüm API yanıtları bakım sırasında 503 + { bakim: true, ... }".
/// Siteyi kapatıp API'yi açık bırakmak, bakım sebebiyle tutarsız olabilecek
/// veriyi üçüncü taraflara servis etmeye devam etmek demektir.
///
/// ── PANEL KAPANMAZ (§4.1) ────────────────────────────────────────────────
/// Yalnızca `/api/public/*` kapanır. Panel uçları (`/api/products`,
/// `/api/auth/*`, `/api/maintenance` …) açık kalır; yönetici siteyi kapatıp
/// çalışmaya devam edebilmelidir.
///
/// ── İKİ UÇ MUAF ──────────────────────────────────────────────────────────
///  • `/api/public/maintenance` — siteyi kapatan vekil durumu buradan öğrenir.
///    Kapatılsaydı vekil bakımı hiç göremez ve site açık kalırdı.
///  • `/api/public/translations/*` — bakım sayfasının kendisi bu pakete
///    dokunmaz ama panelin önizlemesi ve dil şeridi dokunur.
///
/// ── YÖNLENDİRME YOK (§4.2) ───────────────────────────────────────────────
/// İstenen adreste 503 döner. `Retry-After` tahmini bitişten üretilir.
/// </summary>
public class MaintenanceGateMiddleware(RequestDelegate next, ILogger<MaintenanceGateMiddleware> logger)
{
    private static readonly string[] ExemptPaths =
    [
        "/api/public/maintenance",
        "/api/public/translations",
    ];

    public async Task InvokeAsync(HttpContext context, AppDbContext db)
    {
        var path = context.Request.Path.Value ?? string.Empty;

        if (!path.StartsWith("/api/public", StringComparison.OrdinalIgnoreCase)
            || ExemptPaths.Any(p => path.StartsWith(p, StringComparison.OrdinalIgnoreCase)))
        {
            await next(context);
            return;
        }

        /*
         * OTURUMLU İSTEK GEÇER — kasa §4.4.
         *
         * Yönetici bakım sırasında siteyi görebilmeli. Next vekili onu public
         * SAYFALARA alıyor; sayfanın veri çağrıları da geçmezse yönetici boş
         * bir kabuk görür ve §4.4'ün tek amacı ("yaptığım değişiklik doğru
         * görünüyor mu?") gerçekleşmez. Ölçüldü: kapalıyken anasayfa 90 KB
         * yerine 46 KB dönüyordu.
         *
         * Jetonun imzası BURADA doğrulanmış olur (UseAuthentication'dan sonra
         * çalışıyoruz), yani bu muafiyet tahmin edilemez. Yine de bir güvenlik
         * kararı değil: geçen istek zaten public, herkese açık veri döndürür.
         */
        if (context.User.Identity?.IsAuthenticated == true)
        {
            await next(context);
            return;
        }

        MaintenanceState state;

        try
        {
            state = await db.MaintenanceSettings.AsNoTracking()
                .Select(s => new MaintenanceState(s.IsEnabled, s.EstimatedEndUtc))
                .FirstOrDefaultAsync(context.RequestAborted)
                ?? new MaintenanceState(false, null);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            /*
             * Ayar OKUNAMIYORSA site AÇIK kalır.
             *
             * Ters karar ("okuyamadım, kapatayım") veritabanının kısa bir
             * kesintisinde tüm siteyi kapatırdı. Bakım modu bilinçli bir
             * karardır; arıza onu kendiliğinden veremez.
             */
            logger.LogWarning(ex, "Bakım modu ayarı okunamadı; public API açık bırakıldı.");
            await next(context);
            return;
        }

        if (!state.IsEnabled)
        {
            await next(context);
            return;
        }

        context.Response.StatusCode = StatusCodes.Status503ServiceUnavailable;

        // Kasa §4.2: "Mümkünse Retry-After başlığı da eklenir."
        // Tahmini bitiş geçmişte kaldıysa başlık yazılmaz: geçmiş bir tarih
        // istemciye "hemen tekrar dene" der ve döngü kurar.
        if (state.EstimatedEndUtc is { } end && end > DateTime.UtcNow)
        {
            var seconds = (int)Math.Ceiling((end - DateTime.UtcNow).TotalSeconds);
            context.Response.Headers.RetryAfter = seconds.ToString();
        }

        context.Response.Headers["X-Robots-Tag"] = "noindex";

        await context.Response.WriteAsJsonAsync(new
        {
            maintenance = true,
            message = "Site bakımda. Lütfen daha sonra tekrar deneyin.",
            // SpecifyKind: datetime2 sütununda saat dilimi yok, EF değeri
            // Unspecified verir ve JSON sonda "Z" olmadan yazılır. İstemci onu
            // YEREL saat sayar — üç saatlik kayma. Sütunda zaten UTC var;
            // burada yapılan tek şey bunu tele söylemek.
            estimatedEndUtc = state.EstimatedEndUtc is { } utc
                ? DateTime.SpecifyKind(utc, DateTimeKind.Utc)
                : (DateTime?)null,
        }, context.RequestAborted);
    }

    private record MaintenanceState(bool IsEnabled, DateTime? EstimatedEndUtc);
}
