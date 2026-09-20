using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Api.Infrastructure;
using USGarlicLand.Application.Content;
using USGarlicLand.Application.Storage;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Localization;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Kategori ağacının public yüzeyi — kasa: Urun-Kategorileri §8.
///
/// ── TEK ÇAĞRI, İÇ İÇE ────────────────────────────────────────────────────
/// Kasa §8: "Ağaç TEK ÇAĞRIDA iç içe döner; istemci seviye seviye istek
/// atmamalı." §10: "Her seviye için ayrı sorgu atma" — burada tüm kategoriler
/// tek sorguda çekilip bellekte ağaca dönüştürülüyor.
///
/// ── YAYIN DURUMU AŞAĞI İŞLER (§4.3) ──────────────────────────────────────
/// Kasa iki yaklaşım sunuyor ve "hangisi seçilirse BELGELENMELİ" diyor.
/// SEÇİLEN: sorguda üst zincir kontrolü. Pasif bir kategorinin alt ağacı
/// hiç dönmez. Gerekçe: alt ağacı yazma anında işaretlemek hızlı ama
/// tutarlılık riski taşıyor — yarıda kalan bir yazma, kapalı kategorinin
/// altındaki ürünü erişilebilir bırakırdı.
///
/// ── ÜRÜN SAYISI ALT AĞAÇ DAHİL (§4.6, §7) ────────────────────────────────
/// Kasa §7 kararı bize bırakıyor: "kullanıcı beklentisi genelde TÜM ALT
/// AĞAÇ." Öyle seçildi ve sayı da öyle hesaplanıyor; ikisi tutarlı olmalı,
/// yoksa "12 ürün" yazan kategori tıklanınca 3 ürün gösterirdi.
/// </summary>
[ApiController]
[Route("api/public/categories")]
[AllowAnonymous]
public class PublicCategoriesController(
    AppDbContext db,
    IStorageService storage,
    EntityTranslationService translations,
    CategoryCache cache) : ControllerBase
{
    private const string CategoryEntity = "Category";

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<PublicCategoryDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PublicCategoryDto>>> Get(
        [FromQuery] string lang = "tr",
        CancellationToken ct = default)
    {
        var code = lang.Trim().ToLowerInvariant();

        var result = await cache.GetOrCreateAsync(code, async () =>
        {
            var languages = await db.Languages.AsNoTracking()
                .Where(l => l.IsActive)
                .Select(l => new { l.Id, l.Code, l.IsDefault })
                .ToListAsync(ct);

            var fallback = languages.FirstOrDefault(l => l.IsDefault);
            var requested = languages.FirstOrDefault(l => l.Code == code) ?? fallback;

            var rows = await db.Categories.AsNoTracking()
                .Where(c => c.IsActive)
                .OrderBy(c => c.SortOrder).ThenBy(c => c.Id)
                .Select(c => new
                {
                    c.Id, c.Slug, c.ParentCategoryId, c.IconName,
                    c.ShowOnHome, c.ShowAsGroup,
                    CoverPath = c.CoverMediaAsset != null ? c.CoverMediaAsset.StoragePath : null,
                    Products = c.Products.Count(p => p.Status == ProductStatus.Published),
                })
                .ToListAsync(ct);

            var text = await translations.ResolvePublishedAsync(
                CategoryEntity, requested?.Id ?? 0, fallback?.Id ?? 0, ct);

            var totals = new Dictionary<int, int>();

            int Total(int id)
            {
                if (totals.TryGetValue(id, out var cached)) return cached;

                var sum = rows.First(r => r.Id == id).Products
                        + rows.Where(r => r.ParentCategoryId == id).Sum(r => Total(r.Id));

                totals[id] = sum;
                return sum;
            }

            List<PublicCategoryDto> Build(int? parentId) =>
                [.. rows
                    .Where(r => r.ParentCategoryId == parentId)
                    .Select(r =>
                    {
                        var title = text.GetValueOrDefault((r.Id, "Title"));

                        // Adı çözülemeyen kategori DÖNMEZ: menüde adsız bir
                        // madde ziyaretçiye boş bir düğme gösterirdi.
                        if (title is null) return null;

                        return new PublicCategoryDto(
                            r.Slug, title, r.IconName,
                            r.CoverPath is null ? null : storage.GetPublicUrl(r.CoverPath),
                            Total(r.Id), r.ShowOnHome, r.ShowAsGroup,
                            Build(r.Id));
                    })
                    .Where(x => x is not null)
                    .Select(x => x!)];

            /*
             * KÖK = üstü olmayan. Üstü PASİF olan kategori kök sayılmaz ve
             * hiç işlenmez: `Build` yalnızca gerçek köklerden aşağı iniyor.
             * Bu, kasa §4.3'ün "yayın durumu aşağı işler" kuralının ta kendisi
             * — kapalı bir dalın altındaki aktif kategori de sitede görünmez.
             */
            return rows
                .Where(r => r.ParentCategoryId is null)
                .Select(r =>
                {
                    var title = text.GetValueOrDefault((r.Id, "Title"));
                    return title is null
                        ? null
                        : new PublicCategoryDto(
                            r.Slug, title, r.IconName,
                            r.CoverPath is null ? null : storage.GetPublicUrl(r.CoverPath),
                            Total(r.Id), r.ShowOnHome, r.ShowAsGroup,
                            Build(r.Id));
                })
                .Where(x => x is not null)
                .Select(x => x!)
                .ToList();
        });

        return Ok(result);
    }
}
