using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Api.Infrastructure;
using USGarlicLand.Application.Content;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;
using USGarlicLand.Infrastructure.Localization;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Header ve Footer menüleri — kasa: Header-Menu, Footer-Menu.
///
/// ── ADRES SAKLANMAZ, ÜRETİLİR ────────────────────────────────────────────
/// Kasa Header-Menu §4.2, bu modülün en kritik maddesi. Öğe hedef TİPİ +
/// KİMLİĞİ taşır. Sonuçları: sayfanın slug'ı değişince menü kendiliğinden
/// güncel kalır, yazım hatası sessiz 404 üretemez, hedef silinmek istendiğinde
/// "menüden bağlantı var" uyarısı verilebilir (PagesController).
///
/// ── DERİNLİK 2, DÖNGÜ YAPISAL OLARAK İMKÂNSIZ ────────────────────────────
/// Kasa §4.3 derinliği 2-3 ile sınırlıyor, §3 döngüyü engellemeyi istiyor.
/// Üst öğe ÜST SEVİYE olmak zorunda; bir öğe kendi altına taşınamaz çünkü
/// alt öğenin alt öğesi olamaz. Ayrı bir döngü kontrolüne gerek kalmıyor.
///
/// ── İKİ MENÜ, TEK CONTROLLER ─────────────────────────────────────────────
/// Kasa ikisini ayrı modül yazıyor; alanlar aynı, kurallar aynı, Footer-Menu
/// §10 tek sorgu öneriyor. `location` ayırıyor. Tek fark sunumda: footer'da
/// üst seviye öğe bir SÜTUNDUR.
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize(Policy = AuthorizationPolicies.AdminPanel)]
public class MenusController(
    AppDbContext db,
    EntityTranslationService translations,
    ICurrentUserProvider currentUser,
    MenuCache cache) : ControllerBase
{
    private const string MenuEntity = "MenuItem";

    /// <summary>Kasa §4.5: bu sayıdan az alt öğesi olan mega menü normal açılıra düşer.</summary>
    public const int MegaMenuMinimumChildren = 4;

    [HttpGet("{location}")]
    [ProducesResponseType(typeof(MenuTreeDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<MenuTreeDto>> Get(MenuLocation location, CancellationToken ct)
    {
        var items = await LoadAsync(location, ct);

        var languages = await db.Languages.AsNoTracking()
            .Where(l => l.IsActive).OrderBy(l => l.SortOrder)
            .Select(l => new { l.Id, l.Code, l.NativeName })
            .ToListAsync(ct);

        var values = await translations.GetAllValuesAsync(
            MenuEntity, items.Select(i => i.Id).ToList(), ct);

        var pageNames = await db.Pages.AsNoTracking()
            .ToDictionaryAsync(p => p.Id, p => new { p.Slug, p.InternalName, p.Status }, ct);

        MenuItemNodeDto ToNode(MenuItem item) => new(
            item.Id, item.TargetType, item.PageId, item.RouteKey, item.ExternalUrl,
            item.OpenInNewTab, item.IsMegaMenu, item.SortOrder, item.IsPublished,
            ResolveUrl(item, pageNames.GetValueOrDefault(item.PageId ?? 0)?.Slug),
            DescribeTarget(item, pageNames.GetValueOrDefault(item.PageId ?? 0)?.InternalName),
            // AKTİF DİLLERİN TAMAMI döner, metni olmayanlar boş: panel hangi
            // dilin eksik olduğunu ancak böyle gösterebilir.
            [.. languages.Select(l => new MenuItemTextDto(
                l.Id, l.Code, l.NativeName,
                values.GetValueOrDefault((item.Id, "Title", l.Id)) ?? ""))],
            [.. items.Where(c => c.ParentId == item.Id)
                     .OrderBy(c => c.SortOrder).ThenBy(c => c.Id)
                     .Select(ToNode)]);

        var roots = items
            .Where(i => i.ParentId is null)
            .OrderBy(i => i.SortOrder).ThenBy(i => i.Id)
            .Select(ToNode)
            .ToList();

        return Ok(new MenuTreeDto(location, roots));
    }

    /// <summary>Hedef kataloğu — kasa §12: "hedef listeden seçiliyor, URL elle yazılmıyor".</summary>
    [HttpGet("targets")]
    [ProducesResponseType(typeof(MenuTargetCatalogDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<MenuTargetCatalogDto>> GetTargets(CancellationToken ct)
    {
        var pages = await db.Pages.AsNoTracking()
            .OrderBy(p => p.SortOrder).ThenBy(p => p.Id)
            .Select(p => new MenuPageOptionDto(
                p.Id, p.Slug, p.InternalName, p.Status == PageStatus.Published))
            .ToListAsync(ct);

        return Ok(new MenuTargetCatalogDto(
            [.. MenuRoutes.All.Select(r => new MenuRouteOptionDto(r.Key, r.Path, r.Label))],
            pages));
    }

    [HttpPost]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Create([FromBody] UpsertMenuItemRequest request, CancellationToken ct)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);
        if (!await ValidateAsync(request, itemId: null, ct)) return ValidationProblem(ModelState);

        // Aynı seviyenin sonuna eklenir. DefaultIfEmpty(0).MaxAsync() SQL'e
        // çevrilemiyor (bu projede daha önce 500'e yol açtı); nullable Max
        // boş kümede null döner.
        var max = await db.MenuItems
            .Where(x => x.Location == request.Location && x.ParentId == request.ParentId)
            .Select(x => (int?)x.SortOrder)
            .MaxAsync(ct);

        var item = new MenuItem
        {
            Location = request.Location,
            ParentId = request.ParentId,
            TargetType = request.TargetType,
            PageId = request.TargetType == MenuTargetType.Page ? request.PageId : null,
            RouteKey = request.TargetType == MenuTargetType.Route ? request.RouteKey!.Trim() : null,
            ExternalUrl = request.TargetType == MenuTargetType.External ? request.ExternalUrl!.Trim() : null,
            OpenInNewTab = request.OpenInNewTab,
            IsMegaMenu = request.IsMegaMenu,
            IsPublished = request.IsPublished,
            SortOrder = (max ?? 0) + 1,
        };

        db.MenuItems.Add(item);
        await db.SaveChangesAsync(ct);

        await WriteTitlesAsync(item.Id, request.Texts, ct);
        await db.SaveChangesAsync(ct);

        cache.Invalidate();
        return Created($"/api/menus/{item.Id}", new { item.Id });
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Update(int id, [FromBody] UpsertMenuItemRequest request, CancellationToken ct)
    {
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var item = await db.MenuItems.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (item is null) return NotFound();

        if (!await ValidateAsync(request, id, ct)) return ValidationProblem(ModelState);

        item.TargetType = request.TargetType;
        item.PageId = request.TargetType == MenuTargetType.Page ? request.PageId : null;
        item.RouteKey = request.TargetType == MenuTargetType.Route ? request.RouteKey!.Trim() : null;
        item.ExternalUrl = request.TargetType == MenuTargetType.External ? request.ExternalUrl!.Trim() : null;
        item.OpenInNewTab = request.OpenInNewTab;
        item.IsMegaMenu = request.IsMegaMenu;
        item.IsPublished = request.IsPublished;

        await WriteTitlesAsync(id, request.Texts, ct);
        await db.SaveChangesAsync(ct);

        cache.Invalidate();
        return NoContent();
    }

    /// <summary>
    /// Sıra ve seviye — kasa §6 "sürükle-bırak ile hem sıralamak hem seviye
    /// değiştirmek".
    ///
    /// ── SÜRÜKLE-BIRAK YERİNE DÜĞME, BİLİNÇLİ ─────────────────────────────
    /// Kasa §6 sürükle-bırak istiyor; panelde hiçbir yerde yok ve mevcut
    /// kalıp (Vitrin İçeriği) yukarı/aşağı düğmeleri. Düğmeler klavyeyle
    /// çalışır ve ekran okuyucuya anlaşılır; sürükle-bırak ikisini de ayrıca
    /// çözmek zorunda. Eksik §12 raporunda; ağaç GÖRÜNÜMÜ var, hiyerarşi
    /// gizlenmiyor.
    /// </summary>
    [HttpPost("{id:int}/move")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Move(int id, [FromBody] MoveMenuItemRequest request, CancellationToken ct)
    {
        var item = await db.MenuItems.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (item is null) return NotFound();

        var siblings = await db.MenuItems
            .Where(x => x.Location == item.Location && x.ParentId == item.ParentId)
            .OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
            .ToListAsync(ct);

        switch (request.Direction)
        {
            case "up":
            case "down":
            {
                var index = siblings.FindIndex(x => x.Id == id);
                var target = request.Direction == "up" ? index - 1 : index + 1;
                if (target < 0 || target >= siblings.Count) return NoContent();

                (siblings[index].SortOrder, siblings[target].SortOrder) =
                    (siblings[target].SortOrder, siblings[index].SortOrder);
                break;
            }

            case "indent":
            {
                // Bir üstteki KARDEŞİN altına girer. Üst seviyede değilse
                // reddedilir: derinlik 2 (kasa §4.3).
                if (item.ParentId is not null)
                {
                    ModelState.AddModelError(nameof(request.Direction),
                        "Menü en fazla iki seviye olabilir; bu öğe zaten alt seviyede.");
                    return ValidationProblem(ModelState);
                }

                var index = siblings.FindIndex(x => x.Id == id);
                if (index <= 0) return NoContent();

                // Alt öğesi olan bir öğe içeri alınamaz: torun seviyesi doğardı.
                if (await db.MenuItems.AnyAsync(x => x.ParentId == id, ct))
                {
                    ModelState.AddModelError(nameof(request.Direction),
                        "Alt öğesi olan bir öğe içeri alınamaz; menü en fazla iki seviye.");
                    return ValidationProblem(ModelState);
                }

                var newParent = siblings[index - 1];
                var maxChild = await db.MenuItems
                    .Where(x => x.ParentId == newParent.Id)
                    .Select(x => (int?)x.SortOrder).MaxAsync(ct);

                item.ParentId = newParent.Id;
                item.SortOrder = (maxChild ?? 0) + 1;
                break;
            }

            case "outdent":
            {
                if (item.ParentId is null) return NoContent();

                var parent = await db.MenuItems.FirstAsync(x => x.Id == item.ParentId, ct);

                var maxRoot = await db.MenuItems
                    .Where(x => x.Location == item.Location && x.ParentId == null)
                    .Select(x => (int?)x.SortOrder).MaxAsync(ct);

                item.ParentId = null;
                // Üstünün hemen ardına değil, sona: araya sıkıştırmak tüm
                // kardeşlerin sırasını yeniden yazmayı gerektirirdi.
                item.SortOrder = (maxRoot ?? parent.SortOrder) + 1;
                break;
            }

            default:
                ModelState.AddModelError(nameof(request.Direction), "Geçersiz yön.");
                return ValidationProblem(ModelState);
        }

        await db.SaveChangesAsync(ct);
        cache.Invalidate();
        return NoContent();
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.CatalogWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        var item = await db.MenuItems.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (item is null) return NotFound();

        /*
         * Alt ağaç KODDAN silinir, veritabanı cascade'iyle değil: SQL Server
         * kendine başvuran bir anahtarda cascade'i reddediyor (hata 1785).
         * Derinlik 2 olduğu için tek seviye yeterli.
         *
         * Çeviri anahtarları da temizlenir — yetim anahtar, Çeviriler
         * ekranında hiçbir yerde görünmeyen bir metnin onay beklemesi demek.
         */
        var children = await db.MenuItems.Where(x => x.ParentId == id).ToListAsync(ct);

        foreach (var child in children)
            await translations.RemoveForEntityAsync(MenuEntity, child.Id, ct);

        await translations.RemoveForEntityAsync(MenuEntity, id, ct);

        db.MenuItems.RemoveRange(children);
        db.MenuItems.Remove(item);
        await db.SaveChangesAsync(ct);

        cache.Invalidate();
        return NoContent();
    }

    // ═══════════════════════════ Yardımcılar ═══════════════════════════

    private Task<List<MenuItem>> LoadAsync(MenuLocation location, CancellationToken ct) =>
        db.MenuItems.AsNoTracking()
            .Where(x => x.Location == location)
            .OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
            .ToListAsync(ct);

    /// <summary>Hedefi doğrular; sorun varsa ModelState'e yazıp `false` döner.</summary>
    private async Task<bool> ValidateAsync(UpsertMenuItemRequest request, int? itemId, CancellationToken ct)
    {
        switch (request.TargetType)
        {
            case MenuTargetType.Page:
                if (request.PageId is null || !await db.Pages.AnyAsync(p => p.Id == request.PageId, ct))
                {
                    ModelState.AddModelError(nameof(request.PageId), "Seçilen sayfa bulunamadı.");
                    return false;
                }
                break;

            case MenuTargetType.Route:
                // Kapalı küme: yazım hatası sessiz 404 üretemez (kasa §4.2).
                if (!MenuRoutes.IsKnown(request.RouteKey))
                {
                    ModelState.AddModelError(nameof(request.RouteKey), "Tanınmayan sayfa anahtarı.");
                    return false;
                }
                break;

            case MenuTargetType.External:
                if (!Uri.TryCreate(request.ExternalUrl, UriKind.Absolute, out var uri)
                    || (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
                {
                    ModelState.AddModelError(nameof(request.ExternalUrl),
                        "Dış bağlantı http:// veya https:// ile başlamalıdır.");
                    return false;
                }
                break;
        }

        // Kasa §4.3: derinlik 2. Üst öğe kendisi üst seviye olmalı.
        if (request.ParentId is { } parentId)
        {
            var parent = await db.MenuItems.AsNoTracking()
                .FirstOrDefaultAsync(x => x.Id == parentId, ct);

            if (parent is null || parent.Location != request.Location)
            {
                ModelState.AddModelError(nameof(request.ParentId), "Üst öğe bulunamadı.");
                return false;
            }

            if (parent.ParentId is not null)
            {
                ModelState.AddModelError(nameof(request.ParentId),
                    "Menü en fazla iki seviye olabilir.");
                return false;
            }

            if (parentId == itemId)
            {
                ModelState.AddModelError(nameof(request.ParentId), "Bir öğe kendi altına taşınamaz.");
                return false;
            }
        }

        var activeLanguages = await db.Languages.Where(l => l.IsActive).Select(l => l.Id).ToListAsync(ct);
        var unknown = request.Texts.Select(t => t.LanguageId).Except(activeLanguages).ToArray();

        if (unknown.Length > 0)
        {
            ModelState.AddModelError(nameof(request.Texts), $"Tanınmayan dil: {string.Join(", ", unknown)}");
            return false;
        }

        // Başlıksız menü öğesi ziyaretçiye boş bir bağlantı gösterir.
        if (!request.Texts.Any(t => !string.IsNullOrWhiteSpace(t.Title)))
        {
            ModelState.AddModelError(nameof(request.Texts), "En az bir dilde başlık girilmelidir.");
            return false;
        }

        return true;
    }

    private async Task WriteTitlesAsync(int itemId, UpsertMenuItemText[] texts, CancellationToken ct)
    {
        foreach (var text in texts)
        {
            await translations.WriteForLanguageAsync(
                $"menu.item.{itemId}.title", MenuEntity, itemId, "Title",
                text.LanguageId, text.Title, TranslationModule.Common,
                "Menü öğesinin görünen adı. Kısa tutulur; menüde tek satıra sığmalı.",
                currentUser.UserId, ct);
        }
    }

    /// <summary>
    /// Adresi üretir. Hedef çözülemiyorsa `null` — panel kırık bağlantıyı
    /// böyle gösterebilir, ziyaretçiye ise hiç basılmaz.
    /// </summary>
    internal static string? ResolveUrl(MenuItem item, string? pageSlug) => item.TargetType switch
    {
        MenuTargetType.Page => pageSlug is null ? null : $"/{pageSlug}",
        MenuTargetType.Route => MenuRoutes.PathFor(item.RouteKey),
        MenuTargetType.External => item.ExternalUrl,
        _ => null,
    };

    private static string DescribeTarget(MenuItem item, string? pageName) => item.TargetType switch
    {
        MenuTargetType.Page => pageName ?? "Sayfa bulunamadı",
        MenuTargetType.Route => MenuRoutes.All.FirstOrDefault(r => r.Key == item.RouteKey).Label ?? "Bilinmeyen sayfa",
        MenuTargetType.External => item.ExternalUrl ?? "Adres girilmemiş",
        _ => "Başlık (bağlantı yok)",
    };
}
