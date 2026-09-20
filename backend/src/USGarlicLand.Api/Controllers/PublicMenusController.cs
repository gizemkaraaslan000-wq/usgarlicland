using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Api.Infrastructure;
using USGarlicLand.Application.Content;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Localization;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Menülerin public yüzeyi — kasa Header-Menu §8, Footer-Menu §8.
///
/// ── TEK ÇAĞRI, İÇ İÇE ────────────────────────────────────────────────────
/// Kasa §8: "Ağaç tek çağrıda iç içe döner." Üstelik iki menü BİRLİKTE
/// dönüyor (Footer-Menu §10: "Header ile aynı istekte okunuyorsa iki ayrı
/// sorgu yerine tek sorguyla alınabilir") — sitenin her sayfası ikisini de
/// çiziyor.
///
/// ── URL SUNUCUDA ÜRETİLİR ────────────────────────────────────────────────
/// Kasa §8: "istemci hedef tipine göre adres kurmaz." Hedefi çözülemeyen öğe
/// (silinmiş sayfa, tanınmayan anahtar) HİÇ DÖNMEZ — ziyaretçiye kırık
/// bağlantı göstermektense menüde bir madde eksik olsun.
///
/// ── ÖNBELLEKLİ ───────────────────────────────────────────────────────────
/// Kasa §10, §15 "Düzelt". Panelden yazıldığı an geçersiz kılınıyor.
/// </summary>
[ApiController]
[Route("api/public/menus")]
[AllowAnonymous]
public class PublicMenusController(
    AppDbContext db,
    EntityTranslationService translations,
    MenuCache cache) : ControllerBase
{
    private const string MenuEntity = "MenuItem";

    [HttpGet]
    [ProducesResponseType(typeof(PublicMenusDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<PublicMenusDto>> Get(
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

            var items = await db.MenuItems.AsNoTracking()
                .Where(x => x.IsPublished)
                .OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
                .Select(x => new
                {
                    x.Id, x.Location, x.ParentId, x.TargetType,
                    x.PageId, x.RouteKey, x.ExternalUrl,
                    x.OpenInNewTab, x.IsMegaMenu,
                    // Sayfa YAYINDA değilse adres üretilmez: menüden 404'e
                    // götüren bir bağlantı, menüde eksik bir maddeden kötü.
                    PageSlug = x.Page != null && x.Page.Status == PageStatus.Published
                        ? x.Page.Slug
                        : null,
                })
                .ToListAsync(ct);

            var text = await translations.ResolvePublishedAsync(
                MenuEntity, requested?.Id ?? 0, fallback?.Id ?? 0, ct);

            List<PublicMenuItemDto> Build(MenuLocation location, int? parentId) =>
                [.. items
                    .Where(i => i.Location == location && i.ParentId == parentId)
                    .Select(i =>
                    {
                        var title = text.GetValueOrDefault((i.Id, "Title"));
                        if (title is null) return null;

                        var url = i.TargetType switch
                        {
                            MenuTargetType.Page => i.PageSlug is null ? null : $"/{i.PageSlug}",
                            MenuTargetType.Route => MenuRoutes.PathFor(i.RouteKey),
                            MenuTargetType.External => i.ExternalUrl,
                            _ => null,
                        };

                        // Başlık öğesi dışında adresi çözülemeyen öğe düşer.
                        if (url is null && i.TargetType != MenuTargetType.Heading) return null;

                        var children = parentId is null ? Build(location, i.Id) : [];

                        /*
                         * Kasa §4.5: "Az sayıda öğede mega menü boş görünür;
                         * en az N alt öğe yoksa normal açılır menüye düşmeli."
                         * Karar SUNUCUDA verilir — bayrak bir istek, sonuç bu.
                         */
                        var mega = i.IsMegaMenu
                                && children.Count >= MenusController.MegaMenuMinimumChildren;

                        return new PublicMenuItemDto(title, url, i.OpenInNewTab, mega, children);
                    })
                    .Where(x => x is not null)
                    .Select(x => x!)];

            return new PublicMenusDto(
                Build(MenuLocation.Header, null),
                Build(MenuLocation.Footer, null));
        });

        return Ok(result);
    }
}
