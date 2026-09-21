using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using USGarlicLand.Infrastructure.Data;

namespace USGarlicLand.Api.Infrastructure;

public sealed record ActiveLanguage(
    int Id, string Code, string NativeName, bool IsRtl, bool IsDefault, int SortOrder);

/// <summary>
/// Aktif dil listesi — kasa Diller §10: "Birkaç satır, her sayfada okunuyor →
/// önbelleklenir." Tek sorgu, dil yönetiminde yazınca geçersiz kılınır.
///
/// ── KAPALI KÜME (kasa Diller §4.1) ───────────────────────────────────────
/// Public uçlara gelen `?lang=` değeri YALNIZCA <see cref="ResolveAsync"/>
/// üzerinden çözülür: `aktif = gelen ∈ DESTEKLENEN ? gelen : VARSAYILAN`.
/// Ham değer ne sorguya ne önbellek anahtarına girer — önceki hâlde menü ve
/// kategori önbellekleri ham kodla anahtarlanıyordu; `?lang=` ile rastgele
/// değer gönderen biri önbelleği sınırsız şişirebiliyordu.
/// </summary>
public sealed class LanguageCatalog(IMemoryCache cache) : VersionedCache(cache, "language")
{
    public Task<IReadOnlyList<ActiveLanguage>> GetActiveAsync(AppDbContext db, CancellationToken ct) =>
        GetOrCreateAsync<IReadOnlyList<ActiveLanguage>>("active", async () =>
            await db.Languages.AsNoTracking()
                .Where(l => l.IsActive)
                .OrderBy(l => l.SortOrder).ThenBy(l => l.Id)
                .Select(l => new ActiveLanguage(l.Id, l.Code, l.NativeName, l.IsRtl, l.IsDefault, l.SortOrder))
                .ToListAsync(ct));

    /// <summary>
    /// İstenen dili ve yedek (varsayılan) dili çözer. Bilinmeyen ya da pasif
    /// kod HATA DEĞİLDİR, varsayılana düşer — public sitede bir query
    /// parametresi yüzünden 400 göstermek anlamsız.
    /// </summary>
    public async Task<(ActiveLanguage? Requested, ActiveLanguage? Fallback)> ResolveAsync(
        AppDbContext db, string? lang, CancellationToken ct)
    {
        var languages = await GetActiveAsync(db, ct);
        var code = lang?.Trim().ToLowerInvariant();

        var fallback = languages.FirstOrDefault(l => l.IsDefault);
        var requested = languages.FirstOrDefault(l => l.Code == code) ?? fallback;

        return (requested, fallback);
    }

    public async Task<(int LanguageId, int FallbackId)> ResolveIdsAsync(
        AppDbContext db, string? lang, CancellationToken ct)
    {
        var (requested, fallback) = await ResolveAsync(db, lang, ct);
        return (requested?.Id ?? 0, fallback?.Id ?? 0);
    }
}
