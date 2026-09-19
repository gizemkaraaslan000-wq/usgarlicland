using Microsoft.Extensions.Logging;
using USGarlicLand.Application.Notifications;

namespace USGarlicLand.Infrastructure.Notifications;

/// <summary>
/// Geçici gönderici: e-postayı GÖNDERMEZ, günlüğe yazar.
///
/// SMTP kimlik bilgisi gelene kadar tek uygulama budur. IsConfigured=false
/// döndürür ki panel "bildirim e-postası kapalı" diyebilsin; hiçbir yerde
/// "gönderildi" izlenimi oluşmaz.
///
/// Değiştirilecek tek yer: Program.cs'teki DI kaydı. Yerine gelecek SMTP
/// uygulaması aynı sözleşmeyi (fırlatmaz, bool döner) korumalı ve kasanın
/// ASP.NET notu gereği IHostedService kuyruğuyla çalışmalıdır — istek
/// iş parçacığında SMTP beklenmez.
///
/// Gövde günlüğe TAM yazılmaz: ziyaretçi mesajı kişisel veri taşır ve
/// günlükler uzun süre saklanır. Yalnızca alıcı, konu ve uzunluk.
/// </summary>
public sealed class LoggingEmailSender(ILogger<LoggingEmailSender> logger) : IEmailSender
{
    public bool IsConfigured => false;

    public Task<bool> SendAsync(EmailMessage message, CancellationToken ct = default)
    {
        logger.LogInformation(
            "E-posta GÖNDERİLMEDİ (SMTP yapılandırılmamış). Alıcı: {To} · Konu: {Subject} · Gövde: {Length} karakter · Yanıt: {ReplyTo}",
            message.To, message.Subject, message.TextBody.Length, message.ReplyTo ?? "-");

        return Task.FromResult(false);
    }
}
