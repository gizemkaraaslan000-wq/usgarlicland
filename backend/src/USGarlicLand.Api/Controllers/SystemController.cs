using System.Data.Common;
using System.Diagnostics;
using System.Reflection;
using System.Runtime.InteropServices;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using USGarlicLand.Application.SystemStatus;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;
using USGarlicLand.Infrastructure.Notifications;
using USGarlicLand.Infrastructure.Storage;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Ayarlar ekranının okuma ucu: uygulama sürümü, veritabanı durumu ve
/// yürürlükteki yapılandırma.
///
/// NEDEN "GENEL AYARLAR" DEĞİL DE "DURUM": bu uç hiçbir şey YAZMAZ. Firma
/// künyesini, çalışma saatlerini ve bildirim tercihlerini panelden düzenleyen
/// yazma uçları henüz yok (ROADMAP 2.11). Okunanı gösterip düzenlenemediğini
/// söylemek, düzenlenebilirmiş gibi görünüp kaydedince hata veren bir formdan
/// dürüsttür. Yazma ucu geldiğinde bu controller'a PUT eklenir; ekran aynı
/// kalır, alanlar girdiye döner.
///
/// SIR SIZDIRMAZ: bağlantı dizesi, imzalama anahtarı, seed şifresi taşınmaz.
/// Veritabanı için yalnızca sunucu ve veritabanı ADI döner — ikisi de kimlik
/// bilgisi değildir ve "hangi ortama bağlıyım" sorusunun tek dürüst cevabıdır.
///
/// SORGU BÜTÇESİ: bağlanabilirlik + migration listesi + iki gruplu sayım.
/// Tablo sayıları sys.partitions'tan DEĞİL, EF üzerinden Count() ile alınır:
/// partition satırları yaklaşıktır ve soft-delete filtrelerini bilmez.
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize(Policy = AuthorizationPolicies.AdminPanel)]
public class SystemController(
    AppDbContext db,
    IWebHostEnvironment environment,
    IConfiguration configuration,
    IOptions<LocalStorageOptions> storageOptions,
    IOptions<EmailOptions> emailOptions,
    SmtpEmailTransport smtpTransport,
    ICurrentUserProvider currentUser) : ControllerBase
{
    public record SmtpTestResultDto(bool Ok, string To, string? Error);

    /// <summary>
    /// SMTP bağlantı testi — kasa Site-Ayarlari §6: "kaydedip ummak yerine test et."
    ///
    /// Kuyruğa ALMAZ, doğrudan gönderir: sorulan soru "şu an gidiyor mu" ve
    /// cevap bu istekte gelmeli. Alıcı YALNIZCA giriş yapmış yöneticinin kendi
    /// adresi — uç, rastgele adrese e-posta atan bir araca dönüşmesin.
    /// Yalnızca Admin (kasa §5: SMTP en üst yetki).
    /// </summary>
    [HttpPost("smtp-test")]
    [Authorize(Policy = AuthorizationPolicies.SettingsWrite)]
    [ProducesResponseType(typeof(SmtpTestResultDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<SmtpTestResultDto>> TestSmtp(CancellationToken ct)
    {
        var to = await db.Users.AsNoTracking()
            .Where(u => u.Id == currentUser.UserId)
            .Select(u => u.Email)
            .FirstOrDefaultAsync(ct);

        if (to is null) return Unauthorized();

        var smtp = emailOptions.Value.Smtp;
        if (!smtp.IsConfigured)
            return Ok(new SmtpTestResultDto(false, to,
                "SMTP yapılandırılmamış: Email:Smtp:Host ve Email:Smtp:FromAddress ortam değişkeni / user-secrets ile verilmeli."));

        var error = await smtpTransport.TrySendAsync(smtp, new Domain.Entities.OutboundEmail
        {
            To = to,
            Subject = "US Garlic Land — SMTP test",
            TextBody = $"Bu e-posta panelden başlatılan SMTP bağlantı testidir.\nSunucu: {smtp.Host}:{smtp.Port}\nZaman (UTC): {DateTime.UtcNow:yyyy-MM-dd HH:mm:ss}",
            Kind = EmailKind.Transactional,
        }, ct);

        return Ok(new SmtpTestResultDto(error is null, to, error));
    }

    /// <summary>
    /// Süreç başlangıcı. Her istekte Process nesnesi açmamak için bir kez okunur;
    /// okunamazsa (kısıtlı konteyner) null kalır ve panel çalışma süresini "—" basar.
    /// </summary>
    private static readonly DateTime? ProcessStartedUtc = ReadProcessStart();

    [HttpGet("status")]
    [ProducesResponseType(typeof(SystemStatusDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<SystemStatusDto>> GetStatus(CancellationToken ct)
    {
        var application = BuildApplicationInfo();
        var database = await BuildDatabaseInfoAsync(ct);
        var configurationInfo = await BuildConfigurationInfoAsync(ct);
        var company = await BuildCompanyInfoAsync(ct);

        return Ok(new SystemStatusDto(
            application,
            database,
            configurationInfo,
            company,
            DateTime.UtcNow));
    }

    /* ── Uygulama ─────────────────────────────────────────────────────── */

    private ApplicationInfoDto BuildApplicationInfo()
    {
        var assembly = Assembly.GetExecutingAssembly();

        /*
         * InformationalVersion "1.0.0+abc123" biçiminde derleme damgası taşıyabilir.
         * '+' sonrası commit karmasıdır; ekranda yer kaplar, sürüm bilgisi vermez.
         */
        var informational = assembly
            .GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion;

        var version = informational is { Length: > 0 }
            ? informational.Split('+')[0]
            : assembly.GetName().Version?.ToString() ?? "bilinmiyor";

        return new ApplicationInfoDto(
            Name: assembly.GetName().Name ?? "USGarlicLand.Api",
            Version: version,
            Environment: environment.EnvironmentName,
            FrameworkDescription: RuntimeInformation.FrameworkDescription,
            StartedAtUtc: ProcessStartedUtc,
            ServerTimeUtc: DateTime.UtcNow,
            ServerTimeZoneId: TimeZoneInfo.Local.Id);
    }

    private static DateTime? ReadProcessStart()
    {
        try
        {
            return Process.GetCurrentProcess().StartTime.ToUniversalTime();
        }
        catch
        {
            // Bazı konteyner profillerinde süreç bilgisi okunamaz. Uydurulmaz.
            return null;
        }
    }

    /* ── Veritabanı ───────────────────────────────────────────────────── */

    private async Task<DatabaseInfoDto> BuildDatabaseInfoAsync(CancellationToken ct)
    {
        var connection = db.Database.GetDbConnection();
        var provider = db.Database.ProviderName ?? "bilinmiyor";

        var canConnect = await db.Database.CanConnectAsync(ct);

        /*
         * Bağlantı yoksa migration listesi de sayımlar da ATLANIR.
         *
         * CanConnect false iken GetAppliedMigrationsAsync çağırmak, her biri
         * kendi bağlantı zaman aşımını bekleyen üç ayrı hataya yol açardı ve
         * Ayarlar ekranı ~90 saniye asılı kalırdı. Kapalı veritabanında
         * gösterilecek doğru şey boş liste ve "bağlanılamadı"dır.
         */
        if (!canConnect)
        {
            return new DatabaseInfoDto(
                provider,
                SafeConnectionField(() => connection.DataSource),
                SafeConnectionField(() => connection.Database),
                CanConnect: false,
                AppliedMigrations: [],
                PendingMigrations: [],
                Tables: []);
        }

        var applied = (await db.Database.GetAppliedMigrationsAsync(ct)).ToList();
        var pending = (await db.Database.GetPendingMigrationsAsync(ct)).ToList();

        // Panelde anlamı olan tablolar. Şemadaki HER tablo değil: 30 satırlık bir
        // döküm operatöre bir şey anlatmaz, ilgilendiği yedi sayı anlatır.
        var tables = new List<TableCountDto>
        {
            new("Ürünler", await db.Products.CountAsync(ct)),
            new("Kategoriler", await db.Categories.CountAsync(ct)),
            new("Teklif talepleri", await db.QuoteRequests.CountAsync(ct)),
            new("Medya dosyaları", await db.MediaAssets.CountAsync(ct)),
            new("Çeviri anahtarları", await db.TranslationKeys.CountAsync(ct)),
            new("Çeviri değerleri", await db.TranslationValues.CountAsync(ct)),
            new("Panel kullanıcıları", await db.Users.CountAsync(ct)),
        };

        return new DatabaseInfoDto(
            provider,
            SafeConnectionField(() => connection.DataSource),
            SafeConnectionField(() => connection.Database),
            CanConnect: true,
            AppliedMigrations: applied,
            PendingMigrations: pending,
            Tables: tables);
    }

    /// <summary>
    /// DbConnection alanları sağlayıcıya göre atabilir (bozuk bağlantı dizesi).
    /// Ayarlar ekranı bu yüzden 500 dönmemeli — okunamayan alan null kalır.
    /// </summary>
    private static string? SafeConnectionField(Func<string?> read)
    {
        try
        {
            var value = read();
            return string.IsNullOrWhiteSpace(value) ? null : value;
        }
        catch (DbException)
        {
            return null;
        }
        catch (InvalidOperationException)
        {
            return null;
        }
    }

    /* ── Yapılandırma ─────────────────────────────────────────────────── */

    private async Task<ConfigurationInfoDto> BuildConfigurationInfoAsync(CancellationToken ct)
    {
        var settings = await db.SystemSettings.AsNoTracking()
            .Select(s => new
            {
                s.TimeZoneId,
                s.CurrencyCode,
                s.DateFormat,
                s.RfqRateLimitPerHour,
                DefaultLanguageCode = s.DefaultLanguage.Code,
            })
            .FirstOrDefaultAsync(ct);

        /*
         * Dil durumu: satır sayısı ile YAYINLANAN sayı ayrı ayrı taşınır.
         * Coverage ucundaki ile aynı ayrım (bkz. LanguageCoverageDto): girilmiş
         * çeviri ile sitede görünen çeviri farklı şeylerdir.
         */
        var languages = await db.Languages.AsNoTracking()
            .OrderBy(l => l.SortOrder)
            .Select(l => new LanguageStateDto(
                l.Code,
                l.NativeName,
                l.IsDefault,
                l.IsActive,
                l.IsRtl,
                db.TranslationValues.Count(v => v.LanguageId == l.Id),
                db.TranslationValues.Count(v =>
                    v.LanguageId == l.Id && v.Status == TranslationStatus.Approved)))
            .ToListAsync(ct);

        // Program.cs'teki okumalarla BİREBİR aynı anahtarlar; iki yerde ayrışırsa
        // ekran, sunucunun gerçekte kullandığından başka bir şey gösterir.
        var corsOrigins = configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
        var trustedProxies = configuration
            .GetSection("ForwardedHeaders:TrustedProxies").Get<string[]>() ?? [];

        var proxyCount = trustedProxies.Count(entry => !string.IsNullOrWhiteSpace(entry));

        return new ConfigurationInfoDto(
            HasSystemSettingsRow: settings is not null,
            TimeZoneId: settings?.TimeZoneId,
            CurrencyCode: settings?.CurrencyCode,
            DateFormat: settings?.DateFormat,
            DefaultLanguageCode: settings?.DefaultLanguageCode,
            RfqRateLimitPerHour: settings?.RfqRateLimitPerHour,
            Languages: languages,
            CorsAllowedOrigins: corsOrigins,
            // Program.cs kuralı: liste boşsa UseForwardedHeaders hiç eklenmez.
            ForwardedHeadersEnabled: proxyCount > 0,
            TrustedProxyCount: proxyCount,
            StorageRootPath: storageOptions.Value.RootPath,
            StoragePublicUrlPrefix: storageOptions.Value.PublicUrlPrefix,
            Email: await BuildEmailStatusAsync(ct));
    }

    /// <summary>
    /// Giden e-posta kuyruğunun durumu — kasa E-Bulten §12.
    ///
    /// Sayılar UYDURULMAZ: hepsi tablodan sayılır. SMTP yapılandırılmamışsa
    /// `IsConfigured` false döner ve panel "gönderim kapalı" der; kuyruktaki
    /// satırlar yine görünür, çünkü gitmeyen e-posta gizlenmemeli.
    /// </summary>
    private async Task<EmailStatusDto> BuildEmailStatusAsync(CancellationToken ct)
    {
        var options = emailOptions.Value;

        var counts = await db.OutboundEmails.AsNoTracking()
            .GroupBy(e => e.Status)
            .Select(g => new { Status = g.Key, Count = g.Count() })
            .ToListAsync(ct);

        int CountOf(EmailStatus status) =>
            counts.FirstOrDefault(c => c.Status == status)?.Count ?? 0;

        var lastSent = await db.OutboundEmails.AsNoTracking()
            .Where(e => e.SentAt != null)
            .OrderByDescending(e => e.SentAt)
            .Select(e => e.SentAt)
            .FirstOrDefaultAsync(ct);

        // En son hata: operatörün ilk soracağı şey "neden gitmiyor".
        var lastError = await db.OutboundEmails.AsNoTracking()
            .Where(e => e.LastError != null)
            .OrderByDescending(e => e.LastAttemptAt)
            .Select(e => e.LastError)
            .FirstOrDefaultAsync(ct);

        return new EmailStatusDto(
            IsConfigured: options.Smtp.IsConfigured,
            SmtpHost: string.IsNullOrWhiteSpace(options.Smtp.Host) ? null : options.Smtp.Host,
            FromAddress: string.IsNullOrWhiteSpace(options.Smtp.FromAddress) ? null : options.Smtp.FromAddress,
            MarketingSeparate: options.MarketingSmtp?.IsConfigured == true,
            PendingCount: CountOf(EmailStatus.Pending),
            FailedCount: CountOf(EmailStatus.Failed),
            AbandonedCount: CountOf(EmailStatus.Abandoned),
            SentCount: CountOf(EmailStatus.Sent),
            LastSentAt: lastSent is null ? null : DateTime.SpecifyKind(lastSent.Value, DateTimeKind.Utc),
            LastError: lastError);
    }

    /* ── Firma ────────────────────────────────────────────────────────── */

    private async Task<CompanyInfoDto?> BuildCompanyInfoAsync(CancellationToken ct) =>
        await db.CompanySettings.AsNoTracking()
            .Select(c => new CompanyInfoDto(
                c.LegalTitle,
                c.DisplayName,
                c.TaxOffice,
                c.TaxNumber,
                c.TradeRegistryNo,
                c.MersisNo,
                c.ExporterRegistrationCode,
                c.AddressLine,
                c.District,
                c.City,
                c.PostalCode,
                c.CountryCode,
                c.Email,
                c.Phone1,
                c.Phone2,
                c.WhatsAppNumber))
            .FirstOrDefaultAsync(ct);
}
