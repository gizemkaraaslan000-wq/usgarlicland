using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using USGarlicLand.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Content;
using USGarlicLand.Application.Storage;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Localization;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Vitrin içerik uçları: SSS, Özellikler, Sayaçlar.
///
/// PublicCatalogController'dan AYRI dosyada ama aynı rota kökünde. Gerekçe o
/// dosyanın başındakiyle aynı: public sözleşme admin sözleşmesinden ayrı durur,
/// admin DTO'suna eklenen bir alan buraya sızmaz.
///
/// ÜÇ KURAL HER ÜÇ UÇTA DA AYNI:
///  1. Yalnızca yayındaki kayıtlar döner.
///  2. Metin yalnızca ONAYLANMIŞ çeviriden gelir; istenen dilde yoksa varsayılan
///     dile düşer. İkisi de yoksa KAYIT HİÇ DÖNMEZ — yarısı çevrilmiş bir kart
///     basmaktansa hiç basmamak doğrudur.
///  3. Sunum bilgisi (renk, sütun) dönmez; o istemcinin kararıdır (kasa §8).
/// </summary>
[ApiController]
[Route("api/public")]
[AllowAnonymous]
public class PublicContentController(
    AppDbContext db,
    LanguageCatalog languages,
    IStorageService storage,
    EntityTranslationService translations) : ControllerBase
{
    /// <summary>
    /// Sık sorulan sorular. `onlyHome=true` ana sayfa şeridi için seçilmişleri verir.
    /// Sayfalama YOK: kasa §7, SSS listesi tek sayfada okunur.
    /// </summary>
    private const int HomeFaqLimit = 6;

    [HttpGet("faq")]
    [ProducesResponseType(typeof(IReadOnlyList<PublicFaqItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PublicFaqItemDto>>> GetFaq(
        [FromQuery] string lang = "tr",
        [FromQuery] bool onlyHome = false,
        CancellationToken ct = default)
    {
        var (languageId, fallbackId) = await ResolveLanguagesAsync(lang, ct);

        var items = await db.FaqItems.AsNoTracking()
            .Where(x => x.IsPublished && (!onlyHome || x.ShowOnHome))
            .OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
            .Select(x => new { x.Id, x.Slug })
            .ToListAsync(ct);

        /*
         * SORU VE CEVAP AYNI DİLDEN GELİR.
         * Önceden her alan kendi başına varsayılana düşüyordu: Almanca sorusu
         * onaylı, cevabı onaysız bir madde "Almanca soru + Türkçe cevap" olarak
         * çıkıyordu (FAQPage yapılandırılmış verisi de öyle). Artık çift ya
         * istenen dilde TAM, ya varsayılan dilde TAM; ikisi de değilse düşer.
         */
        var requested = await translations.ResolvePublishedAsync("FaqItem", languageId, languageId, ct);
        var fallback = languageId == fallbackId
            ? requested
            : await translations.ResolvePublishedAsync("FaqItem", fallbackId, fallbackId, ct);

        PublicFaqItemDto? Pair(Dictionary<(int, string), string> text, int id, string slug) =>
            text.TryGetValue((id, "Question"), out var q) && text.TryGetValue((id, "Answer"), out var a)
                ? new PublicFaqItemDto(slug, q, a)
                : null;

        var result = items
            .Select(x => Pair(requested, x.Id, x.Slug) ?? Pair(fallback, x.Id, x.Slug))
            .OfType<PublicFaqItemDto>()
            // Kasa §7 vitrin "limite göre": ana sayfa şeridi uzun bir listeye dönmesin.
            .Take(onlyHome ? HomeFaqLimit : int.MaxValue)
            .ToList();

        return Ok(result);
    }

    /// <summary>"Neden biz" kartları.</summary>
    [HttpGet("features")]
    [ProducesResponseType(typeof(IReadOnlyList<PublicSiteFeatureDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PublicSiteFeatureDto>>> GetFeatures(
        [FromQuery] string lang = "tr",
        [FromQuery] bool onlyHome = false,
        CancellationToken ct = default)
    {
        var (languageId, fallbackId) = await ResolveLanguagesAsync(lang, ct);

        var items = await db.SiteFeatures.AsNoTracking()
            .Where(x => x.IsPublished && (!onlyHome || x.ShowOnHome))
            .OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
            .Select(x => new { x.Id, x.Slug, x.IconKey })
            .ToListAsync(ct);

        // Başlık ve spot AYNI dilden (SSS'teki kural): başlık istenen dilde
        // varsa spot da o dilden gelir (yoksa spotsuz kart); yoksa ikisi de
        // varsayılan dilden. Önceden bir kart iki dilde görünebiliyordu.
        var requested = await translations.ResolvePublishedAsync("SiteFeature", languageId, languageId, ct);
        var fallback = languageId == fallbackId
            ? requested
            : await translations.ResolvePublishedAsync("SiteFeature", fallbackId, fallbackId, ct);

        PublicSiteFeatureDto? Card(Dictionary<(int, string), string> text, int id, string slug, string icon) =>
            text.TryGetValue((id, "Title"), out var title)
                ? new PublicSiteFeatureDto(slug, icon, title, text.GetValueOrDefault((id, "Summary")))
                : null;

        // Spot ZORUNLU DEĞİL: başlık varsa kart basılır. Başlık yoksa düşer.
        var result = items
            .Select(x => Card(requested, x.Id, x.Slug, x.IconKey) ?? Card(fallback, x.Id, x.Slug, x.IconKey))
            .OfType<PublicSiteFeatureDto>()
            .ToList();

        return Ok(result);
    }

    /// <summary>
    /// Rakam şeridi. Değer HAM SAYI döner (kasa §8); binlik ayracı istemcide ve
    /// kullanıcının diline göre konur.
    /// </summary>
    [HttpGet("counters")]
    [ProducesResponseType(typeof(IReadOnlyList<PublicSiteCounterDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PublicSiteCounterDto>>> GetCounters(
        [FromQuery] string lang = "tr",
        CancellationToken ct = default)
    {
        var (languageId, fallbackId) = await ResolveLanguagesAsync(lang, ct);

        var items = await db.SiteCounters.AsNoTracking()
            .Where(x => x.IsPublished)
            .OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
            .Select(x => new { x.Id, x.Slug, x.Value, x.Suffix, x.IconKey, x.IsAnimated })
            .ToListAsync(ct);

        var text = await translations.ResolvePublishedAsync("SiteCounter", languageId, fallbackId, ct);

        var result = items
            .Select(x => new { x.Slug, x.Value, x.Suffix, x.IconKey, x.IsAnimated, Label = text.GetValueOrDefault((x.Id, "Label")) })
            .Where(x => x.Label is not null)
            .Select(x => new PublicSiteCounterDto(x.Slug, x.Label!, x.Value, x.Suffix, x.IconKey, x.IsAnimated))
            .ToList();

        return Ok(result);
    }

    // ═══════════════════════════ Kataloglar ═══════════════════════════

    /// <summary>
    /// İndirilebilir kataloglar. Dil süzgeci: dile bağlı olmayan kataloglar
    /// (LanguageId null) her dilde görünür, dile bağlı olanlar yalnızca kendi
    /// dilinde. Kasa §11: katalog her dilde ayrı bir PDF'tir.
    /// </summary>
    [HttpGet("catalogs")]
    [ProducesResponseType(typeof(IReadOnlyList<PublicCatalogItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PublicCatalogItemDto>>> GetCatalogs(
        [FromQuery] string lang = "tr",
        CancellationToken ct = default)
    {
        var (languageId, fallbackId) = await ResolveLanguagesAsync(lang, ct);

        var rows = await db.Catalogs.AsNoTracking()
            .Where(x => x.IsPublished && (x.LanguageId == null || x.LanguageId == languageId))
            .OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
            .Select(x => new
            {
                x.Id,
                x.Slug,
                CoverPath = x.CoverMediaAsset.StoragePath,
                x.TargetType,
                // Silinmiş (soft) dosya hedef sayılmaz — kapak için sorgu filtresi var, dosya için yoktu.
                FilePath = x.FileMediaAsset != null && !x.FileMediaAsset.IsDeleted ? x.FileMediaAsset.StoragePath : null,
                FileSize = x.FileMediaAsset != null ? (long?)x.FileMediaAsset.FileSizeBytes : null,
                Pages = x.FileMediaAsset != null ? x.FileMediaAsset.PageCount : null,
                x.LinkUrl,
            })
            .ToListAsync(ct);

        var text = await translations.ResolvePublishedAsync("Catalog", languageId, fallbackId, ct);

        var result = rows
            .Select(r => new
            {
                r.Slug,
                r.TargetType,
                r.FileSize,
                r.Pages,
                Title = text.GetValueOrDefault((r.Id, "Title")),
                Cover = storage.GetPublicUrl(r.CoverPath),
                // Kasa §8: hedef her iki tip için de TAM adres olarak döner;
                // istemci dosya mı bağlantı mı diye ayrım yapmak zorunda kalmaz.
                // Dosya hedefi UYGULAMA UCUNDAN servis edilir: PDF özel alanda
                // durur ve GetPublicUrl onun için null döner (ölçüldü). Kasa §5
                // zaten dosyanın doğrudan erişilebilir bir yolda durmamasını
                // istiyor. Bağlantı hedefi olduğu gibi geçer.
                Target = r.TargetType == CatalogTargetType.File
                    ? (r.FilePath is null ? null : $"/api/public/catalogs/{r.Slug}/file")
                    : r.LinkUrl,
            })
            // Başlığı, kapağı ya da hedefi çözülemeyen katalog DÖNMEZ: kırık bir
            // indirme butonu, hiç olmayan bir butondan kötüdür.
            .Where(r => r.Title is not null && r.Cover is not null && !string.IsNullOrWhiteSpace(r.Target))
            .Select(r => new PublicCatalogItemDto(
                r.Slug, r.Title!, r.Cover!, r.TargetType, r.Target!, r.FileSize, r.Pages))
            .ToList();

        return Ok(result);
    }

    /// <summary>
    /// Katalog dosyası indirme.
    ///
    /// ── NEDEN DOĞRUDAN URL DEĞİL ─────────────────────────────────────────
    /// Kasa §5: "dosya doğrudan erişilebilir bir yolda DURMAMALI". Bu projede
    /// PDF'ler zaten özel alana yazılıyor (MediaController: görsel public,
    /// belge private) ve GetPublicUrl onlar için null döner. İndirme buradan
    /// geçer; uç, dosyanın gerçekten YAYINDAKİ bir kataloğa ait olduğunu
    /// doğrular. Özel alandaki başka bir PDF'in kimliği tahmin edilerek
    /// indirilemez.
    ///
    /// ── ANLAMLI DOSYA ADI (kasa §4.3) ────────────────────────────────────
    /// Diskteki ad üretilmiş bir GUID'dir. İndirmede gösterilen ad, yüklenirken
    /// saklanan ORİJİNAL addır: alıcının bilgisayarına "firma-katalog-2026.pdf"
    /// olarak iner, "8471293-552.pdf" olarak değil.
    ///
    /// Ürün belgesi indirmesiyle aynı kalıp (PublicCatalogController).
    /// </summary>
    [HttpGet("catalogs/{slug}/file")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DownloadCatalog(string slug, CancellationToken ct)
    {
        var file = await db.Catalogs.AsNoTracking()
            .Where(c => c.Slug == slug
                     && c.IsPublished
                     && c.TargetType == CatalogTargetType.File
                     && c.FileMediaAsset != null && !c.FileMediaAsset.IsDeleted)
            .Select(c => new
            {
                c.FileMediaAsset!.StoragePath,
                c.FileMediaAsset.MimeType,
                c.FileMediaAsset.OriginalFileName,
            })
            .FirstOrDefaultAsync(ct);

        if (file is null) return NotFound();

        var stream = await storage.OpenReadAsync(file.StoragePath, ct);
        if (stream is null) return NotFound();

        Response.Headers["X-Content-Type-Options"] = "nosniff";
        Response.Headers.ContentDisposition =
            $"inline; filename*=UTF-8''{Uri.EscapeDataString(file.OriginalFileName)}";

        return File(stream, file.MimeType, enableRangeProcessing: true);
    }

    // ═══════════════════════════ Foto Galeri ═══════════════════════════

    /// <summary>
    /// Albüm listesi. Kasa §8: BOŞ ALBÜM DÖNMEZ — içerikçi albümü açıp fotoğraf
    /// yüklemeyi unutmuş olabilir, ziyaretçi boş bir karta tıklamamalı.
    /// Fotoğraf sayısı tek sorguda hesaplanır (kasa §10: N+1 yok).
    /// </summary>
    [HttpGet("albums")]
    [ProducesResponseType(typeof(IReadOnlyList<PublicAlbumSummaryDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PublicAlbumSummaryDto>>> GetAlbums(
        [FromQuery] string lang = "tr",
        [FromQuery] bool onlyHome = false,
        CancellationToken ct = default)
    {
        var (languageId, fallbackId) = await ResolveLanguagesAsync(lang, ct);

        var rows = await db.PhotoAlbums.AsNoTracking()
            .Where(x => x.IsPublished && x.Photos.Any() && (!onlyHome || x.ShowOnHome))
            .OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
            .Select(x => new
            {
                x.Id,
                x.Slug,
                // Kart küçük: önizleme varsa o, yoksa orijinal (kasa §8).
                CoverPath = x.CoverMediaAsset != null
                    ? x.CoverMediaAsset.ThumbnailStoragePath ?? x.CoverMediaAsset.StoragePath
                    : null,
                FirstPhotoPath = x.Photos.OrderBy(p => p.SortOrder).ThenBy(p => p.Id)
                    .Select(p => p.MediaAsset.ThumbnailStoragePath ?? p.MediaAsset.StoragePath).FirstOrDefault(),
                PhotoCount = x.Photos.Count,
            })
            .ToListAsync(ct);

        var text = await translations.ResolvePublishedAsync("PhotoAlbum", languageId, fallbackId, ct);

        var result = rows
            .Select(r => new
            {
                r.Slug,
                r.PhotoCount,
                Title = text.GetValueOrDefault((r.Id, "Title")),
                // Kasa §4.5: kapak boşsa ilk fotoğraf kapak olur.
                Cover = storage.GetPublicUrl(r.CoverPath ?? r.FirstPhotoPath ?? ""),
            })
            .Where(r => r.Title is not null && !string.IsNullOrWhiteSpace(r.Cover))
            .Select(r => new PublicAlbumSummaryDto(r.Slug, r.Title!, r.Cover!, r.PhotoCount))
            .ToList();

        return Ok(result);
    }

    /// <summary>
    /// Albüm detayı. Kasa §8: yayınlanmamış ya da boş albüm 404 döner.
    ///
    /// Kasa §8: ızgara küçük (önizleme), ışık kutusu büyük (orijinal) boyutu
    /// kullanır. Önizlemesi olmayan eski görselde ikisi aynı dosyadır.
    /// </summary>
    [HttpGet("albums/{slug}")]
    [ProducesResponseType(typeof(PublicAlbumDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<PublicAlbumDetailDto>> GetAlbum(
        string slug,
        [FromQuery] string lang = "tr",
        CancellationToken ct = default)
    {
        var (languageId, fallbackId) = await ResolveLanguagesAsync(lang, ct);

        var album = await db.PhotoAlbums.AsNoTracking()
            .Where(x => x.Slug == slug && x.IsPublished && x.Photos.Any())
            .Select(x => new
            {
                x.Id,
                x.Slug,
                CoverPath = x.CoverMediaAsset != null ? x.CoverMediaAsset.StoragePath : null,
            })
            .FirstOrDefaultAsync(ct);

        if (album is null) return NotFound();

        var photos = await db.AlbumPhotos.AsNoTracking()
            .Where(p => p.PhotoAlbumId == album.Id)
            .OrderBy(p => p.SortOrder).ThenBy(p => p.Id)
            .Select(p => new
            {
                Path = p.MediaAsset.StoragePath,
                ThumbPath = p.MediaAsset.ThumbnailStoragePath,
                // Alt metin istenen dilde, yoksa varsayılan dilde, o da yoksa null.
                // Sunucu burada metin UYDURMAZ; boş alt metin panelde doldurulur.
                Alt = p.MediaAsset.AltTexts.Where(a => a.LanguageId == languageId).Select(a => a.AltText).FirstOrDefault()
                   ?? p.MediaAsset.AltTexts.Where(a => a.LanguageId == fallbackId).Select(a => a.AltText).FirstOrDefault(),
            })
            .ToListAsync(ct);

        var text = await translations.ResolvePublishedAsync("PhotoAlbum", languageId, fallbackId, ct);
        var title = text.GetValueOrDefault((album.Id, "Title"));

        // Başlığı çözülemeyen albüm için sayfa AÇILMAZ: başlıksız bir galeri
        // sayfası, ziyaretçiye neye baktığını söylemez.
        if (title is null) return NotFound();

        return Ok(new PublicAlbumDetailDto(
            album.Slug, title,
            text.GetValueOrDefault((album.Id, "MetaDescription")),
            storage.GetPublicUrl(album.CoverPath ?? photos.FirstOrDefault()?.Path ?? "") ?? "",
            photos.Select(p => new PublicAlbumPhotoDto(
                storage.GetPublicUrl(p.Path) ?? "", p.Alt,
                storage.GetPublicUrl(p.ThumbPath ?? p.Path) ?? "")).ToList()));
    }

    /// <summary>PublicCatalogController'daki ile aynı kural; orada özel açıklaması var.</summary>
    private Task<(int LanguageId, int FallbackId)> ResolveLanguagesAsync(string lang, CancellationToken ct) =>
        languages.ResolveIdsAsync(db, lang, ct);
}
