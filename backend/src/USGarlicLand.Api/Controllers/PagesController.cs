using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Api.Infrastructure;
using USGarlicLand.Application.Common;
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
/// Serbest içerik sayfaları — kasa: HTML-Sayfalar.
///
/// ── VAR OLAN TABLO GENİŞLETİLDİ, YENİSİ AÇILMADI ─────────────────────────
/// `Pages` tablosu bu modülden önce de vardı (yapısal, bölümlü sayfalar için)
/// ama hiçbir yerden yazılmıyordu ve boştu. İkinci bir "sayfa" varlığı açmak,
/// kasanın §15'te kaynak projede düzeltilmesini istediği hatanın (`/sayfa/`
/// ve `/kurumsal/` — aynı işi yapan iki adres deseni) aynısı olurdu.
///
/// ── METİN BU TABLODA DEĞİL ───────────────────────────────────────────────
/// Başlık, gövde ve meta açıklama TranslationKey üzerinden dört dilde tutulur
/// (EntityType = "Page"). Fark şu: diğer modüller yalnızca kaynak dili buradan
/// yazar, çeviriyi Çeviriler ekranına bırakır. Burada DÖRT DİL DE bu formdan
/// yazılır — 60 KB'lık bir hukuk metni çeviri ızgarasında düzenlenemez ve
/// kasa §11 zaten yasal metinlerin birebir çeviri olmadığını söylüyor.
///
/// ── GÖVDE SUNUCUDA TEMİZLENİR ────────────────────────────────────────────
/// Kasa §4.4: bu modül en geniş HTML girişini alan yerdir. Temizlik YAZARKEN
/// yapılır; veritabanına yalnızca temiz HTML girer. Bkz. PageHtmlSanitizer.
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize(Policy = AuthorizationPolicies.AdminPanel)]
public class PagesController(
    AppDbContext db,
    EntityTranslationService translations,
    ICurrentUserProvider currentUser,
    IStorageService storage,
    IMediaUsageTracker mediaUsage,
    MenuCache menuCache) : ControllerBase
{
    private const string PageEntity = "Page";

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<PageListItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PageListItemDto>>> GetAll(CancellationToken ct)
    {
        var rows = await db.Pages.AsNoTracking()
            .OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
            .Select(x => new
            {
                x.Id, x.Slug, x.InternalName, x.Status,
                x.ExcludeFromSearch, x.SortOrder, x.ContentUpdatedAt,
            })
            .ToListAsync(ct);

        var languageCount = await db.Languages.CountAsync(l => l.IsActive, ct);
        var ids = rows.Select(r => r.Id).ToList();

        var source = await translations.GetSourceValuesAsync(PageEntity, ids, ct);
        var all = await translations.GetAllValuesAsync(PageEntity, ids, ct);

        var items = rows.Select(r => new PageListItemDto(
            r.Id, r.Slug, r.InternalName, r.Status, r.ExcludeFromSearch,
            r.SortOrder, AsUtc(r.ContentUpdatedAt),
            source.GetValueOrDefault((r.Id, "Title")),
            // "Dolu" ölçüsü GÖVDEdir, başlık değil: başlığı girilip gövdesi
            // boş bırakılmış bir sayfa ziyaretçi için boştur.
            all.Keys.Count(k => k.EntityId == r.Id && k.FieldName == "Body"),
            languageCount))
            .ToList();

        return Ok(items);
    }

    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(PageDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<PageDetailDto>> Get(int id, CancellationToken ct)
    {
        var page = await db.Pages.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, ct);
        if (page is null) return NotFound();

        var previous = await db.PageSlugHistory.AsNoTracking()
            .Where(h => h.PageId == id)
            .OrderByDescending(h => h.CreatedAt)
            .Select(h => h.Slug)
            .ToListAsync(ct);

        return Ok(new PageDetailDto(
            page.Id, page.Slug, page.InternalName, page.Status,
            page.ExcludeFromSearch, page.SortOrder, AsUtc(page.ContentUpdatedAt),
            page.HeroMediaAssetId,
            page.HeroMediaAssetId is null ? null : await HeroUrlAsync(page.HeroMediaAssetId.Value, ct),
            previous,
            await ReadTextsAsync(id, ct)));
    }

    /// <summary>Rezerve adresler — panel kaydetmeden önce uyarabilsin diye.</summary>
    [HttpGet("reserved-slugs")]
    [ProducesResponseType(typeof(IReadOnlyList<string>), StatusCodes.Status200OK)]
    public ActionResult<IReadOnlyList<string>> GetReservedSlugs() => Ok(ReservedSlugs.All);

    [HttpPost]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Create([FromBody] UpsertPageRequest request, CancellationToken ct)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var slug = await ResolveSlugAsync(request, pageId: null, ct);
        if (slug is null) return ValidationProblem(ModelState);

        var texts = await ValidateTextsAsync(request, ct);
        if (texts is null) return ValidationProblem(ModelState);

        if (!await ValidateHeroAsync(request.HeroMediaAssetId, ct)) return ValidationProblem(ModelState);

        var page = new Page
        {
            Slug = slug,
            InternalName = request.InternalName.Trim(),
            Status = request.Status,
            ExcludeFromSearch = request.ExcludeFromSearch,
            SortOrder = request.SortOrder,
            HeroMediaAssetId = request.HeroMediaAssetId,
            PublishedAt = request.Status == PageStatus.Published ? DateTime.UtcNow : null,
            ContentUpdatedAt = DateTime.UtcNow,
        };

        db.Pages.Add(page);
        await db.SaveChangesAsync(ct);

        await WriteTextsAsync(page, texts, ct);
        await db.SaveChangesAsync(ct);

        if (page.HeroMediaAssetId is { } heroId)
            await mediaUsage.RecalculateAsync([heroId], ct);

        return Created($"/api/pages/{page.Id}", new { page.Id, page.Slug });
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(int id, [FromBody] UpsertPageRequest request, CancellationToken ct)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var page = await db.Pages.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (page is null) return NotFound();

        var slug = await ResolveSlugAsync(request, pageId: id, ct);
        if (slug is null) return ValidationProblem(ModelState);

        var texts = await ValidateTextsAsync(request, ct);
        if (texts is null) return ValidationProblem(ModelState);

        if (!await ValidateHeroAsync(request.HeroMediaAssetId, ct)) return ValidationProblem(ModelState);

        /*
         * Slug DEĞİŞTİYSE eski adres yönlendirme olarak saklanır (kasa §4.2).
         *
         * Aynı adres daha önce bu sayfaya aitse (ileri-geri değiştirilmişse)
         * tekrar eklenmez; benzersizlik indeksi zaten engellerdi.
         */
        if (!string.Equals(page.Slug, slug, StringComparison.Ordinal))
        {
            var alreadyKept = await db.PageSlugHistory
                .AnyAsync(h => h.PageId == id && h.Slug == page.Slug, ct);

            if (!alreadyKept)
                db.PageSlugHistory.Add(new PageSlugHistory { PageId = id, Slug = page.Slug });

            // Yeni slug daha önce bu sayfanın eski adresiyse, geçmişten düşer:
            // bir adres aynı anda hem güncel hem yönlendirme olamaz.
            var reclaimed = await db.PageSlugHistory
                .Where(h => h.PageId == id && h.Slug == slug)
                .ToListAsync(ct);
            db.PageSlugHistory.RemoveRange(reclaimed);
        }

        var wasPublished = page.Status == PageStatus.Published;

        // Eski ve yeni şerit görseli: bağı kopanın "kullanılıyor" bayrağı da tazelenmeli.
        int[] touchedMedia = [.. new[] { page.HeroMediaAssetId, request.HeroMediaAssetId }.OfType<int>().Distinct()];

        page.Slug = slug;
        page.InternalName = request.InternalName.Trim();
        page.Status = request.Status;
        page.ExcludeFromSearch = request.ExcludeFromSearch;
        page.SortOrder = request.SortOrder;
        page.HeroMediaAssetId = request.HeroMediaAssetId;

        if (!wasPublished && request.Status == PageStatus.Published)
            page.PublishedAt = DateTime.UtcNow;

        var changed = await WriteTextsAsync(page, texts, ct);

        // ContentUpdatedAt yalnızca METİN değişince tazelenir; sıralama ya da
        // yayın durumu değişikliği "son güncelleme" tarihini kaydırmamalı.
        if (changed) page.ContentUpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);
        await mediaUsage.RecalculateAsync(touchedMedia, ct);

        /*
         * MENÜ ÖNBELLEĞİ GEÇERSİZ KILINIR.
         *
         * Menü öğesi sayfanın ADRESİNİ saklamıyor, kimliğini saklıyor ve
         * adresi her gösterimde üretiyor (kasa Header-Menu §4.2). Ama üretilen
         * adres önbellekte duruyor: sayfanın slug'ı değişince menü on dakika
         * boyunca ESKİ adresi göstermeye devam ediyordu — ölçüldü, kasanın
         * "hedefin adresi değişince menü otomatik güncel kalıyor" kriteri
         * (§14) önbellek yüzünden sağlanmıyordu.
         *
         * Yayın durumu değişikliği de aynı kapıya çıkıyor: yayından kaldırılan
         * sayfanın menü bağlantısı hemen düşmeli.
         */
        menuCache.Invalidate();

        return NoContent();
    }

    /// <summary>
    /// Silme öncesi kontrol — kasa §3: "Silmeden önce 'bu sayfaya şu
    /// menülerden bağlantı var' uyarısı verilmeli."
    ///
    /// Menü modülü henüz kurulmadı, ama sayfaya işaret eden BİR yer şimdiden
    /// var: çerez bandının politika sayfası. Uyarı oradan başlıyor; menüler
    /// kurulunca bu listeye eklenirler.
    /// </summary>
    [HttpGet("{id:int}/references")]
    [ProducesResponseType(typeof(IReadOnlyList<PageReferenceDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PageReferenceDto>>> GetReferences(int id, CancellationToken ct)
        => Ok(await FindReferencesAsync(id, ct));

    [HttpDelete("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        var page = await db.Pages.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (page is null) return NotFound();

        /*
         * Bağlantısı olan sayfa SİLİNMEZ, 409 döner.
         *
         * Kasa §3 "uyarı verilmeli" diyor; uyarı panelde gösterilir ama asıl
         * engel burada. Yalnızca uyarıda bırakmak, API'yi doğrudan çağıran
         * herkesin kırık bağlantı üretebilmesi demekti.
         */
        var references = await FindReferencesAsync(id, ct);
        if (references.Count > 0)
        {
            return Conflict(new
            {
                title = "Sayfaya bağlantı var",
                detail = "Bu sayfaya işaret eden yerler var; önce bağlantılar kaldırılmalı.",
                references,
            });
        }

        // Soft-delete: Page ISoftDeletable. Çeviri anahtarları da temizlenir,
        // yoksa Çeviriler ekranında hiçbir yerde görünmeyen bir metin onay
        // beklemeye devam ederdi.
        await translations.RemoveForEntityAsync(PageEntity, id, ct);

        /*
         * Yönlendirme kayıtları TAMAMEN silinir (soft değil).
         *
         * Sayfa gittiğinde yönlendirecek bir hedef de kalmaz. Satırları
         * bırakmak, o adresleri SESSİZCE rezerve ederdi: sorgu filtresi
         * (`!Page.IsDeleted`) onları görmediği için çakışma kontrolü "boşta"
         * der, veritabanındaki benzersizlik indeksi ise kaydetmeyi 500 ile
         * reddederdi. Ölçüldü.
         */
        var history = await db.PageSlugHistory.IgnoreQueryFilters()
            .Where(h => h.PageId == id)
            .ToListAsync(ct);
        db.PageSlugHistory.RemoveRange(history);

        page.IsDeleted = true;
        page.DeletedAt = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        if (page.HeroMediaAssetId is { } deletedHero)
            await mediaUsage.RecalculateAsync([deletedHero], ct);

        // Silinen sayfaya bağlantı kalmamış olmalı (yukarıda 409 verdik),
        // yine de menü önbelleği tazelenir: ucuz ve yanlış olamaz.
        menuCache.Invalidate();

        return NoContent();
    }

    // ═══════════════════════════ Yardımcılar ═══════════════════════════

    private async Task<IReadOnlyList<PageReferenceDto>> FindReferencesAsync(int id, CancellationToken ct)
    {
        var references = new List<PageReferenceDto>();

        if (await db.CookieConsentSettings.AnyAsync(s => s.PolicyPageId == id, ct))
            references.Add(new PageReferenceDto("Çerez bandı", "Çerez politikası sayfası olarak seçili."));

        /*
         * Menü bağlantıları — kasa Header-Menu §14, Footer-Menu §14:
         * "Hedef silinmek istendiğinde menü bağlantısı uyarısı çıkıyor."
         *
         * Bu uyarı ancak menü öğesi hedefi KİMLİKLE tuttuğu için mümkün.
         * Kaynak projede adres serbest metindi ve kasa §4.2 tam bunu, sessizce
         * kırılan bağlantıyı, düzeltilecek madde sayıyor.
         */
        var menuLocations = await db.MenuItems.AsNoTracking()
            .Where(m => m.PageId == id)
            .Select(m => m.Location)
            .Distinct()
            .ToListAsync(ct);

        foreach (var location in menuLocations)
        {
            references.Add(new PageReferenceDto(
                location == MenuLocation.Header ? "Üst menü" : "Alt menü",
                "Menüde bu sayfaya bağlantı var."));
        }

        return references;
    }

    /// <summary>
    /// Slug'ı çözer ve doğrular; sorun varsa ModelState'e yazıp `null` döner.
    /// Kasa §4.2 (elle düzenlenebilir, benzersiz) ve §4.3 (rezerve adres).
    /// </summary>
    private async Task<string?> ResolveSlugAsync(UpsertPageRequest request, int? pageId, CancellationToken ct)
    {
        var raw = string.IsNullOrWhiteSpace(request.Slug) ? request.InternalName : request.Slug;
        var slug = SlugHelper.Slugify(raw);

        if (string.IsNullOrEmpty(slug))
        {
            ModelState.AddModelError(nameof(request.Slug), "Adres üretilemedi; elle bir adres girin.");
            return null;
        }

        if (ReservedSlugs.IsReserved(slug))
        {
            ModelState.AddModelError(nameof(request.Slug),
                $"'{slug}' sitenin kendi adreslerinden biri; sayfa adresi olarak kullanılamaz.");
            return null;
        }

        var takenByPage = await db.Pages
            .AnyAsync(p => p.Slug == slug && (pageId == null || p.Id != pageId), ct);

        if (takenByPage)
        {
            ModelState.AddModelError(nameof(request.Slug), $"'{slug}' adresi başka bir sayfada kullanılıyor.");
            return null;
        }

        // Eski adresler de aynı havuzda: başka bir sayfanın bıraktığı adres
        // verilemez, yoksa o yönlendirme hangi sayfaya gideceğini bilemezdi.
        var takenByHistory = await db.PageSlugHistory
            .AnyAsync(h => h.Slug == slug && (pageId == null || h.PageId != pageId), ct);

        if (takenByHistory)
        {
            ModelState.AddModelError(nameof(request.Slug),
                $"'{slug}' adresi başka bir sayfanın eski adresi ve oraya yönlendiriyor.");
            return null;
        }

        return slug;
    }

    private sealed record ValidatedText(int LanguageId, string? Title, string? Body, string? MetaDescription);

    /// <summary>
    /// Metinleri doğrular ve gövdeyi TEMİZLER. Sorun varsa `null` döner.
    /// </summary>
    private async Task<List<ValidatedText>?> ValidateTextsAsync(UpsertPageRequest request, CancellationToken ct)
    {
        var activeLanguages = await db.Languages
            .Where(l => l.IsActive)
            .Select(l => l.Id)
            .ToListAsync(ct);

        var unknown = request.Texts.Select(t => t.LanguageId).Except(activeLanguages).ToArray();
        if (unknown.Length > 0)
        {
            ModelState.AddModelError(nameof(request.Texts), $"Tanınmayan dil: {string.Join(", ", unknown)}");
            return null;
        }

        var result = request.Texts
            .GroupBy(t => t.LanguageId)
            .Select(g => g.First())
            .Select(t => new ValidatedText(
                t.LanguageId,
                string.IsNullOrWhiteSpace(t.Title) ? null : t.Title.Trim(),
                // Kasa §4.4: temizlik yazarken. Boş kalırsa null — boş bir
                // gövde HTML'i saklamak "dolu görünen boş sayfa" üretirdi.
                NullIfEmpty(PageHtmlSanitizer.Sanitize(t.Body)),
                string.IsNullOrWhiteSpace(t.MetaDescription) ? null : t.MetaDescription.Trim()))
            .ToList();

        /*
         * Kasa §4.5: "Boş sayfa yayınlanamaz."
         *
         * Şart YAYINLAMAYA bağlı, kaydetmeye değil: taslak bir sayfayı boş
         * bırakıp sonra doldurmak olağan bir akış. En az bir dilde hem başlık
         * hem gövde dolu olmalı; yalnız başlık, ziyaretçiye boş sayfa demek.
         */
        if (request.Status == PageStatus.Published
            && !result.Any(t => t.Title is not null && t.Body is not null))
        {
            ModelState.AddModelError(nameof(request.Texts),
                "Yayına almak için en az bir dilde başlık VE içerik girilmelidir.");
            return null;
        }

        return result;
    }

    /// <summary>Metinleri yazar; herhangi biri değiştiyse `true` döner.</summary>
    private async Task<bool> WriteTextsAsync(Page page, List<ValidatedText> texts, CancellationToken ct)
    {
        var before = await translations.GetAllValuesAsync(PageEntity, [page.Id], ct);
        var changed = false;

        foreach (var text in texts)
        {
            changed |= HasChanged(before, page.Id, "Title", text.LanguageId, text.Title);
            changed |= HasChanged(before, page.Id, "Body", text.LanguageId, text.Body);
            changed |= HasChanged(before, page.Id, "MetaDescription", text.LanguageId, text.MetaDescription);

            await translations.WriteForLanguageAsync(
                $"page.{page.Slug}.title", PageEntity, page.Id, "Title",
                text.LanguageId, text.Title, TranslationModule.Marketing,
                "Serbest sayfanın başlığı, ör. 'Gizlilik Politikası'.",
                currentUser.UserId, ct);

            await translations.WriteForLanguageAsync(
                $"page.{page.Slug}.body", PageEntity, page.Id, "Body",
                text.LanguageId, text.Body, TranslationModule.Marketing,
                "Serbest sayfanın gövdesi. Temizlenmiş HTML; script ve stil geçmez.",
                currentUser.UserId, ct);

            await translations.WriteForLanguageAsync(
                $"page.{page.Slug}.metaDescription", PageEntity, page.Id, "MetaDescription",
                text.LanguageId, text.MetaDescription, TranslationModule.Marketing,
                "Sayfanın arama sonucu açıklaması.",
                currentUser.UserId, ct);
        }

        return changed;
    }

    private static bool HasChanged(
        Dictionary<(int EntityId, string FieldName, int LanguageId), string> before,
        int pageId, string field, int languageId, string? value)
        => before.GetValueOrDefault((pageId, field, languageId)) != value;

    private async Task<IReadOnlyList<PageTextDto>> ReadTextsAsync(int pageId, CancellationToken ct)
    {
        var languages = await db.Languages.AsNoTracking()
            .Where(l => l.IsActive)
            .OrderBy(l => l.SortOrder)
            .Select(l => new { l.Id, l.Code, l.NativeName })
            .ToListAsync(ct);

        var values = await translations.GetAllValuesAsync(PageEntity, [pageId], ct);

        // AKTİF DİLLERİN TAMAMI döner, metni olmayanlar boş: panel hangi dilin
        // eksik olduğunu ancak böyle gösterebilir.
        return languages.Select(l => new PageTextDto(
            l.Id, l.Code, l.NativeName,
            values.GetValueOrDefault((pageId, "Title", l.Id)) ?? "",
            values.GetValueOrDefault((pageId, "Body", l.Id)) ?? "",
            values.GetValueOrDefault((pageId, "MetaDescription", l.Id))))
            .ToList();
    }

    private static string? NullIfEmpty(string html) =>
        PageHtmlSanitizer.IsEffectivelyEmpty(html) ? null : html;

    /// <summary>
    /// datetime2'de saat dilimi yok; EF Unspecified verir ve JSON sonda "Z"
    /// olmadan yazılır, istemci onu yerel saat sayar. Sütunda zaten UTC var.
    /// </summary>
    private static DateTime? AsUtc(DateTime? value) =>
        value is null ? null : DateTime.SpecifyKind(value.Value, DateTimeKind.Utc);

    /// <summary>Şerit görselinin public adresi; kayıt yoksa null.</summary>
    private async Task<string?> HeroUrlAsync(int mediaAssetId, CancellationToken ct)
    {
        var path = await db.MediaAssets.AsNoTracking()
            .Where(m => m.Id == mediaAssetId)
            .Select(m => m.StoragePath)
            .FirstOrDefaultAsync(ct);

        return path is null ? null : storage.GetPublicUrl(path);
    }

    /// <summary>
    /// Şerit görselini doğrular; sorun varsa ModelState'e yazıp `false` döner.
    ///
    /// Kasa Sayfa-Basliklari §9: "Arka plan görseli için Gorsel-Yukleme
    /// kuralları geçerli." Bu modül dosya YÜKLEMEZ; kitaplıktaki bir kayda
    /// bağlanır ve imza doğrulaması, tekilleştirme, boyut sınırı orada
    /// çalışır. Burada tek kontrol türün GÖRSEL olması — PDF seçilmiş bir
    /// şerit arka planı sessizce bozuk bir sayfa üretirdi.
    /// </summary>
    private async Task<bool> ValidateHeroAsync(int? mediaAssetId, CancellationToken ct)
    {
        if (mediaAssetId is null) return true;

        var kind = await db.MediaAssets.AsNoTracking()
            .Where(m => m.Id == mediaAssetId)
            .Select(m => (MediaType?)m.MediaType)
            .FirstOrDefaultAsync(ct);

        if (kind is null)
        {
            ModelState.AddModelError(nameof(UpsertPageRequest.HeroMediaAssetId),
                "Seçilen medya kaydı bulunamadı.");
            return false;
        }

        if (kind != MediaType.Image)
        {
            ModelState.AddModelError(nameof(UpsertPageRequest.HeroMediaAssetId),
                "Şerit arka planı yalnızca görsel olabilir.");
            return false;
        }

        return true;
    }
}
