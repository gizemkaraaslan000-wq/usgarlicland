using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Content;
using USGarlicLand.Domain.Common;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;
using USGarlicLand.Infrastructure.Localization;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Vitrin içerik modülleri — kasa: SSS, Özellikler, Sayaçlar.
///
/// ÜÇÜ TEK CONTROLLER'DA çünkü üçü de aynı iskelet: sıralı, yayın bayraklı,
/// metni çeviri tablosunda duran küçük liste. Panelde de tek ekranda üç sekme
/// olarak duruyorlar. Ayrı üç controller, üç kez kopyalanmış aynı kod demekti.
///
/// YAZMA YETKİSİ CatalogWrite: bu üç liste vitrinin içeriğidir, ürün ve sayfa
/// içeriğiyle aynı sorumluluk alanına girer. Ayrı bir politika açmak, içerik
/// editörüne "ürünü düzenleyebilirsin ama SSS'yi düzenleyemezsin" demek olurdu.
///
/// OKUMA public uçlardan ayrı: buradaki GET'ler kaynak dildeki ham metni ve
/// yayınlanmamış kayıtları da döndürür, panele aittir.
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize(Policy = AuthorizationPolicies.AdminPanel)]
public class ShowcaseController(
    AppDbContext db,
    EntityTranslationService translations,
    ICurrentUserProvider currentUser) : ControllerBase
{
    private const string FaqEntity = "FaqItem";
    private const string FeatureEntity = "SiteFeature";
    private const string CounterEntity = "SiteCounter";

    // ═══════════════════════════ SSS ═══════════════════════════

    [HttpGet("faq")]
    [ProducesResponseType(typeof(IReadOnlyList<FaqItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<FaqItemDto>>> GetFaq(CancellationToken ct)
    {
        var items = await db.FaqItems.AsNoTracking()
            .OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
            .ToListAsync(ct);

        var ids = items.Select(x => x.Id).ToList();
        var source = await translations.GetSourceValuesAsync(FaqEntity, ids, ct);
        var approved = await CountApprovedAsync(FaqEntity, ids, ct);
        var languageCount = await db.Languages.CountAsync(l => l.IsActive, ct);

        return Ok(items.Select(x => new FaqItemDto(
            x.Id, x.Slug,
            source.GetValueOrDefault((x.Id, "Question")),
            source.GetValueOrDefault((x.Id, "Answer")),
            x.SortOrder, x.ShowOnHome, x.IsPublished,
            approved.GetValueOrDefault(x.Id), languageCount)).ToList());
    }

    [HttpPost("faq")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> CreateFaq([FromBody] UpsertFaqItemRequest request, CancellationToken ct)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var entity = new FaqItem
        {
            Slug = await UniqueSlugAsync(request.Question, s => db.FaqItems.AnyAsync(x => x.Slug == s, ct), ct),
            SortOrder = await NextSortOrderAsync(db.FaqItems.Select(x => x.SortOrder), ct),
            ShowOnHome = request.ShowOnHome,
            IsPublished = request.IsPublished,
        };

        db.FaqItems.Add(entity);
        await db.SaveChangesAsync(ct);

        await WriteFaqTextAsync(entity, request, ct);
        await db.SaveChangesAsync(ct);

        // CreatedAtAction KULLANILMIYOR: koleksiyon ucunun rota degeri yok, baglanti
        // uretimi basarisiz olup 500 firlatiyor. Konum basligi koleksiyonu gosterir.
        return Created("/api/showcase/faq", new { entity.Id });
    }

    [HttpPut("faq/{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateFaq(int id, [FromBody] UpsertFaqItemRequest request, CancellationToken ct)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var entity = await db.FaqItems.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (entity is null) return NotFound();

        entity.ShowOnHome = request.ShowOnHome;
        entity.IsPublished = request.IsPublished;

        var outdated = await WriteFaqTextAsync(entity, request, ct);
        await db.SaveChangesAsync(ct);

        // Panel bu başlığı okuyup "3 çeviri eskidi" uyarısı gösterir.
        if (outdated > 0) Response.Headers["X-Outdated-Translations"] = outdated.ToString();
        return NoContent();
    }

    [HttpDelete("faq/{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteFaq(int id, CancellationToken ct)
    {
        var entity = await db.FaqItems.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (entity is null) return NotFound();

        await translations.RemoveForEntityAsync(FaqEntity, id, ct);
        db.FaqItems.Remove(entity);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpPost("faq/{id:int}/move")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> MoveFaq(int id, [FromBody] MoveRequest request, CancellationToken ct)
    {
        var ordered = await db.FaqItems.OrderBy(x => x.SortOrder).ThenBy(x => x.Id).ToListAsync(ct);
        return await MoveAsync(ordered, id, request.Up, ct);
    }

    private async Task<int> WriteFaqTextAsync(FaqItem entity, UpsertFaqItemRequest request, CancellationToken ct)
    {
        var outdated = await translations.UpsertAsync(
            $"faq.item.{entity.Slug}.question", FaqEntity, entity.Id, "Question",
            request.Question, TranslationModule.Marketing,
            "Sık sorulan sorunun kendisi. Soru cümlesi olarak çevrilmeli.",
            currentUser.UserId, ct);

        outdated += await translations.UpsertAsync(
            $"faq.item.{entity.Slug}.answer", FaqEntity, entity.Id, "Answer",
            request.Answer, TranslationModule.Marketing,
            "Sorunun cevabı. DÜZ METİN — HTML etiketi kullanılmaz; paragraflar satır sonuyla ayrılır.",
            currentUser.UserId, ct);

        return outdated;
    }

    // ═══════════════════════════ Özellikler ═══════════════════════════

    [HttpGet("features")]
    [ProducesResponseType(typeof(IReadOnlyList<SiteFeatureDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<SiteFeatureDto>>> GetFeatures(CancellationToken ct)
    {
        var items = await db.SiteFeatures.AsNoTracking()
            .OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
            .ToListAsync(ct);

        var ids = items.Select(x => x.Id).ToList();
        var source = await translations.GetSourceValuesAsync(FeatureEntity, ids, ct);
        var approved = await CountApprovedAsync(FeatureEntity, ids, ct);
        var languageCount = await db.Languages.CountAsync(l => l.IsActive, ct);

        return Ok(items.Select(x => new SiteFeatureDto(
            x.Id, x.Slug, x.IconKey,
            source.GetValueOrDefault((x.Id, "Title")),
            source.GetValueOrDefault((x.Id, "Summary")),
            x.SortOrder, x.ShowOnHome, x.IsPublished,
            approved.GetValueOrDefault(x.Id), languageCount)).ToList());
    }

    [HttpPost("features")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> CreateFeature([FromBody] UpsertSiteFeatureRequest request, CancellationToken ct)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var entity = new SiteFeature
        {
            Slug = await UniqueSlugAsync(request.Title, s => db.SiteFeatures.AnyAsync(x => x.Slug == s, ct), ct),
            IconKey = request.IconKey.Trim(),
            SortOrder = await NextSortOrderAsync(db.SiteFeatures.Select(x => x.SortOrder), ct),
            ShowOnHome = request.ShowOnHome,
            IsPublished = request.IsPublished,
        };

        db.SiteFeatures.Add(entity);
        await db.SaveChangesAsync(ct);

        await WriteFeatureTextAsync(entity, request, ct);
        await db.SaveChangesAsync(ct);

        return Created("/api/showcase/features", new { entity.Id });
    }

    [HttpPut("features/{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateFeature(int id, [FromBody] UpsertSiteFeatureRequest request, CancellationToken ct)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var entity = await db.SiteFeatures.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (entity is null) return NotFound();

        entity.IconKey = request.IconKey.Trim();
        entity.ShowOnHome = request.ShowOnHome;
        entity.IsPublished = request.IsPublished;

        var outdated = await WriteFeatureTextAsync(entity, request, ct);
        await db.SaveChangesAsync(ct);

        if (outdated > 0) Response.Headers["X-Outdated-Translations"] = outdated.ToString();
        return NoContent();
    }

    [HttpDelete("features/{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteFeature(int id, CancellationToken ct)
    {
        var entity = await db.SiteFeatures.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (entity is null) return NotFound();

        await translations.RemoveForEntityAsync(FeatureEntity, id, ct);
        db.SiteFeatures.Remove(entity);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpPost("features/{id:int}/move")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> MoveFeature(int id, [FromBody] MoveRequest request, CancellationToken ct)
    {
        var ordered = await db.SiteFeatures.OrderBy(x => x.SortOrder).ThenBy(x => x.Id).ToListAsync(ct);
        return await MoveAsync(ordered, id, request.Up, ct);
    }

    private async Task<int> WriteFeatureTextAsync(SiteFeature entity, UpsertSiteFeatureRequest request, CancellationToken ct)
    {
        var outdated = await translations.UpsertAsync(
            $"feature.{entity.Slug}.title", FeatureEntity, entity.Id, "Title",
            request.Title, TranslationModule.Marketing,
            "'Neden biz' kartının başlığı. Kart tasarımı sabit: en fazla 40 karakter.",
            currentUser.UserId, ct);

        outdated += await translations.UpsertAsync(
            $"feature.{entity.Slug}.summary", FeatureEntity, entity.Id, "Summary",
            request.Summary, TranslationModule.Marketing,
            "Kart başlığının altındaki bir-iki cümlelik açıklama.",
            currentUser.UserId, ct);

        return outdated;
    }

    // ═══════════════════════════ Sayaçlar ═══════════════════════════

    [HttpGet("counters")]
    [ProducesResponseType(typeof(IReadOnlyList<SiteCounterDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<SiteCounterDto>>> GetCounters(CancellationToken ct)
    {
        var items = await db.SiteCounters.AsNoTracking()
            .OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
            .ToListAsync(ct);

        var ids = items.Select(x => x.Id).ToList();
        var source = await translations.GetSourceValuesAsync(CounterEntity, ids, ct);
        var approved = await CountApprovedAsync(CounterEntity, ids, ct);
        var languageCount = await db.Languages.CountAsync(l => l.IsActive, ct);

        return Ok(items.Select(x => new SiteCounterDto(
            x.Id, x.Slug,
            source.GetValueOrDefault((x.Id, "Label")),
            x.Value, x.Suffix, x.IconKey, x.IsAnimated, x.SortOrder, x.IsPublished,
            x.UpdatedAt ?? x.CreatedAt,
            approved.GetValueOrDefault(x.Id), languageCount)).ToList());
    }

    [HttpPost("counters")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> CreateCounter([FromBody] UpsertSiteCounterRequest request, CancellationToken ct)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var entity = new SiteCounter
        {
            Slug = await UniqueSlugAsync(request.Label, s => db.SiteCounters.AnyAsync(x => x.Slug == s, ct), ct),
            Value = request.Value,
            Suffix = NullIfBlank(request.Suffix),
            IconKey = NullIfBlank(request.IconKey),
            IsAnimated = request.IsAnimated,
            SortOrder = await NextSortOrderAsync(db.SiteCounters.Select(x => x.SortOrder), ct),
            IsPublished = request.IsPublished,
        };

        db.SiteCounters.Add(entity);
        await db.SaveChangesAsync(ct);

        await WriteCounterTextAsync(entity, request, ct);
        await db.SaveChangesAsync(ct);

        return Created("/api/showcase/counters", new { entity.Id });
    }

    [HttpPut("counters/{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateCounter(int id, [FromBody] UpsertSiteCounterRequest request, CancellationToken ct)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var entity = await db.SiteCounters.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (entity is null) return NotFound();

        entity.Value = request.Value;
        entity.Suffix = NullIfBlank(request.Suffix);
        entity.IconKey = NullIfBlank(request.IconKey);
        entity.IsAnimated = request.IsAnimated;
        entity.IsPublished = request.IsPublished;

        var outdated = await WriteCounterTextAsync(entity, request, ct);
        await db.SaveChangesAsync(ct);

        if (outdated > 0) Response.Headers["X-Outdated-Translations"] = outdated.ToString();
        return NoContent();
    }

    [HttpDelete("counters/{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteCounter(int id, CancellationToken ct)
    {
        var entity = await db.SiteCounters.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (entity is null) return NotFound();

        await translations.RemoveForEntityAsync(CounterEntity, id, ct);
        db.SiteCounters.Remove(entity);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpPost("counters/{id:int}/move")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> MoveCounter(int id, [FromBody] MoveRequest request, CancellationToken ct)
    {
        var ordered = await db.SiteCounters.OrderBy(x => x.SortOrder).ThenBy(x => x.Id).ToListAsync(ct);
        return await MoveAsync(ordered, id, request.Up, ct);
    }

    private Task<int> WriteCounterTextAsync(SiteCounter entity, UpsertSiteCounterRequest request, CancellationToken ct) =>
        translations.UpsertAsync(
            $"counter.{entity.Slug}.label", CounterEntity, entity.Id, "Label",
            request.Label, TranslationModule.Marketing,
            "Rakamın altındaki etiket, ör. 'İhracat yapılan ülke'. Rakam ve son ek çevrilmez.",
            currentUser.UserId, ct);

    // ═══════════════════════════ Ortak yardımcılar ═══════════════════════════

    /// <summary>
    /// Bir adım yukarı/aşağı taşır ve TÜM listenin sırasını yeniden numaralar.
    ///
    /// Kasa §14 sürükle-bırak istiyor; burada yukarı/aşağı düğmesi var. Gerekçe:
    /// sürükle-bırak klavyeyle kullanılamaz ve panelde erişilebilir bir sürükleme
    /// altyapısı yok. Sonuç aynı: sıra kalıcı ve elle belirleniyor.
    ///
    /// Yeniden numaralama, elle açılmış boşlukları (0, 5, 17) kapatır; aksi halde
    /// iki kayıt aynı sırada kalıp Id'ye göre çözülür ve taşıma etkisiz görünür.
    /// </summary>
    private async Task<IActionResult> MoveAsync<T>(List<T> ordered, int id, bool up, CancellationToken ct)
        where T : BaseEntity
    {
        var index = ordered.FindIndex(x => x.Id == id);
        if (index < 0) return NotFound();

        var target = up ? index - 1 : index + 1;
        if (target < 0 || target >= ordered.Count) return NoContent(); // uçta: sessizce hiçbir şey yapma

        (ordered[index], ordered[target]) = (ordered[target], ordered[index]);

        for (var i = 0; i < ordered.Count; i++)
            SetSortOrder(ordered[i], i + 1);

        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    private static void SetSortOrder(BaseEntity entity, int value)
    {
        switch (entity)
        {
            case FaqItem faq: faq.SortOrder = value; break;
            case SiteFeature feature: feature.SortOrder = value; break;
            case SiteCounter counter: counter.SortOrder = value; break;
        }
    }

    /// <summary>
    /// Yeni kayıt listenin sonuna eklenir.
    ///
    /// ⚠ DefaultIfEmpty(0).Max() KULLANILMAZ: EF onu SQL'e çeviremiyor ve istek
    /// 500 ile düşüyor (ölçüldü). Nullable'a çevirip MaxAsync çağırmak SQL'in
    /// kendi MAX davranışıyla aynı: boş tabloda NULL döner, burada sıfıra düşer.
    /// </summary>
    private static async Task<int> NextSortOrderAsync(IQueryable<int> sortOrders, CancellationToken ct)
    {
        var max = await sortOrders.Select(x => (int?)x).MaxAsync(ct);
        return (max ?? 0) + 1;
    }

    /// <summary>Kaç dilde ONAYLI değeri var — panelin "2/4 dil" rozeti.</summary>
    private async Task<Dictionary<int, int>> CountApprovedAsync(
        string entityType, IReadOnlyCollection<int> ids, CancellationToken ct)
    {
        if (ids.Count == 0) return [];

        var rows = await db.TranslationValues.AsNoTracking()
            .Where(v => v.TranslationKey.EntityType == entityType
                     && v.TranslationKey.EntityId != null
                     && ids.Contains(v.TranslationKey.EntityId!.Value)
                     && v.Status == TranslationStatus.Approved
                     && v.Value != null)
            .Select(v => new { EntityId = v.TranslationKey.EntityId!.Value, v.LanguageId })
            .ToListAsync(ct);

        // Bir kaydın birden çok alanı var (soru + cevap); dil BİR kez sayılır.
        return rows
            .GroupBy(r => r.EntityId)
            .ToDictionary(g => g.Key, g => g.Select(r => r.LanguageId).Distinct().Count());
    }

    /// <summary>
    /// Başlıktan okunabilir, benzersiz slug üretir. Slug ÇEVİRİ ANAHTARINA girer
    /// ve bu yüzden sonradan DEĞİŞMEZ: değişseydi anahtar adı kayar, çevirmenin
    /// gördüğü ad ile içerik arasındaki bağ kopardı.
    /// </summary>
    private static async Task<string> UniqueSlugAsync(
        string source, Func<string, Task<bool>> exists, CancellationToken ct)
    {
        var baseSlug = Slugify(source);
        if (baseSlug.Length == 0) baseSlug = "kayit";

        var candidate = baseSlug;
        var suffix = 2;

        while (await exists(candidate))
        {
            candidate = $"{baseSlug}-{suffix++}";
            if (suffix > 200) return $"{baseSlug}-{Guid.NewGuid():N}"[..80];
        }

        return candidate;
    }

    /// <summary>
    /// Türkçe harfleri ASCII karşılığına çevirip slug üretir.
    ///
    /// ⚠ ToLowerInvariant() TEK BAŞINA YETMEZ: değişmez kültür Türkçe büyük
    /// harfleri bilmez ve 'İ' olduğu gibi kalır; ASCII olmadığı için de
    /// düşerdi. "İhracat yapılan ülke" → "hracat-yapilan-ulke" oluyordu
    /// (ölçüldü). Bu yüzden eşleme BÜYÜK harfler dahil, küçültmeden ÖNCE
    /// uygulanıyor.
    /// </summary>
    private static readonly Dictionary<char, string> TurkishToAscii = new()
    {
        ['ı'] = "i", ['İ'] = "i", ['I'] = "i", ['ğ'] = "g", ['Ğ'] = "g",
        ['ü'] = "u", ['Ü'] = "u", ['ş'] = "s", ['Ş'] = "s",
        ['ö'] = "o", ['Ö'] = "o", ['ç'] = "c", ['Ç'] = "c",
        ['â'] = "a", ['Â'] = "a", ['î'] = "i", ['Î'] = "i", ['û'] = "u", ['Û'] = "u",
    };

    private static string Slugify(string value)
    {
        var chars = new List<char>();

        foreach (var c in value.Trim())
        {
            if (TurkishToAscii.TryGetValue(c, out var replacement)) chars.AddRange(replacement);
            else if (char.IsAsciiLetterOrDigit(c)) chars.Add(char.ToLowerInvariant(c));
            else if (chars.Count > 0 && chars[^1] != '-') chars.Add('-');
        }

        var slug = new string([.. chars]).Trim('-');
        return slug.Length > 60 ? slug[..60].TrimEnd('-') : slug;
    }

    private static string? NullIfBlank(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
