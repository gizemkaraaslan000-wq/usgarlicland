using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Common;
using USGarlicLand.Application.Content;
using USGarlicLand.Application.Storage;
using USGarlicLand.Domain.Common;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;
using USGarlicLand.Infrastructure.Localization;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Videolar — panel uçları (kasa: Videolar).
///
/// ── HAM GÖMME KODU YOK (§4.2, §15 "Düzelt", bu modülün en kritik maddesi) ─
/// İçerikçi BAĞLANTI yapıştırır; <see cref="VideoLinkParser"/> ayrıştırır ve
/// sağlayıcı + kimlik saklanır. Kaynak projede `embed` alanı ham HTML'di ve
/// sayfaya olduğu gibi basılıyordu — panele erişen herkes siteye script
/// ekleyebiliyordu. Bu uçtan HTML geçirmenin bir yolu yok.
///
/// ── SAYAÇ BURADAN YAZILMAZ (§5) ──────────────────────────────────────────
/// `ViewCount` istek nesnesinde HİÇ YOK. Yalnızca public taraftaki oynatma
/// bildirimiyle artar (PublicVideosController).
///
/// ── DOSYA YÜKLEMEZ ───────────────────────────────────────────────────────
/// Küçük resim medya kitaplığındaki bir kayda bağlanır; yükleme Medya
/// ekranında yapılır ve imza doğrulaması orada çalışır.
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize(Policy = AuthorizationPolicies.AdminPanel)]
public class VideosController(
    AppDbContext db,
    IStorageService storage,
    EntityTranslationService translations,
    ICurrentUserProvider currentUser) : ControllerBase
{
    private const string VideoEntity = "Video";

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<VideoListItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<VideoListItemDto>>> GetAll(CancellationToken ct)
    {
        var rows = await db.Videos.AsNoTracking()
            .OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
            .Select(x => new
            {
                x.Id, x.Slug, x.Provider, x.VideoKey, x.SortOrder,
                x.ShowOnHome, x.IsPublished, x.ViewCount, x.LastCheckedAt,
                ThumbPath = x.ThumbnailMediaAsset != null ? x.ThumbnailMediaAsset.StoragePath : null,
            })
            .ToListAsync(ct);

        var languageCount = await db.Languages.CountAsync(l => l.IsActive, ct);
        var ids = rows.Select(r => r.Id).ToList();

        var source = await translations.GetSourceValuesAsync(VideoEntity, ids, ct);
        var all = await translations.GetAllValuesAsync(VideoEntity, ids, ct);

        var items = rows.Select(r =>
        {
            var own = r.ThumbPath is null ? null : storage.GetPublicUrl(r.ThumbPath);
            var derived = VideoLinkParser.DerivedThumbnailUrl(r.Provider, r.VideoKey);

            return new VideoListItemDto(
                r.Id, r.Slug, r.Provider, r.VideoKey,
                source.GetValueOrDefault((r.Id, "Title")),
                own ?? derived ?? "",
                ThumbnailIsDerived: own is null,
                r.SortOrder, r.ShowOnHome, r.IsPublished, r.ViewCount,
                AsUtc(r.LastCheckedAt),
                VideoLinkParser.WatchUrl(r.Provider, r.VideoKey),
                all.Keys.Count(k => k.EntityId == r.Id && k.FieldName == "Title"),
                languageCount);
        }).ToList();

        return Ok(items);
    }

    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(VideoDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<VideoDetailDto>> Get(int id, CancellationToken ct)
    {
        var video = await db.Videos.AsNoTracking()
            .Include(x => x.ThumbnailMediaAsset)
            .FirstOrDefaultAsync(x => x.Id == id, ct);

        if (video is null) return NotFound();

        var own = video.ThumbnailMediaAsset is null
            ? null
            : storage.GetPublicUrl(video.ThumbnailMediaAsset.StoragePath);

        return Ok(new VideoDetailDto(
            video.Id, video.Slug, video.Provider, video.VideoKey,
            video.ThumbnailMediaAssetId,
            own ?? VideoLinkParser.DerivedThumbnailUrl(video.Provider, video.VideoKey) ?? "",
            ThumbnailIsDerived: own is null,
            video.SortOrder, video.ShowOnHome, video.IsPublished, video.ViewCount,
            AsUtc(video.LastCheckedAt),
            VideoLinkParser.WatchUrl(video.Provider, video.VideoKey),
            await ReadTextsAsync(id, ct)));
    }

    /// <summary>
    /// Bağlantı önizlemesi — kasa §6: "Ekleme formunda bağlantı yapıştırıldığı
    /// anda ÖNİZLEME görünmeli; içerikçi yanlış videoyu eklediğini KAYDETMEDEN
    /// anlasın."
    ///
    /// Hiçbir şey yazmaz; yalnızca ayrıştırır ve mükerrer kayıt varsa söyler.
    /// </summary>
    [HttpGet("preview")]
    [ProducesResponseType(typeof(VideoLinkPreviewDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<VideoLinkPreviewDto>> Preview(
        [FromQuery] string link,
        CancellationToken ct)
    {
        var parsed = VideoLinkParser.TryParse(link, out var error);

        if (parsed is null)
        {
            ModelState.AddModelError(nameof(link), error);
            return ValidationProblem(ModelState);
        }

        var existing = await db.Videos.AsNoTracking()
            .Where(v => v.Provider == parsed.Value.Provider && v.VideoKey == parsed.Value.VideoKey)
            .Select(v => (int?)v.Id)
            .FirstOrDefaultAsync(ct);

        var derived = VideoLinkParser.DerivedThumbnailUrl(parsed.Value.Provider, parsed.Value.VideoKey);

        return Ok(new VideoLinkPreviewDto(
            parsed.Value.Provider,
            parsed.Value.VideoKey,
            VideoLinkParser.WatchUrl(parsed.Value.Provider, parsed.Value.VideoKey),
            derived,
            RequiresOwnThumbnail: derived is null,
            existing));
    }

    [HttpPost]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Create([FromBody] UpsertVideoRequest request, CancellationToken ct)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var parsed = VideoLinkParser.TryParse(request.Link, out var linkError);
        if (parsed is null)
        {
            ModelState.AddModelError(nameof(request.Link), linkError);
            return ValidationProblem(ModelState);
        }

        if (await db.Videos.AnyAsync(
                v => v.Provider == parsed.Value.Provider && v.VideoKey == parsed.Value.VideoKey, ct))
        {
            ModelState.AddModelError(nameof(request.Link), "Bu video zaten eklenmiş.");
            return ValidationProblem(ModelState);
        }

        var texts = ValidateTexts(request, out var activeLanguages);
        if (texts is null || !await ValidateLanguagesAsync(request, activeLanguages, ct))
            return ValidationProblem(ModelState);

        if (!await ValidateThumbnailAsync(request.ThumbnailMediaAssetId, parsed.Value, request.IsPublished, ct))
            return ValidationProblem(ModelState);

        var slug = await ResolveSlugAsync(request, texts, videoId: null, ct);
        if (slug is null) return ValidationProblem(ModelState);

        var max = await db.Videos.Select(x => (int?)x.SortOrder).MaxAsync(ct);

        var video = new Video
        {
            Slug = slug,
            Provider = parsed.Value.Provider,
            VideoKey = parsed.Value.VideoKey,
            ThumbnailMediaAssetId = request.ThumbnailMediaAssetId,
            ShowOnHome = request.ShowOnHome,
            IsPublished = request.IsPublished,
            SortOrder = (max ?? 0) + 1,
            // Yeni eklenen video az önce kontrol edilmiş sayılır: yönetici
            // bağlantıyı yapıştırırken önizlemede görüyor.
            LastCheckedAt = DateTime.UtcNow,
        };

        db.Videos.Add(video);
        await db.SaveChangesAsync(ct);

        await WriteTextsAsync(video, texts, ct);
        await db.SaveChangesAsync(ct);

        return Created($"/api/videos/{video.Id}", new { video.Id, video.Slug });
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(int id, [FromBody] UpsertVideoRequest request, CancellationToken ct)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var video = await db.Videos.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (video is null) return NotFound();

        var parsed = VideoLinkParser.TryParse(request.Link, out var linkError);
        if (parsed is null)
        {
            ModelState.AddModelError(nameof(request.Link), linkError);
            return ValidationProblem(ModelState);
        }

        if (await db.Videos.AnyAsync(
                v => v.Id != id
                  && v.Provider == parsed.Value.Provider
                  && v.VideoKey == parsed.Value.VideoKey, ct))
        {
            ModelState.AddModelError(nameof(request.Link), "Bu video başka bir kayıtta zaten var.");
            return ValidationProblem(ModelState);
        }

        var texts = ValidateTexts(request, out var activeLanguages);
        if (texts is null || !await ValidateLanguagesAsync(request, activeLanguages, ct))
            return ValidationProblem(ModelState);

        if (!await ValidateThumbnailAsync(request.ThumbnailMediaAssetId, parsed.Value, request.IsPublished, ct))
            return ValidationProblem(ModelState);

        var slug = await ResolveSlugAsync(request, texts, videoId: id, ct);
        if (slug is null) return ValidationProblem(ModelState);

        video.Slug = slug;
        video.Provider = parsed.Value.Provider;
        video.VideoKey = parsed.Value.VideoKey;
        video.ThumbnailMediaAssetId = request.ThumbnailMediaAssetId;
        video.ShowOnHome = request.ShowOnHome;
        video.IsPublished = request.IsPublished;

        // Tarih SUNUCUDA damgalanır; istemciden alınsaydı "kontrol edildi"
        // damgası uydurulabilirdi.
        if (request.MarkChecked) video.LastCheckedAt = DateTime.UtcNow;

        await WriteTextsAsync(video, texts, ct);
        await db.SaveChangesAsync(ct);

        return NoContent();
    }

    /// <summary>Sıra — kasa §4.6. Sürükle-bırak yerine düğme; gerekçe MenusController'da.</summary>
    [HttpPost("{id:int}/move")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Move(int id, [FromQuery] string direction, CancellationToken ct)
    {
        var video = await db.Videos.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (video is null) return NotFound();

        var ordered = await db.Videos
            .OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
            .ToListAsync(ct);

        var index = ordered.FindIndex(x => x.Id == id);
        var target = direction == "up" ? index - 1 : index + 1;

        if (direction is not ("up" or "down"))
        {
            ModelState.AddModelError(nameof(direction), "Geçersiz yön.");
            return ValidationProblem(ModelState);
        }

        if (target < 0 || target >= ordered.Count) return NoContent();

        (ordered[index].SortOrder, ordered[target].SortOrder) =
            (ordered[target].SortOrder, ordered[index].SortOrder);

        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        var video = await db.Videos.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (video is null) return NotFound();

        // Çeviri anahtarları da gider; yetim anahtar, Çeviriler ekranında
        // hiçbir yerde görünmeyen bir metnin onay beklemesi demektir.
        await translations.RemoveForEntityAsync(VideoEntity, id, ct);

        db.Videos.Remove(video);
        await db.SaveChangesAsync(ct);

        return NoContent();
    }

    // ═══════════════════════════ Yardımcılar ═══════════════════════════

    private sealed record ValidatedText(int LanguageId, string? Title, string? Summary, string? MetaDescription);

    private List<ValidatedText>? ValidateTexts(UpsertVideoRequest request, out int[] languageIds)
    {
        languageIds = request.Texts.Select(t => t.LanguageId).Distinct().ToArray();

        var result = request.Texts
            .GroupBy(t => t.LanguageId)
            .Select(g => g.First())
            .Select(t => new ValidatedText(
                t.LanguageId,
                string.IsNullOrWhiteSpace(t.Title) ? null : t.Title.Trim(),
                string.IsNullOrWhiteSpace(t.Summary) ? null : t.Summary.Trim(),
                string.IsNullOrWhiteSpace(t.MetaDescription) ? null : t.MetaDescription.Trim()))
            .ToList();

        // Başlıksız video vitrinde boş bir kart olurdu.
        if (result.All(t => t.Title is null))
        {
            ModelState.AddModelError(nameof(request.Texts), "En az bir dilde başlık girilmelidir.");
            return null;
        }

        return result;
    }

    private async Task<bool> ValidateLanguagesAsync(
        UpsertVideoRequest request, int[] languageIds, CancellationToken ct)
    {
        var active = await db.Languages.Where(l => l.IsActive).Select(l => l.Id).ToListAsync(ct);
        var unknown = languageIds.Except(active).ToArray();

        if (unknown.Length == 0) return true;

        ModelState.AddModelError(nameof(request.Texts), $"Tanınmayan dil: {string.Join(", ", unknown)}");
        return false;
    }

    /// <summary>
    /// Küçük resim — kasa §4.3.
    ///
    /// YouTube'da boş bırakılabilir (adres deterministik olarak türetilir).
    /// Vimeo'da türetme bir ağ çağrısı gerektirirdi ve kaydetmeyi dış servise
    /// bağımlı kılardı; bu yüzden YAYINLAMAK için kendi küçük resmi şart.
    /// Taslakta serbest: içerikçi önce bağlantıyı kaydedip görseli sonra
    /// yükleyebilsin.
    /// </summary>
    private async Task<bool> ValidateThumbnailAsync(
        int? mediaAssetId,
        VideoLinkParser.ParsedVideo parsed,
        bool isPublished,
        CancellationToken ct)
    {
        if (mediaAssetId is null)
        {
            if (isPublished && VideoLinkParser.DerivedThumbnailUrl(parsed.Provider, parsed.VideoKey) is null)
            {
                ModelState.AddModelError(nameof(UpsertVideoRequest.ThumbnailMediaAssetId),
                    "Vimeo videolarında küçük resim otomatik alınamıyor; yayına almak için bir görsel seçin.");
                return false;
            }

            return true;
        }

        var kind = await db.MediaAssets.AsNoTracking()
            .Where(m => m.Id == mediaAssetId)
            .Select(m => (MediaType?)m.MediaType)
            .FirstOrDefaultAsync(ct);

        if (kind is null)
        {
            ModelState.AddModelError(nameof(UpsertVideoRequest.ThumbnailMediaAssetId),
                "Seçilen medya kaydı bulunamadı.");
            return false;
        }

        if (kind != MediaType.Image)
        {
            ModelState.AddModelError(nameof(UpsertVideoRequest.ThumbnailMediaAssetId),
                "Küçük resim yalnızca görsel olabilir.");
            return false;
        }

        return true;
    }

    /// <summary>Kasa §2: slug benzersiz ve DEĞİŞMEZ — var olan kayıtta korunur.</summary>
    private async Task<string?> ResolveSlugAsync(
        UpsertVideoRequest request, List<ValidatedText> texts, int? videoId, CancellationToken ct)
    {
        if (videoId is not null)
        {
            var current = await db.Videos.AsNoTracking()
                .Where(v => v.Id == videoId).Select(v => v.Slug).FirstAsync(ct);

            // Slug DEĞİŞMEZ (§2). Sayfaların aksine burada yönlendirme
            // altyapısı yok; adresi değiştirmek sessizce 404 üretirdi.
            return current;
        }

        var raw = string.IsNullOrWhiteSpace(request.Slug)
            ? texts.FirstOrDefault(t => t.Title is not null)?.Title
            : request.Slug;

        var slug = SlugHelper.Slugify(raw ?? "");

        if (string.IsNullOrEmpty(slug))
        {
            ModelState.AddModelError(nameof(request.Slug), "Adres üretilemedi; elle bir adres girin.");
            return null;
        }

        if (await db.Videos.AnyAsync(v => v.Slug == slug, ct))
        {
            ModelState.AddModelError(nameof(request.Slug), $"'{slug}' adresi başka bir videoda kullanılıyor.");
            return null;
        }

        return slug;
    }

    private async Task WriteTextsAsync(Video video, List<ValidatedText> texts, CancellationToken ct)
    {
        foreach (var text in texts)
        {
            await translations.WriteForLanguageAsync(
                $"video.{video.Slug}.title", VideoEntity, video.Id, "Title",
                text.LanguageId, text.Title, TranslationModule.Marketing,
                "Video başlığı, ör. 'Taşköprü'de hasat'.", currentUser.UserId, ct);

            await translations.WriteForLanguageAsync(
                $"video.{video.Slug}.summary", VideoEntity, video.Id, "Summary",
                text.LanguageId, text.Summary, TranslationModule.Marketing,
                "Videonun altındaki kısa açıklama.", currentUser.UserId, ct);

            await translations.WriteForLanguageAsync(
                $"video.{video.Slug}.metaDescription", VideoEntity, video.Id, "MetaDescription",
                text.LanguageId, text.MetaDescription, TranslationModule.Marketing,
                "Video sayfasının arama sonucu açıklaması.", currentUser.UserId, ct);
        }
    }

    private async Task<IReadOnlyList<VideoTextDto>> ReadTextsAsync(int videoId, CancellationToken ct)
    {
        var languages = await db.Languages.AsNoTracking()
            .Where(l => l.IsActive).OrderBy(l => l.SortOrder)
            .Select(l => new { l.Id, l.Code, l.NativeName })
            .ToListAsync(ct);

        var values = await translations.GetAllValuesAsync(VideoEntity, [videoId], ct);

        // AKTİF DİLLERİN TAMAMI döner, metni olmayanlar boş: panel hangi
        // dilin eksik olduğunu ancak böyle gösterebilir.
        return languages.Select(l => new VideoTextDto(
            l.Id, l.Code, l.NativeName,
            values.GetValueOrDefault((videoId, "Title", l.Id)) ?? "",
            values.GetValueOrDefault((videoId, "Summary", l.Id)),
            values.GetValueOrDefault((videoId, "MetaDescription", l.Id))))
            .ToList();
    }

    private static DateTime? AsUtc(DateTime? value) =>
        value is null ? null : DateTime.SpecifyKind(value.Value, DateTimeKind.Utc);
}
