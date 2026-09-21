namespace USGarlicLand.Application.Storage;

/// <summary>
/// Görselin küçük (önizleme) boyutunu üretir.
///
/// ── NEDEN ─────────────────────────────────────────────────────────────────
/// Kasa Belgeler §4.3/§15 "Düzelt": şerit küçük, ışık kutusu okunabilir büyük
/// boyut ister; tek dosyayı iki yerde kullanmak ya şeridi ağırlaştırır ya da
/// büyütmeyi okunamaz yapar. Büyük boyut ORİJİNAL dosyanın kendisidir —
/// yeniden sıkıştırılmaz, çünkü aşırı sıkıştırılmış belge okunmaz (§9).
///
/// ── EN İYİ ÇABA ──────────────────────────────────────────────────────────
/// Üretim başarısız olursa null döner, yükleme düşmez: orijinal her durumda
/// kullanılabilir. Çağıran taraf küçük resim yoksa orijinale düşer.
/// </summary>
public interface IImageVariantService
{
    /// <summary>
    /// Önizlemenin uzun kenarı. A4 dikey bir belgede kısa kenar ~340 px olur —
    /// şeritte tanınır, ağır değildir.
    /// </summary>
    const int ThumbnailMaxEdge = 480;

    /// <summary>
    /// <paramref name="storagePath"/> içindeki görselden önizleme üretir ve
    /// public depoya yazar. Görsel zaten önizleme boyutundaysa null döner —
    /// aynı dosyanın küçültülmüş kopyası kazanç değil, fazladan bir dosyadır.
    /// </summary>
    Task<ImageVariant?> CreateThumbnailAsync(string storagePath, CancellationToken ct = default);
}

public record ImageVariant(string StoragePath, int Width, int Height);
