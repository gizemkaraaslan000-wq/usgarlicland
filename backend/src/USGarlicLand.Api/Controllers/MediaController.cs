using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Net.Http.Headers;
using USGarlicLand.Application.Common;
using USGarlicLand.Application.Media;
using USGarlicLand.Application.Storage;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;
using USGarlicLand.Infrastructure.Storage;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Medya kitaplığı — panelin tüm görselleri ve belgeleri buradan geçer.
///
/// İki güvenlik ekseni bu controller'ın şeklini belirler:
///
///  1. İSTEMCİNİN BEYANINA GÜVENİLMEZ. Uzantı, Content-Type ve dosya adı hepsi
///     sahtelenebilir; dosya türü ilk baytlardaki imzadan (FileSignatureInspector)
///     türetilir ve depoya yazılan ad GUID'dir. Bu yüzden UploadValidator'dan
///     geçmeyen hiçbir bayt SaveAsync'e ulaşmaz.
///
///  2. GÖRÜNÜRLÜK TÜRE GÖRE SABİTTİR, istemci seçemez. Görseller public dizine,
///     belgeler private dizine yazılır. Sertifika taraması veya doğrulanmamış bir
///     analiz raporu, URL'i tahmin edilerek indirilebilir olmamalıdır; bunlar
///     yalnızca yetki kontrolü yapan /content ucundan servis edilir.
///
/// Depolama soyutlaması (IStorageService) sayesinde burada tek bir File API çağrısı
/// yoktur; S3'e taşıma bu dosyayı değiştirmez.
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize(Policy = AuthorizationPolicies.AdminPanel)]
public class MediaController(
    AppDbContext db,
    IStorageService storage,
    IImageVariantService variants,
    MediaAssetFiles files) : ControllerBase
{
    /// <summary>
    /// İstek gövdesi üst sınırı. UploadPolicy'nin kendi sınırlarından (görsel 15 MB,
    /// belge 10 MB) bilinçli olarak biraz yüksektir: multipart zarfı, sınır dizeleri
    /// ve alan başlıkları da bu bütçeye dahildir. Asıl reddi UploadValidator verir ve
    /// anlaşılır bir 400 üretir; bu sınır yalnızca sunucuyu devasa gövdelerden korur.
    /// </summary>
    private const long MaxRequestBytes = 16L * 1024 * 1024;

    /// <summary>Etiket adı ve slug kolonlarının şemadaki sınırı.</summary>
    private const int MaxTagNameLength = 80;

    /// <summary>MediaAssetAltText.AltText kolonunun şemadaki sınırı.</summary>
    private const int MaxAltTextLength = 300;

    // ─────────────────────────────── Liste ───────────────────────────────

    /// <summary>
    /// Medya ızgarası.
    ///
    /// PublicUrl SQL'e çevrilemez (depolama sağlayıcısının işi), bu yüzden
    /// materyalizasyondan sonra doldurulur. Satır başına ekstra sorgu atılmaz.
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<MediaAssetListItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<MediaAssetListItemDto>>> GetList(
        [FromQuery] MediaListQuery query,
        CancellationToken ct)
    {
        var assets = db.MediaAssets.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();

            // Depodaki ad GUID olduğu için tek başına aranabilir olması yetmez;
            // operatörün hatırladığı iki şey orijinal ad ve etikettir.
            assets = assets.Where(m =>
                m.FileName.Contains(term) ||
                m.OriginalFileName.Contains(term) ||
                m.Tags.Any(t => t.MediaTag.Name.Contains(term)));
        }

        if (query.MediaType is MediaType mediaType)
            assets = assets.Where(m => m.MediaType == mediaType);

        if (query.OnlyUnused)
            assets = assets.Where(m => !m.IsUsed);

        assets = ApplySort(assets, query.SortBy, query.SortDescending);

        var totalCount = await assets.CountAsync(ct);

        var rows = await assets
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .Select(m => new
            {
                m.Id,
                m.FileName,
                m.OriginalFileName,
                m.StoragePath,
                m.MimeType,
                m.MediaType,
                m.FileSizeBytes,
                m.Width,
                m.Height,
                m.PageCount,
                m.IsUsed,
                m.UploadedByUserId,
                UploadedByUserFullName = m.UploadedByUser!.FullName,
                m.CreatedAt,
                Tags = m.Tags.Select(t => t.MediaTag.Name).OrderBy(n => n).ToList(),
            })
            .ToListAsync(ct);

        var items = rows.Select(r => new MediaAssetListItemDto(
            r.Id, r.FileName, r.OriginalFileName, r.MimeType, r.MediaType, r.FileSizeBytes,
            r.Width, r.Height, r.PageCount, r.IsUsed,
            PublicUrl: storage.GetPublicUrl(r.StoragePath),
            r.UploadedByUserId, r.UploadedByUserFullName, r.CreatedAt, r.Tags)).ToList();

        return Ok(PagedResult<MediaAssetListItemDto>.Create(items, query.Page, query.PageSize, totalCount));
    }

    /// <summary>
    /// Sıralama. Tanınmayan SortBy hata değildir — filtre çubuğu serbest metin
    /// gönderdiğinde ızgara boş kalmamalı — ve "en yeni önce"ye düşer: bir medya
    /// kitaplığında beklenen düzen budur, az önce yüklenen dosya ilk sırada görünür.
    /// Bağ durumunda Id ile kararlı sıralama yapılır, aksi halde sayfalar arası kayma olur.
    /// </summary>
    private static IQueryable<MediaAsset> ApplySort(IQueryable<MediaAsset> source, string? sortBy, bool descending)
    {
        var key = sortBy?.Trim().ToLowerInvariant();

        return (key, descending) switch
        {
            ("filename", false) => source.OrderBy(m => m.OriginalFileName).ThenBy(m => m.Id),
            ("filename", true) => source.OrderByDescending(m => m.OriginalFileName).ThenBy(m => m.Id),
            ("size", false) => source.OrderBy(m => m.FileSizeBytes).ThenBy(m => m.Id),
            ("size", true) => source.OrderByDescending(m => m.FileSizeBytes).ThenBy(m => m.Id),
            ("mediatype", false) => source.OrderBy(m => m.MediaType).ThenBy(m => m.Id),
            ("mediatype", true) => source.OrderByDescending(m => m.MediaType).ThenBy(m => m.Id),
            ("createdat", false) => source.OrderBy(m => m.CreatedAt).ThenBy(m => m.Id),
            ("createdat", true) => source.OrderByDescending(m => m.CreatedAt).ThenByDescending(m => m.Id),
            _ => source.OrderByDescending(m => m.CreatedAt).ThenByDescending(m => m.Id),
        };
    }

    // ─────────────────────────────── Detay ───────────────────────────────

    /// <summary>Detay çekmecesi verisi — alt metinler dört dilde birden döner.</summary>
    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(MediaAssetDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<MediaAssetDetailDto>> GetById(int id, CancellationToken ct)
    {
        var detail = await LoadDetailAsync(id, ct);
        return detail is null ? NotFound() : Ok(detail);
    }

    // ─────────────────────────────── Yükleme ───────────────────────────────

    /// <summary>
    /// Dosya yükleme.
    ///
    /// MÜKERRER TESPİTİ YAZDIKTAN SONRA YAPILIR ve bu bilinçlidir: SHA-256 özeti
    /// akış diske kopyalanırken aynı anda hesaplanıyor (LocalFileStorageService),
    /// yani özeti önceden bilmenin tek yolu dosyayı iki kez okumaktır. Aynı dosya
    /// zaten kayıtlıysa yeni yazdığımız kopya silinir ve mevcut kayıt 200 ile döner;
    /// böylece kitaplıkta aynı görselin beş kopyası birikmez.
    ///
    /// Görünürlük istemciden alınmaz: görsel public, belge private. Bir belgeyi
    /// "public" olarak yükletebilmek, doğrulanmamış bir sertifikayı yayınlamanın
    /// en kolay yolu olurdu.
    /// </summary>
    [HttpPost("upload")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(MaxRequestBytes)]
    [ProducesResponseType(typeof(MediaAssetDetailDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(MediaAssetDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<MediaAssetDetailDto>> Upload(
        [FromForm] IFormFile file,
        [FromForm] UploadKind kind,
        [FromForm] List<string>? tags,
        CancellationToken ct)
    {
        // Tarayıcı bazı durumlarda tam yolu gönderir; yalnızca dosya adı alınır.
        // Depoya yazılan ad zaten GUID'dir, bu ad sadece görüntüleme içindir.
        var originalName = Path.GetFileName(file.FileName ?? string.Empty);
        if (string.IsNullOrWhiteSpace(originalName))
        {
            ModelState.AddModelError(nameof(file), "Dosya adı okunamadı.");
            return ValidationProblem(ModelState);
        }

        // 1) Dosyanın başı TEK SEFERDE belleğe alınır. İmza doğrulaması için ilk
        //    FileSignatureInspector.HeaderSize bayt yeterli; ancak görsel boyutunu
        //    okumak için nasılsa MediaMetadataReader.ProbeSize gerekiyor. Akışı iki
        //    kez baştan okumak yerine tek okumada probe alınır, imza bunun önekidir.
        var probeLength = (int)Math.Min(file.Length, MediaMetadataReader.ProbeSize);
        var probe = new byte[Math.Max(probeLength, 1)];

        var probeRead = 0;
        if (file.Length > 0)
        {
            await using var head = file.OpenReadStream();
            probeRead = await head.ReadAtLeastAsync(probe, probeLength, throwOnEndOfStream: false, ct);
        }

        var header = probe.AsMemory(0, probeRead);

        // 2) Uzantı + boyut + imza üçlüsü. Üçü birden tutmazsa dosya diske hiç inmez.
        var validation = UploadValidator.Validate(kind, originalName, file.Length, header.Span);
        if (!validation.IsValid)
        {
            ModelState.AddModelError(nameof(file), validation.Error!);
            return ValidationProblem(ModelState);
        }

        var tagNames = NormalizeTagNames(tags);

        foreach (var tag in tagNames.Where(t => t.Length > MaxTagNameLength))
            ModelState.AddModelError(nameof(tags), $"Etiket adı en fazla {MaxTagNameLength} karakter olabilir: '{tag}'.");

        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        // MIME istemcinin beyanından değil, imzadan türetilir. Validate'ten geçen
        // her dosyanın imzası tanınan dörtlüden biridir; yine de null'a düşme yolu açık bırakılır.
        var contentType = FileSignatureInspector.ResolveContentType(header.Span) ?? "application/octet-stream";

        // 3) Görünürlük türe göre sabittir.
        var visibility = kind == UploadKind.Image ? StorageVisibility.Public : StorageVisibility.Private;

        // 4) Depoya yaz.
        StoredFile stored;
        await using (var content = file.OpenReadStream())
        {
            stored = await storage.SaveAsync(content, originalName, contentType, visibility, ct);
        }

        // 5) Mükerrer kontrolü. Global query filter soft-delete edilmiş satırları
        //    dışarıda bırakır ve bu doğrudur: benzersizlik indeksi de yalnızca
        //    IsDeleted = 0 satırları kapsıyor, silinmiş bir kayıt yeniden yüklemeyi engellemez.
        var duplicateId = await db.MediaAssets.AsNoTracking()
            .Where(m => m.Hash == stored.Sha256Hash)
            .Select(m => (int?)m.Id)
            .FirstOrDefaultAsync(ct);

        if (duplicateId is int existingId)
        {
            // ÖNCE mevcut kaydı yükle, SONRA sil.
            // Ters sırada — dosyayı silip kaydın arada yok olduğunu görmek — akış
            // aşağı devam eder ve az önce SİLDİĞİMİZ yola işaret eden bir MediaAsset
            // kaydı oluşur: dosyasız kayıt. Silme yalnızca mevcut kaydı döndürmeye
            // kesin karar verdiğimizde yapılır.
            var existing = await LoadDetailAsync(existingId, ct);

            if (existing is not null)
            {
                // Az önce yazdığımız kopya çöp olur; depoda bırakmak sessiz bir sızıntıdır.
                await storage.DeleteAsync(stored.StoragePath, ct);

                Response.Headers["X-Duplicate-Media-Id"] = existingId.ToString();
                return Ok(existing);
            }

            // Kayıt arada silinmiş: mükerrer değil. Dosyaya DOKUNMA, normal akışa devam et.
        }

        // 6) Metadata EN İYİ ÇABA'dır: okunamazsa null kalır, yükleme başarısız olmaz.
        //    Dosya diske zaten yazıldı; kozmetik bir alan için isteği düşürmek anlamsız.
        int? width = null;
        int? height = null;
        int? pageCount = null;

        ImageVariant? thumbnail = null;

        if (kind == UploadKind.Image)
        {
            (width, height) = TryReadImageDimensions(header.Span);

            // Önizleme yükleme ANINDA üretilir (kasa Belgeler §13). Başarısız
            // olursa null kalır ve orijinal kullanılır — yükleme düşmez.
            thumbnail = await variants.CreateThumbnailAsync(stored.StoragePath, ct);
        }
        else
        {
            pageCount = await TryReadPdfPageCountAsync(file, ct);
        }

        // 7) Kayıt. MediaType her zaman imzadan türetilen gerçek türdür:
        //    UploadPolicy belge olarak yalnızca PDF'e izin verdiği için Document
        //    kind'ı Pdf'e karşılık gelir. Enum'daki Document değeri, ileride PDF
        //    dışı bir belge formatı açılırsa diye ayrılmıştır.
        var asset = new MediaAsset
        {
            FileName = stored.StoredFileName,
            OriginalFileName = Truncate(originalName, 255),
            StoragePath = stored.StoragePath,
            MimeType = stored.ContentType,
            FileSizeBytes = stored.SizeBytes,
            MediaType = kind == UploadKind.Image ? MediaType.Image : MediaType.Pdf,
            Width = width,
            Height = height,
            ThumbnailStoragePath = thumbnail?.StoragePath,
            ThumbnailWidth = thumbnail?.Width,
            ThumbnailHeight = thumbnail?.Height,
            PageCount = pageCount,
            Hash = stored.Sha256Hash,

            // Yeni yüklenen dosya tanım gereği hiçbir yere bağlı değildir;
            // "Kullanılmayanlar" kuyruğuna ilk giren odur.
            IsUsed = false,

            UploadedByUserId = CurrentUserId,
        };

        await ApplyTagsAsync(asset, tagNames, ct);

        db.MediaAssets.Add(asset);
        await db.SaveChangesAsync(ct);

        var detail = await LoadDetailAsync(asset.Id, ct);
        return CreatedAtAction(nameof(GetById), new { id = asset.Id }, detail);
    }

    // ─────────────────────────────── İndirme ───────────────────────────────

    /// <summary>
    /// Yetkili indirme.
    ///
    /// Private dosyaların TEK erişim yolu budur: statik servis o dizine bakmaz.
    /// Public dosyalar için de çalışır (panel tek bir kod yoluyla önizleme yapabilsin).
    ///
    /// Content-Disposition "inline"dır: PDF ve görseller panelde gömülü önizlenir,
    /// her tıklamada indirilmez. Dosya adı orijinal addır — GUID adı kullanıcıya
    /// gösterilmez — ve SetHttpFileName Türkçe karakterleri RFC 5987'ye göre kodlar.
    /// </summary>
    [HttpGet("{id:int}/content")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetContent(int id, CancellationToken ct)
    {
        var asset = await db.MediaAssets.AsNoTracking()
            .Where(m => m.Id == id)
            .Select(m => new { m.StoragePath, m.MimeType, m.OriginalFileName })
            .FirstOrDefaultAsync(ct);

        if (asset is null) return NotFound();

        var stream = await storage.OpenReadAsync(asset.StoragePath, ct);

        // Kayıt var ama dosya yok: depo ile veritabanı ayrışmış. 404 doğru yanıttır;
        // 500 operatöre "sistem bozuk" der, oysa yapılacak iş dosyayı yeniden yüklemektir.
        if (stream is null) return NotFound();

        var disposition = new ContentDispositionHeaderValue("inline");
        disposition.SetHttpFileName(asset.OriginalFileName);
        Response.Headers.ContentDisposition = disposition.ToString();

        // Kullanıcı yüklemesi "inline" servis ediliyor: tarayıcının içeriğe bakıp
        // MIME türünü kendi tahmin etmesi (sniffing) engellenmeli. Aksi halde
        // beyan edilenden farklı yorumlanan bir dosya tarayıcıda çalışabilir.
        Response.Headers["X-Content-Type-Options"] = "nosniff";

        return File(stream, asset.MimeType, enableRangeProcessing: true);
    }

    // ─────────────────────────────── Alt metinler ───────────────────────────────

    /// <summary>
    /// Alt metinleri dil bazında yazar.
    ///
    /// TranslationWrite politikası kullanılır (CatalogWrite değil): alt metin bir
    /// çeviri işidir, dosya yönetimi değil. Çevirmen yükleme yapamamalı ama
    /// erişilebilirlik metnini düzeltebilmelidir.
    ///
    /// Boş gönderilen dil SİLİNİR: boş bir MediaAssetAltText satırı "alt metin var"
    /// gibi görünür ve eksik erişilebilirlik raporlarını yanıltır.
    /// </summary>
    [HttpPut("{id:int}/alt-texts")]
    [Authorize(Policy = AuthorizationPolicies.TranslationWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateAltTexts(
        int id,
        [FromBody] UpdateMediaAltTextsRequest request,
        CancellationToken ct)
    {
        var asset = await db.MediaAssets
            .Include(m => m.AltTexts)
            .FirstOrDefaultAsync(m => m.Id == id, ct);

        if (asset is null) return NotFound();

        var languages = await db.Languages.AsNoTracking()
            .Select(l => new { l.Id, l.Code })
            .ToListAsync(ct);

        foreach (var (code, text) in request.AltTexts)
        {
            var normalizedCode = code?.Trim().ToLowerInvariant();

            var language = languages.FirstOrDefault(l => l.Code == normalizedCode);
            if (language is null)
            {
                ModelState.AddModelError(nameof(request.AltTexts), $"Geçersiz dil kodu: '{code}'.");
                continue;
            }

            var value = string.IsNullOrWhiteSpace(text) ? null : text.Trim();

            if (value is not null && value.Length > MaxAltTextLength)
            {
                ModelState.AddModelError(nameof(request.AltTexts),
                    $"'{language.Code}' alt metni en fazla {MaxAltTextLength} karakter olabilir (girilen: {value.Length}).");
                continue;
            }

            var existing = asset.AltTexts.FirstOrDefault(a => a.LanguageId == language.Id);

            if (value is null)
            {
                if (existing is not null) db.MediaAssetAltTexts.Remove(existing);
                continue;
            }

            if (existing is null)
            {
                asset.AltTexts.Add(new MediaAssetAltText { LanguageId = language.Id, AltText = value });
            }
            else
            {
                existing.AltText = value;
            }
        }

        // Doğrulama hatası varsa HİÇBİRİ kaydedilmez: yarım uygulanmış bir toplu
        // yazma, panelde hangi sekmenin kaydedildiğini belirsiz bırakır.
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    // ─────────────────────────────── Etiketler ───────────────────────────────

    /// <summary>
    /// Etiketleri yerine koyar. Sistemde olmayan etiket adı yeni MediaTag olarak açılır.
    ///
    /// Eşleştirme ada göre değil SLUG'a göre yapılır: "Hasat", "hasat" ve "HASAT"
    /// aynı etikettir. Aksi halde kitaplık aynı kavramın büyük-küçük harf
    /// varyantlarıyla dolar ve etiket araması işe yaramaz.
    /// </summary>
    [HttpPut("{id:int}/tags")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateTags(
        int id,
        [FromBody] UpdateMediaTagsRequest request,
        CancellationToken ct)
    {
        var tagNames = NormalizeTagNames(request.Tags);

        foreach (var tag in tagNames.Where(t => t.Length > MaxTagNameLength))
            ModelState.AddModelError(nameof(request.Tags),
                $"Etiket adı en fazla {MaxTagNameLength} karakter olabilir: '{tag}'.");

        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var asset = await db.MediaAssets
            .Include(m => m.Tags)
            .FirstOrDefaultAsync(m => m.Id == id, ct);

        if (asset is null) return NotFound();

        await ApplyTagsAsync(asset, tagNames, ct);

        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    // ─────────────────────────────── Silme ───────────────────────────────

    /// <summary>
    /// Silme.
    ///
    /// KULLANIMDA OLAN MEDYA SİLİNEMEZ. Medyaya bağlı FK'ların tamamı Restrict
    /// olduğu için soft-delete veritabanı hatası vermez — sessizce çalışır ve
    /// sitede kırık görsel bırakır. Bu yüzden bağ kontrolü burada, açık bir 409
    /// olarak yapılır ve yanıt bağın NEREDE olduğunu söyler.
    ///
    /// Boşta olan medyada önce veritabanı soft-delete edilir, sonra fiziksel dosya
    /// silinir. Sıra bilinçlidir: ters sırada dosya silinip kaydetme başarısız
    /// olursa veritabanı var olmayan bir dosyayı işaret eder. Bu sırada en kötü
    /// ihtimalle depoda sahipsiz bir dosya kalır — kırık bir kayıttan iyidir.
    ///
    /// Alt metin ve etiket satırları fiziksel olarak silinmez; kendi query
    /// filter'ları (!MediaAsset.IsDeleted) onları sorgulardan zaten düşürür.
    /// </summary>
    [HttpDelete("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        var asset = await db.MediaAssets.FirstOrDefaultAsync(m => m.Id == id, ct);
        if (asset is null) return NotFound();

        var usages = await FindUsagesAsync(id, ct);

        if (usages.Count > 0)
        {
            // Bayrak ile gerçek arasındaki sapmayı burada düzeltiyoruz: kullanımda
            // olan bir kaydın "Kullanılmayanlar" sekmesinde durması, operatörü
            // tekrar tekrar aynı 409'a götürür.
            if (!asset.IsUsed)
            {
                asset.IsUsed = true;
                await db.SaveChangesAsync(ct);
            }

            var problem = new ProblemDetails
            {
                Status = StatusCodes.Status409Conflict,
                Title = "Medya kullanımda",
                Detail = $"Bu dosya {usages.Count} yerde kullanılıyor ve silinemez: "
                       + string.Join(", ", usages.Take(5).Select(u => u.Label))
                       + (usages.Count > 5 ? " ve diğerleri." : ".")
                       + " Önce bu bağları çözün.",
            };

            problem.Extensions["usages"] = usages;
            return Conflict(problem);
        }

        // ISoftDeletable: SaveChanges bu isteği güncellemeye çevirir, satır kalır.
        // Orijinal VE önizleme dosyası birlikte gider (MediaAssetFiles).
        await files.DeleteAsync(asset, ct);

        return NoContent();
    }

    // ─────────────────────────────── Yardımcılar ───────────────────────────────

    /// <summary>
    /// Detay projeksiyonu. PublicUrl ve alt metin doldurma SQL'e çevrilemediği için
    /// materyalizasyondan sonra yapılır; her ikisi de tek kaynaktan gelir.
    /// </summary>
    private async Task<MediaAssetDetailDto?> LoadDetailAsync(int id, CancellationToken ct)
    {
        var row = await db.MediaAssets.AsNoTracking()
            .Where(m => m.Id == id)
            .Select(m => new
            {
                m.Id,
                m.FileName,
                m.OriginalFileName,
                m.StoragePath,
                m.MimeType,
                m.MediaType,
                m.FileSizeBytes,
                m.Width,
                m.Height,
                m.PageCount,
                m.Hash,
                m.Title,
                m.Caption,
                m.IsUsed,
                m.UploadedByUserId,
                UploadedByUserFullName = m.UploadedByUser!.FullName,
                m.CreatedAt,
                m.UpdatedAt,
                Tags = m.Tags.Select(t => t.MediaTag.Name).OrderBy(n => n).ToList(),
                AltTexts = m.AltTexts.Select(a => new { a.LanguageId, a.AltText }).ToList(),
            })
            .FirstOrDefaultAsync(ct);

        if (row is null) return null;

        var languages = await db.Languages.AsNoTracking()
            .Where(l => l.IsActive)
            .OrderBy(l => l.SortOrder)
            .Select(l => new { l.Id, l.Code, l.NativeName, l.IsRtl })
            .ToListAsync(ct);

        // Karşılığı olmayan dil de satır olarak döner (AltText = null) — panel dört
        // sekmeyi açabilsin ve eksik alt metin görünür kalsın.
        var altTexts = languages
            .Select(l => new MediaAltTextDto(
                l.Code,
                l.NativeName,
                l.IsRtl,
                row.AltTexts.FirstOrDefault(a => a.LanguageId == l.Id)?.AltText))
            .ToList();

        var publicUrl = storage.GetPublicUrl(row.StoragePath);

        return new MediaAssetDetailDto(
            row.Id, row.FileName, row.OriginalFileName, row.MimeType, row.MediaType,
            row.FileSizeBytes, row.Width, row.Height, row.PageCount, row.Hash,
            row.Title, row.Caption, row.IsUsed,
            IsPublic: publicUrl is not null,
            PublicUrl: publicUrl,
            ContentUrl: $"/api/media/{row.Id}/content",
            row.UploadedByUserId, row.UploadedByUserFullName,
            row.CreatedAt, row.UpdatedAt, row.Tags, altTexts);
    }

    /// <summary>
    /// Medyanın bağlı olduğu tüm kayıtları toplar.
    ///
    /// Referans sayısı derlemede sabittir ve her biri FK indeksi üzerinden tekil
    /// aramadır; tek bir UNION sorgusuna sıkıştırmak okunabilirliği yok eder ve
    /// yeni bir referans kolonu eklendiğinde gözden kaçmasına yol açar. Bu metot
    /// yalnızca silme yolunda çalışır, liste ekranında değil.
    ///
    /// Silinmiş (soft-delete) principal'lar sayılmaz: global query filter'lar onları
    /// zaten dışarıda bırakır ve silinmiş bir ürünün görseli gerçekten kullanımda değildir.
    /// </summary>
    private async Task<List<MediaUsageDto>> FindUsagesAsync(int mediaAssetId, CancellationToken ct)
    {
        var usages = new List<MediaUsageDto>();

        usages.AddRange(await db.ProductMedia.AsNoTracking()
            .Where(x => x.MediaAssetId == mediaAssetId)
            .Select(x => new MediaUsageDto("Product", x.ProductId, "Ürün görseli: " + x.Product.Sku))
            .ToListAsync(ct));

        usages.AddRange(await db.ProductDocuments.AsNoTracking()
            .Where(x => x.MediaAssetId == mediaAssetId)
            .Select(x => new MediaUsageDto("ProductDocument", x.Id, "Ürün belgesi: " + x.Product.Sku))
            .ToListAsync(ct));

        usages.AddRange(await db.Categories.AsNoTracking()
            .Where(x => x.CoverMediaAssetId == mediaAssetId)
            .Select(x => new MediaUsageDto("Category", x.Id, "Kategori kapağı: " + x.Slug))
            .ToListAsync(ct));

        usages.AddRange(await db.Pages.AsNoTracking()
            .Where(x => x.HeroMediaAssetId == mediaAssetId)
            .Select(x => new MediaUsageDto("Page", x.Id, "Sayfa hero görseli: " + x.InternalName))
            .ToListAsync(ct));

        usages.AddRange(await db.PageSections.AsNoTracking()
            .Where(x => x.MediaAssetId == mediaAssetId)
            .Select(x => new MediaUsageDto("PageSection", x.Id, "Sayfa bölümü: " + x.Page.InternalName))
            .ToListAsync(ct));

        // ProcessStep görevde sayılmadı ama MediaAssetId taşıyor: listelenmemesi,
        // üretim döngüsü adımının görselinin sessizce silinmesine yol açardı.
        usages.AddRange(await db.ProcessSteps.AsNoTracking()
            .Where(x => x.MediaAssetId == mediaAssetId)
            .Select(x => new MediaUsageDto("ProcessStep", x.Id, "Üretim adımı: " + x.Slug))
            .ToListAsync(ct));

        usages.AddRange(await db.TeamMembers.AsNoTracking()
            .Where(x => x.PhotoMediaAssetId == mediaAssetId)
            .Select(x => new MediaUsageDto("TeamMember", x.Id, "Ekip üyesi fotoğrafı: " + x.FullName))
            .ToListAsync(ct));

        usages.AddRange(await db.Users.AsNoTracking()
            .Where(x => x.AvatarMediaAssetId == mediaAssetId)
            .Select(x => new MediaUsageDto("User", x.Id, "Kullanıcı avatarı: " + x.FullName))
            .ToListAsync(ct));

        usages.AddRange(await db.CompanyCertificates.AsNoTracking()
            .Where(x => x.ScanMediaAssetId == mediaAssetId)
            .Select(x => new MediaUsageDto("CompanyCertificate", x.Id, "Sertifika taraması: " + x.Name))
            .ToListAsync(ct));

        /*
         * Katalog/Galeri ve Videolar bu listeye eklenmeden kurulmuştu (21.09.2026'da
         * fark edildi). Silme soft-delete olduğu için FK Restrict bunu YAKALAMIYOR:
         * kullanımdaki bir katalog PDF'i, albüm fotoğrafı veya video kapağı
         * kitaplıktan silinebiliyor, dosya diskten gidiyor ve sitede kırık görsel
         * ya da 404 veren indirme kalıyordu.
         */
        usages.AddRange(await db.Catalogs.AsNoTracking()
            .Where(x => x.CoverMediaAssetId == mediaAssetId || x.FileMediaAssetId == mediaAssetId)
            .Select(x => new MediaUsageDto("Catalog", x.Id, "E-katalog: " + x.Slug))
            .ToListAsync(ct));

        usages.AddRange(await db.PhotoAlbums.AsNoTracking()
            .Where(x => x.CoverMediaAssetId == mediaAssetId)
            .Select(x => new MediaUsageDto("PhotoAlbum", x.Id, "Albüm kapağı: " + x.Slug))
            .ToListAsync(ct));

        usages.AddRange(await db.AlbumPhotos.AsNoTracking()
            .Where(x => x.MediaAssetId == mediaAssetId)
            .Select(x => new MediaUsageDto("AlbumPhoto", x.PhotoAlbumId, "Albüm fotoğrafı: " + x.PhotoAlbum.Slug))
            .ToListAsync(ct));

        usages.AddRange(await db.Videos.AsNoTracking()
            .Where(x => x.ThumbnailMediaAssetId == mediaAssetId)
            .Select(x => new MediaUsageDto("Video", x.Id, "Video kapağı: " + x.Slug))
            .ToListAsync(ct));

        usages.AddRange(await db.PageHeaderSettings.AsNoTracking()
            .Where(x => x.BackgroundMediaAssetId == mediaAssetId)
            .Select(x => new MediaUsageDto("PageHeaderSetting", x.Id, "Sayfa başlık şeridi: " + x.Key))
            .ToListAsync(ct));

        // Marka logosu ve yorum portresi (kasa: Markalar, Yorumlar) — listelenmeseler
        // kullanımdaki bir logo kitaplıktan silinip şeritte kırık görsel kalırdı.
        usages.AddRange(await db.Brands.AsNoTracking()
            .Where(x => x.LogoMediaAssetId == mediaAssetId)
            .Select(x => new MediaUsageDto("Brand", x.Id, "Marka logosu: " + x.Name))
            .ToListAsync(ct));

        usages.AddRange(await db.Testimonials.AsNoTracking()
            .Where(x => x.PortraitMediaAssetId == mediaAssetId)
            .Select(x => new MediaUsageDto("Testimonial", x.Id, "Müşteri görüşü portresi: " + x.AuthorName))
            .ToListAsync(ct));

        // Silme soft-delete olduğu için FK bunu YAKALAMAZ: listelenmeseydi PDF
        // kitaplıktan silinir, belge de dosyası olmayan bir kayda işaret ederdi.
        usages.AddRange(await db.CompanyCertificates.AsNoTracking()
            .Where(x => x.DocumentMediaAssetId == mediaAssetId)
            .Select(x => new MediaUsageDto("CompanyCertificate", x.Id, "Sertifika PDF'i: " + x.Name))
            .ToListAsync(ct));

        usages.AddRange(await db.CompanySettings.AsNoTracking()
            .Where(x => x.LogoMediaAssetId == mediaAssetId)
            .Select(x => new MediaUsageDto("CompanySettings", x.Id, "Firma logosu: " + x.DisplayName))
            .ToListAsync(ct));

        usages.AddRange(await db.GeographicalIndications.AsNoTracking()
            .Where(x => x.CertificateMediaAssetId == mediaAssetId)
            .Select(x => new MediaUsageDto("GeographicalIndication", x.Id, "Coğrafi işaret belgesi: " + x.ProductName))
            .ToListAsync(ct));

        usages.AddRange(await db.TranslationKeys.AsNoTracking()
            .Where(x => x.ContextMediaAssetId == mediaAssetId)
            .Select(x => new MediaUsageDto("TranslationKey", x.Id, "Çeviri bağlam görseli: " + x.KeyName))
            .ToListAsync(ct));

        return usages;
    }

    /// <summary>
    /// Etiket bağlarını verilen liste ile eşitler (ekleme değil, yerine koyma).
    /// Çağıran, asset.Tags koleksiyonunu yüklemiş olmalıdır.
    /// </summary>
    private async Task ApplyTagsAsync(MediaAsset asset, IReadOnlyList<string> tagNames, CancellationToken ct)
    {
        // Slug ile eşleştirilir: aynı kavramın büyük-küçük harf varyantları tek etiket olur.
        var wanted = tagNames
            .Select(name => (Name: name, Slug: ToSlug(name)))
            .Where(t => t.Slug.Length > 0)
            .GroupBy(t => t.Slug)
            .Select(g => g.First())
            .ToList();

        var slugs = wanted.Select(t => t.Slug).ToList();

        var existingTags = slugs.Count == 0
            ? []
            : await db.MediaTags.Where(t => slugs.Contains(t.Slug)).ToListAsync(ct);

        var resolved = new List<MediaTag>(wanted.Count);

        foreach (var (name, slug) in wanted)
        {
            var tag = existingTags.FirstOrDefault(t => t.Slug == slug);

            if (tag is null)
            {
                // Etiket sözlüğü serbest metinle büyür; iki adımlı bir "önce etiketi
                // tanımla" akışı operatörü yavaşlatır ve etiketlemeyi caydırır.
                tag = new MediaTag { Name = name, Slug = slug };
                db.MediaTags.Add(tag);
            }

            resolved.Add(tag);
        }

        // Listede olmayan bağlar çözülür.
        foreach (var link in asset.Tags.ToList())
        {
            if (!resolved.Any(t => t.Id != 0 && t.Id == link.MediaTagId))
                asset.Tags.Remove(link);
        }

        foreach (var tag in resolved)
        {
            if (asset.Tags.Any(l => l.MediaTagId == tag.Id && tag.Id != 0)) continue;
            if (asset.Tags.Any(l => ReferenceEquals(l.MediaTag, tag))) continue;

            asset.Tags.Add(new MediaAssetTag { MediaTag = tag });
        }
    }

    /// <summary>
    /// Etiket adlarını normalize eder. Panel bazen çoklu alan, bazen virgüllü tek
    /// alan gönderiyor; ikisini de kabul etmek istemciyi tek bir biçime mahkûm etmez.
    /// </summary>
    private static IReadOnlyList<string> NormalizeTagNames(IEnumerable<string>? raw)
    {
        if (raw is null) return [];

        return raw
            .Where(value => !string.IsNullOrWhiteSpace(value))
            .SelectMany(value => value.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            .Where(value => value.Length > 0)
            .ToList();
    }

    /// <summary>
    /// Etiket slug'ı. Türkçe karakterler ASCII karşılığına indirgenir — 'ı' ve 'İ'
    /// kültüre duyarlı ToLower ile bozulduğu için eşleme AÇIKÇA yapılır, invariant
    /// küçültmeye bırakılmaz.
    /// </summary>
    private static string ToSlug(string name)
    {
        var builder = new StringBuilder(name.Length);
        var lastWasSeparator = true;

        foreach (var ch in name.Trim())
        {
            var mapped = ch switch
            {
                'ı' or 'İ' or 'I' or 'i' => 'i',
                'ş' or 'Ş' => 's',
                'ğ' or 'Ğ' => 'g',
                'ü' or 'Ü' => 'u',
                'ö' or 'Ö' => 'o',
                'ç' or 'Ç' => 'c',
                _ => char.ToLowerInvariant(ch),
            };

            if (char.IsAsciiLetterOrDigit(mapped))
            {
                builder.Append(mapped);
                lastWasSeparator = false;
            }
            else if (!lastWasSeparator)
            {
                builder.Append('-');
                lastWasSeparator = true;
            }
        }

        return builder.ToString().Trim('-');
    }

    /// <summary>
    /// Görsel boyutu — okunamazsa null. Metadata kozmetiktir; bozuk bir başlık
    /// yüzünden kaydedilmiş bir dosyanın isteği düşürülmez.
    /// </summary>
    private static (int?, int?) TryReadImageDimensions(ReadOnlySpan<byte> probe)
    {
        try
        {
            return MediaMetadataReader.ReadImageDimensions(probe);
        }
        catch
        {
            return (null, null);
        }
    }

    /// <summary>
    /// PDF sayfa sayısı — okunamazsa null.
    ///
    /// Görselden farklı olarak dosyanın TAMAMI okunur: sayfa ağacının /Count değeri
    /// PDF'in başında değil, çoğu üreticide nesne bölümünün ortasında veya sonunda
    /// durur; yalnızca ilk 64 KB'a bakmak sayfa sayısını neredeyse hep null bırakırdı.
    /// Belge üst sınırı 10 MB olduğu için bu okuma sınırlıdır.
    /// </summary>
    private static async Task<int?> TryReadPdfPageCountAsync(IFormFile file, CancellationToken ct)
    {
        try
        {
            using var buffer = new MemoryStream((int)file.Length);

            await using (var content = file.OpenReadStream())
            {
                await content.CopyToAsync(buffer, ct);
            }

            return MediaMetadataReader.ReadPdfPageCount(buffer.GetBuffer().AsSpan(0, (int)buffer.Length));
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch
        {
            return null;
        }
    }

    private static string Truncate(string value, int maxLength) =>
        value.Length <= maxLength ? value : value[..maxLength];

    private int? CurrentUserId =>
        int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;
}
