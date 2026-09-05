using Microsoft.EntityFrameworkCore;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Infrastructure.Data.Seeding;

/// <summary>
/// Seed edilecek tek bir çeviri anahtarı ve dil karşılıkları.
///
/// <para><b>Tr zorunludur</b> — kaynak dildir. En/De/Ar isteğe bağlıdır;
/// verilmeyen dil için satır hiç açılmaz ve paket varsayılana düşer.</para>
/// </summary>
internal readonly record struct TranslationSeedEntry(
    string Key,
    TranslationModule Module,
    /// <summary>Çevirmene bağlam notu — panelde dizenin yanında görünür.</summary>
    string ContextNote,
    string Tr,
    string? En = null,
    string? Ar = null,
    string? De = null);

/// <summary>
/// Çeviri seed'inin ortak motoru.
///
/// ── DURUM KURALI (bilinçli) ─────────────────────────────────────────────
/// Kaynak dil (tr)  → Approved,   IsMachineTranslated = false
/// Diğer diller     → NeedsReview, IsMachineTranslated = true
///
/// Makine çevirileri KENDİLİĞİNDEN YAYINA GİRMEZ. Public paket yalnızca
/// Approved değerleri servis eder (PublicCatalogController kural 7), yani bu
/// satırlar panelde "Doğrulanmadı" rozetiyle bekler ve bir insan onaylayana
/// kadar siteye çıkmaz. Panelden toplu onay: POST /api/translations/bulk-status
///
/// Neden Approved işaretlenmiyor: ApprovedAt/ApprovedByUserId denetim
/// alanlarıdır. Makine çıktısını onaylı saymak, yapılmamış bir incelemeyi
/// kayda geçirmek olurdu. Özellikle ticari iddia taşıyan metinlerde
/// (ölçü, süre, tescil bilgisi) yanlış çeviri alıcıya yanlış bilgi demektir.
///
/// ── İDEMPOTENCY ──────────────────────────────────────────────────────────
/// (anahtar, dil) çifti bazında çalışır. Var olan bir satıra DOKUNULMAZ:
/// çevirmenin panelden düzelttiği metin seed tekrar çalıştığında geri gelmez.
/// Anahtar varsa ama o dilde değer yoksa YALNIZCA eksik dil eklenir.
/// </summary>
internal static class TranslationSeedWriter
{
    public static async Task<int> WriteAsync(
        AppDbContext db,
        IReadOnlyList<TranslationSeedEntry> entries,
        CancellationToken ct)
    {
        if (entries.Count == 0) return 0;

        var languages = await db.Languages
            .Select(l => new { l.Id, l.Code, l.IsDefault })
            .ToListAsync(ct);

        // Varsayılan dil yoksa referans seed'i hiç çalışmamıştır; anahtarı
        // değersiz bırakmak yerine hiç oluşturmuyoruz.
        if (languages.All(l => !l.IsDefault)) return 0;

        var byCode = languages.ToDictionary(l => l.Code, StringComparer.OrdinalIgnoreCase);
        var keyNames = entries.Select(e => e.Key).Distinct(StringComparer.Ordinal).ToArray();

        var existingKeys = await db.TranslationKeys
            .Where(k => keyNames.Contains(k.KeyName))
            .Include(k => k.Values)
            .ToDictionaryAsync(k => k.KeyName, StringComparer.Ordinal, ct);

        var yeniDeger = 0;

        foreach (var entry in entries)
        {
            existingKeys.TryGetValue(entry.Key, out var key);

            if (key is null)
            {
                key = new TranslationKey
                {
                    KeyName = entry.Key,
                    Module = entry.Module,
                    ContextNote = entry.ContextNote,

                    // Statik arayüz dizesi: bir kayda bağlı değil.
                    EntityType = null,
                    EntityId = null,
                    FieldName = null,
                    Values = [],
                };

                db.TranslationKeys.Add(key);
                existingKeys[entry.Key] = key;
            }

            foreach (var (code, value) in Values(entry))
            {
                if (value is null || value.Trim().Length == 0) continue;
                if (!byCode.TryGetValue(code, out var language)) continue;

                // Bu dilde satır zaten varsa DOKUNMA (çevirmen düzeltmiş olabilir).
                if (key.Values.Any(v => v.LanguageId == language.Id)) continue;

                var kaynak = language.IsDefault;

                key.Values.Add(new TranslationValue
                {
                    LanguageId = language.Id,
                    Value = value,
                    Status = kaynak ? TranslationStatus.Approved : TranslationStatus.NeedsReview,
                    IsMachineTranslated = !kaynak,

                    // Kaynak metin müşteri kataloğundan gelir ve referanstır;
                    // Approved olmayan bir kaynak dizesi public pakete hiç girmez.
                    ApprovedAt = kaynak ? SeedConstants.SeedTimestamp : null,

                    // Onaylayan kullanıcı YOK: bu satırlar panelden değil
                    // seed'den geldi. Uydurma bir kullanıcı damgası denetim
                    // izini yanıltırdı.
                    ApprovedByUserId = null,
                });

                yeniDeger++;
            }
        }

        if (yeniDeger > 0) await db.SaveChangesAsync(ct);
        return yeniDeger;
    }

    private static IEnumerable<(string Code, string? Value)> Values(TranslationSeedEntry e)
    {
        yield return ("tr", e.Tr);
        yield return ("en", e.En);
        yield return ("de", e.De);
        yield return ("ar", e.Ar);
    }
}
