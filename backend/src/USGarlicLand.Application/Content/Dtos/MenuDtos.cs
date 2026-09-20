using System.ComponentModel.DataAnnotations;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Application.Content;

// ── Panel ────────────────────────────────────────────────────────────────

public record MenuItemTextDto(int LanguageId, string LanguageCode, string LanguageName, string Title);

/// <summary>
/// Ağaç düğümü. Kasa Header-Menu §6: "Menüyü AĞAÇ GÖRÜNÜMÜNDE listelemek."
/// Düz liste hiyerarşiyi gizler, bu yüzden uç iç içe döner.
/// </summary>
public record MenuItemNodeDto(
    int Id,
    MenuTargetType TargetType,
    int? PageId,
    string? RouteKey,
    string? ExternalUrl,
    bool OpenInNewTab,
    bool IsMegaMenu,
    int SortOrder,
    bool IsPublished,
    /// <summary>Üretilmiş adres. Hedef çözülemiyorsa null — kırık bağlantı panelde görünür.</summary>
    string? Url,
    /// <summary>Hedefin okunur adı: sayfa adı, rota etiketi ya da dış adres.</summary>
    string TargetLabel,
    IReadOnlyList<MenuItemTextDto> Texts,
    IReadOnlyList<MenuItemNodeDto> Children);

public record MenuTreeDto(MenuLocation Location, IReadOnlyList<MenuItemNodeDto> Items);

/// <summary>Panelin hedef seçiminde kullandığı katalog — kasa §12.</summary>
public record MenuTargetCatalogDto(
    IReadOnlyList<MenuRouteOptionDto> Routes,
    IReadOnlyList<MenuPageOptionDto> Pages);

public record MenuRouteOptionDto(string Key, string Path, string Label);
public record MenuPageOptionDto(int Id, string Slug, string InternalName, bool IsPublished);

public record UpsertMenuItemRequest
{
    public MenuLocation Location { get; init; }
    public int? ParentId { get; init; }

    public MenuTargetType TargetType { get; init; }
    public int? PageId { get; init; }

    [MaxLength(40)]
    public string? RouteKey { get; init; }

    [MaxLength(500)]
    public string? ExternalUrl { get; init; }

    public bool OpenInNewTab { get; init; }
    public bool IsMegaMenu { get; init; }
    public bool IsPublished { get; init; } = true;

    public UpsertMenuItemText[] Texts { get; init; } = [];
}

public record UpsertMenuItemText
{
    public int LanguageId { get; init; }

    [MaxLength(200)]
    public string? Title { get; init; }
}

/// <summary>Sıra/seviye değişikliği — kasa §4.4, §6.</summary>
public record MoveMenuItemRequest
{
    /// <summary>"up" | "down" | "indent" | "outdent"</summary>
    [Required]
    public string Direction { get; init; } = null!;
}

// ── Public ───────────────────────────────────────────────────────────────

/// <summary>
/// Kasa §8: ağaç TEK ÇAĞRIDA iç içe döner, `url` SUNUCUDA üretilir.
/// İstemci hedef tipine göre adres kurmaz.
/// </summary>
public record PublicMenuItemDto(
    string Title,
    /// <summary>Başlık öğesi (footer sütun başlığı) ise null.</summary>
    string? Url,
    bool OpenInNewTab,
    bool IsMegaMenu,
    IReadOnlyList<PublicMenuItemDto> Children);

public record PublicMenusDto(
    IReadOnlyList<PublicMenuItemDto> Header,
    IReadOnlyList<PublicMenuItemDto> Footer);
