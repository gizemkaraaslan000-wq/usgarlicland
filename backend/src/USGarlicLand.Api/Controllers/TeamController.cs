using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Content;
using USGarlicLand.Application.Storage;
using USGarlicLand.Domain.Common;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;
using USGarlicLand.Infrastructure.Localization;
using USGarlicLand.Infrastructure.Storage;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Ekip — panel uçları (kasa: Ekipler).
///
/// ── YARIM MODÜLÜN KAPANMASI ──────────────────────────────────────────────
/// `TeamMembers` tablosu ve iki kayıt vardı; ama hiçbir uç onu yazmıyordu ve
/// HİÇBİR public yüzeyde çizilmiyordu. Tabloda duran ama kimsenin göremediği
/// iki isimden ibaretti.
///
/// ── E-POSTA/TELEFON PUBLIC SÖZLEŞMEDE YOK (§4.3, §8) ─────────────────────
/// Karar: HİÇ YAYINLAMA. Alanlar panelde duruyor (iç rehber), public DTO'da
/// bulunmuyorlar. Gerekçe entity notunda.
///
/// ── SOSYAL BAĞLANTILAR KİŞİ FORMUNUN İÇİNDE ──────────────────────────────
/// Kasa §6, §15 "Düzelt": kaynak projede ayrı ekrandaydı. Burada tek istekte
/// kişiyle birlikte kaydediliyor.
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize(Policy = AuthorizationPolicies.AdminPanel)]
public class TeamController(
    AppDbContext db,
    IStorageService storage,
    EntityTranslationService translations,
    IMediaUsageTracker mediaUsage,
    ICurrentUserProvider currentUser) : ControllerBase
{
    private const string TeamEntity = "TeamMember";

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<TeamMemberListItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<TeamMemberListItemDto>>> GetAll(CancellationToken ct)
    {
        // Sosyal bağlantılar kişiyle BİRLİKTE sayılıyor; kişi başına ayrı
        // sorgu yok (kasa §10: N+1 uyarısı).
        var rows = await db.TeamMembers.AsNoTracking()
            .OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
            .Select(x => new
            {
                x.Id, x.FullName, x.Email, x.PhoneNumber, x.SortOrder, x.IsActive,
                PhotoPath = x.PhotoMediaAsset != null ? x.PhotoMediaAsset.StoragePath : null,
                SocialCount = x.SocialLinks.Count,
            })
            .ToListAsync(ct);

        var languageCount = await db.Languages.CountAsync(l => l.IsActive, ct);
        var ids = rows.Select(r => r.Id).ToList();

        var source = await translations.GetSourceValuesAsync(TeamEntity, ids, ct);
        var all = await translations.GetAllValuesAsync(TeamEntity, ids, ct);

        return Ok(rows.Select(r => new TeamMemberListItemDto(
            r.Id, r.FullName,
            source.GetValueOrDefault((r.Id, "JobTitle")),
            r.PhotoPath is null ? null : storage.GetPublicUrl(r.PhotoPath),
            r.Email, r.PhoneNumber, r.SortOrder, r.IsActive, r.SocialCount,
            all.Keys.Count(k => k.EntityId == r.Id && k.FieldName == "JobTitle"),
            languageCount))
            .ToList());
    }

    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(TeamMemberDetailDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<TeamMemberDetailDto>> Get(int id, CancellationToken ct)
    {
        var member = await db.TeamMembers.AsNoTracking()
            .Include(x => x.PhotoMediaAsset)
            .Include(x => x.SocialLinks)
            .FirstOrDefaultAsync(x => x.Id == id, ct);

        if (member is null) return NotFound();

        return Ok(new TeamMemberDetailDto(
            member.Id, member.FullName, member.PhotoMediaAssetId,
            member.PhotoMediaAsset is null ? null : storage.GetPublicUrl(member.PhotoMediaAsset.StoragePath),
            member.Email, member.PhoneNumber, member.SortOrder, member.IsActive,
            [.. member.SocialLinks.OrderBy(l => l.SortOrder).ThenBy(l => l.Id)
                .Select(l => new TeamSocialLinkDto(l.Id, l.Platform, l.Url, l.SortOrder))],
            await ReadTextsAsync(id, ct)));
    }

    [HttpPost]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status201Created)]
    public async Task<IActionResult> Create([FromBody] UpsertTeamMemberRequest request, CancellationToken ct)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var texts = await ValidateTextsAsync(request, ct);
        if (texts is null) return ValidationProblem(ModelState);

        var links = ValidateLinks(request);
        if (links is null) return ValidationProblem(ModelState);

        if (!await ValidatePhotoAsync(request.PhotoMediaAssetId, ct)) return ValidationProblem(ModelState);

        var max = await db.TeamMembers.Select(x => (int?)x.SortOrder).MaxAsync(ct);

        var member = new TeamMember
        {
            FullName = request.FullName.Trim(),
            PhotoMediaAssetId = request.PhotoMediaAssetId,
            Email = NullIfBlank(request.Email),
            PhoneNumber = NullIfBlank(request.PhoneNumber),
            IsActive = request.IsActive,
            SortOrder = (max ?? 0) + 1,
        };

        db.TeamMembers.Add(member);
        await db.SaveChangesAsync(ct);

        await WriteTextsAsync(member, texts, ct);
        WriteLinks(member.Id, links, existing: []);

        await db.SaveChangesAsync(ct);

        return Created($"/api/team/{member.Id}", new { member.Id });
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Update(int id, [FromBody] UpsertTeamMemberRequest request, CancellationToken ct)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var member = await db.TeamMembers
            .Include(x => x.SocialLinks)
            .FirstOrDefaultAsync(x => x.Id == id, ct);

        if (member is null) return NotFound();

        var texts = await ValidateTextsAsync(request, ct);
        if (texts is null) return ValidationProblem(ModelState);

        var links = ValidateLinks(request);
        if (links is null) return ValidationProblem(ModelState);

        if (!await ValidatePhotoAsync(request.PhotoMediaAssetId, ct)) return ValidationProblem(ModelState);

        member.FullName = request.FullName.Trim();
        member.PhotoMediaAssetId = request.PhotoMediaAssetId;
        member.Email = NullIfBlank(request.Email);
        member.PhoneNumber = NullIfBlank(request.PhoneNumber);
        member.IsActive = request.IsActive;

        await WriteTextsAsync(member, texts, ct);
        WriteLinks(id, links, member.SocialLinks.ToList());

        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    /// <summary>Kasa §4.1: sıra ELLE düzenlenir; alfabetik sıralama hiyerarşiyi anlatmaz.</summary>
    [HttpPost("{id:int}/move")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Move(int id, [FromQuery] string direction, CancellationToken ct)
    {
        if (direction is not ("up" or "down"))
        {
            ModelState.AddModelError(nameof(direction), "Geçersiz yön.");
            return ValidationProblem(ModelState);
        }

        var member = await db.TeamMembers.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (member is null) return NotFound();

        var ordered = await db.TeamMembers.OrderBy(x => x.SortOrder).ThenBy(x => x.Id).ToListAsync(ct);
        var index = ordered.FindIndex(x => x.Id == id);
        var target = direction == "up" ? index - 1 : index + 1;

        if (target < 0 || target >= ordered.Count) return NoContent();

        (ordered[index].SortOrder, ordered[target].SortOrder) =
            (ordered[target].SortOrder, ordered[index].SortOrder);

        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    /// <summary>
    /// Kasa §5: "silme talebi gelirse FOTOĞRAF DOSYASI DA DAHİL tamamen
    /// silinmelidir." §15 "Atla" ise ayrılan çalışan için silmek yerine
    /// yayından kaldırmayı öneriyor — ikisi çelişmiyor: rutin ayrılışta
    /// yayından kaldır, SİLME TALEBİNDE sil. Bu uç ikincisi içindir ve panel
    /// hangi durumda olduğunu soruyor.
    ///
    /// Sosyal bağlantılar veritabanı cascade'i ile gider.
    ///
    /// Portre KOŞULLU siliniyor: medya kitaplığı paylaşımlıdır, aynı görsel
    /// bir ürün kartında da kullanılıyor olabilir. Kişi silindikten SONRA
    /// dosyanın başka bir bağı kalmadıysa hem kayıt hem dosya gider (§14);
    /// bağ varsa dosyaya dokunulmaz ve yanıt bunu söyler.
    /// </summary>
    [HttpDelete("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(typeof(TeamDeleteResultDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<TeamDeleteResultDto>> Delete(int id, CancellationToken ct)
    {
        var member = await db.TeamMembers.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (member is null) return NotFound();

        var photoId = member.PhotoMediaAssetId;

        await translations.RemoveForEntityAsync(TeamEntity, id, ct);

        db.TeamMembers.Remove(member);
        await db.SaveChangesAsync(ct);

        if (photoId is null) return Ok(new TeamDeleteResultDto(false, false));

        // Sayım kişi silindikten SONRA yapılır; önce yapılsaydı kişinin kendi
        // bağı sayılır ve dosya hiçbir zaman silinemezdi.
        var stillUsed = await mediaUsage.CountUsagesAsync(photoId.Value, ct) > 0;
        if (stillUsed) return Ok(new TeamDeleteResultDto(true, false));

        var asset = await db.MediaAssets.FirstOrDefaultAsync(m => m.Id == photoId, ct);
        if (asset is null) return Ok(new TeamDeleteResultDto(true, false));

        var storagePath = asset.StoragePath;

        db.MediaAssets.Remove(asset);
        await db.SaveChangesAsync(ct);

        await storage.DeleteAsync(storagePath, ct);

        return Ok(new TeamDeleteResultDto(true, true));
    }

    // ═══════════════════════════ Yardımcılar ═══════════════════════════

    private sealed record ValidatedText(int LanguageId, string? JobTitle, string? Biography);

    private async Task<List<ValidatedText>?> ValidateTextsAsync(
        UpsertTeamMemberRequest request, CancellationToken ct)
    {
        var active = await db.Languages.Where(l => l.IsActive).Select(l => l.Id).ToListAsync(ct);
        var unknown = request.Texts.Select(t => t.LanguageId).Except(active).ToArray();

        if (unknown.Length > 0)
        {
            ModelState.AddModelError(nameof(request.Texts), $"Tanınmayan dil: {string.Join(", ", unknown)}");
            return null;
        }

        var result = request.Texts
            .GroupBy(t => t.LanguageId).Select(g => g.First())
            .Select(t => new ValidatedText(t.LanguageId, NullIfBlank(t.JobTitle), NullIfBlank(t.Biography)))
            .ToList();

        // Pozisyonsuz kart, adın altında boş bir satır gösterirdi.
        if (result.All(t => t.JobTitle is null))
        {
            ModelState.AddModelError(nameof(request.Texts), "En az bir dilde pozisyon girilmelidir.");
            return null;
        }

        return result;
    }

    private List<UpsertTeamSocialLink>? ValidateLinks(UpsertTeamMemberRequest request)
    {
        var links = request.SocialLinks
            .Where(l => !string.IsNullOrWhiteSpace(l.Url))
            .ToList();

        // Kasa §3: aynı kişiye aynı platform iki kez eklenemez.
        var duplicate = links.GroupBy(l => l.Platform).FirstOrDefault(g => g.Count() > 1);

        if (duplicate is not null)
        {
            ModelState.AddModelError(nameof(request.SocialLinks),
                $"Aynı platform iki kez eklenemez: {duplicate.Key}");
            return null;
        }

        foreach (var link in links)
        {
            // Serbest metin DEĞİL: adres gerçekten bir http(s) adresi olmalı.
            if (!Uri.TryCreate(link.Url!.Trim(), UriKind.Absolute, out var uri)
                || (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
            {
                ModelState.AddModelError(nameof(request.SocialLinks),
                    $"{link.Platform} adresi http:// veya https:// ile başlamalıdır.");
                return null;
            }
        }

        return links;
    }

    private async Task<bool> ValidatePhotoAsync(int? mediaAssetId, CancellationToken ct)
    {
        if (mediaAssetId is null) return true;

        var kind = await db.MediaAssets.AsNoTracking()
            .Where(m => m.Id == mediaAssetId).Select(m => (MediaType?)m.MediaType)
            .FirstOrDefaultAsync(ct);

        if (kind == MediaType.Image) return true;

        ModelState.AddModelError(nameof(UpsertTeamMemberRequest.PhotoMediaAssetId),
            kind is null ? "Seçilen medya kaydı bulunamadı." : "Portre yalnızca görsel olabilir.");
        return false;
    }

    private void WriteLinks(int memberId, List<UpsertTeamSocialLink> incoming, List<TeamMemberSocialLink> existing)
    {
        // Gönderilmeyen platform SİLİNİR: form her kaydetmede tam listeyi
        // gönderiyor, yani "listede yok" = "kaldırıldı".
        foreach (var row in existing.Where(r => incoming.All(i => i.Platform != r.Platform)))
            db.TeamMemberSocialLinks.Remove(row);

        var order = 1;

        foreach (var link in incoming)
        {
            var row = existing.FirstOrDefault(r => r.Platform == link.Platform);

            if (row is null)
            {
                db.TeamMemberSocialLinks.Add(new TeamMemberSocialLink
                {
                    TeamMemberId = memberId,
                    Platform = link.Platform,
                    Url = link.Url!.Trim(),
                    SortOrder = order++,
                });
            }
            else
            {
                row.Url = link.Url!.Trim();
                row.SortOrder = order++;
            }
        }
    }

    private async Task WriteTextsAsync(TeamMember member, List<ValidatedText> texts, CancellationToken ct)
    {
        foreach (var text in texts)
        {
            await translations.WriteForLanguageAsync(
                $"team.{member.Id}.jobTitle", TeamEntity, member.Id, "JobTitle",
                text.LanguageId, text.JobTitle, TranslationModule.Marketing,
                "Ekip üyesinin pozisyonu, ör. 'İhracat Operasyonları'.", currentUser.UserId, ct);

            await translations.WriteForLanguageAsync(
                $"team.{member.Id}.biography", TeamEntity, member.Id, "Biography",
                text.LanguageId, text.Biography, TranslationModule.Marketing,
                "Ekip kartındaki iki satırlık tanıtım.", currentUser.UserId, ct);
        }
    }

    private async Task<IReadOnlyList<TeamMemberTextDto>> ReadTextsAsync(int memberId, CancellationToken ct)
    {
        var languages = await db.Languages.AsNoTracking()
            .Where(l => l.IsActive).OrderBy(l => l.SortOrder)
            .Select(l => new { l.Id, l.Code, l.NativeName })
            .ToListAsync(ct);

        var values = await translations.GetAllValuesAsync(TeamEntity, [memberId], ct);

        return languages.Select(l => new TeamMemberTextDto(
            l.Id, l.Code, l.NativeName,
            values.GetValueOrDefault((memberId, "JobTitle", l.Id)) ?? "",
            values.GetValueOrDefault((memberId, "Biography", l.Id))))
            .ToList();
    }

    private static string? NullIfBlank(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
