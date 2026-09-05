using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Localization;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;

namespace USGarlicLand.Infrastructure.Localization;

/// <summary>
/// Çeviri paketinin TEK üretim yeri.
///
/// İki uç aynı paketi sunar:
///   • GET /api/translations/bundle/{lang}   — panel. Yetkili; önizleme için
///     onaylanmamış çevirileri de isteyebilir.
///   • GET /api/public/translations/{lang}   — public site. Anonim; YALNIZCA
///     onaylanmış çeviriler.
///
/// Mantık burada toplandı çünkü iki kopya zamanla ayrışır: panel kopyasına
/// eklenen bir durum public kopyaya da sızabilir ya da yedek dile düşme kuralı
/// bir tarafta değişip diğerinde kalabilir. Sızıntı kuralı böylece tek bir
/// bayrağa iner: includeUnapproved = false ⇒ yalnızca Approved.
///
/// Sürüm damgası ve ETag da burada üretilir; iki uç aynı içerik için aynı
/// damgayı verir (ETag'in "pub"/"all" ayracı iki görünümü birbirine karıştırmaz).
/// </summary>
public sealed class TranslationBundleBuilder(AppDbContext db)
{
    /// <summary>Public paketin görebildiği tek durum.</summary>
    private static readonly TranslationStatus[] PublishedStatuses = [TranslationStatus.Approved];

    /// <summary>
    /// Panel önizlemesinin görebildiği durumlar. Missing bilerek yok: değeri
    /// olmayan bir satır pakete giremez, aksi halde site boş metin gösterir.
    /// </summary>
    private static readonly TranslationStatus[] PreviewStatuses =
    [
        TranslationStatus.Approved,
        TranslationStatus.NeedsReview,
        TranslationStatus.Draft,
        TranslationStatus.Outdated,
    ];

    /// <param name="includeUnapproved">
    /// Panel önizlemesi. true ⇒ taslak/incelemedeki/güncelliğini yitirmiş çeviriler
    /// de pakete girer. Public uç bunu ASLA true geçmez.
    /// </param>
    /// <param name="activeLanguagesOnly">
    /// Public uç true geçer: pasife alınmış bir dil sitede seçilebilir değildir ve
    /// istenirse 404 döner. Aksi halde /api/public/products?lang=de varsayılana
    /// düşerken arayüz Almanca kalır ve sayfa iki dilli görünür.
    /// Panel false geçer — çevirmen pasif dilde de çalışabilmelidir.
    /// </param>
    public async Task<TranslationBundleResult> BuildAsync(
        string languageCode,
        bool includeUnapproved,
        bool activeLanguagesOnly,
        CancellationToken ct = default)
    {
        var normalized = (languageCode ?? string.Empty).Trim().ToLowerInvariant();

        var language = await db.Languages.AsNoTracking()
            .FirstOrDefaultAsync(l => l.Code == normalized && (!activeLanguagesOnly || l.IsActive), ct);

        if (language is null) return TranslationBundleResult.LanguageNotFound();

        var fallback = await db.Languages.AsNoTracking().FirstOrDefaultAsync(l => l.IsDefault, ct);
        if (fallback is null) return TranslationBundleResult.NoDefaultLanguage();

        var statuses = includeUnapproved ? PreviewStatuses : PublishedStatuses;

        var rows = await db.TranslationValues.AsNoTracking()
            .Where(v => (v.LanguageId == language.Id || v.LanguageId == fallback.Id)
                        && v.Value != null
                        && statuses.Contains(v.Status))
            .Select(v => new
            {
                v.TranslationKey.KeyName,
                v.LanguageId,
                v.Value,
                Stamp = v.UpdatedAt ?? v.CreatedAt,
            })
            .ToListAsync(ct);

        var values = new Dictionary<string, string>(StringComparer.Ordinal);
        var fallbackKeys = new List<string>();

        foreach (var group in rows.GroupBy(r => r.KeyName))
        {
            var own = group.FirstOrDefault(r => r.LanguageId == language.Id);

            if (own is not null)
            {
                values[group.Key] = own.Value!;
                continue;
            }

            var fromFallback = group.FirstOrDefault(r => r.LanguageId == fallback.Id);
            if (fromFallback is null) continue;

            values[group.Key] = fromFallback.Value!;
            fallbackKeys.Add(group.Key);
        }

        var version = TranslationRules.BuildBundleVersion(
            rows.Count == 0 ? null : rows.Max(r => r.Stamp),
            values.Count);

        var etag = $"\"{language.Code}-{(includeUnapproved ? "all" : "pub")}-{version}\"";

        var bundle = new TranslationBundleDto(
            language.Code,
            language.IsRtl,
            fallback.Code,
            values,
            fallbackKeys.OrderBy(k => k, StringComparer.Ordinal).ToList(),
            DateTime.UtcNow,
            version);

        return TranslationBundleResult.Ok(bundle, etag);
    }
}

/// <summary>
/// Paket üretiminin sonucu. HTTP durum kodunu ÇAĞIRAN seçer: aynı sonuç panelde
/// ValidationProblem, public tarafta 404 olabilir.
/// </summary>
public enum TranslationBundleOutcome
{
    Success,

    /// <summary>Bilinmeyen (ya da public uçta pasif) dil kodu.</summary>
    LanguageNotFound,

    /// <summary>Varsayılan dil tanımsız — yedek dile düşülemez, kurulum hatası.</summary>
    NoDefaultLanguage,
}

public sealed record TranslationBundleResult(
    TranslationBundleOutcome Outcome,
    TranslationBundleDto? Bundle,
    string? ETag)
{
    public static TranslationBundleResult Ok(TranslationBundleDto bundle, string etag) =>
        new(TranslationBundleOutcome.Success, bundle, etag);

    public static TranslationBundleResult LanguageNotFound() =>
        new(TranslationBundleOutcome.LanguageNotFound, null, null);

    public static TranslationBundleResult NoDefaultLanguage() =>
        new(TranslationBundleOutcome.NoDefaultLanguage, null, null);
}
