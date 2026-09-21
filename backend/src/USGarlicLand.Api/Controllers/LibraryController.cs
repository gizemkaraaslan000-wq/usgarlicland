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
using USGarlicLand.Infrastructure.Storage;
using USGarlicLand.Infrastructure.Identity;
using USGarlicLand.Infrastructure.Localization;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Kataloglar ve Foto Galeri — panel uçları.
///
/// DOSYA YÜKLEMEZ. Her iki modül de medya kitaplığındaki kayıtlara kimlikle
/// bağlanır; yükleme Medya ekranından yapılır ve imza doğrulaması,
/// tekilleştirme ve orijinal ad saklama orada çalışır. İkinci bir yükleme
/// hattı açmak o korumaları baştan yazmak olurdu.
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize(Policy = AuthorizationPolicies.AdminPanel)]
public class LibraryController(
    AppDbContext db,
    IStorageService storage,
    EntityTranslationService translations,
    ICurrentUserProvider currentUser,
    MediaAssetFiles mediaFiles) : ControllerBase
{
    private const string CatalogEntity = "Catalog";
    private const string AlbumEntity = "PhotoAlbum";

    // ═══════════════════════════ Kataloglar ═══════════════════════════

    [HttpGet("catalogs")]
    [ProducesResponseType(typeof(IReadOnlyList<CatalogDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<CatalogDto>>> GetCatalogs(CancellationToken ct)
    {
        var rows = await db.Catalogs.AsNoTracking()
            .OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
            .Select(x => new
            {
                x.Id, x.Slug, x.CoverMediaAssetId,
                CoverPath = x.CoverMediaAsset.StoragePath,
                x.TargetType, x.FileMediaAssetId,
                FilePath = x.FileMediaAsset != null ? x.FileMediaAsset.StoragePath : null,
                FileSize = x.FileMediaAsset != null ? (long?)x.FileMediaAsset.FileSizeBytes : null,
                FileName = x.FileMediaAsset != null ? x.FileMediaAsset.OriginalFileName : null,
                Pages = x.FileMediaAsset != null ? x.FileMediaAsset.PageCount : null,
                x.LinkUrl, x.LanguageId,
                LanguageCode = x.Language != null ? x.Language.Code : null,
                x.SortOrder, x.IsPublished,
            })
            .ToListAsync(ct);

        var ids = rows.Select(r => r.Id).ToList();
        var source = await translations.GetSourceValuesAsync(CatalogEntity, ids, ct);
        var approved = await CountApprovedAsync(CatalogEntity, ids, ct);
        var languageCount = await db.Languages.CountAsync(l => l.IsActive, ct);

        var items = rows.Select(r => new CatalogDto(
            r.Id, r.Slug,
            source.GetValueOrDefault((r.Id, "Title")),
            r.CoverMediaAssetId, storage.GetPublicUrl(r.CoverPath),
            r.TargetType, r.FileMediaAssetId,
            r.FilePath is null ? null : storage.GetPublicUrl(r.FilePath),
            r.FileSize, r.FileName, r.Pages,
            r.LinkUrl, r.LanguageId, r.LanguageCode,
            r.SortOrder, r.IsPublished,
            // Kasa §6: hedefi boş katalog listede işaretlenir. Dış bağlantının
            // GERÇEKTEN açılıp açılmadığı denetlenmez — panel açılışında onlarca
            // dış istek atmak ekranı yavaşlatır ve yanlış negatif üretir.
            r.TargetType == CatalogTargetType.File
                ? r.FileMediaAssetId is not null
                : !string.IsNullOrWhiteSpace(r.LinkUrl),
            approved.GetValueOrDefault(r.Id), languageCount)).ToList();

        return Ok(items);
    }

    [HttpPost("catalogs")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> CreateCatalog([FromBody] UpsertCatalogRequest request, CancellationToken ct)
    {
        await ValidateCatalogAsync(request, ct);
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var entity = new Catalog
        {
            Slug = await UniqueSlugAsync(request.Title, s => db.Catalogs.AnyAsync(x => x.Slug == s, ct)),
            CoverMediaAssetId = request.CoverMediaAssetId,
            TargetType = request.TargetType,
            FileMediaAssetId = request.TargetType == CatalogTargetType.File ? request.FileMediaAssetId : null,
            LinkUrl = request.TargetType == CatalogTargetType.Link ? request.LinkUrl!.Trim() : null,
            LanguageId = request.LanguageId,
            SortOrder = await NextSortOrderAsync(db.Catalogs.Select(x => x.SortOrder), ct),
            IsPublished = request.IsPublished,
        };

        db.Catalogs.Add(entity);
        await db.SaveChangesAsync(ct);

        await WriteCatalogTitleAsync(entity, request.Title, ct);
        await db.SaveChangesAsync(ct);

        return Created("/api/library/catalogs", new { entity.Id });
    }

    [HttpPut("catalogs/{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateCatalog(int id, [FromBody] UpsertCatalogRequest request, CancellationToken ct)
    {
        var entity = await db.Catalogs.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (entity is null) return NotFound();

        await ValidateCatalogAsync(request, ct);
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        entity.CoverMediaAssetId = request.CoverMediaAssetId;
        entity.TargetType = request.TargetType;
        // Karşı taraf HER ZAMAN temizlenir: dosyadan bağlantıya geçen bir
        // katalogda eski dosya kimliği kalsaydı, iki hedefli kayıt oluşurdu.
        entity.FileMediaAssetId = request.TargetType == CatalogTargetType.File ? request.FileMediaAssetId : null;
        entity.LinkUrl = request.TargetType == CatalogTargetType.Link ? request.LinkUrl!.Trim() : null;
        entity.LanguageId = request.LanguageId;
        entity.IsPublished = request.IsPublished;

        var outdated = await WriteCatalogTitleAsync(entity, request.Title, ct);
        await db.SaveChangesAsync(ct);

        if (outdated > 0) Response.Headers["X-Outdated-Translations"] = outdated.ToString();
        return NoContent();
    }

    [HttpDelete("catalogs/{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteCatalog(int id, CancellationToken ct)
    {
        var entity = await db.Catalogs.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (entity is null) return NotFound();

        var mediaIds = new[] { (int?)entity.CoverMediaAssetId, entity.FileMediaAssetId };

        await translations.RemoveForEntityAsync(CatalogEntity, id, ct);
        db.Catalogs.Remove(entity);
        await db.SaveChangesAsync(ct);

        // Kasa Kataloglar §3: "Silinen kataloğun kapak görseli VE dosyası
        // silinir." Önceki not bunun tersini söylüyordu — yanlış okumaydı.
        // Başka bir yerde (ürün, albüm, belge…) kullanılan dosya KALIR:
        // bağ sayımı bu katalog silindikten SONRA yapılır.
        foreach (var mediaId in mediaIds.OfType<int>().Distinct())
            await mediaFiles.DeleteIfUnusedAsync(mediaId, ct);

        return NoContent();
    }

    [HttpPost("catalogs/{id:int}/move")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> MoveCatalog(int id, [FromBody] MoveRequest request, CancellationToken ct)
    {
        var ordered = await db.Catalogs.OrderBy(x => x.SortOrder).ThenBy(x => x.Id).ToListAsync(ct);
        return await MoveAsync(ordered, id, request.Up, (e, v) => ((Catalog)e).SortOrder = v, ct);
    }

    private async Task ValidateCatalogAsync(UpsertCatalogRequest request, CancellationToken ct)
    {
        if (!Enum.IsDefined(request.TargetType))
            ModelState.AddModelError(nameof(request.TargetType), "Geçersiz hedef tipi.");

        if (!await db.MediaAssets.AnyAsync(m => m.Id == request.CoverMediaAssetId && m.MediaType == MediaType.Image, ct))
            ModelState.AddModelError(nameof(request.CoverMediaAssetId), "Kapak görseli bulunamadı ya da görsel değil.");

        // ── Kasa §4.1: hedef YA dosya YA bağlantı; ikisi birden ya da hiçbiri olamaz ──
        if (request.TargetType == CatalogTargetType.File)
        {
            if (request.FileMediaAssetId is not { } fileId)
            {
                ModelState.AddModelError(nameof(request.FileMediaAssetId), "Dosya hedefinde bir PDF seçilmelidir.");
            }
            else if (!await db.MediaAssets.AnyAsync(m => m.Id == fileId && m.MediaType == MediaType.Pdf, ct))
            {
                ModelState.AddModelError(nameof(request.FileMediaAssetId), "Seçilen dosya bulunamadı ya da PDF değil.");
            }
        }
        else
        {
            var link = request.LinkUrl?.Trim();
            if (string.IsNullOrWhiteSpace(link))
            {
                ModelState.AddModelError(nameof(request.LinkUrl), "Bağlantı hedefinde adres zorunludur.");
            }
            else if (!Uri.TryCreate(link, UriKind.Absolute, out var uri)
                     || (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
            {
                // javascript: ve data: adresleri dışarıda kalır — panelden
                // girilen bir adres ziyaretçinin tarayıcısında açılacak.
                ModelState.AddModelError(nameof(request.LinkUrl), "Bağlantı http:// veya https:// ile başlamalıdır.");
            }
        }

        if (request.LanguageId is { } langId
            && !await db.Languages.AnyAsync(l => l.Id == langId && l.IsActive, ct))
        {
            ModelState.AddModelError(nameof(request.LanguageId), "Geçersiz dil.");
        }
    }

    private Task<int> WriteCatalogTitleAsync(Catalog entity, string title, CancellationToken ct) =>
        translations.UpsertAsync(
            $"catalog.{entity.Slug}.title", CatalogEntity, entity.Id, "Title",
            title, TranslationModule.Marketing,
            "Katalog kartının başlığı, ör. '2026 Ürün Kataloğu'. Yıl ve ürün adı korunur.",
            currentUser.UserId, ct);

    // ═══════════════════════════ Foto Galeri ═══════════════════════════

    [HttpGet("albums")]
    [ProducesResponseType(typeof(IReadOnlyList<PhotoAlbumListItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PhotoAlbumListItemDto>>> GetAlbums(CancellationToken ct)
    {
        /*
         * Kasa §10: "Fotoğraf sayısı listede N+1 üretir." Sayım ve kapak
         * türetimi TEK sorguda yapılıyor: Photos.Count ve ilk fotoğrafın yolu
         * aynı projeksiyonda. Albüm başına ayrı sorgu atılmıyor.
         */
        var rows = await db.PhotoAlbums.AsNoTracking()
            .OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
            .Select(x => new
            {
                x.Id, x.Slug, x.SortOrder, x.ShowOnHome, x.IsPublished,
                CoverPath = x.CoverMediaAsset != null ? x.CoverMediaAsset.StoragePath : null,
                // Kasa §4.5: kapak boşsa ilk fotoğraf kapak olur.
                FirstPhotoPath = x.Photos.OrderBy(p => p.SortOrder).ThenBy(p => p.Id)
                    .Select(p => p.MediaAsset.StoragePath).FirstOrDefault(),
                PhotoCount = x.Photos.Count,
            })
            .ToListAsync(ct);

        var ids = rows.Select(r => r.Id).ToList();
        var source = await translations.GetSourceValuesAsync(AlbumEntity, ids, ct);
        var approved = await CountApprovedAsync(AlbumEntity, ids, ct);
        var languageCount = await db.Languages.CountAsync(l => l.IsActive, ct);

        var items = rows.Select(r => new PhotoAlbumListItemDto(
            r.Id, r.Slug,
            source.GetValueOrDefault((r.Id, "Title")),
            ResolveCover(r.CoverPath, r.FirstPhotoPath),
            r.PhotoCount, r.SortOrder, r.ShowOnHome, r.IsPublished,
            approved.GetValueOrDefault(r.Id), languageCount)).ToList();

        return Ok(items);
    }

    [HttpGet("albums/{id:int}")]
    [ProducesResponseType(typeof(PhotoAlbumDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<PhotoAlbumDetailDto>> GetAlbum(int id, CancellationToken ct)
    {
        var album = await db.PhotoAlbums.AsNoTracking()
            .Where(x => x.Id == id)
            .Select(x => new
            {
                x.Id, x.Slug, x.CoverMediaAssetId, x.SortOrder, x.ShowOnHome, x.IsPublished,
                CoverPath = x.CoverMediaAsset != null ? x.CoverMediaAsset.StoragePath : null,
            })
            .FirstOrDefaultAsync(ct);

        if (album is null) return NotFound();

        var photos = await db.AlbumPhotos.AsNoTracking()
            .Where(p => p.PhotoAlbumId == id)
            .OrderBy(p => p.SortOrder).ThenBy(p => p.Id)
            .Select(p => new
            {
                p.Id, p.MediaAssetId, p.SortOrder,
                Path = p.MediaAsset.StoragePath,
                // Alt metin zaten dil bazlı: MediaAssetAltText. Panelde kaynak dil yeter.
                Alt = p.MediaAsset.AltTexts.Where(a => a.Language.IsDefault).Select(a => a.AltText).FirstOrDefault(),
            })
            .ToListAsync(ct);

        var source = await translations.GetSourceValuesAsync(AlbumEntity, [id], ct);

        return Ok(new PhotoAlbumDetailDto(
            album.Id, album.Slug,
            source.GetValueOrDefault((id, "Title")),
            source.GetValueOrDefault((id, "MetaDescription")),
            album.CoverMediaAssetId,
            ResolveCover(album.CoverPath, photos.FirstOrDefault()?.Path),
            album.SortOrder, album.ShowOnHome, album.IsPublished,
            photos.Select(p => new AlbumPhotoDto(
                p.Id, p.MediaAssetId, storage.GetPublicUrl(p.Path) ?? "", p.Alt, p.SortOrder)).ToList()));
    }

    [HttpPost("albums")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> CreateAlbum([FromBody] UpsertPhotoAlbumRequest request, CancellationToken ct)
    {
        await ValidateAlbumAsync(request, ct);
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var entity = new PhotoAlbum
        {
            Slug = await UniqueSlugAsync(request.Title, s => db.PhotoAlbums.AnyAsync(x => x.Slug == s, ct)),
            CoverMediaAssetId = request.CoverMediaAssetId,
            SortOrder = await NextSortOrderAsync(db.PhotoAlbums.Select(x => x.SortOrder), ct),
            ShowOnHome = request.ShowOnHome,
            IsPublished = request.IsPublished,
        };

        db.PhotoAlbums.Add(entity);
        await db.SaveChangesAsync(ct);

        await WriteAlbumTextAsync(entity, request, ct);
        await db.SaveChangesAsync(ct);

        return Created("/api/library/albums", new { entity.Id });
    }

    [HttpPut("albums/{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateAlbum(int id, [FromBody] UpsertPhotoAlbumRequest request, CancellationToken ct)
    {
        var entity = await db.PhotoAlbums.Include(x => x.Photos).FirstOrDefaultAsync(x => x.Id == id, ct);
        if (entity is null) return NotFound();

        await ValidateAlbumAsync(request, ct);

        // Kasa §4.4: fotoğrafı olmayan albüm yayına alınamaz. İçerikçi albümü
        // açıp fotoğraf yüklemeyi unutabilir; sessiz boş sayfa kabul edilmez.
        if (request.IsPublished && entity.Photos.Count == 0)
        {
            ModelState.AddModelError(nameof(request.IsPublished),
                "Fotoğrafı olmayan albüm yayına alınamaz. Önce en az bir fotoğraf ekleyin.");
        }

        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        entity.CoverMediaAssetId = request.CoverMediaAssetId;
        entity.ShowOnHome = request.ShowOnHome;
        entity.IsPublished = request.IsPublished;

        // Önizleme alanından ÖNCE eklenmiş fotoğraflar kaydetmede tamamlanır.
        await EnsureAlbumThumbnailsAsync(entity.Id, entity.CoverMediaAssetId, ct);

        var outdated = await WriteAlbumTextAsync(entity, request, ct);
        await db.SaveChangesAsync(ct);

        if (outdated > 0) Response.Headers["X-Outdated-Translations"] = outdated.ToString();
        return NoContent();
    }

    [HttpDelete("albums/{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteAlbum(int id, CancellationToken ct)
    {
        var entity = await db.PhotoAlbums.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (entity is null) return NotFound();

        var mediaIds = await db.AlbumPhotos.Where(p => p.PhotoAlbumId == id)
            .Select(p => p.MediaAssetId).ToListAsync(ct);
        if (entity.CoverMediaAssetId is { } coverId) mediaIds.Add(coverId);

        await translations.RemoveForEntityAsync(AlbumEntity, id, ct);
        // Fotoğraf BAĞLARI cascade ile gider (yetim satır oluşamaz).
        db.PhotoAlbums.Remove(entity);
        await db.SaveChangesAsync(ct);

        // Kasa Foto-Galeri §14: "Albüm silinince diskteki dosyalar da silinir."
        // Başka yerde kullanılan görsel KALIR (bağ sayımı silmeden sonra).
        foreach (var mediaId in mediaIds.Distinct())
            await mediaFiles.DeleteIfUnusedAsync(mediaId, ct);

        return NoContent();
    }

    [HttpPost("albums/{id:int}/move")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> MoveAlbum(int id, [FromBody] MoveRequest request, CancellationToken ct)
    {
        var ordered = await db.PhotoAlbums.OrderBy(x => x.SortOrder).ThenBy(x => x.Id).ToListAsync(ct);
        return await MoveAsync(ordered, id, request.Up, (e, v) => ((PhotoAlbum)e).SortOrder = v, ct);
    }

    /// <summary>Kasa §4.6: çoklu ekleme. Zaten albümde olan görseller sessizce atlanır.</summary>
    [HttpPost("albums/{id:int}/photos")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> AddPhotos(int id, [FromBody] AddAlbumPhotosRequest request, CancellationToken ct)
    {
        if (!await db.PhotoAlbums.AnyAsync(x => x.Id == id, ct)) return NotFound();

        var wanted = request.MediaAssetIds.Distinct().ToArray();

        var valid = await db.MediaAssets
            .Where(m => wanted.Contains(m.Id) && m.MediaType == MediaType.Image)
            .Select(m => m.Id)
            .ToListAsync(ct);

        var invalid = wanted.Except(valid).ToArray();
        if (invalid.Length > 0)
        {
            ModelState.AddModelError(nameof(request.MediaAssetIds),
                $"Görsel olmayan ya da bulunamayan kayıtlar: {string.Join(", ", invalid)}");
            return ValidationProblem(ModelState);
        }

        var existing = await db.AlbumPhotos.Where(p => p.PhotoAlbumId == id)
            .Select(p => p.MediaAssetId).ToListAsync(ct);

        var next = await db.AlbumPhotos.Where(p => p.PhotoAlbumId == id)
            .Select(p => (int?)p.SortOrder).MaxAsync(ct) ?? 0;

        // Kasa §4.6: "Yükleme sırası varsayılan sıra olur."
        foreach (var mediaId in valid.Except(existing))
            db.AlbumPhotos.Add(new AlbumPhoto { PhotoAlbumId = id, MediaAssetId = mediaId, SortOrder = ++next });

        // Kasa §8: ızgara küçük boyutu kullanır; önizlemesi olmayan görsel
        // albüme bağlandığı anda tamamlanır (Belgeler'deki kalıp).
        foreach (var asset in await db.MediaAssets.Where(m => valid.Contains(m.Id)).ToListAsync(ct))
            await mediaFiles.EnsureThumbnailAsync(asset, ct);

        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpDelete("albums/{albumId:int}/photos/{photoId:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> RemovePhoto(int albumId, int photoId, CancellationToken ct)
    {
        var photo = await db.AlbumPhotos.FirstOrDefaultAsync(p => p.Id == photoId && p.PhotoAlbumId == albumId, ct);
        if (photo is null) return NotFound();

        // Kasa §4.4: yayındaki albüm boşaltılamaz. Yayına alırken bu kural
        // vardı, son fotoğrafı silerken yoktu — albüm sitede sessizce kayboluyordu.
        var album = await db.PhotoAlbums.AsNoTracking().FirstAsync(a => a.Id == albumId, ct);
        if (album.IsPublished && await db.AlbumPhotos.CountAsync(p => p.PhotoAlbumId == albumId, ct) == 1)
            return Problem(statusCode: StatusCodes.Status409Conflict,
                title: "Yayındaki albümün son fotoğrafı silinemez.",
                detail: "Önce albümü yayından kaldırın ya da başka bir fotoğraf ekleyin.");

        db.AlbumPhotos.Remove(photo);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    private async Task EnsureAlbumThumbnailsAsync(int albumId, int? coverId, CancellationToken ct)
    {
        var assets = await db.MediaAssets
            .Where(m => m.ThumbnailStoragePath == null
                        && (m.Id == coverId || db.AlbumPhotos.Any(p => p.PhotoAlbumId == albumId && p.MediaAssetId == m.Id)))
            .ToListAsync(ct);

        foreach (var asset in assets)
            await mediaFiles.EnsureThumbnailAsync(asset, ct);
    }

    [HttpPost("albums/{albumId:int}/photos/{photoId:int}/move")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> MovePhoto(int albumId, int photoId, [FromBody] MoveRequest request, CancellationToken ct)
    {
        var ordered = await db.AlbumPhotos.Where(p => p.PhotoAlbumId == albumId)
            .OrderBy(p => p.SortOrder).ThenBy(p => p.Id).ToListAsync(ct);

        return await MoveAsync(ordered, photoId, request.Up, (e, v) => ((AlbumPhoto)e).SortOrder = v, ct);
    }

    private async Task ValidateAlbumAsync(UpsertPhotoAlbumRequest request, CancellationToken ct)
    {
        if (request.CoverMediaAssetId is { } coverId
            && !await db.MediaAssets.AnyAsync(m => m.Id == coverId && m.MediaType == MediaType.Image, ct))
        {
            ModelState.AddModelError(nameof(request.CoverMediaAssetId), "Kapak görseli bulunamadı ya da görsel değil.");
        }
    }

    private async Task<int> WriteAlbumTextAsync(PhotoAlbum entity, UpsertPhotoAlbumRequest request, CancellationToken ct)
    {
        var outdated = await translations.UpsertAsync(
            $"album.{entity.Slug}.title", AlbumEntity, entity.Id, "Title",
            request.Title, TranslationModule.Marketing,
            "Fotoğraf albümünün başlığı, ör. 'Hasat 2026'.",
            currentUser.UserId, ct);

        outdated += await translations.UpsertAsync(
            $"album.{entity.Slug}.metaDescription", AlbumEntity, entity.Id, "MetaDescription",
            request.MetaDescription, TranslationModule.Marketing,
            "Albüm sayfasının arama sonucu açıklaması.",
            currentUser.UserId, ct);

        return outdated;
    }

    // ═══════════════════════════ Ortak ═══════════════════════════

    private string? ResolveCover(string? coverPath, string? firstPhotoPath)
    {
        var path = coverPath ?? firstPhotoPath;
        return path is null ? null : storage.GetPublicUrl(path);
    }

    /// <summary>ShowcaseController'daki ile aynı kural; gerekçe orada yazılı.</summary>
    private async Task<IActionResult> MoveAsync<T>(
        List<T> ordered, int id, bool up, Action<BaseEntity, int> setOrder, CancellationToken ct)
        where T : BaseEntity
    {
        var index = ordered.FindIndex(x => x.Id == id);
        if (index < 0) return NotFound();

        var target = up ? index - 1 : index + 1;
        if (target < 0 || target >= ordered.Count) return NoContent();

        (ordered[index], ordered[target]) = (ordered[target], ordered[index]);

        for (var i = 0; i < ordered.Count; i++) setOrder(ordered[i], i + 1);

        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    private static async Task<int> NextSortOrderAsync(IQueryable<int> sortOrders, CancellationToken ct)
    {
        var max = await sortOrders.Select(x => (int?)x).MaxAsync(ct);
        return (max ?? 0) + 1;
    }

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

        return rows.GroupBy(r => r.EntityId)
            .ToDictionary(g => g.Key, g => g.Select(r => r.LanguageId).Distinct().Count());
    }

    private static async Task<string> UniqueSlugAsync(string source, Func<string, Task<bool>> exists)
    {
        var baseSlug = SlugHelper.Slugify(source);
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
}
