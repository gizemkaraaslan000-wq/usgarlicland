namespace USGarlicLand.Application.Common;

/// <summary>
/// Sayfalanmış liste yanıtı. Admin panelindeki tüm veri tabloları bunu tüketir
/// (Teklif Talepleri listesi, Ürün Kataloğu, Medya Kitaplığı).
/// </summary>
public class PagedResult<T>
{
    public IReadOnlyList<T> Items { get; init; } = [];
    public int Page { get; init; }
    public int PageSize { get; init; }
    public int TotalCount { get; init; }

    public int TotalPages => PageSize <= 0 ? 0 : (int)Math.Ceiling(TotalCount / (double)PageSize);
    public bool HasPrevious => Page > 1;
    public bool HasNext => Page < TotalPages;

    public static PagedResult<T> Create(IReadOnlyList<T> items, int page, int pageSize, int totalCount) =>
        new() { Items = items, Page = page, PageSize = pageSize, TotalCount = totalCount };
}

/// <summary>Liste uçlarının ortak sayfalama parametreleri.</summary>
public class PaginationQuery
{
    private const int MaxPageSize = 200;

    private int _page = 1;
    private int _pageSize = 25;

    public int Page
    {
        get => _page;
        set => _page = value < 1 ? 1 : value;
    }

    /// <summary>Varsayılan 25 — panel tablosunun bir sayfası. Üst sınır 200.</summary>
    public int PageSize
    {
        get => _pageSize;
        set => _pageSize = value switch
        {
            < 1 => 25,
            > MaxPageSize => MaxPageSize,
            _ => value,
        };
    }
}
