using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Storage;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;

namespace USGarlicLand.Infrastructure.Storage;

/// <summary>
/// Bir medya kaydının DİSKTEKİ dosyalarını yöneten tek yer.
///
/// ── NEDEN AYRI ────────────────────────────────────────────────────────────
/// Önizleme eklenince bir kaydın iki dosyası oldu. Silme yolu birden çok
/// controller'da (medya, ekip, belgeler) yazılıydı; her birinin önizlemeyi
/// ayrıca hatırlaması, er ya da geç birinin unutması ve depoda sahipsiz
/// dosya bırakması demekti. Silme ve önizleme üretimi buradan geçer.
/// </summary>
public class MediaAssetFiles(
    AppDbContext db,
    IStorageService storage,
    IImageVariantService variants,
    IMediaUsageTracker usage)
{
    /// <summary>Kaydı siler (soft) ve orijinal + önizleme dosyasını depodan kaldırır.</summary>
    public async Task DeleteAsync(MediaAsset asset, CancellationToken ct)
    {
        var paths = new[] { asset.StoragePath, asset.ThumbnailStoragePath };

        db.MediaAssets.Remove(asset);
        await db.SaveChangesAsync(ct);

        // Dosyalar kayıt KALKTIKTAN sonra silinir: ters sırada, kayıt
        // kaydedilemezse dosyasız bir kayıt kalırdı.
        foreach (var path in paths.OfType<string>())
            await storage.DeleteAsync(path, ct);
    }

    /// <summary>
    /// Başka hiçbir bağı kalmadıysa kaydı ve dosyalarını siler. Bağ sayımı
    /// ÇAĞIRAN kendi bağını kopardıktan SONRA yapılmalı; önce yapılırsa kendi
    /// bağı sayılır ve dosya hiçbir zaman silinemez.
    /// </summary>
    /// <returns>Dosya gerçekten silindiyse true.</returns>
    public async Task<bool> DeleteIfUnusedAsync(int mediaAssetId, CancellationToken ct)
    {
        if (await usage.CountUsagesAsync(mediaAssetId, ct) > 0) return false;

        var asset = await db.MediaAssets.FirstOrDefaultAsync(m => m.Id == mediaAssetId, ct);
        if (asset is null) return false;

        await DeleteAsync(asset, ct);
        return true;
    }

    /// <summary>
    /// Görselin önizlemesi yoksa üretir. Önizleme alanı eklenmeden ÖNCE
    /// yüklenmiş görseller için: belgeye bağlandıkları anda tamamlanırlar.
    /// Değişikliği kaydetmez; çağıranın SaveChanges'ine bırakır.
    /// </summary>
    public async Task EnsureThumbnailAsync(MediaAsset asset, CancellationToken ct)
    {
        if (asset.MediaType != MediaType.Image || asset.ThumbnailStoragePath is not null) return;

        var thumbnail = await variants.CreateThumbnailAsync(asset.StoragePath, ct);
        if (thumbnail is null) return;

        asset.ThumbnailStoragePath = thumbnail.StoragePath;
        asset.ThumbnailWidth = thumbnail.Width;
        asset.ThumbnailHeight = thumbnail.Height;
    }
}
