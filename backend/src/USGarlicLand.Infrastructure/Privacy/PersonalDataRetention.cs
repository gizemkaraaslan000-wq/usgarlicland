using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;

namespace USGarlicLand.Infrastructure.Privacy;

/// <summary>
/// Kişisel veri saklama süresi — kasa Teklif-Formu §4.6 ("teklif talepleri
/// kişisel veri içerir; süresiz saklanmamalı"), Mesajlar için de aynı kural.
///
/// ── KARAR (kullanıcı, 21.09.2026) ────────────────────────────────────────
/// 2 YIL, sonra ANONİMLEŞTİRME. Silme değil: ülke, miktar, ürün, durum ve
/// tarihler kalır — "hangi pazardan ne kadar talep geldi, kaç günde teklif
/// verdik" raporları bozulmaz. Kişiyi tanımlayan alanlar temizlenir: ad,
/// e-posta, telefon, vergi no, web sitesi, serbest metin, iç notlar, IP.
///
/// KAZANILAN (Won) talepler HARİÇ: müşteriye dönüşen ilişki ticari kayıt
/// kurallarına tabidir; ayrıca ele alınmalı.
///
/// Yumuşak silinmiş kayıtlar DA kapsamda — panelde görünmeseler de kişisel
/// veri taşıyorlar. Aynı veriyi kopyalayan eski bildirim e-postaları
/// (OutboundEmails) da silinir.
/// </summary>
public class PersonalDataRetention(AppDbContext db, ILogger<PersonalDataRetention> logger)
{
    /// <summary>Saklama süresi (ay).</summary>
    public const int RetentionMonths = 24;

    public const string Placeholder = "[anonimleştirildi]";
    public const string PlaceholderEmail = "anonim@anonim.invalid";

    public record Result(int QuoteRequests, int ContactMessages, int Emails);

    public async Task<Result> RunAsync(DateTime utcNow, CancellationToken ct)
    {
        var cutoff = utcNow.AddMonths(-RetentionMonths);

        // ── Teklif talepleri ──
        var quotes = await db.QuoteRequests
            .IgnoreQueryFilters()
            .Include(q => q.StatusHistory)
            .Where(q => q.AnonymizedAt == null
                        && q.CreatedAt < cutoff
                        && q.Status != QuoteRequestStatus.Won)
            .ToListAsync(ct);

        foreach (var q in quotes)
        {
            q.CompanyLegalName = Placeholder;
            q.ContactPerson = Placeholder;
            q.CorporateEmail = PlaceholderEmail;
            q.PhoneCountryCode = null;
            q.PhoneNumber = null;
            q.VatOrRegistrationNo = null;
            q.Website = null;
            q.SpecialRequirements = null;
            q.InternalNotes = null;
            q.IpAddress = null;
            q.UserAgent = null;
            q.AnonymizedAt = utcNow;

            // Durum notları da kişiye dair yazışma içerebilir.
            foreach (var h in q.StatusHistory) h.Note = null;
        }

        // ── İletişim mesajları ──
        var messages = await db.ContactMessages
            .IgnoreQueryFilters()
            .Where(m => m.AnonymizedAt == null && m.CreatedAt < cutoff)
            .ToListAsync(ct);

        foreach (var m in messages)
        {
            m.FullName = Placeholder;
            m.Email = PlaceholderEmail;
            m.Phone = null;
            m.Message = Placeholder;
            m.InternalNotes = null;
            m.IpAddress = null;
            m.UserAgent = null;
            m.AnonymizedAt = utcNow;
        }

        await db.SaveChangesAsync(ct);

        // ── Eski e-posta kopyaları (bildirim gövdeleri kişisel veri taşır) ──
        var emails = await db.OutboundEmails
            .Where(e => e.CreatedAt < cutoff)
            .ExecuteDeleteAsync(ct);

        if (quotes.Count + messages.Count + emails > 0)
        {
            logger.LogInformation(
                "Saklama süresi ({Months} ay): {Quotes} teklif talebi ve {Messages} ileti anonimleştirildi, {Emails} eski e-posta silindi.",
                RetentionMonths, quotes.Count, messages.Count, emails);
        }

        return new Result(quotes.Count, messages.Count, emails);
    }
}

/// <summary>
/// <see cref="PersonalDataRetention"/>'ı açılışta ve sonra günde bir çalıştırır.
/// Hata uygulamayı düşürmez; bir sonraki turda yeniden denenir.
/// </summary>
public sealed class PersonalDataRetentionService(
    IServiceScopeFactory scopeFactory,
    ILogger<PersonalDataRetentionService> logger) : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromHours(24);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        // Açılışı bekletmemek için kısa bir gecikme.
        try { await Task.Delay(TimeSpan.FromSeconds(30), stoppingToken); }
        catch (OperationCanceledException) { return; }

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = scopeFactory.CreateScope();
                var retention = scope.ServiceProvider.GetRequiredService<PersonalDataRetention>();
                await retention.RunAsync(DateTime.UtcNow, stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogError(ex, "Kişisel veri saklama işi başarısız; bir sonraki turda yeniden denenecek.");
            }

            try { await Task.Delay(Interval, stoppingToken); }
            catch (OperationCanceledException) { return; }
        }
    }
}
