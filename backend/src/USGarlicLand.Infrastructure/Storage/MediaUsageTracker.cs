using Microsoft.EntityFrameworkCore;
using USGarlicLand.Infrastructure.Data;

namespace USGarlicLand.Infrastructure.Storage;

/// <summary>
/// MediaAsset.IsUsed bayrağının TEK sorumlusu.
///
/// Bu bayrak denormalize bir önbellektir: medya kitaplığındaki "Kullanılmayanlar"
/// filtresi her satır için on bir tabloyu taramak zorunda kalmasın diye var.
/// Önbellek olduğu için bağ kuran/koparan HER uç onu tazelemek zorundadır.
///
/// Neden ayrı servis: bağlar birden çok controller'dan kuruluyor (medya silme,
/// ürün galerisi, ürün belgesi, sayfa hero'su, ekip fotoğrafı...). Her birinin
/// kendi sayımını yazması, er ya da geç birinin bir tabloyu unutması demektir —
/// ve unutulan tablo sessizce kullanımdaki bir dosyanın silinebilmesine yol açar.
///
/// Yeni bir tabloya MediaAssetId eklendiğinde BURAYA da eklenmelidir.
/// </summary>
public interface IMediaUsageTracker
{
    /// <summary>Verilen medyaların gerçek bağlarını sayar ve IsUsed'ı düzeltir.</summary>
    Task RecalculateAsync(IEnumerable<int> mediaAssetIds, CancellationToken ct = default);

    /// <summary>Bir medyanın kaç yerde kullanıldığını döndürür (0 = boşta).</summary>
    Task<int> CountUsagesAsync(int mediaAssetId, CancellationToken ct = default);
}

public class MediaUsageTracker(AppDbContext db) : IMediaUsageTracker
{
    public async Task RecalculateAsync(IEnumerable<int> mediaAssetIds, CancellationToken ct = default)
    {
        var ids = mediaAssetIds.Distinct().Where(id => id > 0).ToArray();
        if (ids.Length == 0) return;

        var usedIds = await CollectUsedIdsAsync(ids, ct);

        var assets = await db.MediaAssets
            .Where(m => ids.Contains(m.Id))
            .ToListAsync(ct);

        var changed = false;

        foreach (var asset in assets)
        {
            var shouldBeUsed = usedIds.Contains(asset.Id);
            if (asset.IsUsed == shouldBeUsed) continue;

            asset.IsUsed = shouldBeUsed;
            changed = true;
        }

        if (changed) await db.SaveChangesAsync(ct);
    }

    public async Task<int> CountUsagesAsync(int mediaAssetId, CancellationToken ct = default)
    {
        int[] id = [mediaAssetId];
        var used = await CollectUsedIdsAsync(id, ct);
        return used.Contains(mediaAssetId) ? 1 : 0;
    }

    /// <summary>
    /// MediaAssetId'ye işaret eden TÜM tablolar. Sırayla EXISTS sorgusu atmak yerine
    /// her tablodan eşleşen id kümesi çekilip birleştirilir — id sayısı onlarla
    /// sınırlı olduğu için bu on bir küçük sorgu, satır başına tarama yapmaktan ucuzdur.
    /// </summary>
    private async Task<HashSet<int>> CollectUsedIdsAsync(int[] ids, CancellationToken ct)
    {
        var used = new HashSet<int>();

        async Task Collect(IQueryable<int?> source)
        {
            var found = await source
                .Where(x => x != null && ids.Contains(x.Value))
                .Select(x => x!.Value)
                .Distinct()
                .ToListAsync(ct);

            used.UnionWith(found);
        }

        // Silinmiş satırların bağ sayılmaması için global query filter'lara güveniyoruz;
        // IgnoreQueryFilters bilinçli olarak KULLANILMIYOR.
        await Collect(db.ProductMedia.Select(x => (int?)x.MediaAssetId));
        await Collect(db.ProductDocuments.Select(x => (int?)x.MediaAssetId));
        await Collect(db.Categories.Select(x => x.CoverMediaAssetId));
        await Collect(db.Pages.Select(x => x.HeroMediaAssetId));
        await Collect(db.PageSections.Select(x => x.MediaAssetId));
        await Collect(db.ProcessSteps.Select(x => x.MediaAssetId));
        await Collect(db.TeamMembers.Select(x => x.PhotoMediaAssetId));
        await Collect(db.Users.Select(x => x.AvatarMediaAssetId));
        await Collect(db.CompanyCertificates.Select(x => x.ScanMediaAssetId));
        await Collect(db.CompanyCertificates.Select(x => x.DocumentMediaAssetId));
        await Collect(db.CompanySettings.Select(x => x.LogoMediaAssetId));
        await Collect(db.GeographicalIndications.Select(x => x.CertificateMediaAssetId));
        await Collect(db.TranslationKeys.Select(x => x.ContextMediaAssetId));

        // Katalog/Galeri ve Videolar bu listeye eklenmeden kurulmuştu (21.09.2026'da
        // fark edildi): kullanımdaki kapaklar "kullanılmıyor" görünüyordu.
        await Collect(db.Catalogs.Select(x => (int?)x.CoverMediaAssetId));
        await Collect(db.Catalogs.Select(x => x.FileMediaAssetId));
        await Collect(db.PhotoAlbums.Select(x => x.CoverMediaAssetId));
        await Collect(db.AlbumPhotos.Select(x => (int?)x.MediaAssetId));
        await Collect(db.Videos.Select(x => x.ThumbnailMediaAssetId));
        await Collect(db.PageHeaderSettings.Select(x => x.BackgroundMediaAssetId));
        await Collect(db.Brands.Select(x => (int?)x.LogoMediaAssetId));
        await Collect(db.Testimonials.Select(x => x.PortraitMediaAssetId));

        // MediaAssetAltText ve MediaAssetTag bilerek YOK: bunlar medyanın kendi alt
        // kayıtlarıdır, başka bir yerde kullanıldığı anlamına gelmez. Sayılsalardı
        // alt metni girilmiş her dosya kalıcı olarak silinemez hale gelirdi.

        return used;
    }
}
