using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Content;
using USGarlicLand.Application.Notifications;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Bülten yönetimi — kasa: E-Bulten §5, §6.
///
/// ── DAR YETKİ ────────────────────────────────────────────────────────────
/// Kasa §5: "Abone listesi SAF KİŞİSEL VERİDİR ve ticari değeri olduğu için
/// sızıntı hedefidir." Bu yüzden `SettingsWrite` (yalnızca Admin), panelin
/// genel `AdminPanel` politikası değil.
///
/// ── ELLE ABONE EKLEME YOK ────────────────────────────────────────────────
/// Kasa §6: "Panelde ELLE ABONE EKLEME özelliği bulunmamalı — ya da
/// bulunacaksa rıza kaynağı zorunlu alan olmalı. Elle eklenen adres, izni
/// olmayan adrestir." Böyle bir uç YOK; abone yalnızca public formdan,
/// kendi onayıyla girer.
///
/// ── GÖNDERİM KUYRUĞA YAZAR, GÖNDERMEZ ────────────────────────────────────
/// Kasa §4.4: "5.000 kişilik listeye tek istekte e-posta gönderilemez."
/// "Kuyruğa al" denince alıcı başına bir OutboundEmail satırı açılır (§4.6:
/// her alıcıya AYRI e-posta) ve arka plan dağıtıcısı tek tek gönderir.
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize(Policy = AuthorizationPolicies.SettingsWrite)]
public class NewsletterController(
    AppDbContext db,
    IEmailSender emailSender,
    ILogger<NewsletterController> logger) : ControllerBase
{
    [HttpGet("subscribers")]
    [ProducesResponseType(typeof(IReadOnlyList<SubscriberListItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<SubscriberListItemDto>>> GetSubscribers(
        [FromQuery] SubscriberStatus? status,
        CancellationToken ct = default)
    {
        var rows = await db.NewsletterSubscribers.AsNoTracking()
            .Where(s => status == null || s.Status == status)
            .OrderByDescending(s => s.SubscribedAt)
            .Select(s => new SubscriberListItemDto(
                s.Id, s.Email, s.Status,
                s.SubscribedAt, s.ConfirmedAt, s.UnsubscribedAt,
                s.LanguageCode, s.SignupSource, s.ConsentText))
            .ToListAsync(ct);

        // datetime2'de saat dilimi yok; tele "Z" ile yazılmalı.
        return Ok(rows.Select(r => r with
        {
            SubscribedAt = DateTime.SpecifyKind(r.SubscribedAt, DateTimeKind.Utc),
            ConfirmedAt = AsUtc(r.ConfirmedAt),
            UnsubscribedAt = AsUtc(r.UnsubscribedAt),
        }).ToList());
    }

    [HttpGet("summary")]
    [ProducesResponseType(typeof(SubscriberSummaryDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<SubscriberSummaryDto>> GetSummary(CancellationToken ct)
    {
        var counts = await db.NewsletterSubscribers.AsNoTracking()
            .GroupBy(s => s.Status)
            .Select(g => new { Status = g.Key, Count = g.Count() })
            .ToListAsync(ct);

        int CountOf(SubscriberStatus status) =>
            counts.FirstOrDefault(c => c.Status == status)?.Count ?? 0;

        // Kasa §6: "Abone sayısını görmek (aktif / çıkmış AYRI AYRI)."
        return Ok(new SubscriberSummaryDto(
            CountOf(SubscriberStatus.Active),
            CountOf(SubscriberStatus.PendingConfirmation),
            CountOf(SubscriberStatus.Unsubscribed)));
    }

    // ═══════════════════════════ Gönderiler ═══════════════════════════

    [HttpGet("campaigns")]
    [ProducesResponseType(typeof(IReadOnlyList<NewsletterCampaignDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<NewsletterCampaignDto>>> GetCampaigns(CancellationToken ct)
    {
        var campaigns = await db.NewsletterCampaigns.AsNoTracking()
            .Include(c => c.Texts).ThenInclude(t => t.Language)
            .OrderByDescending(c => c.CreatedAt)
            .ToListAsync(ct);

        var languages = await ActiveLanguagesAsync(ct);

        return Ok(campaigns.Select(c => ToDto(c, languages)).ToList());
    }

    [HttpPost("campaigns")]
    [ProducesResponseType(StatusCodes.Status201Created)]
    public async Task<IActionResult> CreateCampaign([FromBody] UpsertCampaignRequest request, CancellationToken ct)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var campaign = new NewsletterCampaign
        {
            InternalName = request.InternalName.Trim(),
            Status = CampaignStatus.Draft,
        };

        db.NewsletterCampaigns.Add(campaign);
        await db.SaveChangesAsync(ct);

        if (!await WriteTextsAsync(campaign.Id, request, ct)) return ValidationProblem(ModelState);

        await db.SaveChangesAsync(ct);
        return Created($"/api/newsletter/campaigns/{campaign.Id}", new { campaign.Id });
    }

    [HttpPut("campaigns/{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> UpdateCampaign(
        int id, [FromBody] UpsertCampaignRequest request, CancellationToken ct)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var campaign = await db.NewsletterCampaigns.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (campaign is null) return NotFound();

        /*
         * Kuyruğa alınmış gönderi DEĞİŞTİRİLEMEZ.
         *
         * Metni sonradan değiştirmek, gönderilen e-postalarla panelde görünen
         * kaydı birbirinden ayırırdı: "ne gönderdik" sorusunun cevabı
         * kaybolurdu.
         */
        if (campaign.Status == CampaignStatus.Queued)
        {
            ModelState.AddModelError(nameof(id),
                "Kuyruğa alınmış gönderi değiştirilemez; yeni bir gönderi oluşturun.");
            return ValidationProblem(ModelState);
        }

        campaign.InternalName = request.InternalName.Trim();

        if (!await WriteTextsAsync(id, request, ct)) return ValidationProblem(ModelState);

        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpDelete("campaigns/{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> DeleteCampaign(int id, CancellationToken ct)
    {
        var campaign = await db.NewsletterCampaigns.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (campaign is null) return NotFound();

        // Kuyruğa alınmış gönderinin kaydı GEÇMİŞTİR; silinmez.
        if (campaign.Status == CampaignStatus.Queued)
        {
            ModelState.AddModelError(nameof(id),
                "Kuyruğa alınmış gönderi silinemez; ne gönderildiğinin kaydı kalmalı.");
            return ValidationProblem(ModelState);
        }

        db.NewsletterCampaigns.Remove(campaign);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    /// <summary>
    /// Test gönderimi — kasa §4.5: "Yanlış içerikle 5.000 kişiye e-posta
    /// göndermek GERİ ALINAMAZ."
    ///
    /// Tek alıcıya, gerçek gönderimin birebir aynısı (çıkış bağlantısı dahil)
    /// kuyruğa alınır. Farklı bir şey göndermek, testin amacını boşa çıkarırdı.
    /// </summary>
    [HttpPost("campaigns/{id:int}/test")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> SendTest(
        int id, [FromBody] CampaignTestRequest request, CancellationToken ct)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var campaign = await db.NewsletterCampaigns.AsNoTracking()
            .Include(c => c.Texts).ThenInclude(t => t.Language)
            .FirstOrDefaultAsync(c => c.Id == id, ct);

        if (campaign is null) return NotFound();

        var text = PickText(campaign, request.LanguageCode ?? "tr", await DefaultLanguageCodeAsync(ct));

        if (text is null)
        {
            ModelState.AddModelError(nameof(id), "Bu gönderinin hiçbir dilde metni yok.");
            return ValidationProblem(ModelState);
        }

        // Test alıcısının gerçek bir çıkış belirteci yok; örnek bir belirteçle
        // bağlantı yine basılır ki yönetici e-postanın TAM hâlini görsün.
        var body = AppendUnsubscribe(text.Body, request.SiteUrl, "TEST-BELIRTEC");

        await emailSender.QueueAsync(new EmailMessage(
            To: request.To.Trim(),
            Subject: $"[TEST] {text.Subject}",
            TextBody: body,
            // Test bir işlem e-postasıdır: pazarlama yolunun itibar sorunları
            // yöneticinin kendi testini engellememeli.
            Kind: EmailKind.Transactional), ct);

        return NoContent();
    }

    /// <summary>
    /// Kuyruğa alır — kasa §4.4, §4.6.
    ///
    /// ── HER ALICIYA AYRI SATIR ───────────────────────────────────────────
    /// Kasa §4.6: "Tüm listeyi To veya Cc alanına koymak, tüm abonelerin
    /// adresini birbirine sızdırır — KLASİK VE AĞIR BİR VERİ İHLALİ."
    /// Bu uç N satır açar; hiçbir yerde çoklu alıcı alanı yoktur.
    ///
    /// ── YALNIZCA DOĞRULANMIŞ ABONELER ────────────────────────────────────
    /// Kasa §14: "doğrulanmamış adrese gönderim yapılmıyor."
    /// </summary>
    [HttpPost("campaigns/{id:int}/queue")]
    [ProducesResponseType(typeof(CampaignQueueResultDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CampaignQueueResultDto>> Queue(
        int id, [FromBody] CampaignQueueRequest request, CancellationToken ct)
    {
        var campaign = await db.NewsletterCampaigns
            .Include(c => c.Texts).ThenInclude(t => t.Language)
            .FirstOrDefaultAsync(c => c.Id == id, ct);

        if (campaign is null) return NotFound();

        if (campaign.Status == CampaignStatus.Queued)
        {
            ModelState.AddModelError(nameof(id), "Bu gönderi zaten kuyruğa alınmış.");
            return ValidationProblem(ModelState);
        }

        if (campaign.Texts.Count == 0)
        {
            ModelState.AddModelError(nameof(id), "Gönderinin hiçbir dilde metni yok.");
            return ValidationProblem(ModelState);
        }

        var defaultLanguage = await DefaultLanguageCodeAsync(ct);

        var recipients = await db.NewsletterSubscribers.AsNoTracking()
            .Where(s => s.Status == SubscriberStatus.Active)
            .Select(s => new { s.Email, s.LanguageCode, s.UnsubscribeToken })
            .ToListAsync(ct);

        if (recipients.Count == 0)
        {
            ModelState.AddModelError(nameof(id), "Doğrulanmış abone yok; gönderilecek kimse bulunamadı.");
            return ValidationProblem(ModelState);
        }

        var queued = 0;

        foreach (var recipient in recipients)
        {
            // Kasa §11: abonenin dili belirler; o dilde metin yoksa
            // varsayılan dile düşülür.
            var text = PickText(campaign, recipient.LanguageCode, defaultLanguage);
            if (text is null) continue;

            var ok = await emailSender.QueueAsync(new EmailMessage(
                To: recipient.Email,
                Subject: text.Subject,
                // Kasa §4.3: HER e-postada tek tıkla çıkış bağlantısı.
                TextBody: AppendUnsubscribe(text.Body, request.SiteUrl, recipient.UnsubscribeToken),
                ReplyTo: null,
                Kind: EmailKind.Marketing), ct);

            if (ok) queued++;
        }

        campaign.Status = CampaignStatus.Queued;
        campaign.QueuedAt = DateTime.UtcNow;
        campaign.RecipientCount = queued;

        await db.SaveChangesAsync(ct);

        logger.LogInformation(
            "Bülten {Id} kuyruğa alındı: {Queued}/{Total} alıcı.",
            id, queued, recipients.Count);

        return Ok(new CampaignQueueResultDto(queued));
    }

    // ═══════════════════════════ Yardımcılar ═══════════════════════════

    /// <summary>
    /// Çıkış bağlantısını gövdenin sonuna ekler — kasa §4.3, HER e-postada.
    ///
    /// Metni yazana bırakılmadı: unutulabilir ve unutulduğunda yasal bir
    /// eksik doğar. Burada yapısal olarak garanti.
    /// </summary>
    private static string AppendUnsubscribe(string body, string? siteUrl, string token)
    {
        var origin = siteUrl?.TrimEnd('/');

        var link = origin is null
            ? "(site adresi yapılandırılmamış)"
            : $"{origin}/bulten/cikis?token={Uri.EscapeDataString(token)}";

        return body
            + "\n\n—\n"
            + "Bülten almak istemiyorsanız tek tıkla çıkabilirsiniz:\n"
            + link + "\n"
            + "To unsubscribe, open the link above.";
    }

    private NewsletterCampaignText? PickText(
        NewsletterCampaign campaign, string languageCode, string defaultLanguage)
        => campaign.Texts.FirstOrDefault(t =>
               string.Equals(t.Language.Code, languageCode, StringComparison.OrdinalIgnoreCase))
           ?? campaign.Texts.FirstOrDefault(t =>
               string.Equals(t.Language.Code, defaultLanguage, StringComparison.OrdinalIgnoreCase))
           ?? campaign.Texts.FirstOrDefault();

    private async Task<bool> WriteTextsAsync(int campaignId, UpsertCampaignRequest request, CancellationToken ct)
    {
        var active = await db.Languages.Where(l => l.IsActive).Select(l => l.Id).ToListAsync(ct);

        var incoming = request.Texts
            .Where(t => !string.IsNullOrWhiteSpace(t.Subject) && !string.IsNullOrWhiteSpace(t.Body))
            .GroupBy(t => t.LanguageId)
            .ToDictionary(g => g.Key, g => g.First());

        var unknown = incoming.Keys.Except(active).ToArray();
        if (unknown.Length > 0)
        {
            ModelState.AddModelError(nameof(request.Texts), $"Tanınmayan dil: {string.Join(", ", unknown)}");
            return false;
        }

        // Konu VEYA gövde eksik olan dil hiç kaydedilmez: yarım bir e-posta
        // göndermektense o dilde varsayılana düşmek doğru.
        if (incoming.Count == 0)
        {
            ModelState.AddModelError(nameof(request.Texts),
                "En az bir dilde hem konu hem gövde girilmelidir.");
            return false;
        }

        var existing = await db.NewsletterCampaignTexts
            .Where(t => t.NewsletterCampaignId == campaignId)
            .ToListAsync(ct);

        foreach (var row in existing.Where(r => !incoming.ContainsKey(r.LanguageId)))
            db.NewsletterCampaignTexts.Remove(row);

        foreach (var (languageId, text) in incoming)
        {
            var row = existing.FirstOrDefault(r => r.LanguageId == languageId);

            if (row is null)
            {
                db.NewsletterCampaignTexts.Add(new NewsletterCampaignText
                {
                    NewsletterCampaignId = campaignId,
                    LanguageId = languageId,
                    Subject = text.Subject!.Trim(),
                    Body = text.Body!.Trim(),
                });
            }
            else
            {
                row.Subject = text.Subject!.Trim();
                row.Body = text.Body!.Trim();
            }
        }

        return true;
    }

    private Task<List<(int Id, string Code, string Name)>> ActiveLanguagesAsync(CancellationToken ct) =>
        db.Languages.AsNoTracking()
            .Where(l => l.IsActive).OrderBy(l => l.SortOrder)
            .Select(l => new ValueTuple<int, string, string>(l.Id, l.Code, l.NativeName))
            .ToListAsync(ct);

    private async Task<string> DefaultLanguageCodeAsync(CancellationToken ct) =>
        await db.Languages.AsNoTracking()
            .Where(l => l.IsDefault).Select(l => l.Code).FirstOrDefaultAsync(ct) ?? "tr";

    private static NewsletterCampaignDto ToDto(
        NewsletterCampaign campaign, List<(int Id, string Code, string Name)> languages)
    {
        // AKTİF DİLLERİN TAMAMI döner, metni olmayanlar boş: panel hangi
        // dilin eksik olduğunu ancak böyle gösterebilir.
        var texts = languages.Select(l =>
        {
            var row = campaign.Texts.FirstOrDefault(t => t.LanguageId == l.Id);
            return new NewsletterCampaignTextDto(l.Id, l.Code, l.Name, row?.Subject ?? "", row?.Body ?? "");
        }).ToList();

        return new NewsletterCampaignDto(
            campaign.Id, campaign.InternalName, campaign.Status,
            AsUtc(campaign.QueuedAt), campaign.RecipientCount, texts);
    }

    private static DateTime? AsUtc(DateTime? value) =>
        value is null ? null : DateTime.SpecifyKind(value.Value, DateTimeKind.Utc);
}
