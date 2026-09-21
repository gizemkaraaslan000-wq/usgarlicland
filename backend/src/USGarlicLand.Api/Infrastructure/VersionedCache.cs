using Microsoft.Extensions.Caching.Memory;

namespace USGarlicLand.Api.Infrastructure;

/// <summary>
/// Yazınca geçersiz kılınan önbellek.
///
/// ── NEDEN SÜRÜM SAYACI ───────────────────────────────────────────────────
/// `IMemoryCache` anahtar anahtar silmeyi kolaylaştırmıyor: dil başına ayrı
/// girdi tuttuğumuz için "hepsini sil" demek gerekiyor. Sürüm sayacını
/// artırmak eski anahtarları bir anda ERİŞİLEMEZ kılar; eskiler kendi
/// süreleri dolunca düşer.
///
/// ── NEDEN ÖNBELLEK VAR, BAKIM MODUNDA YOKTU ──────────────────────────────
/// Bakım modu ACİL bir anahtardır; düğmeye basınca site hemen kapanmalı.
/// Menü ve kategori ağacı öyle değil: nadiren değişir, her sayfada okunur ve
/// panelden YAZILDIĞI AN geçersiz kılınıyor — yani gecikme sıfır, tasarruf
/// her istekte.
///
/// ⚠ TEK ÖRNEK VARSAYIMI: süreç içi önbellek. Uygulama birden çok örnekte
/// çalıştırılırsa panelden yapılan değişiklik diğer örneklerde en fazla
/// <see cref="Ttl"/> kadar geç görünür. Dağıtık önbellek gerekirse bu
/// sınıfın arkası değişir, çağıranlar değişmez.
/// </summary>
public abstract class VersionedCache(IMemoryCache cache, string scope)
{
    private static readonly TimeSpan Ttl = TimeSpan.FromMinutes(10);

    private int _version;

    public Task<T> GetOrCreateAsync<T>(string key, Func<Task<T>> factory) =>
        cache.GetOrCreateAsync($"{scope}:{Volatile.Read(ref _version)}:{key}", entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = Ttl;
            return factory();
        })!;

    public void Invalidate() => Interlocked.Increment(ref _version);
}

/// <summary>Menü ağacı — kasa Header-Menu §10, Footer-Menu §10.</summary>
public sealed class MenuCache(IMemoryCache cache) : VersionedCache(cache, "menu");

/// <summary>
/// Kategori ağacı — kasa Urun-Kategorileri §10: "Ağaç nadiren değişir,
/// TAMAMEN ÖNBELLEKLENMELİ, yazma işleminde geçersiz kılınmalı."
/// </summary>
public sealed class CategoryCache(IMemoryCache cache) : VersionedCache(cache, "category");

/// <summary>
/// Belge listesi — kasa Belgeler §10: "Küçük tablo, nadiren değişir —
/// tamamen önbelleklenir." Belge VE bağlı medya yazıldığında geçersiz kılınır.
/// </summary>
public sealed class CertificateCache(IMemoryCache cache) : VersionedCache(cache, "certificate");

/// <summary>
/// Sosyal hesaplar — kasa Sosyal-Medya §10: "Birkaç satırlık tablo, her
/// sayfada okunuyor — önbelleklenmeli."
/// </summary>
public sealed class SocialCache(IMemoryCache cache) : VersionedCache(cache, "social");

/// <summary>
/// Başlık şeritleri — kasa Sayfa-Basliklari §10: "Tamamı önbelleğe alınır,
/// istek başına sorgu atılmaz."
/// </summary>
public sealed class PageHeaderCache(IMemoryCache cache) : VersionedCache(cache, "pageheader");

/// <summary>
/// Firma künyesi — kasa Site-Ayarlari §4.5, §10: "Tek satır, her sayfada
/// okunuyor → önbellek zorunlu." Künye veya dil metinleri yazılınca geçersiz.
/// </summary>
public sealed class CompanyCache(IMemoryCache cache) : VersionedCache(cache, "company");

/// <summary>
/// Marka logoları — kasa Markalar: birkaç satır, ana sayfada her istekte
/// okunuyor. Dile bağlı değil (ad çevrilmez); marka yazılınca geçersiz.
/// </summary>
public sealed class BrandCache(IMemoryCache cache) : VersionedCache(cache, "brand");
