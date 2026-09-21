using System.ComponentModel.DataAnnotations;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Application.Content;

// ═══════════════════════════ Markalar (kasa: Markalar) ═══════════════════════════

public record BrandDto(
    int Id, string Name, int LogoMediaAssetId, string? LogoUrl, string? Url, int SortOrder, bool IsPublished);

public record UpsertBrandRequest
{
    /// <summary>Logonun alt metni de budur; çevrilmez (özel isim).</summary>
    [Required, MaxLength(200)]
    public string Name { get; init; } = null!;

    [Range(1, int.MaxValue, ErrorMessage = "Logo seçilmelidir.")]
    public int LogoMediaAssetId { get; init; }

    [MaxLength(500)]
    public string? Url { get; init; }

    public bool IsPublished { get; init; } = true;
}

/// <summary>Silme sonucu — panel logo dosyasına ne olduğunu söyleyebilsin (Ekip ile aynı gerekçe).</summary>
public record BrandDeleteResultDto(bool LogoDeleted);

/// <summary>Dil parametresi yok: ad çevrilmez. Logo varsa küçük görsel, yoksa asıl dosya.</summary>
public record PublicBrandDto(string Name, string LogoUrl, string? Url);

// ═══════════════════════════ Yorumlar (kasa: Yorumlar) ═══════════════════════════

public record TestimonialTextDto(
    int LanguageId, string LanguageCode, string LanguageName, string Content, string? AuthorTitle);

public record TestimonialListItemDto(
    int Id,
    string AuthorName,
    /// <summary>Kaynak dildeki metin; girilmemişse null.</summary>
    string? Content,
    string? AuthorTitle,
    string? PortraitUrl,
    DateOnly? ReceivedOn,
    string? Source,
    int SortOrder,
    bool IsPublished,
    int FilledLanguageCount,
    int LanguageCount);

public record TestimonialDetailDto(
    int Id,
    string AuthorName,
    int? PortraitMediaAssetId,
    string? PortraitUrl,
    DateOnly? ReceivedOn,
    string? Source,
    int SortOrder,
    bool IsPublished,
    IReadOnlyList<TestimonialTextDto> Texts);

/// <summary>
/// YILDIZ PUANI ALANI YOK — modül kararı (bkz. Testimonial entity notu):
/// puan ya hepsinde ya hiçbirinde; B2B görüşlerinde hiçbirinde.
/// </summary>
public record UpsertTestimonialRequest
{
    [Required, MaxLength(200)]
    public string AuthorName { get; init; } = null!;

    public int? PortraitMediaAssetId { get; init; }

    public DateOnly? ReceivedOn { get; init; }

    /// <summary>Yalnız panel içi not (e-posta, fuar, Google…); public'te dönmez.</summary>
    [MaxLength(100)]
    public string? Source { get; init; }

    public bool IsPublished { get; init; } = true;

    public UpsertTestimonialText[] Texts { get; init; } = [];
}

public record UpsertTestimonialText
{
    public int LanguageId { get; init; }

    /// <summary>Düz metin; HTML değil. Ekranda React kaçışıyla, satır sonları korunarak basılır.</summary>
    [MaxLength(500)]
    public string? Content { get; init; }

    [MaxLength(200)]
    public string? AuthorTitle { get; init; }
}

public record TestimonialDeleteResultDto(bool HadPortrait, bool PortraitDeleted);

/// <summary>Kaynak (Source) ve tarih BİLEREK yok: panel içi bilgi.</summary>
public record PublicTestimonialDto(string AuthorName, string Content, string? AuthorTitle, string? PortraitUrl);

// ═══════════════════════ Tetikleyiciler (kasa: Tetikleyiciler) ═══════════════════════

public record CallToActionTextDto(
    int LanguageId, string LanguageCode, string LanguageName, string Text, string? ButtonText);

public record CallToActionListItemDto(
    int Id,
    CallToActionPosition Position,
    string? Text,
    string? ButtonText,
    string? ButtonUrl,
    bool IsDismissible,
    DateTime? StartsAt,
    DateTime? EndsAt,
    bool IsPublished,
    int FilledLanguageCount,
    int LanguageCount);

public record CallToActionDetailDto(
    int Id,
    CallToActionPosition Position,
    string? ButtonUrl,
    bool IsDismissible,
    DateTime? StartsAt,
    DateTime? EndsAt,
    bool IsPublished,
    IReadOnlyList<CallToActionTextDto> Texts);

/// <summary>RENK ALANI YOK: şerit sabit tasarım jetonlarıyla çizilir (entity notu).</summary>
public record UpsertCallToActionRequest
{
    public CallToActionPosition Position { get; init; }

    [MaxLength(500)]
    public string? ButtonUrl { get; init; }

    public bool IsDismissible { get; init; }

    /// <summary>UTC.</summary>
    public DateTime? StartsAt { get; init; }

    /// <summary>UTC; ikisi de doluysa <see cref="StartsAt"/>'ten sonra olmalı.</summary>
    public DateTime? EndsAt { get; init; }

    public bool IsPublished { get; init; }

    public UpsertCallToActionText[] Texts { get; init; } = [];
}

public record UpsertCallToActionText
{
    public int LanguageId { get; init; }

    [MaxLength(200)]
    public string? Text { get; init; }

    [MaxLength(50)]
    public string? ButtonText { get; init; }
}

/// <summary>
/// <see cref="Version"/> kapatma hafızası içindir: kayıt düzenlenince değişir,
/// böylece bir kez kapatılan şeridin YENİ duyurusu yeniden görünür.
/// </summary>
public record PublicCallToActionDto(
    int Id,
    CallToActionPosition Position,
    string Text,
    string? ButtonText,
    string? ButtonUrl,
    bool IsDismissible,
    string Version);
