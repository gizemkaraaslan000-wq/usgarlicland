using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Content;
using USGarlicLand.Domain.Entities;

namespace USGarlicLand.Infrastructure.Data.Seeding;

/// <summary>
/// Kasa Sayfa-Basliklari §14: "Her tanımlı sayfa anahtarının bir kaydı var."
///
/// Anahtar BAŞINA idempotent: koda yeni bir anahtar eklendiğinde bir sonraki
/// açılışta kaydı oluşur. Panelde silme olmadığı için (§15 "Atla") eksik
/// kaydı yeniden eklemek, operatörün bir kararını geri almak DEĞİLDİR.
///
/// Varsayılanlar bugünkü görünümdür (entity notu) — seed siteyi değiştirmez.
/// </summary>
internal static class PageHeaderSeeder
{
    public static async Task SeedAsync(AppDbContext db, CancellationToken ct)
    {
        var existing = await db.PageHeaderSettings.Select(x => x.Key).ToListAsync(ct);

        foreach (var entry in PageHeaderKeys.All.Where(k => !existing.Contains(k.Key)))
            db.PageHeaderSettings.Add(new PageHeaderSetting { Key = entry.Key });

        await db.SaveChangesAsync(ct);
    }
}
