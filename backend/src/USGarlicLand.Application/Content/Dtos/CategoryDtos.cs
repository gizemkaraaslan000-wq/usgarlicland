using System.ComponentModel.DataAnnotations;

namespace USGarlicLand.Application.Content;

// ── Panel ────────────────────────────────────────────────────────────────

public record CategoryTextDto(int LanguageId, string LanguageCode, string LanguageName, string Title, string? MetaDescription);

/// <summary>
/// Ağaç düğümü — kasa Urun-Kategorileri §6: "Kategorileri AĞAÇ GÖRÜNÜMÜNDE
/// listelemek (düz liste değil). 22 kategorilik düz bir liste hiyerarşiyi
/// gizler."
/// </summary>
public record CategoryNodeDto(
    int Id,
    string Slug,
    string? Title,
    string? IconName,
    int? CoverMediaAssetId,
    string? CoverUrl,
    int SortOrder,
    bool IsActive,
    bool ShowOnHome,
    bool ShowAsGroup,
    int GroupSortOrder,
    /// <summary>Doğrudan bağlı ürün sayısı — kasa §4.6.</summary>
    int DirectProductCount,
    /// <summary>Alt ağaç dahil ürün sayısı (§7 kararı: alt ağaç DAHİL).</summary>
    int TotalProductCount,
    /// <summary>Üst zincirde yayından kaldırılmış bir kategori var mı (§4.3).</summary>
    bool HiddenByParent,
    int FilledLanguageCount,
    int LanguageCount,
    IReadOnlyList<CategoryNodeDto> Children);

public record CategoryDetailDto(
    int Id,
    string Slug,
    int? ParentCategoryId,
    string? IconName,
    int? CoverMediaAssetId,
    bool IsActive,
    bool ShowOnHome,
    bool ShowAsGroup,
    int GroupSortOrder,
    IReadOnlyList<CategoryTextDto> Texts);

public record UpsertCategoryRequest
{
    /// <summary>Boşsa kaynak dildeki başlıktan türetilir.</summary>
    [MaxLength(80)]
    public string? Slug { get; init; }

    public int? ParentCategoryId { get; init; }

    [MaxLength(60)]
    public string? IconName { get; init; }

    public int? CoverMediaAssetId { get; init; }

    public bool IsActive { get; init; } = true;
    public bool ShowOnHome { get; init; }
    public bool ShowAsGroup { get; init; }
    public int GroupSortOrder { get; init; }

    public UpsertCategoryText[] Texts { get; init; } = [];
}

public record UpsertCategoryText
{
    public int LanguageId { get; init; }

    [MaxLength(200)]
    public string? Title { get; init; }

    [MaxLength(300)]
    public string? MetaDescription { get; init; }
}

/// <summary>Silme engeli — kasa §3: alt kategorisi ya da ürünü olan silinemez.</summary>
public record CategoryDeleteBlockDto(int ChildCount, int ProductCount);

// ── Public ───────────────────────────────────────────────────────────────

/// <summary>
/// Kasa §8: ağaç TEK ÇAĞRIDA iç içe döner; istemci seviye seviye istek atmaz.
/// </summary>
public record PublicCategoryDto(
    string Slug,
    string Title,
    string? IconName,
    string? CoverUrl,
    /// <summary>Alt ağaç DAHİL ürün sayısı — kasa §4.6, §8.</summary>
    int ProductCount,
    bool ShowOnHome,
    bool ShowAsGroup,
    IReadOnlyList<PublicCategoryDto> Children);
