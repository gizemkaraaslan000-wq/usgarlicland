using Microsoft.Extensions.Caching.Memory;

namespace USGarlicLand.Api.Infrastructure;

/// <summary>
/// Menünün önbelleği — kasa Header-Menu §10, Footer-Menu §10, §15 "Düzelt:
/// menünün her sayfada sorgulanması, önbelleklenmemesi".
///
/// ── NEDEN BURADA ÖNBELLEK VAR, BAKIM MODUNDA YOKTU ───────────────────────
/// Bakım modu ACİL bir anahtardır; düğmeye basınca sitenin hemen kapanması
/// gerekir, bu yüzden orada bilinçli olarak önbellek yok. Menü öyle değil:
/// nadiren değişir, her sayfada okunur ve panelden YAZILDIĞI AN geçersiz
/// kılınıyor — yani gecikme sıfır, tasarruf her istekte.
///
/// ── DİL BAŞINA AYRI ANAHTAR ──────────────────────────────────────────────
/// Başlıklar dört dilde; tek anahtarda tutmak bir dilin menüsünü başka dile
/// servis etmek olurdu. Sürüm numarası her yazmada artar ve tüm dillerin
/// girdisi tek hamlede geçersizleşir.
///
/// ⚠ TEK ÖRNEK VARSAYIMI: `IMemoryCache` süreç içidir. Uygulama birden çok
/// örnekte çalıştırılırsa panelden yapılan bir değişiklik diğer örneklerde
/// en fazla `Ttl` kadar geç görünür. Dağıtık önbellek gerekirse bu sınıfın
/// arkası değiştirilir, çağıranlar değişmez.
/// </summary>
public class MenuCache(IMemoryCache cache)
{
    private static readonly TimeSpan Ttl = TimeSpan.FromMinutes(10);

    /// <summary>Yazma sürümü. Artırmak, eski anahtarları erişilemez kılar.</summary>
    private static int _version;

    public Task<T> GetOrCreateAsync<T>(string key, Func<Task<T>> factory) =>
        cache.GetOrCreateAsync($"menu:{Volatile.Read(ref _version)}:{key}", entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = Ttl;
            return factory();
        })!;

    public void Invalidate() => Interlocked.Increment(ref _version);
}
