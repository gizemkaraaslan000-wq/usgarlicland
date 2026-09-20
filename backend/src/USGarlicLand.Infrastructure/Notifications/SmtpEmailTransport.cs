using MailKit.Net.Smtp;
using MailKit.Security;
using MimeKit;
using USGarlicLand.Domain.Entities;

namespace USGarlicLand.Infrastructure.Notifications;

/// <summary>
/// Tek bir e-postayı SMTP ile gönderir. Kuyruğu bilmez, yeniden denemeyi
/// bilmez — onlar <see cref="EmailDispatcher"/>'ın işi.
///
/// ── NEDEN MailKit ────────────────────────────────────────────────────────
/// `System.Net.Mail.SmtpClient` Microsoft tarafından yeni geliştirmeler için
/// önerilmiyor: STARTTLS pazarlığı üzerinde denetim vermiyor ve modern kimlik
/// doğrulamayı desteklemiyor. Kasa E-Bulten §4.7 teslimat itibarını ayrı bir
/// madde yapıyor; itibarın ilk şartı bağlantının doğru kurulması.
/// </summary>
public sealed class SmtpEmailTransport
{
    /// <summary>Gönderir. Başarısızsa hata metni döner; FIRLATMAZ.</summary>
    public async Task<string?> TrySendAsync(
        SmtpOptions options,
        OutboundEmail email,
        CancellationToken ct)
    {
        // Dağıtıcı bu metodu yalnızca IsConfigured true iken çağırıyor; yine de
        // sözleşme burada da duruyor — ileride başka bir çağıran olabilir.
        if (string.IsNullOrWhiteSpace(options.Host) || string.IsNullOrWhiteSpace(options.FromAddress))
            return "SMTP yapılandırması eksik (Host veya FromAddress).";

        try
        {
            var mime = new MimeMessage();
            mime.From.Add(new MailboxAddress(options.FromName ?? string.Empty, options.FromAddress));
            mime.To.Add(MailboxAddress.Parse(email.To));
            mime.Subject = email.Subject;

            if (email.ReplyTo is { Length: > 0 })
            {
                /*
                 * Yanıt adresi ziyaretçiden geliyor ve bozuk olabilir.
                 * Ayrıştırılamıyorsa e-postanın TAMAMINI düşürmek yerine
                 * yalnızca bu başlık atlanır — bildirim yöneticiye yine
                 * ulaşsın, "Yanıtla" düğmesi çalışmasa da.
                 */
                if (MailboxAddress.TryParse(email.ReplyTo, out var replyTo))
                    mime.ReplyTo.Add(replyTo);
            }

            // Yalnızca düz metin gövde — bkz. EmailMessage notu.
            mime.Body = new TextPart("plain") { Text = email.TextBody };

            using var client = new SmtpClient();

            await client.ConnectAsync(
                options.Host,
                options.Port,
                options.UseImplicitTls ? SecureSocketOptions.SslOnConnect : SecureSocketOptions.StartTls,
                ct);

            // Kimlik bilgisi verilmemişse doğrulama denenmez: bazı iç ağ
            // röleleri IP tabanlı yetkilendirme kullanır.
            if (!string.IsNullOrWhiteSpace(options.UserName))
                await client.AuthenticateAsync(options.UserName, options.Password ?? string.Empty, ct);

            await client.SendAsync(mime, ct);
            await client.DisconnectAsync(true, ct);

            return null;
        }
        catch (OperationCanceledException)
        {
            throw; // Kapanış sinyali hata değildir; dağıtıcı ele alır.
        }
        catch (Exception ex)
        {
            /*
             * Hata metni PANELDE gösteriliyor; yığın izi değil, tek satırlık
             * sebep saklanır. Uzun metin kolonu şişirir ve operatöre bir şey
             * anlatmaz.
             */
            var reason = ex.Message.Length > 400 ? ex.Message[..400] : ex.Message;
            return $"{ex.GetType().Name}: {reason}";
        }
    }
}
