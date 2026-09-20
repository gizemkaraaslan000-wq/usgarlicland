using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using USGarlicLand.Application.Notifications;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;

namespace USGarlicLand.Infrastructure.Notifications;

/// <summary>
/// E-postayı KUYRUĞA yazar; göndermeyi <see cref="EmailDispatcher"/> yapar.
///
/// ── NEDEN İSTEK İÇİNDE GÖNDERİLMİYOR ─────────────────────────────────────
/// Kasa E-Bulten §13: "SmtpClient ile döngüde gönderim YAPMA." SMTP el
/// sıkışması saniyeler sürebilir ve karşı sunucu yavaşsa ziyaretçinin formu
/// o kadar bekler. Daha kötüsü: gönderim başarısız olursa ziyaretçinin
/// mesajı da kaydedilmemiş olabilir.
///
/// ── SMTP YOKKEN DE KUYRUĞA YAZAR ─────────────────────────────────────────
/// Yapılandırma eksikken satır yine açılır. İki sebep:
///  1. Panelde "şu e-postalar gönderilemedi" diye GÖRÜNÜR — günlüğe yazıp
///     unutmak, kimsenin bakmadığı bir yere yazmaktır.
///  2. SMTP tanımlandığında süresi dolmamış olanlar yola çıkar.
/// Süresi dolanlar dağıtıcı tarafından Abandoned işaretlenir; haftalar sonra
/// eski bir şifre sıfırlama e-postasının aniden gitmesi engellenir.
/// </summary>
public sealed class QueuedEmailSender(
    AppDbContext db,
    IOptions<EmailOptions> options,
    ILogger<QueuedEmailSender> logger) : IEmailSender
{
    private readonly EmailOptions _options = options.Value;

    public bool IsConfigured => _options.Smtp.IsConfigured;

    public async Task<bool> QueueAsync(EmailMessage message, CancellationToken ct = default)
    {
        try
        {
            var ttlHours = message.Kind == EmailKind.Marketing
                ? _options.MarketingTtlHours
                : _options.TransactionalTtlHours;

            var now = DateTime.UtcNow;

            db.OutboundEmails.Add(new OutboundEmail
            {
                To = message.To.Trim(),
                Subject = message.Subject,
                TextBody = message.TextBody,
                ReplyTo = string.IsNullOrWhiteSpace(message.ReplyTo) ? null : message.ReplyTo.Trim(),
                Kind = message.Kind,
                Status = EmailStatus.Pending,
                NotBefore = now,
                ExpiresAt = now.AddHours(ttlHours),
            });

            await db.SaveChangesAsync(ct);

            if (!IsConfigured)
            {
                /*
                 * Gövde günlüğe YAZILMAZ: ziyaretçi mesajı kişisel veri
                 * taşır ve günlükler uzun süre saklanır. Yalnızca alıcı,
                 * konu ve uzunluk.
                 */
                logger.LogWarning(
                    "E-posta kuyruğa alındı ama SMTP YAPILANDIRILMAMIŞ; gönderilmeyecek. "
                    + "Alıcı: {To} · Konu: {Subject} · Gövde: {Length} karakter",
                    message.To, message.Subject, message.TextBody.Length);
            }

            return true;
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            // Sözleşme gereği FIRLATMAZ: çağıranın kendi kaydı bundan
            // etkilenmemeli (kasa Mesajlar §4.3).
            logger.LogError(ex, "E-posta kuyruğa yazılamadı. Alıcı: {To}", message.To);
            return false;
        }
    }
}
