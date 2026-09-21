using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Application.Content;

public record PageHeaderDto(
    string Key,
    string Label,
    string Path,
    /// <summary>Başlığın çeviri anahtarı — metin panelde Çeviriler'den düzenlenir.</summary>
    string TitleKey,
    /// <summary>Kaynak dildeki başlık (önizleme için); anahtar yoksa null.</summary>
    string? Title,
    PageHeaderBackgroundKind BackgroundKind,
    PageHeaderColor BackgroundColor,
    int? BackgroundMediaAssetId,
    string? BackgroundUrl,
    PageHeaderTextTone TextTone,
    PageHeaderBorder Border,
    bool HasShadow,
    bool IsFullWidth,
    int? PaddingY);

public record UpdatePageHeaderRequest
{
    public PageHeaderBackgroundKind BackgroundKind { get; init; }
    public PageHeaderColor BackgroundColor { get; init; }
    public int? BackgroundMediaAssetId { get; init; }
    public PageHeaderTextTone TextTone { get; init; }
    public PageHeaderBorder Border { get; init; }
    public bool HasShadow { get; init; }
    public bool IsFullWidth { get; init; } = true;
    public int? PaddingY { get; init; }
}

/// <summary>
/// Public şerit ayarı. Renk DEĞERİ değil palet JETONU döner — istemci onu
/// kendi tasarım sistemine çevirir; stile ham metin basılmaz (kasa §4.3).
/// </summary>
public record PublicPageHeaderDto(
    string Key,
    PageHeaderBackgroundKind BackgroundKind,
    PageHeaderColor BackgroundColor,
    string? BackgroundUrl,
    PageHeaderTextTone TextTone,
    PageHeaderBorder Border,
    bool HasShadow,
    bool IsFullWidth,
    int? PaddingY);
