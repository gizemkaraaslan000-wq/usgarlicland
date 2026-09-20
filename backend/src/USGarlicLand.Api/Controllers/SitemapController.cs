using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Content;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Site haritasının veri kaynağı — kasa: Sitemap.
///
/// ── NEDEN AYRI BİR UÇ ────────────────────────────────────────────────────
/// Harita, mevcut public uçlardan da kurulabilirdi; ama kasa §4.3 GERÇEK son
/// değişiklik tarihi istiyor ve o uçların hiçbiri tarih döndürmüyor. Tarihi
/// müşteriye giden katalog sözleşmesine eklemek, oraya ait olmayan bir alanı
/// herkese açmak olurdu. Bu uç yalnızca haritanın ihtiyacını döndürür:
/// adres parçası + tarih.
///
/// ── TEK ÇAĞRI ────────────────────────────────────────────────────────────
/// Kasa §12: "Bu modül en çok modülden veri okuyan modüldür." Next tarafı
/// tek istekle her şeyi alır; modül başına ayrı çağrı, haritayı üreten isteği
/// modül sayısı kadar yavaşlatırdı.
///
/// ── BAKIM KAPISINDAN MUAF DEĞİLDİR ───────────────────────────────────────
/// `/api/public/*` altında olduğu için bakımda 503 döner. Doğrusu bu: bakım
/// sırasında arama motoruna "bu sayfalar şu an burada" demek yanlış olur.
/// </summary>
[ApiController]
[Route("api/public")]
[AllowAnonymous]
public class SitemapController(AppDbContext db) : ControllerBase
{
    [HttpGet("sitemap")]
    [ProducesResponseType(typeof(SitemapDataDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<SitemapDataDto>> Get(CancellationToken ct)
    {
        /*
         * Ürün: yalnızca Published. Çeviri şartı YOK — ürün detay sayfası adı
         * çevrilmemiş olsa da açılır (yapısal alanlardan etiket kurar), yani
         * sayfa gerçekten vardır.
         */
        var products = await db.Products.AsNoTracking()
            .Where(p => p.Status == ProductStatus.Published)
            .Select(p => new SitemapEntryDto(p.Slug, p.UpdatedAt ?? p.CreatedAt))
            .ToListAsync(ct);

        /*
         * Albüm: yayında + en az bir fotoğraf + ONAYLI bir başlık.
         *
         * Üçüncü şart public liste ucundaki kuralın aynısı: başlığı onaylı
         * çevirisi olmayan albüm sitede HİÇ görünmez. Haritaya koysaydık
         * arama motoruna erişilemeyen bir adres vermiş olurduk (§4.2).
         */
        var albumsWithTitle = db.TranslationValues.AsNoTracking()
            .Where(v => v.TranslationKey.EntityType == "PhotoAlbum"
                     && v.TranslationKey.FieldName == "Title"
                     && v.TranslationKey.EntityId != null
                     && v.Value != null
                     && v.Status == TranslationStatus.Approved)
            .Select(v => v.TranslationKey.EntityId!.Value);

        var albums = await db.PhotoAlbums.AsNoTracking()
            .Where(a => a.IsPublished && a.Photos.Any() && albumsWithTitle.Contains(a.Id))
            .Select(a => new SitemapEntryDto(a.Slug, a.UpdatedAt ?? a.CreatedAt))
            .ToListAsync(ct);

        /*
         * Liste sayfalarının tarihi.
         *
         * Kasa §4.3: her kayda BUGÜNÜ yazmak yaygın hata ve sinyali
         * değersizleştirir. Liste sayfasının kendi tarihi yoktur; ama
         * içindeki kayıtların EN YENİSİ gerçek bir tarihtir — sayfa o gün
         * gerçekten değişti. Hiç kayıt yoksa null döner ve Next tarafı
         * `lastModified` alanını HİÇ yazmaz.
         */
        /*
         * Serbest sayfalar — yayında VE arama motoruna kapalı olmayanlar.
         *
         * `ExcludeFromSearch` kasa HTML-Sayfalar §2'nin "aramaMotoruDisinda"
         * önerisi: teşekkür/ara sayfalar indekslenmemeli. Haritada olup
         * indekslenmemesi istenen bir sayfa çelişkili sinyal verirdi
         * (Sitemap §4.2).
         *
         * Başlık ve gövde şartı public uçtakiyle AYNI: metni çözülemeyen
         * sayfa 404 döner, haritaya koymak erişilemeyen adres bildirmek olurdu.
         */
        var pagesWithText = db.TranslationValues.AsNoTracking()
            .Where(v => v.TranslationKey.EntityType == "Page"
                     && v.TranslationKey.FieldName == "Body"
                     && v.TranslationKey.EntityId != null
                     && v.Value != null
                     && v.Status == TranslationStatus.Approved)
            .Select(v => v.TranslationKey.EntityId!.Value);

        var pages = await db.Pages.AsNoTracking()
            .Where(p => p.Status == PageStatus.Published
                     && !p.ExcludeFromSearch
                     && pagesWithText.Contains(p.Id))
            .Select(p => new SitemapEntryDto(p.Slug, p.ContentUpdatedAt ?? p.UpdatedAt ?? p.CreatedAt))
            .ToListAsync(ct);

        /*
         * Videolar — yayında VE başlığı onaylı olanlar. Küçük resim şartı
         * public listedekiyle aynı değil: haritaya girmesi için görselin
         * olması gerekmiyor, sayfa yine açılıyor.
         */
        var videosWithTitle = db.TranslationValues.AsNoTracking()
            .Where(v => v.TranslationKey.EntityType == "Video"
                     && v.TranslationKey.FieldName == "Title"
                     && v.TranslationKey.EntityId != null
                     && v.Value != null
                     && v.Status == TranslationStatus.Approved)
            .Select(v => v.TranslationKey.EntityId!.Value);

        var videos = await db.Videos.AsNoTracking()
            .Where(v => v.IsPublished && videosWithTitle.Contains(v.Id))
            .Select(v => new SitemapEntryDto(v.Slug, v.UpdatedAt ?? v.CreatedAt))
            .ToListAsync(ct);

        var sections = new SitemapSectionDatesDto(
            Products: Latest(products),
            Albums: Latest(albums),
            Faq: await LatestOfAsync(db.FaqItems.Where(x => x.IsPublished), ct),
            Catalogs: await LatestOfAsync(db.Catalogs.Where(x => x.IsPublished), ct),
            Videos: Latest(videos));

        return Ok(new SitemapDataDto(
            AsUtc(products), AsUtc(albums), AsUtc(pages), AsUtc(videos), sections));
    }

    private static DateTime? Latest(IReadOnlyList<SitemapEntryDto> entries) =>
        entries.Count == 0
            ? null
            : DateTime.SpecifyKind(entries.Max(e => e.LastModified), DateTimeKind.Utc);

    private static async Task<DateTime?> LatestOfAsync<T>(IQueryable<T> query, CancellationToken ct)
        where T : Domain.Common.BaseEntity
    {
        /*
         * `MaxAsync` boş kümede fırlatır; `DefaultIfEmpty(...).MaxAsync()` ise
         * SQL'e çevrilemiyor (bu projede daha önce 500'e yol açtı). Nullable'a
         * çevirip Max almak ikisini de çözer: boş kümede null döner.
         */
        var max = await query.Select(x => (DateTime?)(x.UpdatedAt ?? x.CreatedAt)).MaxAsync(ct);
        return max is null ? null : DateTime.SpecifyKind(max.Value, DateTimeKind.Utc);
    }

    /// <summary>
    /// Tarihleri "Z" ekiyle serileşecek hâle getirir.
    ///
    /// datetime2 sütununda saat dilimi yoktur; EF değeri Unspecified verir ve
    /// JSON sonda Z olmadan yazılır. Tarayıcı/istemci onu YEREL saat sayar.
    /// Sütunda zaten UTC var; burada yapılan tek şey bunu tele söylemek.
    /// </summary>
    private static IReadOnlyList<SitemapEntryDto> AsUtc(List<SitemapEntryDto> entries) =>
        entries
            .Select(e => e with { LastModified = DateTime.SpecifyKind(e.LastModified, DateTimeKind.Utc) })
            .ToList();
}
