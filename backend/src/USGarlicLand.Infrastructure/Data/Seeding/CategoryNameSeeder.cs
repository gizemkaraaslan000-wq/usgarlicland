using Microsoft.EntityFrameworkCore;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Infrastructure.Data.Seeding;

/// <summary>
/// Kategori adları — kasa: Urun-Kategorileri §2, §11.
///
/// ── NEDEN AYRI SEEDER ────────────────────────────────────────────────────
/// Kategoriler baştan beri vardı ama ADI YOKTU: tabloda yalnızca slug
/// duruyordu ve panelde de public API'de de kategoriler sayısal kimlikle
/// anılıyordu. Ürün Kategorileri modülü adı çeviri sistemine taşıdı
/// (EntityType = "Category"); bu seeder var olan üç kategorinin adını
/// oraya yazar, yoksa panel üçünü de "Başlıksız" gösterirdi.
///
/// ── YALNIZCA TÜRKÇE ──────────────────────────────────────────────────────
/// Adlar slug'ların birebir okunuşu ve ürün ambalaj formatlarının karşılığı;
/// UYDURMA DEĞİL. Ama EN/DE/AR karşılıklarını buraya yazmak çeviri uydurmak
/// olurdu — onlar Çeviriler ekranından, çevirmen eliyle girilir. Public uç
/// çevirisi olmayan dilde Türkçeye düşer.
///
/// İDEMPOTENT: anahtarı olan kategoriye dokunmaz.
/// </summary>
internal static class CategoryNameSeeder
{
    private static readonly Dictionary<string, string> Names = new(StringComparer.Ordinal)
    {
        ["fileli-sarimsak"] = "Fileli Sarımsak",
        ["soyulmus-sarimsak"] = "Soyulmuş Sarımsak",
        ["sarimsak-tozu"] = "Sarımsak Tozu",
    };

    public static async Task SeedAsync(AppDbContext db, CancellationToken ct)
    {
        var sourceLanguageId = await db.Languages
            .Where(l => l.IsDefault).Select(l => l.Id).FirstOrDefaultAsync(ct);

        if (sourceLanguageId == 0) return;

        var categories = await db.Categories
            .Select(c => new { c.Id, c.Slug })
            .ToListAsync(ct);

        var existing = await db.TranslationKeys
            .Where(k => k.EntityType == "Category" && k.FieldName == "Title" && k.EntityId != null)
            .Select(k => k.EntityId!.Value)
            .ToListAsync(ct);

        var added = 0;

        foreach (var category in categories)
        {
            if (existing.Contains(category.Id)) continue;
            if (!Names.TryGetValue(category.Slug, out var name)) continue;

            db.TranslationKeys.Add(new TranslationKey
            {
                KeyName = $"category.{category.Slug}.title",
                Module = TranslationModule.ProductCatalog,
                ContextNote = "Ürün kategorisinin adı, ör. 'Fileli Sarımsak'.",
                EntityType = "Category",
                EntityId = category.Id,
                FieldName = "Title",
                Values =
                [
                    new TranslationValue
                    {
                        LanguageId = sourceLanguageId,
                        Value = name,
                        // Kaynak dil her zaman onaylıdır (EntityTranslationService
                        // sınıf notu): metni yazan zaten yetkili içerik sahibi.
                        Status = TranslationStatus.Approved,
                        IsMachineTranslated = false,
                        ApprovedAt = SeedConstants.SeedTimestamp,
                        // Onaylayan kullanıcı YOK: panelden değil seed'den geldi.
                        ApprovedByUserId = null,
                    },
                ],
            });

            added++;
        }

        if (added > 0) await db.SaveChangesAsync(ct);
    }
}
