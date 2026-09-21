using System.ComponentModel.DataAnnotations;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Api.Infrastructure;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;
using USGarlicLand.Infrastructure.Localization;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Firma künyesi ve site kimliği — kasa Site-Ayarlari.
///
/// ── KONULARA AYRILMIŞ (kasa §2, §6) ──────────────────────────────────────
/// Kaynak projedeki 44 kolonluk "çöp çekmecesi" burada YOK:
///  • Kimlik + iletişim + yasal künye → bu uç (CompanySettings).
///  • Slogan ve varsayılan meta açıklama → dile bağlı (kasa §11), çeviri tablosunda.
///  • SMTP → ortam değişkeni / user-secrets (kasa §4.2); şifre veritabanında YOK.
///  • Analitik → ortam değişkeninde ÖLÇÜM KİMLİĞİ (NEXT_PUBLIC_GA_ID/GTM_ID);
///    serbest script alanı YOK (kasa §2.5). Kullanıcı kararı 21.09.2026: env tek kaynak.
///  • Site adresi → SITE_URL ortam değişkeni (aynı karar).
///  • Harita → enlem/boylam; gömme HTML'i uygulama üretir (kasa §2.3).
///  • Logo → metin wordmark (kullanıcı kararı 21.09.2026); yükleme yok.
///  • Sunum tercihleri → kendi tabloları (PageHeaderSetting, CookieConsent…).
///
/// Yazma yalnızca Admin (SettingsWrite) ve her değişiklik AuditLogs'a yazılır
/// (kasa §4.6: "kim neyi ne zaman değiştirdi").
/// </summary>
[ApiController]
[Route("api/settings/company")]
[Authorize(Policy = AuthorizationPolicies.AdminPanel)]
public partial class CompanySettingsController(
    AppDbContext db,
    EntityTranslationService translations,
    CompanyCache cache,
    ICurrentUserProvider currentUser) : ControllerBase
{
    public const string CompanyEntity = "CompanySettings";
    private const int CompanyId = 1;

    public record CompanyTextDto(int LanguageId, string Code, string NativeName, string Slogan, string MetaDescription);

    public record CompanySettingsDto(
        string LegalTitle, string DisplayName,
        string? TaxOffice, string? TaxNumber, string? TradeRegistryNo, string? MersisNo,
        string? ExporterRegistrationCode,
        string? AddressLine, string? District, string? City, string? PostalCode, string CountryCode,
        string? Email, string? Phone1, string? Phone2, string? WhatsAppNumber,
        decimal? Latitude, decimal? Longitude,
        IReadOnlyList<CompanyTextDto> Texts,
        IReadOnlyList<CompanyAuditDto> History);

    public record CompanyAuditDto(DateTime At, string? UserName, string? ChangedColumns);

    [HttpGet]
    [ProducesResponseType(typeof(CompanySettingsDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CompanySettingsDto>> Get(CancellationToken ct)
    {
        var c = await db.CompanySettings.AsNoTracking().FirstOrDefaultAsync(ct);
        if (c is null) return NotFound();

        var languages = await db.Languages.AsNoTracking()
            .OrderBy(l => l.SortOrder).ThenBy(l => l.Id)
            .Select(l => new { l.Id, l.Code, l.NativeName })
            .ToListAsync(ct);

        var values = await translations.GetAllValuesAsync(CompanyEntity, [c.Id], ct);

        var history = await db.AuditLogs.AsNoTracking()
            .Where(a => a.EntityType == CompanyEntity)
            .OrderByDescending(a => a.CreatedAt).ThenByDescending(a => a.Id)
            .Take(10)
            .Select(a => new CompanyAuditDto(
                DateTime.SpecifyKind(a.CreatedAt, DateTimeKind.Utc),
                a.User == null ? null : a.User.FullName,
                a.ChangedColumns))
            .ToListAsync(ct);

        return Ok(new CompanySettingsDto(
            c.LegalTitle, c.DisplayName,
            c.TaxOffice, c.TaxNumber, c.TradeRegistryNo, c.MersisNo, c.ExporterRegistrationCode,
            c.AddressLine, c.District, c.City, c.PostalCode, c.CountryCode,
            c.Email, c.Phone1, c.Phone2, c.WhatsAppNumber,
            c.Latitude, c.Longitude,
            languages.Select(l => new CompanyTextDto(
                l.Id, l.Code, l.NativeName,
                values.GetValueOrDefault((c.Id, "Slogan", l.Id)) ?? "",
                values.GetValueOrDefault((c.Id, "MetaDescription", l.Id)) ?? "")).ToList(),
            history));
    }

    public record UpdateCompanyRequest(
        [Required, StringLength(250, MinimumLength = 2)] string LegalTitle,
        [Required, StringLength(120, MinimumLength = 2)] string DisplayName,
        [StringLength(120)] string? TaxOffice,
        [StringLength(20)] string? TaxNumber,
        [StringLength(40)] string? TradeRegistryNo,
        [StringLength(30)] string? MersisNo,
        [StringLength(40)] string? ExporterRegistrationCode,
        [StringLength(300)] string? AddressLine,
        [StringLength(80)] string? District,
        [StringLength(80)] string? City,
        [StringLength(10)] string? PostalCode,
        [Required] string CountryCode,
        [StringLength(200), EmailAddress] string? Email,
        [StringLength(30)] string? Phone1,
        [StringLength(30)] string? Phone2,
        [StringLength(30)] string? WhatsAppNumber,
        [Range(-90, 90)] decimal? Latitude,
        [Range(-180, 180)] decimal? Longitude);

    [GeneratedRegex(@"^\+?[0-9 ()\-]{6,30}$")]
    private static partial Regex PhonePattern();

    [GeneratedRegex(@"^[A-Z]{2}$")]
    private static partial Regex CountryPattern();

    [HttpPut]
    [Authorize(Policy = AuthorizationPolicies.SettingsWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Update(UpdateCompanyRequest r, CancellationToken ct)
    {
        static string? Clean(string? v) => string.IsNullOrWhiteSpace(v) ? null : v.Trim();

        var country = r.CountryCode.Trim().ToUpperInvariant();
        if (!CountryPattern().IsMatch(country))
            ModelState.AddModelError(nameof(r.CountryCode), "Ülke kodu iki harfli ISO kodu olmalı (ör. TR).");

        foreach (var (name, value) in new[] { (nameof(r.Phone1), r.Phone1), (nameof(r.Phone2), r.Phone2), (nameof(r.WhatsAppNumber), r.WhatsAppNumber) })
            if (Clean(value) is { } phone && !PhonePattern().IsMatch(phone))
                ModelState.AddModelError(name, "Telefon yalnızca rakam, boşluk, parantez, tire ve başta + içerebilir.");

        // Harita iki değerle anlamlı; biri tek başına yanlış bir nokta çizer.
        if ((r.Latitude is null) != (r.Longitude is null))
            ModelState.AddModelError(nameof(r.Latitude), "Enlem ve boylam birlikte girilmeli ya da ikisi de boş bırakılmalı.");

        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var c = await db.CompanySettings.FirstOrDefaultAsync(ct);
        if (c is null) return NotFound();

        var before = Snapshot(c);

        c.LegalTitle = r.LegalTitle.Trim();
        c.DisplayName = r.DisplayName.Trim();
        c.TaxOffice = Clean(r.TaxOffice);
        c.TaxNumber = Clean(r.TaxNumber);
        c.TradeRegistryNo = Clean(r.TradeRegistryNo);
        c.MersisNo = Clean(r.MersisNo);
        c.ExporterRegistrationCode = Clean(r.ExporterRegistrationCode);
        c.AddressLine = Clean(r.AddressLine);
        c.District = Clean(r.District);
        c.City = Clean(r.City);
        c.PostalCode = Clean(r.PostalCode);
        c.CountryCode = country;
        c.Email = Clean(r.Email);
        c.Phone1 = Clean(r.Phone1);
        c.Phone2 = Clean(r.Phone2);
        c.WhatsAppNumber = Clean(r.WhatsAppNumber);
        c.Latitude = r.Latitude;
        c.Longitude = r.Longitude;

        var after = Snapshot(c);
        var changed = after.Where(kv => !Equals(before.GetValueOrDefault(kv.Key), kv.Value)).Select(kv => kv.Key).ToList();
        if (changed.Count == 0) return NoContent();

        WriteAudit(
            JsonSerializer.Serialize(changed.ToDictionary(k => k, k => before.GetValueOrDefault(k))),
            JsonSerializer.Serialize(changed.ToDictionary(k => k, k => after[k])),
            string.Join(",", changed));

        await db.SaveChangesAsync(ct);
        cache.Invalidate();

        return NoContent();
    }

    public record UpdateTextsRequest(
        [StringLength(300)] string? Slogan,
        [StringLength(300)] string? MetaDescription);

    /// <summary>Slogan ve varsayılan meta açıklama — dile bağlı (kasa §11).</summary>
    [HttpPut("texts/{languageId:int}")]
    [Authorize(Policy = AuthorizationPolicies.SettingsWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> UpdateTexts(int languageId, UpdateTextsRequest r, CancellationToken ct)
    {
        if (!await db.Languages.AnyAsync(l => l.Id == languageId, ct)) return NotFound();

        var c = await db.CompanySettings.AsNoTracking().FirstOrDefaultAsync(ct);
        if (c is null) return NotFound();

        static string? Clean(string? v) => string.IsNullOrWhiteSpace(v) ? null : v.Trim();

        await translations.WriteForLanguageAsync(
            "company.slogan", CompanyEntity, c.Id, "Slogan", languageId, Clean(r.Slogan),
            TranslationModule.Marketing, "Sitenin sloganı — başlık altında kısa satır.", currentUser.UserId, ct);

        await translations.WriteForLanguageAsync(
            "company.metaDescription", CompanyEntity, c.Id, "MetaDescription", languageId, Clean(r.MetaDescription),
            TranslationModule.Marketing,
            "Sayfanın kendi açıklaması yoksa arama sonuçlarında görünen metin (150–160 karakter).",
            currentUser.UserId, ct);

        WriteAudit(null, JsonSerializer.Serialize(new { languageId, r.Slogan, r.MetaDescription }), $"Texts[{languageId}]");

        await db.SaveChangesAsync(ct);
        cache.Invalidate();

        return NoContent();
    }

    private static Dictionary<string, object?> Snapshot(CompanySettings c) => new()
    {
        [nameof(c.LegalTitle)] = c.LegalTitle,
        [nameof(c.DisplayName)] = c.DisplayName,
        [nameof(c.TaxOffice)] = c.TaxOffice,
        [nameof(c.TaxNumber)] = c.TaxNumber,
        [nameof(c.TradeRegistryNo)] = c.TradeRegistryNo,
        [nameof(c.MersisNo)] = c.MersisNo,
        [nameof(c.ExporterRegistrationCode)] = c.ExporterRegistrationCode,
        [nameof(c.AddressLine)] = c.AddressLine,
        [nameof(c.District)] = c.District,
        [nameof(c.City)] = c.City,
        [nameof(c.PostalCode)] = c.PostalCode,
        [nameof(c.CountryCode)] = c.CountryCode,
        [nameof(c.Email)] = c.Email,
        [nameof(c.Phone1)] = c.Phone1,
        [nameof(c.Phone2)] = c.Phone2,
        [nameof(c.WhatsAppNumber)] = c.WhatsAppNumber,
        [nameof(c.Latitude)] = c.Latitude,
        [nameof(c.Longitude)] = c.Longitude,
    };

    private void WriteAudit(string? oldValues, string newValues, string changedColumns) =>
        db.AuditLogs.Add(new AuditLog
        {
            EntityType = CompanyEntity,
            EntityId = CompanyId,
            Action = AuditAction.Updated,
            OldValues = oldValues,
            NewValues = newValues,
            ChangedColumns = changedColumns.Length > 500 ? changedColumns[..500] : changedColumns,
            UserId = currentUser.UserId,
            CreatedAt = DateTime.UtcNow,
            IpAddress = HttpContext.Connection.RemoteIpAddress?.ToString(),
        });
}
