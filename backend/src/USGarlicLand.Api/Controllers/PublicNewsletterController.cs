using System.Security.Cryptography;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Content;
using USGarlicLand.Application.Notifications;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Bülten aboneliği — public uçlar (kasa: E-Bulten §8).
///
/// ── ÇİFT ONAY (§4.1) ─────────────────────────────────────────────────────
/// Adres girilir → doğrulama e-postası gider → tıklanınca `Active` olur.
/// Kasa: "Hem izni kanıtlar hem BAŞKASININ ADRESİNİN listeye yazılmasını
/// engeller." Doğrulanmamış adrese bülten GÖNDERİLMEZ.
///
/// ── ADRESİN LİSTEDE OLUP OLMADIĞI SIZDIRILMAZ (§8) ───────────────────────
/// "Her durumda AYNI yanıt." Yeni kayıt, mevcut kayıt, çıkmış kayıt — üçü de
/// aynı gövdeyi döndürür. Farklı yanıt vermek, formu "bu adres listede mi"
/// diye sorgulanabilen bir araca çevirirdi.
///
/// ── HIZ SINIRI (§8) ──────────────────────────────────────────────────────
/// "Form, BAŞKASININ ADRESİNE doğrulama e-postası göndürme aracı olabilir."
/// Public form kovası kullanılıyor.
/// </summary>
[ApiController]
[Route("api/public/newsletter")]
[AllowAnonymous]
public class PublicNewsletterController(
    AppDbContext db,
    IEmailSender emailSender,
    ILogger<PublicNewsletterController> logger) : ControllerBase
{
    /// <summary>Doğrulama bağlantısının ömrü. Kısa: eski bir bağlantı kanıt değildir.</summary>
    private static readonly TimeSpan ConfirmWindow = TimeSpan.FromDays(3);

    /// <summary>
    /// Abonelik formu gösterilebilir mi?
    ///
    /// ── NEDEN GEREKLİ ────────────────────────────────────────────────────
    /// Çift onay (§4.1) doğrulama e-postası göndermeyi gerektiriyor. SMTP
    /// yapılandırılmamışken form gösterilseydi ziyaretçiye "doğrulama
    /// e-postası gönderdik" denir, e-posta hiç gitmez ve abone sonsuza kadar
    /// onay bekler. Ziyaretçiye tutulamayacak bir söz vermektense formu HİÇ
    /// GÖSTERMEMEK doğru; panel neden gizlendiğini söylüyor.
    /// </summary>
    [HttpGet("status")]
    [ProducesResponseType(typeof(NewsletterAvailabilityDto), StatusCodes.Status200OK)]
    public ActionResult<NewsletterAvailabilityDto> GetStatus() =>
        Ok(new NewsletterAvailabilityDto(emailSender.IsConfigured));

    [HttpPost("subscribe")]
    [EnableRateLimiting("public-form")]
    [ProducesResponseType(typeof(NewsletterSubscribeResultDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<NewsletterSubscribeResultDto>> Subscribe(
        [FromBody] NewsletterSubscribeRequest request,
        CancellationToken ct)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        /*
         * Kasa §4.2: "Üyelik rızası bülten rızası DEĞİLDİR. Ayrı ve açık bir
         * onay kutusu gerekir — ve o kutu ÖNCEDEN İŞARETLİ OLAMAZ."
         * Kutu işaretlenmeden gelen istek reddedilir; sunucu tarafında
         * doğrulanmazsa kutunun varlığı bir süslemeden ibaret kalırdı.
         */
        if (!request.ConsentGiven)
        {
            ModelState.AddModelError(nameof(request.ConsentGiven),
                "Bülten göndermemiz için onayınız gerekiyor.");
            return ValidationProblem(ModelState);
        }

        var email = request.Email.Trim().ToLowerInvariant();

        var existing = await db.NewsletterSubscribers
            .FirstOrDefaultAsync(s => s.Email == email, ct);

        var now = DateTime.UtcNow;
        var confirmToken = NewToken();

        if (existing is null)
        {
            existing = new NewsletterSubscriber
            {
                Email = email,
                Status = SubscriberStatus.PendingConfirmation,
                SubscribedAt = now,
                UnsubscribeToken = NewToken(),
                LanguageCode = request.LanguageCode?.Trim().ToLowerInvariant() ?? "tr",
            };

            db.NewsletterSubscribers.Add(existing);
        }
        else if (existing.Status == SubscriberStatus.Active)
        {
            /*
             * Zaten aktif: HİÇBİR ŞEY yapılmaz ve yine aynı yanıt döner.
             * Yeni doğrulama e-postası göndermek, formu bilinen bir adrese
             * tekrar tekrar e-posta yollatma aracına çevirirdi.
             */
            return Ok(Receipt());
        }
        else
        {
            // Kasa §3: "Aynı e-posta ikinci kez kaydolursa yeni kayıt
            // açılmaz; mevcut kayıt YENİDEN ONAYA düşer." Çıkmış bir abone de
            // böylece geri dönebilir — ama ancak yeniden onaylayarak.
            existing.Status = SubscriberStatus.PendingConfirmation;
            existing.SubscribedAt = now;
            existing.ConfirmedAt = null;
            existing.UnsubscribedAt = null;
        }

        // Rıza kanıtı (§4.1): ne zaman, hangi formdan, hangi metni onaylayarak.
        existing.SignupIp = HttpContext.Connection.RemoteIpAddress?.ToString();
        existing.SignupSource = Truncate(request.Source, 100);
        existing.ConsentText = Truncate(request.ConsentText, 500);
        existing.ConfirmToken = confirmToken;
        existing.ConfirmTokenExpiresAt = now.Add(ConfirmWindow);

        await db.SaveChangesAsync(ct);

        /*
         * Doğrulama e-postası KAYITTAN SONRA kuyruğa alınır. Sıra önemli:
         * kuyruğa yazma başarısız olsa bile rıza kaydı diskte durur ve
         * ziyaretçi formu yeniden gönderdiğinde ilerleyebilir.
         */
        var link = BuildLink(request.SiteUrl, "/bulten/onay", confirmToken);

        await emailSender.QueueAsync(new EmailMessage(
            To: email,
            Subject: "Bülten aboneliğinizi onaylayın / Confirm your subscription",
            TextBody:
                "Bülten aboneliğinizi tamamlamak için bağlantıya tıklayın:\n"
                + $"{link}\n\n"
                + "Bu isteği siz yapmadıysanız bu e-postayı yok sayabilirsiniz; "
                + "onaylanmayan adrese bülten gönderilmez.\n\n"
                + "To confirm your newsletter subscription, open the link above.\n"
                + "If you did not request this, ignore this message.",
            // Pazarlama DEĞİL: bu bir onay işlemi. Kasa §4.7'nin ayrımı burada
            // önemli — onay e-postası işlem yolundan gitmeli ki bülten
            // gönderiminin itibar sorunları onu etkilemesin.
            Kind: EmailKind.Transactional), ct);

        if (!emailSender.IsConfigured)
        {
            logger.LogWarning(
                "Bülten doğrulama e-postası kuyruğa alındı ama SMTP yapılandırılmamış; "
                + "abone onaylayamayacak.");
        }

        return Ok(Receipt());
    }

    /// <summary>
    /// Çift onay bağlantısı — kasa §4.1.
    ///
    /// Belirteç geçersiz ya da süresi dolmuşsa `false` döner; SEBEP
    /// söylenmez. "Bu belirteç var ama süresi dolmuş" demek, geçerli
    /// belirteçleri deneyerek listede kim olduğunu öğrenmeye kapı açardı.
    /// </summary>
    [HttpPost("confirm")]
    [EnableRateLimiting("public-form")]
    [ProducesResponseType(typeof(NewsletterTokenResultDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<NewsletterTokenResultDto>> Confirm(
        [FromBody] NewsletterTokenRequest request,
        CancellationToken ct)
    {
        var token = request.Token?.Trim();
        if (string.IsNullOrEmpty(token)) return Ok(new NewsletterTokenResultDto(false));

        var subscriber = await db.NewsletterSubscribers
            .FirstOrDefaultAsync(s => s.ConfirmToken == token, ct);

        if (subscriber is null
            || subscriber.ConfirmTokenExpiresAt is null
            || subscriber.ConfirmTokenExpiresAt < DateTime.UtcNow)
        {
            return Ok(new NewsletterTokenResultDto(false));
        }

        subscriber.Status = SubscriberStatus.Active;
        subscriber.ConfirmedAt = DateTime.UtcNow;

        // Kullanılmış belirteç temizlenir: veritabanında durmasının faydası yok.
        subscriber.ConfirmToken = null;
        subscriber.ConfirmTokenExpiresAt = null;

        await db.SaveChangesAsync(ct);

        return Ok(new NewsletterTokenResultDto(true));
    }

    /// <summary>
    /// Çıkış — kasa §4.3: "TEK TIKLA, giriş yapmadan, ek soru sormadan" ve
    /// "çıkış talebi DERHAL işlenmeli".
    ///
    /// Kayıt SİLİNMEZ, işaretlenir (§3): silinseydi aynı adres yeniden
    /// eklenebilir ve çıkış talebi unutulmuş olurdu.
    /// </summary>
    [HttpPost("unsubscribe")]
    [EnableRateLimiting("public-form")]
    [ProducesResponseType(typeof(NewsletterTokenResultDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<NewsletterTokenResultDto>> Unsubscribe(
        [FromBody] NewsletterTokenRequest request,
        CancellationToken ct)
    {
        var token = request.Token?.Trim();
        if (string.IsNullOrEmpty(token)) return Ok(new NewsletterTokenResultDto(false));

        var subscriber = await db.NewsletterSubscribers
            .FirstOrDefaultAsync(s => s.UnsubscribeToken == token, ct);

        if (subscriber is null) return Ok(new NewsletterTokenResultDto(false));

        /*
         * Zaten çıkmış olan için de BAŞARILI döner. Ziyaretçi açısından
         * sonuç aynı: listede değil. "Zaten çıkmıştınız" demek gereksiz bir
         * bilgi ve belirteci elinde tutan birine durum sızdırır.
         */
        if (subscriber.Status != SubscriberStatus.Unsubscribed)
        {
            subscriber.Status = SubscriberStatus.Unsubscribed;
            subscriber.UnsubscribedAt = DateTime.UtcNow;
            subscriber.ConfirmToken = null;
            subscriber.ConfirmTokenExpiresAt = null;

            await db.SaveChangesAsync(ct);
        }

        return Ok(new NewsletterTokenResultDto(true));
    }

    // ═══════════════════════════ Yardımcılar ═══════════════════════════

    /// <summary>
    /// Her durumda AYNI yanıt (§8). Adresin listede olup olmadığı sızdırılmaz.
    /// </summary>
    private static NewsletterSubscribeResultDto Receipt() =>
        new("confirmation-sent");

    /// <summary>
    /// Tahmin edilemez belirteç — kasa §4.3.
    ///
    /// `Guid.NewGuid()` KULLANILMAZ: kriptografik olarak güvenli olduğu
    /// garanti değil. 32 bayt rastgele veri, URL-güvenli base64.
    /// </summary>
    private static string NewToken() =>
        Convert.ToBase64String(RandomNumberGenerator.GetBytes(32))
            .Replace('+', '-').Replace('/', '_').TrimEnd('=');

    /// <summary>
    /// Bağlantının kökü. İstemci kendi adresini bildirir çünkü backend
    /// sitenin yayın adresini BİLMEZ (frontend'in SITE_URL'i var, backend'in
    /// yok). Yalnızca CORS'ta izin verilen kökenler kabul edilir — aksi
    /// halde bu uç, istediği adrese bağlantı ürettiren bir araç olurdu.
    /// </summary>
    private string BuildLink(string? siteUrl, string path, string token)
    {
        var allowed = HttpContext.RequestServices
            .GetRequiredService<IConfiguration>()
            .GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];

        var origin = siteUrl?.TrimEnd('/');

        if (origin is null || !allowed.Any(a => string.Equals(a.TrimEnd('/'), origin, StringComparison.OrdinalIgnoreCase)))
        {
            // Tanınmayan köken: isteğe güvenilmez, izin verilen ilk adres
            // kullanılır. Hiç adres yoksa bağlantı üretilemez ve bu bir
            // yapılandırma hatasıdır; e-posta yine de gider ve metin
            // bağlantısız kalmaz — açıkça söylenir.
            origin = allowed.FirstOrDefault()?.TrimEnd('/');
        }

        return origin is null
            ? $"(site adresi yapılandırılmamış — belirteç: {token})"
            : $"{origin}{path}?token={Uri.EscapeDataString(token)}";
    }

    private static string? Truncate(string? value, int max) =>
        string.IsNullOrWhiteSpace(value) ? null
        : value.Length <= max ? value.Trim()
        : value.Trim()[..max];
}
