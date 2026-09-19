using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Content;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Bakım modu — kasa: Bakim-Modu.
///
/// ── PANEL BAKIM MODUNDAN ETKİLENMEZ (§4.1) ───────────────────────────────
/// Bu controller ve diğer panel uçları bakım sırasında da çalışır. Kapanan
/// yalnızca public yüzeydir; yönetici siteyi kapatıp panelde çalışmaya
/// devam edebilmelidir. Kapanma kuralı MaintenanceGateMiddleware'de.
///
/// ── PUBLIC UÇ BAKIMDA DA AÇIK ────────────────────────────────────────────
/// `/api/public/maintenance` bilinçli olarak kapanmaz: siteyi kapatan vekil
/// (Next proxy) durumu buradan öğreniyor. Kapatılsaydı vekil bakımın açık
/// olduğunu hiç öğrenemez ve site açık kalırdı.
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize(Policy = AuthorizationPolicies.AdminPanel)]
public class MaintenanceController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(MaintenanceSettingsDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<MaintenanceSettingsDto>> Get(CancellationToken ct)
    {
        var settings = await LoadAsync(ct);

        // Aktif dillerin TAMAMI döner, metni olmayanlar boş başlıkla: panel
        // hangi dilin eksik olduğunu ancak böyle gösterebilir.
        var languages = await db.Languages.AsNoTracking()
            .Where(l => l.IsActive)
            .OrderBy(l => l.SortOrder)
            .Select(l => new { l.Id, l.Code, l.NativeName })
            .ToListAsync(ct);

        var messages = await db.MaintenanceMessages.AsNoTracking()
            .Where(m => m.MaintenanceSettingsId == settings.Id)
            .ToDictionaryAsync(m => m.LanguageId, ct);

        var rows = languages.Select(l =>
        {
            messages.TryGetValue(l.Id, out var message);
            return new MaintenanceMessageDto(l.Id, l.Code, l.NativeName, message?.Title ?? "", message?.Body);
        }).ToList();

        return Ok(new MaintenanceSettingsDto(
            settings.IsEnabled, AsUtc(settings.EstimatedEndUtc), settings.ContactLine, settings.ShowBrand, rows));
    }

    [HttpPut]
    [Authorize(Policy = AuthorizationPolicies.SettingsWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Update([FromBody] UpdateMaintenanceRequest request, CancellationToken ct)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var activeLanguages = await db.Languages.Where(l => l.IsActive).Select(l => l.Id).ToListAsync(ct);

        var incoming = request.Messages
            .Where(m => !string.IsNullOrWhiteSpace(m.Title))
            .GroupBy(m => m.LanguageId)
            .ToDictionary(g => g.Key, g => g.First());

        var unknown = incoming.Keys.Except(activeLanguages).ToArray();
        if (unknown.Length > 0)
        {
            ModelState.AddModelError(nameof(request.Messages), $"Tanınmayan dil: {string.Join(", ", unknown)}");
            return ValidationProblem(ModelState);
        }

        /*
         * Bakımı AÇARKEN en az bir metin şart.
         *
         * Metinsiz bir bakım sayfası ziyaretçiye boş bir ekran gösterir ve
         * kasanın §4.3'teki "belirsizlik" uyarısının en kötü hâlidir. Kapatma
         * yönünde böyle bir şart yok: aciliyet kapatmakta değil, açmakta.
         */
        if (request.IsEnabled && incoming.Count == 0)
        {
            ModelState.AddModelError(nameof(request.Messages),
                "Bakım modunu açmak için en az bir dilde başlık girilmelidir.");
            return ValidationProblem(ModelState);
        }

        var settings = await LoadAsync(ct);

        settings.IsEnabled = request.IsEnabled;
        settings.EstimatedEndUtc = request.EstimatedEndUtc;
        settings.ContactLine = string.IsNullOrWhiteSpace(request.ContactLine) ? null : request.ContactLine.Trim();
        settings.ShowBrand = request.ShowBrand;

        var existing = await db.MaintenanceMessages
            .Where(m => m.MaintenanceSettingsId == settings.Id)
            .ToListAsync(ct);

        // Başlığı boşaltılan dilin satırı SİLİNİR: boş başlıklı bir satır
        // bırakmak, o dilde bakım sayfasının başlıksız açılması demekti.
        foreach (var row in existing.Where(r => !incoming.ContainsKey(r.LanguageId)))
            db.MaintenanceMessages.Remove(row);

        foreach (var (languageId, message) in incoming)
        {
            var row = existing.FirstOrDefault(r => r.LanguageId == languageId);

            if (row is null)
            {
                db.MaintenanceMessages.Add(new MaintenanceMessage
                {
                    MaintenanceSettingsId = settings.Id,
                    LanguageId = languageId,
                    Title = message.Title!.Trim(),
                    Body = string.IsNullOrWhiteSpace(message.Body) ? null : message.Body.Trim(),
                });
            }
            else
            {
                row.Title = message.Title!.Trim();
                row.Body = string.IsNullOrWhiteSpace(message.Body) ? null : message.Body.Trim();
            }
        }

        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    /// <summary>
    /// Vekilin okuduğu uç. Anonim ve bakım kapısından MUAF (bkz. sınıf notu).
    /// </summary>
    [HttpGet("/api/public/maintenance")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(PublicMaintenanceDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<PublicMaintenanceDto>> GetPublic(CancellationToken ct)
    {
        var settings = await db.MaintenanceSettings.AsNoTracking().FirstOrDefaultAsync(ct);

        // Ayar satırı hiç yoksa bakım KAPALIDIR. Güvenli varsayım burada
        // "kapalı": eksik bir satır yüzünden siteyi kapatmak, olmayan bir
        // arızayı arıza sanmak olurdu.
        if (settings is null)
            return Ok(new PublicMaintenanceDto(false, null, null, true, []));

        var messages = await db.MaintenanceMessages.AsNoTracking()
            .Where(m => m.MaintenanceSettingsId == settings.Id)
            .Select(m => new PublicMaintenanceMessageDto(m.Language.Code, m.Title, m.Body))
            .ToListAsync(ct);

        return Ok(new PublicMaintenanceDto(
            settings.IsEnabled, AsUtc(settings.EstimatedEndUtc), settings.ContactLine, settings.ShowBrand, messages));
    }

    /// <summary>
    /// Tarihi "Z" ekiyle serileşecek hâle getirir.
    ///
    /// ── NEDEN GEREKLİ ────────────────────────────────────────────────────
    /// SQL Server'ın datetime2 sütununda saat dilimi bilgisi YOKTUR; EF değeri
    /// <c>DateTimeKind.Unspecified</c> ile geri verir ve System.Text.Json onu
    /// "2026-09-20T18:00:00" diye, sonda Z olmadan yazar. Tarayıcıda
    /// <c>new Date(...)</c> bu biçimi YEREL saat sayar — İstanbul'da üç saatlik
    /// bir kayma demek. Kayma, "tahmini dönüş" saatini yanlış gösterir ve
    /// Retry-After başlığını yanlış hesaplar.
    ///
    /// Sütuna zaten UTC yazıyoruz; burada yapılan tek şey bunu tele SÖYLEMEK.
    /// Değer dönüştürülmez, yalnızca işaretlenir.
    /// </summary>
    private static DateTime? AsUtc(DateTime? value) =>
        value is null ? null : DateTime.SpecifyKind(value.Value, DateTimeKind.Utc);

    /// <summary>Ayar satırı yoksa KAPALI olarak oluşturulur; bkz. GetPublic.</summary>
    private async Task<MaintenanceSettings> LoadAsync(CancellationToken ct)
    {
        var settings = await db.MaintenanceSettings.FirstOrDefaultAsync(ct);
        if (settings is not null) return settings;

        settings = new MaintenanceSettings { IsEnabled = false, ShowBrand = true };
        db.MaintenanceSettings.Add(settings);
        await db.SaveChangesAsync(ct);
        return settings;
    }
}
