using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;

namespace USGarlicLand.Infrastructure.Notifications;

/// <summary>
/// Kuyruğu boşaltan arka plan işi — kasa E-Bulten §4.4, §13 ("IHostedService").
///
/// ── TEK TEK, SIRAYLA ─────────────────────────────────────────────────────
/// Kasa §4.6: her alıcıya AYRI e-posta. Kuyrukta zaten alıcı başına bir satır
/// var; burada paralel gönderim de YAPILMIYOR — çoğu SMTP sağlayıcısı eş
/// zamanlı bağlantıyı sınırlar ve aşmak teslimat itibarını (§4.7) bozar.
///
/// ── ÜSTEL GERİ ÇEKİLME ───────────────────────────────────────────────────
/// Başarısız satır hemen tekrar denenmez: 1, 2, 4, 8… dakika. Sunucu
/// kapalıyken saniyede bir denemek ne bize ne karşı tarafa fayda sağlar ve
/// bazı sağlayıcılar bunu kötüye kullanım sayar.
///
/// ── SÜRESİ DOLAN VAZGEÇİLİR, SİLİNMEZ ────────────────────────────────────
/// Satır kalır ve panelde "gönderilemedi" olarak görünür. Silmek, kimseye
/// ulaşmayan bir e-postanın izini yok etmek olurdu.
///
/// ── YAPILANDIRMA YOKSA HİÇ ÇALIŞMAZ ──────────────────────────────────────
/// SMTP tanımlı değilse iş başlar, bir kez uyarır ve durur. Boşuna dönen bir
/// döngü, günlüğü her 15 saniyede bir aynı uyarıyla doldururdu.
/// </summary>
public sealed class EmailDispatcher(
    IServiceScopeFactory scopeFactory,
    SmtpEmailTransport transport,
    IOptions<EmailOptions> options,
    ILogger<EmailDispatcher> logger) : BackgroundService
{
    private readonly EmailOptions _options = options.Value;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!_options.Smtp.IsConfigured)
        {
            logger.LogWarning(
                "E-posta dağıtıcısı BAŞLAMADI: SMTP yapılandırılmamış (Email:Smtp:Host ve "
                + "Email:Smtp:FromAddress gerekli). Kuyruğa yazılan e-postalar gönderilmeyecek.");
            return;
        }

        if (_options.MarketingSmtp is null || !_options.MarketingSmtp.IsConfigured)
        {
            // Kasa §4.7: ayrı yol olmaması bir RİSK. Sessizce aynı yoldan
            // göndermek o riski görünmez kılardı.
            logger.LogWarning(
                "Pazarlama e-postası için ayrı SMTP profili YOK; işlem profili kullanılacak. "
                + "Toplu gönderim bu adresin teslimat itibarını etkileyebilir ve şifre "
                + "sıfırlama gibi kritik e-postalar da ulaşmayabilir (Email:MarketingSmtp).");
        }

        logger.LogInformation(
            "E-posta dağıtıcısı başladı. Sunucu: {Host}:{Port} · Gönderen: {From}",
            _options.Smtp.Host, _options.Smtp.Port, _options.Smtp.FromAddress);

        var delay = TimeSpan.FromSeconds(Math.Max(5, _options.PollSeconds));

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await RunOnceAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                /*
                 * Tur içindeki beklenmedik hata (veritabanı kesintisi gibi)
                 * İŞİ ÖLDÜRMEZ. Ölseydi uygulama yeniden başlatılana kadar
                 * hiçbir e-posta gitmezdi ve kimse fark etmezdi.
                 */
                logger.LogError(ex, "E-posta dağıtım turu başarısız; bir sonraki turda denenecek.");
            }

            try
            {
                await Task.Delay(delay, stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }
    }

    private async Task RunOnceAsync(CancellationToken ct)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var now = DateTime.UtcNow;

        // Süresi dolanlar ÖNCE kapatılır; denemeye bile girmezler.
        var expired = await db.OutboundEmails
            .Where(e => (e.Status == EmailStatus.Pending || e.Status == EmailStatus.Failed)
                     && e.ExpiresAt <= now)
            .ExecuteUpdateAsync(s => s
                .SetProperty(e => e.Status, EmailStatus.Abandoned)
                .SetProperty(e => e.LastError, "Geçerlilik süresi doldu; gönderilmedi."), ct);

        if (expired > 0)
            logger.LogWarning("{Count} e-postanın süresi doldu ve vazgeçildi.", expired);

        var batch = await db.OutboundEmails
            .Where(e => (e.Status == EmailStatus.Pending || e.Status == EmailStatus.Failed)
                     && e.NotBefore <= now)
            .OrderBy(e => e.CreatedAt)
            .Take(Math.Max(1, _options.BatchSize))
            .ToListAsync(ct);

        if (batch.Count == 0) return;

        foreach (var email in batch)
        {
            if (ct.IsCancellationRequested) break;

            var profile = email.Kind == EmailKind.Marketing && _options.MarketingSmtp?.IsConfigured == true
                ? _options.MarketingSmtp
                : _options.Smtp;

            email.AttemptCount++;
            email.LastAttemptAt = DateTime.UtcNow;

            var error = await transport.TrySendAsync(profile, email, ct);

            if (error is null)
            {
                email.Status = EmailStatus.Sent;
                email.SentAt = DateTime.UtcNow;
                email.LastError = null;
                continue;
            }

            email.LastError = error;

            if (email.AttemptCount >= Math.Max(1, _options.MaxAttempts))
            {
                email.Status = EmailStatus.Abandoned;
                logger.LogError(
                    "E-posta {Id} {Attempts} denemede gönderilemedi, vazgeçildi. Alıcı: {To} · Sebep: {Error}",
                    email.Id, email.AttemptCount, email.To, error);
                continue;
            }

            email.Status = EmailStatus.Failed;

            // 1, 2, 4, 8… dakika. Üs deneme sayısından geliyor.
            var backoff = TimeSpan.FromMinutes(Math.Pow(2, email.AttemptCount - 1));
            email.NotBefore = DateTime.UtcNow.Add(backoff);

            logger.LogWarning(
                "E-posta {Id} gönderilemedi ({Attempt}. deneme), {Minutes} dk sonra tekrar. Sebep: {Error}",
                email.Id, email.AttemptCount, backoff.TotalMinutes, error);
        }

        await db.SaveChangesAsync(ct);
    }
}
