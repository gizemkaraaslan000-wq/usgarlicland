using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Common;
using USGarlicLand.Application.Communication;
using USGarlicLand.Application.Notifications;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// İletişim mesajları — kasa "Mesajlar" modülü.
///
/// İki tüketici: public /contact formu (POST, anonim) ve panel gelen kutusu
/// (GET/PUT/DELETE, InboxAccess politikası = Admin + ExportOperator). İçerik
/// editörü ve çevirmen ziyaretçi verisini görmez. Kasa §5 gelen kutusunu
/// "Yönetici"ye verir; rol matrisi Yöneticiler notunun §4.2'sinde ve oradaki
/// "Operasyon" rolünün bu projedeki karşılığı ExportOperator'dır.
///
/// Kasadan sapmalar (bilinçli, kullanıcı onaylı):
///  • §4.1 CAPTCHA yerine: hız sınırı + tuzak alan + sunucu doğrulaması.
///    Üçüncü taraf CAPTCHA anahtarı yok; ikisi birlikte kasanın "Düzelt"
///    maddesini karşılar, kullanıcıya dokunmaz.
///  • §4.3/§4.4 e-posta: IEmailSender üzerinden gider; şu an günlüğe yazan
///    uygulama bağlı. Kayıt HER DURUMDA önce diske iner.
///  • §4.5 yanıt panelden değil e-postayla — kasayla aynı. Panel yalnızca
///    "Yanıtlandı" işaretler.
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize(Policy = AuthorizationPolicies.InboxAccess)]
public class ContactMessagesController(
    AppDbContext db,
    ICurrentUserProvider currentUser,
    IEmailSender emailSender,
    ILogger<ContactMessagesController> logger) : ControllerBase
{
    /// <summary>Liste önizlemesi: ilk satır, en fazla bu kadar karakter (kasa §6).</summary>
    private const int PreviewLength = 120;

    // ───────────────────────────── Panel: liste ─────────────────────────────

    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<ContactMessageListItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<ContactMessageListItemDto>>> GetList(
        [FromQuery] ContactMessageListQuery query,
        CancellationToken ct)
    {
        var source = db.ContactMessages.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            source = source.Where(x =>
                x.FullName.Contains(term) ||
                x.Email.Contains(term) ||
                x.Message.Contains(term));
        }

        if (query.Status is { } status)
            source = source.Where(x => x.Status == status);

        if (query.Subject is { } subject)
            source = source.Where(x => x.Subject == subject);

        if (query.CreatedFrom is { } from)
            source = source.Where(x => x.CreatedAt >= from.Date);

        // Bitiş günü DAHİL (RFQ listesiyle aynı kural).
        if (query.CreatedTo is { } to)
            source = source.Where(x => x.CreatedAt < to.Date.AddDays(1));

        // Sıralama sabit: en yeni üstte. Gelen kutusu başka türlü okunmaz;
        // (Status, CreatedAt) indeksi tam bu sorguyu karşılar (kasa §10).
        source = source.OrderByDescending(x => x.CreatedAt).ThenByDescending(x => x.Id);

        var totalCount = await source.CountAsync(ct);

        var rows = await source
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .Select(x => new
            {
                x.Id,
                x.FullName,
                x.Email,
                x.Subject,
                x.Message,
                x.Status,
                LanguageCode = x.SubmittedLanguage != null ? x.SubmittedLanguage.Code : null,
                x.CreatedAt,
                HandledBy = x.HandledByUser != null ? x.HandledByUser.FullName : null
            })
            .ToListAsync(ct);

        // Önizleme SUNUCUDA kesilir: 4000 karakterlik gövdeyi 25 satır için
        // panele taşımanın anlamı yok. Firma başlığı gövdeden ayrıştırılır
        // (bkz. SplitCompany) — önizleme ziyaretçinin gerçek ilk satırıdır.
        var items = rows
            .Select(r =>
            {
                var (company, body) = SplitCompany(r.Message);
                return new ContactMessageListItemDto(
                    r.Id, r.FullName, company, r.Email, r.Subject,
                    Preview(body), r.Status, r.LanguageCode, r.CreatedAt, r.HandledBy);
            })
            .ToList();

        return Ok(PagedResult<ContactMessageListItemDto>.Create(items, query.Page, query.PageSize, totalCount));
    }

    /// <summary>Kenar çubuğu rozeti ve panel kartı için okunmamış adet (kasa §4.6).</summary>
    [HttpGet("summary")]
    [ProducesResponseType(typeof(ContactInboxSummaryDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<ContactInboxSummaryDto>> GetSummary(CancellationToken ct)
    {
        var newCount = await db.ContactMessages.CountAsync(x => x.Status == ContactMessageStatus.New, ct);
        var total = await db.ContactMessages.CountAsync(ct);
        return Ok(new ContactInboxSummaryDto(newCount, total));
    }

    // ───────────────────────────── Panel: detay ─────────────────────────────

    /// <summary>
    /// Detay. GET okundu İŞARETLEMEZ — GET yan etkisizdir; panel sayfası açılınca
    /// istemci bileşeni Update ile "Read" gönderir. Böylece bir tarayıcı
    /// önyüklemesi ya da sağlık kontrolü mesajı "okunmuş" yapamaz.
    /// </summary>
    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(ContactMessageDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ContactMessageDetailDto>> GetById(int id, CancellationToken ct)
    {
        var row = await db.ContactMessages.AsNoTracking()
            .Where(x => x.Id == id)
            .Select(x => new
            {
                x.Id, x.FullName, x.Email, x.Phone, x.Subject, x.Message, x.Status,
                x.KvkkConsent, x.ConsentAt,
                LanguageCode = x.SubmittedLanguage != null ? x.SubmittedLanguage.Code : null,
                x.IpAddress, x.UserAgent, x.HandledByUserId,
                HandledBy = x.HandledByUser != null ? x.HandledByUser.FullName : null,
                x.RepliedAt, x.InternalNotes, x.CreatedAt, x.UpdatedAt
            })
            .FirstOrDefaultAsync(ct);

        if (row is null) return NotFound();

        var (company, body) = SplitCompany(row.Message);

        return Ok(new ContactMessageDetailDto(
            row.Id, row.FullName, company, row.Email, row.Phone, row.Subject, body, row.Status,
            row.KvkkConsent, row.ConsentAt, row.LanguageCode, row.IpAddress, row.UserAgent,
            row.HandledByUserId, row.HandledBy, row.RepliedAt, row.InternalNotes,
            row.CreatedAt, row.UpdatedAt));
    }


    // ───────────────────────────── Public: gönderim ─────────────────────────────

    /// <summary>
    /// İletişim formu. Anonim; sınıf seviyesindeki [Authorize] burada deliniyor.
    ///
    /// Koruma katmanları (kasa §4.1 "Düzelt"):
    ///  1. Hız sınırı — "contact-form" kovası, IP başına saatte N (teklif formundan AYRI).
    ///  2. Tuzak alan — Nickname dolu geldiyse bot: 200 döner, kayıt açılmaz.
    ///  3. Sunucu doğrulaması — e-posta biçimi, uzunluklar, enum tanımlılığı, KVKK.
    ///
    /// Bildirim (§4.3) ve otomatik yanıt (§4.4) SaveChanges'ten SONRA denenir ve
    /// hiçbir durumda yanıtı düşürmez.
    /// </summary>
    [HttpPost]
    [AllowAnonymous]
    [EnableRateLimiting("contact-form")]
    [ProducesResponseType(typeof(ContactMessageReceiptDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<ActionResult<ContactMessageReceiptDto>> Create(
        [FromBody] CreateContactMessageRequest request,
        CancellationToken ct)
    {
        var now = DateTime.UtcNow;

        /*
         * TUZAK ALAN. Bota "reddedildi" demek, hangi alanın tuzak olduğunu
         * öğretir; bu yüzden sahte makbuz döner. Günlüğe yalnızca IP — gövde
         * kişisel veri olabilir, botun yazdığını saklamak için sebep yok.
         */
        if (!string.IsNullOrWhiteSpace(request.Nickname))
        {
            logger.LogWarning("İletişim formu tuzak alanı doldu — bot şüphesi. IP: {Ip}", ClientIp);
            return Ok(new ContactMessageReceiptDto(now));
        }

        if (!request.ConsentGiven)
        {
            ModelState.AddModelError(
                nameof(request.ConsentGiven),
                "Kişisel verilerin işlenmesine ilişkin açık rıza olmadan mesaj gönderilemez.");
        }

        if (!Enum.IsDefined(request.Subject))
            ModelState.AddModelError(nameof(request.Subject), "Geçersiz konu.");

        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        int? submittedLanguageId = null;
        if (!string.IsNullOrWhiteSpace(request.LanguageCode))
        {
            var code = request.LanguageCode.Trim().ToLowerInvariant();
            submittedLanguageId = await db.Languages
                .Where(l => l.IsActive && l.Code == code)
                .Select(l => (int?)l.Id)
                .FirstOrDefaultAsync(ct);
        }

        /*
         * Firma alanı: ContactMessage şemasında sütun yok ve bu modül için
         * migration açmıyoruz (kasa §2: "ilişki yok, dosya yok" — 7 alan).
         * Ziyaretçi firma yazdıysa mesaj gövdesinin başına düz metin olarak
         * eklenir; operatör gelen kutusunda ilk satırda görür. Kayıp bilgi yok.
         */
        var message = request.Message.Trim();
        var company = request.Company?.Trim();
        if (!string.IsNullOrEmpty(company))
            message = $"Firma: {company}\n\n{message}";

        var entity = new ContactMessage
        {
            FullName = request.FullName.Trim(),
            Email = request.Email.Trim(),
            Phone = NullIfBlank(request.Phone),
            Subject = request.Subject,
            Message = message,
            KvkkConsent = true,
            ConsentAt = now,
            Status = ContactMessageStatus.New,
            SubmittedLanguageId = submittedLanguageId,
            IpAddress = ClientIp,
            UserAgent = Request.Headers.UserAgent.ToString() is { Length: > 0 } ua ? ua : null
        };

        db.ContactMessages.Add(entity);
        await db.SaveChangesAsync(ct);

        // ── Kayıt diskte. Buradan sonrası yanıtı ETKİLEMEZ. ──
        await NotifyAsync(entity, ct);

        return Ok(new ContactMessageReceiptDto(entity.CreatedAt));
    }

    // ───────────────────────────── Panel: durum ─────────────────────────────

    /// <summary>
    /// Durum + iç not. Replied'a geçişte RepliedAt damgalanır ve HandledBy
    /// oturumdaki kullanıcı olur; New'e geri dönüş HandledBy'ı temizler
    /// ("hiç kimse bakmadı" anlamı geri gelsin diye).
    /// </summary>
    [HttpPut("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] UpdateContactMessageRequest request,
        CancellationToken ct)
    {
        if (!Enum.IsDefined(request.Status))
            ModelState.AddModelError(nameof(request.Status), "Geçersiz durum.");

        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var entity = await db.ContactMessages.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (entity is null) return NotFound();

        var previous = entity.Status;
        entity.Status = request.Status;
        entity.InternalNotes = NullIfBlank(request.InternalNotes);

        if (request.Status == ContactMessageStatus.New)
        {
            entity.HandledByUserId = null;
        }
        else
        {
            // İlk ele alan kalır: "Okundu"yu A yapıp "Yanıtlandı"yı B yapsa da
            // sorumluluk A'da başladı. Replied ise yanıtlayan her zaman güncel kişidir.
            entity.HandledByUserId ??= currentUser.UserId;
            if (request.Status == ContactMessageStatus.Replied)
                entity.HandledByUserId = currentUser.UserId ?? entity.HandledByUserId;
        }

        if (request.Status == ContactMessageStatus.Replied && previous != ContactMessageStatus.Replied)
            entity.RepliedAt = DateTime.UtcNow;
        else if (request.Status != ContactMessageStatus.Replied)
            entity.RepliedAt = null;

        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    /// <summary>
    /// Arşivle = soft delete (kasa §3: "silinebilir ama arşivleme tercih edilir —
    /// müşteri talebi kanıtı olabilir"). Satır silinmez; IsDeleted
    /// işaretlenir, global filtre listeden düşürür. Kalıcı silme bilinçli
    /// olarak YOK: KVKK talebi geldiğinde DBA elle siler, panelden kimse
    /// yanlışlıkla delil kaybedemez.
    /// </summary>
    [HttpDelete("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Archive(int id, CancellationToken ct)
    {
        var entity = await db.ContactMessages.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (entity is null) return NotFound();

        db.ContactMessages.Remove(entity); // AppDbContext bunu soft delete'e çevirir
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    // ───────────────────────────── Yardımcılar ─────────────────────────────

    /// <summary>
    /// Yöneticiye bildirim (§4.3) + ziyaretçiye otomatik yanıt (§4.4).
    /// Hiçbir hata dışarı sızmaz: kayıt zaten yazıldı, ziyaretçi makbuzunu alacak.
    ///
    /// ── OTOMATİK YANITIN İKİ SINIRI (kasa §4.4) ──────────────────────────
    /// 1. Formun IP başına hız sınırı.
    /// 2. ALICI başına: aynı adrese 24 saatte en fazla BİR otomatik yanıt.
    ///    Yalnızca IP sınırı yetmiyordu: IP değiştiren biri, başkasının adresini
    ///    yazarak o kişiye firmamız adına sınırsız e-posta yağdırabilirdi —
    ///    teslimat itibarımızı yakan bir spam aracı. Gerçek ziyaretçi için ikinci
    ///    "mesajınız alındı" zaten bilgi taşımaz.
    /// </summary>
    private async Task NotifyAsync(ContactMessage entity, CancellationToken ct)
    {
        try
        {
            var enabled = await db.NotificationSettings.AsNoTracking()
                .Where(n => n.NotificationType == NotificationType.NewContactMessage && n.UserId == null)
                .Select(n => (bool?)n.IsEnabled)
                .FirstOrDefaultAsync(ct);

            // Ayar satırı yoksa (eski veritabanı) bildirim AÇIK sayılır:
            // kaçırılan bir müşteri mesajı, fazladan bir e-postadan pahalıdır.
            if (enabled == false) return;

            var recipient = await db.CompanySettings.AsNoTracking()
                .Select(c => c.Email)
                .FirstOrDefaultAsync(ct);

            if (string.IsNullOrWhiteSpace(recipient))
            {
                logger.LogWarning("Yeni iletişim mesajı #{Id} için bildirim alıcısı yok (CompanySettings.Email boş).", entity.Id);
            }
            else
            {
                await emailSender.QueueAsync(new EmailMessage(
                    To: recipient,
                    // Ad ziyaretçiden gelir; konu satırına satır sonu sızmasın.
                    Subject: $"[Site] Yeni iletişim mesajı — {SingleLine(entity.FullName)}",
                    TextBody: $"Gönderen: {entity.FullName} <{entity.Email}>\nKonu: {entity.Subject}\n\n{entity.Message}",
                    ReplyTo: entity.Email), ct);
            }

            var since = DateTime.UtcNow.AddHours(-24);
            var alreadyReplied = await db.OutboundEmails.AsNoTracking()
                .AnyAsync(e => e.To == entity.Email && e.Subject == AutoReplySubject && e.CreatedAt >= since, ct);

            if (alreadyReplied)
            {
                logger.LogInformation("İletişim mesajı #{Id}: bu adrese son 24 saatte otomatik yanıt gitti; yenisi kuyruğa alınmadı.", entity.Id);
                return;
            }

            await emailSender.QueueAsync(new EmailMessage(
                To: entity.Email,
                Subject: AutoReplySubject,
                TextBody: "Mesajınız bize ulaştı; en kısa sürede dönüş yapacağız.\n" +
                          "Your message has reached us; we will get back to you shortly."), ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogError(ex, "İletişim mesajı #{Id} için bildirim gönderilemedi.", entity.Id);
        }
    }

    private const string AutoReplySubject = "Mesajınız alındı / We received your message";

    private static string SingleLine(string value) =>
        value.Replace('\r', ' ').Replace('\n', ' ').Trim();

    private string? ClientIp => HttpContext.Connection.RemoteIpAddress?.ToString();

    private static string? NullIfBlank(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private const string CompanyPrefix = "Firma: ";

    /// <summary>
    /// Create'in gövde başına eklediği "Firma: X\n\n" başlığını geri ayırır.
    /// Başlık yoksa (firma girilmemiş) company null, gövde olduğu gibi döner.
    /// Ziyaretçi mesajına kendisi "Firma:" diye başlamışsa da ilk satır firma
    /// sayılır — kabul edilebilir: panelde aynı bilgi yalnızca farklı hücrede görünür.
    /// </summary>
    private static (string? Company, string Body) SplitCompany(string message)
    {
        if (!message.StartsWith(CompanyPrefix, StringComparison.Ordinal))
            return (null, message);

        var lineEnd = message.IndexOf('\n');
        if (lineEnd < 0) return (message[CompanyPrefix.Length..].Trim(), string.Empty);

        var company = message[CompanyPrefix.Length..lineEnd].Trim();
        var body = message[(lineEnd + 1)..].TrimStart('\r', '\n');
        return (company.Length == 0 ? null : company, body);
    }

    /// <summary>İlk satır, en fazla PreviewLength karakter; kesildiyse "…".</summary>
    private static string Preview(string message)
    {
        var firstLine = message.AsSpan().TrimStart();
        var newline = firstLine.IndexOfAny('\r', '\n');
        if (newline >= 0) firstLine = firstLine[..newline];

        return firstLine.Length <= PreviewLength
            ? firstLine.ToString()
            : string.Concat(firstLine[..PreviewLength].TrimEnd(), "…");
    }
}
