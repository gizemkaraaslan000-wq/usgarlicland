using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Application.Localization;

/// <summary>
/// Çeviri iş kurallarının TEK kaynağı.
///
/// Bu kurallar hem yazma uçlarında hem kapsama hesabında hem de paket üretiminde
/// kullanılır. İki yerde farklı yorumlanırsa panel "tamamlandı" derken site boş
/// metin gösterir — bu yüzden mantık controller'a dağıtılmaz.
/// </summary>
public static class TranslationRules
{
    /// <summary>Kapsama yüzdesine "tamamlanmış" sayılan durumlar.</summary>
    public static bool CountsAsTranslated(TranslationStatus status) =>
        status is TranslationStatus.Approved or TranslationStatus.NeedsReview or TranslationStatus.Draft;

    /// <summary>Yayına hazır sayılan tek durum. Public paket yalnızca bunları güvenle kullanır.</summary>
    public static bool IsPublishable(TranslationStatus status) =>
        status is TranslationStatus.Approved;

    /// <summary>Çevirmenin ele alması gereken durumlar — editörün "Eksik ve taslaklar" filtresi.</summary>
    public static bool NeedsWork(TranslationStatus status) =>
        status is TranslationStatus.Missing or TranslationStatus.Outdated or TranslationStatus.Draft;

    /// <summary>
    /// Bir değer yazıldığında ulaşılacak durum.
    /// Boş metin her zaman Missing'e döner: "kaydedilmiş boş çeviri" diye bir şey yoktur,
    /// aksi halde kapsama yüzdesi gerçekte olmayan ilerlemeyi gösterir.
    /// </summary>
    public static TranslationStatus ResolveStatusOnWrite(string? value, bool approve, bool isMachineTranslated)
    {
        if (string.IsNullOrWhiteSpace(value)) return TranslationStatus.Missing;

        // Makine çevirisi insan onayı olmadan asla Approved olamaz.
        if (isMachineTranslated && !approve) return TranslationStatus.Draft;

        return approve ? TranslationStatus.Approved : TranslationStatus.Draft;
    }

    /// <summary>
    /// Kaynak metin değiştiğinde hedef çevirinin yeni durumu.
    ///
    /// Missing olan Missing kalır (çevrilmemiş bir şey "eskiyemez").
    /// Diğer her durum Outdated olur: onaylanmış bir çeviri bile kaynağı değiştiyse
    /// artık güvenilir değildir ve çevirmenin tekrar bakması gerekir.
    /// </summary>
    public static TranslationStatus ResolveStatusOnSourceChanged(TranslationStatus current) =>
        current == TranslationStatus.Missing ? TranslationStatus.Missing : TranslationStatus.Outdated;

    /// <summary>
    /// Kaynak metin gerçekten değişti mi. Yalnızca boşluk farkı değişiklik sayılmaz —
    /// aksi halde editörde gezinmek bile tüm dilleri "güncel değil" yapardı.
    /// </summary>
    public static bool IsMeaningfulSourceChange(string? oldValue, string? newValue) =>
        !string.Equals(oldValue?.Trim(), newValue?.Trim(), StringComparison.Ordinal);

    /// <summary>Karakter sınırı aşımı — panel sayacı bunu kırmızıya çevirir.</summary>
    public static bool ExceedsMaxLength(string? value, int? maxLength) =>
        maxLength is { } max && (value?.Length ?? 0) > max;

    public static int CompletionPercent(int translated, int total) =>
        total <= 0 ? 0 : (int)Math.Round(translated * 100.0 / total, MidpointRounding.AwayFromZero);

    /// <summary>
    /// Paketin sürüm damgası. İçerik değişmediyse aynı kalır; istemci ETag ile
    /// karşılaştırıp 304 alabilir. En son güncelleme zamanı + kayıt sayısından üretilir.
    /// </summary>
    public static string BuildBundleVersion(DateTime? lastUpdatedAt, int valueCount) =>
        $"{lastUpdatedAt?.Ticks ?? 0:x}-{valueCount:x}";
}
