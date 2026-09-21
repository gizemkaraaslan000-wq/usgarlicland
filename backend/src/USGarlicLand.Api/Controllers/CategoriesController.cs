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
/// Ürün kategorileri — panel uçları (kasa: Urun-Kategorileri).
///
/// ── TABLO VARDI, YÖNETİM YOKTU ───────────────────────────────────────────
/// `Categories` tablosu baştan beri vardı ve ürünler ona bağlıydı; ama
/// hiçbir uç onu yazmıyordu ve kategorilerin ADI BİLE yoktu — panelde ve
/// public API'de yalnızca slug ve sayısal kimlik görünüyordu.
///
/// ── AĞAÇ TEK SORGUDA ÇEKİLİR ─────────────────────────────────────────────
/// Kasa §10: "Ağaç sorgusu N+1'in KLASİK KAYNAĞIDIR. Her seviye için ayrı
/// sorgu atma; tüm kategorileri tek sorguda çekip BELLEKTE ağaca dönüştür."
///
/// ── DÖNGÜ VE DERİNLİK ────────────────────────────────────────────────────
/// Kasa §4.2: bir kategori kendi alt ağacındaki bir kategoriyi üst kategori
/// seçemez — yoksa ağacı çizen kod kilitlenir. Derinlik 3 ile sınırlı.
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize(Policy = AuthorizationPolicies.AdminPanel)]
public class CategoriesController(
    AppDbContext db,
    IStorageService storage,
    EntityTranslationService translations,
    ICurrentUserProvider currentUser,
    IMediaUsageTracker mediaUsage,
    CategoryCache cache) : ControllerBase
{
    private const string CategoryEntity = "Category";

    /// <summary>Kasa §4.2: "Derinlik de sınırlanmalı (öneri: en fazla 3 seviye)."</summary>
    public const int MaxDepth = 3;

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<CategoryNodeDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<CategoryNodeDto>>> GetTree(CancellationToken ct)
    {
        // TEK sorgu; ağaç bellekte kuruluyor (§10).
        var rows = await db.Categories.AsNoTracking()
            .OrderBy(c => c.SortOrder).ThenBy(c => c.Id)
            .Select(c => new
            {
                c.Id, c.Slug, c.ParentCategoryId, c.IconName, c.CoverMediaAssetId,
                c.SortOrder, c.IsActive, c.ShowOnHome, c.ShowAsGroup, c.GroupSortOrder,
                CoverPath = c.CoverMediaAsset != null ? c.CoverMediaAsset.StoragePath : null,
                DirectProducts = c.Products.Count(p => p.Status != ProductStatus.Archived),
            })
            .ToListAsync(ct);

        var languageCount = await db.Languages.CountAsync(l => l.IsActive, ct);
        var ids = rows.Select(r => r.Id).ToList();

        var source = await translations.GetSourceValuesAsync(CategoryEntity, ids, ct);
        var all = await translations.GetAllValuesAsync(CategoryEntity, ids, ct);

        // Alt ağaç dahil sayım: her düğüm kendi alt ağacındaki ürünleri toplar.
        var totals = new Dictionary<int, int>();

        int Total(int id)
        {
            if (totals.TryGetValue(id, out var cached)) return cached;

            var own = rows.First(r => r.Id == id).DirectProducts;
            var sum = own + rows.Where(r => r.ParentCategoryId == id).Sum(r => Total(r.Id));

            totals[id] = sum;
            return sum;
        }

        CategoryNodeDto ToNode(int id, bool parentHidden)
        {
            var row = rows.First(r => r.Id == id);

            // Kasa §4.3: yayın durumu AŞAĞI doğru işler. Bu projede sorgu
            // tarafında üst zincir kontrol ediliyor (doğru ama pahalı yol);
            // panel de aynı bilgiyi gösteriyor ki operatör "açık görünüyor
            // ama sitede yok" durumuna şaşırmasın.
            var hidden = parentHidden || !row.IsActive;

            return new CategoryNodeDto(
                row.Id, row.Slug,
                source.GetValueOrDefault((row.Id, "Title")),
                row.IconName, row.CoverMediaAssetId,
                row.CoverPath is null ? null : storage.GetPublicUrl(row.CoverPath),
                row.SortOrder, row.IsActive, row.ShowOnHome, row.ShowAsGroup, row.GroupSortOrder,
                row.DirectProducts, Total(row.Id),
                HiddenByParent: parentHidden,
                all.Keys.Count(k => k.EntityId == row.Id && k.FieldName == "Title"),
                languageCount,
                [.. rows.Where(r => r.ParentCategoryId == row.Id)
                        .OrderBy(r => r.SortOrder).ThenBy(r => r.Id)
                        .Select(r => ToNode(r.Id, hidden))]);
        }

        return Ok(rows
            .Where(r => r.ParentCategoryId is null)
            .OrderBy(r => r.SortOrder).ThenBy(r => r.Id)
            .Select(r => ToNode(r.Id, false))
            .ToList());
    }

    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(CategoryDetailDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CategoryDetailDto>> Get(int id, CancellationToken ct)
    {
        var category = await db.Categories.AsNoTracking().FirstOrDefaultAsync(c => c.Id == id, ct);
        if (category is null) return NotFound();

        return Ok(new CategoryDetailDto(
            category.Id, category.Slug, category.ParentCategoryId,
            category.IconName, category.CoverMediaAssetId,
            category.IsActive, category.ShowOnHome, category.ShowAsGroup, category.GroupSortOrder,
            await ReadTextsAsync(id, ct)));
    }

    /// <summary>
    /// Silme engeli — kasa §3, §14. Panel silmeden ÖNCE bunu sorar ve
    /// engelliyse düğmeyi hiç etkinleştirmez.
    /// </summary>
    [HttpGet("{id:int}/delete-block")]
    [ProducesResponseType(typeof(CategoryDeleteBlockDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CategoryDeleteBlockDto>> GetDeleteBlock(int id, CancellationToken ct)
        => Ok(await DeleteBlockAsync(id, ct));

    [HttpPost]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status201Created)]
    public async Task<IActionResult> Create([FromBody] UpsertCategoryRequest request, CancellationToken ct)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var texts = await ValidateTextsAsync(request, ct);
        if (texts is null) return ValidationProblem(ModelState);

        if (!await ValidateParentAsync(request.ParentCategoryId, categoryId: null, ct))
            return ValidationProblem(ModelState);

        if (!await ValidateCoverAsync(request.CoverMediaAssetId, ct)) return ValidationProblem(ModelState);

        var slug = await ResolveSlugAsync(request, texts, categoryId: null, ct);
        if (slug is null) return ValidationProblem(ModelState);

        var max = await db.Categories
            .Where(c => c.ParentCategoryId == request.ParentCategoryId)
            .Select(c => (int?)c.SortOrder).MaxAsync(ct);

        var category = new Category
        {
            Slug = slug,
            ParentCategoryId = request.ParentCategoryId,
            IconName = NullIfBlank(request.IconName),
            CoverMediaAssetId = request.CoverMediaAssetId,
            IsActive = request.IsActive,
            ShowOnHome = request.ShowOnHome,
            ShowAsGroup = request.ShowAsGroup,
            GroupSortOrder = request.GroupSortOrder,
            SortOrder = (max ?? 0) + 1,
        };

        db.Categories.Add(category);
        await db.SaveChangesAsync(ct);

        await WriteTextsAsync(category, texts, ct);
        await db.SaveChangesAsync(ct);

        if (category.CoverMediaAssetId is { } coverId)
            await mediaUsage.RecalculateAsync([coverId], ct);

        cache.Invalidate();
        return Created($"/api/categories/{category.Id}", new { category.Id, category.Slug });
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Update(int id, [FromBody] UpsertCategoryRequest request, CancellationToken ct)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var category = await db.Categories.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (category is null) return NotFound();

        var texts = await ValidateTextsAsync(request, ct);
        if (texts is null) return ValidationProblem(ModelState);

        if (!await ValidateParentAsync(request.ParentCategoryId, id, ct)) return ValidationProblem(ModelState);
        if (!await ValidateCoverAsync(request.CoverMediaAssetId, ct)) return ValidationProblem(ModelState);

        var slug = await ResolveSlugAsync(request, texts, id, ct);
        if (slug is null) return ValidationProblem(ModelState);

        // Eski ve yeni kapak: bağı kopanın "kullanılıyor" bayrağı da tazelenmeli.
        int[] touchedMedia = [.. new[] { category.CoverMediaAssetId, request.CoverMediaAssetId }.OfType<int>().Distinct()];

        category.Slug = slug;
        category.ParentCategoryId = request.ParentCategoryId;
        category.IconName = NullIfBlank(request.IconName);
        category.CoverMediaAssetId = request.CoverMediaAssetId;
        category.IsActive = request.IsActive;
        category.ShowOnHome = request.ShowOnHome;
        category.ShowAsGroup = request.ShowAsGroup;
        category.GroupSortOrder = request.GroupSortOrder;

        await WriteTextsAsync(category, texts, ct);
        await db.SaveChangesAsync(ct);
        await mediaUsage.RecalculateAsync(touchedMedia, ct);

        cache.Invalidate();
        return NoContent();
    }

    /// <summary>Sıra ve seviye — kasa §4.4, §6. Sürükle-bırak yerine düğme (MenusController).</summary>
    [HttpPost("{id:int}/move")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Move(int id, [FromQuery] string direction, CancellationToken ct)
    {
        var category = await db.Categories.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (category is null) return NotFound();

        var siblings = await db.Categories
            .Where(c => c.ParentCategoryId == category.ParentCategoryId)
            .OrderBy(c => c.SortOrder).ThenBy(c => c.Id)
            .ToListAsync(ct);

        var index = siblings.FindIndex(c => c.Id == id);

        switch (direction)
        {
            case "up":
            case "down":
            {
                var target = direction == "up" ? index - 1 : index + 1;
                if (target < 0 || target >= siblings.Count) return NoContent();

                (siblings[index].SortOrder, siblings[target].SortOrder) =
                    (siblings[target].SortOrder, siblings[index].SortOrder);
                break;
            }

            case "indent":
            {
                // Bir üstteki kardeşin altına girer.
                if (index <= 0) return NoContent();

                var newParent = siblings[index - 1];

                // Derinlik sınırı: yeni üstün derinliği + bu dalın yüksekliği.
                if (await DepthOfAsync(newParent.Id, ct) + 1 + await HeightOfAsync(id, ct) > MaxDepth)
                {
                    ModelState.AddModelError(nameof(direction),
                        $"Kategori ağacı en fazla {MaxDepth} seviye olabilir.");
                    return ValidationProblem(ModelState);
                }

                var maxChild = await db.Categories
                    .Where(c => c.ParentCategoryId == newParent.Id)
                    .Select(c => (int?)c.SortOrder).MaxAsync(ct);

                category.ParentCategoryId = newParent.Id;
                category.SortOrder = (maxChild ?? 0) + 1;
                break;
            }

            case "outdent":
            {
                if (category.ParentCategoryId is null) return NoContent();

                var parent = await db.Categories.FirstAsync(c => c.Id == category.ParentCategoryId, ct);

                var maxSibling = await db.Categories
                    .Where(c => c.ParentCategoryId == parent.ParentCategoryId)
                    .Select(c => (int?)c.SortOrder).MaxAsync(ct);

                category.ParentCategoryId = parent.ParentCategoryId;
                category.SortOrder = (maxSibling ?? 0) + 1;
                break;
            }

            default:
                ModelState.AddModelError(nameof(direction), "Geçersiz yön.");
                return ValidationProblem(ModelState);
        }

        await db.SaveChangesAsync(ct);
        cache.Invalidate();
        return NoContent();
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        var category = await db.Categories.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (category is null) return NotFound();

        /*
         * Kasa §3: alt kategorisi VEYA ürünü olan kategori silinemez.
         *
         * "Alt ağacı taşımayı iste" seçeneği de vardı; ENGELLEME seçildi
         * çünkü taşıma sessizce yanlış yere koyabilir ve operatör ne olduğunu
         * anlamaz. Panel neyin engellediğini sayıyla söylüyor.
         */
        var block = await DeleteBlockAsync(id, ct);

        if (block.ChildCount > 0 || block.ProductCount > 0)
        {
            return Conflict(new
            {
                title = "Kategori silinemez",
                detail = $"{block.ChildCount} alt kategori ve {block.ProductCount} ürün bu kategoriye bağlı.",
                block,
            });
        }

        await translations.RemoveForEntityAsync(CategoryEntity, id, ct);

        // Soft-delete: Category ISoftDeletable.
        category.IsDeleted = true;
        category.DeletedAt = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        if (category.CoverMediaAssetId is { } deletedCover)
            await mediaUsage.RecalculateAsync([deletedCover], ct);

        cache.Invalidate();
        return NoContent();
    }

    // ═══════════════════════════ Yardımcılar ═══════════════════════════

    private async Task<CategoryDeleteBlockDto> DeleteBlockAsync(int id, CancellationToken ct) =>
        new(
            await db.Categories.CountAsync(c => c.ParentCategoryId == id, ct),
            await db.Products.CountAsync(p => p.CategoryId == id, ct));

    /// <summary>Kök = 1. Üst zincir yürünerek hesaplanır; ağaç sığ.</summary>
    private async Task<int> DepthOfAsync(int id, CancellationToken ct)
    {
        var depth = 1;
        var current = await db.Categories.AsNoTracking()
            .Where(c => c.Id == id).Select(c => c.ParentCategoryId).FirstOrDefaultAsync(ct);

        while (current is not null && depth <= MaxDepth + 1)
        {
            depth++;
            current = await db.Categories.AsNoTracking()
                .Where(c => c.Id == current).Select(c => c.ParentCategoryId).FirstOrDefaultAsync(ct);
        }

        return depth;
    }

    /// <summary>Bu düğümün altındaki en derin dal (kendisi dahil 1).</summary>
    private async Task<int> HeightOfAsync(int id, CancellationToken ct)
    {
        var children = await db.Categories.AsNoTracking()
            .Where(c => c.ParentCategoryId == id).Select(c => c.Id).ToListAsync(ct);

        if (children.Count == 0) return 1;

        var deepest = 0;
        foreach (var child in children) deepest = Math.Max(deepest, await HeightOfAsync(child, ct));

        return deepest + 1;
    }

    /// <summary>
    /// Üst kategori doğrulaması — kasa §4.2 (döngü) ve derinlik sınırı.
    /// </summary>
    private async Task<bool> ValidateParentAsync(int? parentId, int? categoryId, CancellationToken ct)
    {
        if (parentId is null) return true;

        if (parentId == categoryId)
        {
            ModelState.AddModelError(nameof(UpsertCategoryRequest.ParentCategoryId),
                "Bir kategori kendi üst kategorisi olamaz.");
            return false;
        }

        if (!await db.Categories.AnyAsync(c => c.Id == parentId, ct))
        {
            ModelState.AddModelError(nameof(UpsertCategoryRequest.ParentCategoryId),
                "Üst kategori bulunamadı.");
            return false;
        }

        if (categoryId is not null)
        {
            /*
             * DÖNGÜ KONTROLÜ (§4.2): seçilen üst, bu kategorinin alt ağacında
             * mı? Öyleyse ağaç bir halkaya dönüşür ve onu çizen kod kilitlenir.
             * Üst zincir yukarı doğru yürünerek kontrol edilir.
             */
            var current = parentId;
            var guard = 0;

            while (current is not null && guard++ <= MaxDepth + 2)
            {
                if (current == categoryId)
                {
                    ModelState.AddModelError(nameof(UpsertCategoryRequest.ParentCategoryId),
                        "Bu kategori seçilen üst kategorinin üstünde; döngü oluşurdu.");
                    return false;
                }

                current = await db.Categories.AsNoTracking()
                    .Where(c => c.Id == current).Select(c => c.ParentCategoryId).FirstOrDefaultAsync(ct);
            }
        }

        var height = categoryId is null ? 1 : await HeightOfAsync(categoryId.Value, ct);

        if (await DepthOfAsync(parentId.Value, ct) + height > MaxDepth)
        {
            ModelState.AddModelError(nameof(UpsertCategoryRequest.ParentCategoryId),
                $"Kategori ağacı en fazla {MaxDepth} seviye olabilir.");
            return false;
        }

        return true;
    }

    private async Task<bool> ValidateCoverAsync(int? mediaAssetId, CancellationToken ct)
    {
        if (mediaAssetId is null) return true;

        var kind = await db.MediaAssets.AsNoTracking()
            .Where(m => m.Id == mediaAssetId).Select(m => (MediaType?)m.MediaType)
            .FirstOrDefaultAsync(ct);

        if (kind == MediaType.Image) return true;

        ModelState.AddModelError(nameof(UpsertCategoryRequest.CoverMediaAssetId),
            kind is null ? "Seçilen medya kaydı bulunamadı." : "Kategori görseli yalnızca görsel olabilir.");
        return false;
    }

    private sealed record ValidatedText(int LanguageId, string? Title, string? MetaDescription);

    private async Task<List<ValidatedText>?> ValidateTextsAsync(UpsertCategoryRequest request, CancellationToken ct)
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
            .Select(t => new ValidatedText(t.LanguageId, NullIfBlank(t.Title), NullIfBlank(t.MetaDescription)))
            .ToList();

        // Adsız kategori menüde boş bir madde olurdu.
        if (result.All(t => t.Title is null))
        {
            ModelState.AddModelError(nameof(request.Texts), "En az bir dilde ad girilmelidir.");
            return null;
        }

        return result;
    }

    private async Task<string?> ResolveSlugAsync(
        UpsertCategoryRequest request, List<ValidatedText> texts, int? categoryId, CancellationToken ct)
    {
        var raw = string.IsNullOrWhiteSpace(request.Slug)
            ? texts.FirstOrDefault(t => t.Title is not null)?.Title
            : request.Slug;

        var slug = SlugHelper.Slugify(raw ?? "");

        if (string.IsNullOrEmpty(slug))
        {
            ModelState.AddModelError(nameof(request.Slug), "Adres üretilemedi; elle bir adres girin.");
            return null;
        }

        if (await db.Categories.AnyAsync(c => c.Slug == slug && (categoryId == null || c.Id != categoryId), ct))
        {
            ModelState.AddModelError(nameof(request.Slug), $"'{slug}' adresi başka bir kategoride kullanılıyor.");
            return null;
        }

        return slug;
    }

    private async Task WriteTextsAsync(Category category, List<ValidatedText> texts, CancellationToken ct)
    {
        foreach (var text in texts)
        {
            await translations.WriteForLanguageAsync(
                $"category.{category.Slug}.title", CategoryEntity, category.Id, "Title",
                text.LanguageId, text.Title, TranslationModule.ProductCatalog,
                "Ürün kategorisinin adı, ör. 'Fileli Sarımsak'.", currentUser.UserId, ct);

            await translations.WriteForLanguageAsync(
                $"category.{category.Slug}.metaDescription", CategoryEntity, category.Id, "MetaDescription",
                text.LanguageId, text.MetaDescription, TranslationModule.ProductCatalog,
                "Kategori sayfasının arama sonucu açıklaması.", currentUser.UserId, ct);
        }
    }

    private async Task<IReadOnlyList<CategoryTextDto>> ReadTextsAsync(int categoryId, CancellationToken ct)
    {
        var languages = await db.Languages.AsNoTracking()
            .Where(l => l.IsActive).OrderBy(l => l.SortOrder)
            .Select(l => new { l.Id, l.Code, l.NativeName })
            .ToListAsync(ct);

        var values = await translations.GetAllValuesAsync(CategoryEntity, [categoryId], ct);

        return languages.Select(l => new CategoryTextDto(
            l.Id, l.Code, l.NativeName,
            values.GetValueOrDefault((categoryId, "Title", l.Id)) ?? "",
            values.GetValueOrDefault((categoryId, "MetaDescription", l.Id))))
            .ToList();
    }

    private static string? NullIfBlank(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
