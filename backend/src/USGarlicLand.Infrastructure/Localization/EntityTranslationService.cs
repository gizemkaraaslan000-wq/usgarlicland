using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Localization;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;

namespace USGarlicLand.Infrastructure.Localization;

/// <summary>
/// Varlığa bağlı çeviri anahtarlarını yönetir.
///
/// ── NEDEN AYRI BİR SERVİS ────────────────────────────────────────────────
/// Vitrin içerik modüllerinin (SSS, Özellikler, Sayaçlar) hiçbiri metni kendi
/// tablosunda tutmaz; hepsi TranslationKey üzerinden gider. Aynı üç adım her
/// modülde tekrar ederdi: anahtarı bul ya da aç, kaynak dile yaz, onayla.
/// Ürün adları da aynı kalıbı kullanıyor (PublicCatalogController).
///
/// ── KAYNAK DİL HER ZAMAN ONAYLIDIR ───────────────────────────────────────
/// Türkçe metni panele yazan kişi zaten yetkili içerik sahibidir; onu ayrıca
/// "onay bekliyor" kuyruğuna sokmak, kendi yazdığını kendine onaylatmak olurdu.
/// TranslationsController.CreateKey de böyle davranıyor, kural oradan alındı.
/// EN/AR/DE ise çevirmen onayına tabidir ve onaylanana dek public pakete girmez.
///
/// ── KAYNAK DEĞİŞİRSE ÇEVİRİLER ESKİR ─────────────────────────────────────
/// Türkçe metin değiştiğinde diğer dillerdeki ONAYLI değerler Outdated'a
/// çekilir. Aksi halde soru Türkçe değişir, İngilizcesi eski hâliyle yayında
/// kalır ve kimse fark etmez.
/// </summary>
public class EntityTranslationService(AppDbContext db)
{
    /// <summary>
    /// Varlık alanının çeviri anahtarını açar ya da günceller.
    /// </summary>
    /// <param name="keyName">Okunabilir anahtar, ör. "faq.item.kargo-suresi.question".</param>
    /// <param name="sourceValue">Kaynak dildeki (Türkçe) metin. Boşsa anahtar açılır, değer yazılmaz.</param>
    /// <returns>Kaynak değişikliği yüzünden eskiyen çeviri sayısı.</returns>
    public async Task<int> UpsertAsync(
        string keyName,
        string entityType,
        int entityId,
        string fieldName,
        string? sourceValue,
        TranslationModule module,
        string? contextNote,
        int? currentUserId,
        CancellationToken ct)
    {
        var sourceLanguage = await db.Languages.FirstOrDefaultAsync(l => l.IsDefault, ct)
            ?? throw new InvalidOperationException("Varsayılan dil tanımlı değil; içerik metni yazılamaz.");

        var key = await db.TranslationKeys
            .Include(k => k.Values)
            .FirstOrDefaultAsync(k => k.EntityType == entityType
                                   && k.EntityId == entityId
                                   && k.FieldName == fieldName, ct);

        if (key is null)
        {
            key = new TranslationKey
            {
                KeyName = keyName,
                Module = module,
                ContextNote = contextNote,
                EntityType = entityType,
                EntityId = entityId,
                FieldName = fieldName,
            };
            db.TranslationKeys.Add(key);
        }
        else
        {
            // Anahtar adı slug'dan türetiliyor ve slug değişmez; yine de bağlam
            // notu güncellenebilsin diye burada tazeleniyor.
            key.ContextNote = contextNote;
        }

        var trimmed = string.IsNullOrWhiteSpace(sourceValue) ? null : sourceValue.Trim();
        var existing = key.Values.FirstOrDefault(v => v.LanguageId == sourceLanguage.Id);
        var sourceChanged = existing is not null && existing.Value != trimmed;

        if (existing is null)
        {
            key.Values.Add(new TranslationValue
            {
                LanguageId = sourceLanguage.Id,
                Value = trimmed,
                Status = trimmed is null ? TranslationStatus.Missing : TranslationStatus.Approved,
                ApprovedAt = trimmed is null ? null : DateTime.UtcNow,
                ApprovedByUserId = trimmed is null ? null : currentUserId,
            });
        }
        else
        {
            existing.Value = trimmed;
            existing.Status = trimmed is null ? TranslationStatus.Missing : TranslationStatus.Approved;
            existing.ApprovedAt = trimmed is null ? null : DateTime.UtcNow;
            existing.ApprovedByUserId = trimmed is null ? null : currentUserId;
        }

        if (!sourceChanged) return 0;

        // Kaynak değişti: onaylı çeviriler artık eski metni anlatıyor.
        var outdated = 0;
        foreach (var value in key.Values.Where(v => v.LanguageId != sourceLanguage.Id
                                                 && v.Status == TranslationStatus.Approved))
        {
            value.Status = TranslationStatus.Outdated;
            outdated++;
        }

        return outdated;
    }

    /// <summary>
    /// Tek bir dildeki değeri doğrudan yazar ve ONAYLI işaretler.
    ///
    /// ── NEDEN UpsertAsync YETMEDİ ────────────────────────────────────────
    /// <see cref="UpsertAsync"/> yalnızca KAYNAK dile yazar; diğer diller
    /// Çeviriler ekranından, onay kuyruğundan geçerek doldurulur. Bu kalıp
    /// kısa metinler için doğru: ürün adı, katalog başlığı, SSS sorusu.
    ///
    /// Serbest sayfalarda (kasa: HTML-Sayfalar) çalışmıyor. İki sebep:
    ///  1. Gövde 60 KB'lık bir hukuk metni; 200 karakterlik çeviri ızgarasında
    ///     düzenlenemez. Sayfanın kendi formunda düzenlenmeli.
    ///  2. Kasa §11: yasal metinler dilden dile BİREBİR ÇEVİRİ DEĞİLDİR
    ///     (farklı ülke mevzuatı). Yani bunlar "çeviri" değil, ayrı ayrı
    ///     yazılmış içeriklerdir.
    ///
    /// ── NEDEN DOĞRUDAN ONAYLI ────────────────────────────────────────────
    /// Sınıf başındaki kuralın aynısı, bir dil ileri taşınmış hâli: "metni
    /// panele yazan kişi zaten yetkili içerik sahibidir." Almanca gizlilik
    /// politikasını panele yazan yönetici, onu kendine onaylatmak için
    /// beklemez; beklerse panel "kaydettim" derken sayfa boş yayınlanır.
    ///
    /// ⚠ Çeviriler ekranı bu değerleri yine görür ve düzenleyebilir; burada
    /// atlanan tek şey onay KUYRUĞUdur, denetim değil.
    /// </summary>
    public async Task WriteForLanguageAsync(
        string keyName,
        string entityType,
        int entityId,
        string fieldName,
        int languageId,
        string? value,
        TranslationModule module,
        string? contextNote,
        int? currentUserId,
        CancellationToken ct)
    {
        /*
         * ÖNCE DEĞİŞİKLİK İZLEYİCİSİNE BAK, SONRA VERİTABANINA.
         *
         * Bu metot dil başına bir kez çağrılıyor ve arada SaveChanges YOK.
         * Yalnızca veritabanına sorsaydık ikinci dilde anahtar henüz
         * yazılmamış olduğu için bulunamaz ve AYNI KeyName ile ikinci bir
         * anahtar eklenirdi — KeyName benzersiz olduğu için kaydetme 500
         * veriyordu. Ölçüldü: menü öğesi eklerken "Cannot insert duplicate
         * key row ... (menu.item.19.title)".
         */
        var key = db.TranslationKeys.Local.FirstOrDefault(
                      k => k.EntityType == entityType
                        && k.EntityId == entityId
                        && k.FieldName == fieldName)
                  ?? await db.TranslationKeys
                      .Include(k => k.Values)
                      .FirstOrDefaultAsync(k => k.EntityType == entityType
                                             && k.EntityId == entityId
                                             && k.FieldName == fieldName, ct);

        if (key is null)
        {
            key = new TranslationKey
            {
                KeyName = keyName,
                Module = module,
                ContextNote = contextNote,
                EntityType = entityType,
                EntityId = entityId,
                FieldName = fieldName,
            };
            db.TranslationKeys.Add(key);
        }
        else
        {
            key.ContextNote = contextNote;
        }

        var trimmed = string.IsNullOrWhiteSpace(value) ? null : value.Trim();
        var existing = key.Values.FirstOrDefault(v => v.LanguageId == languageId);

        var status = trimmed is null ? TranslationStatus.Missing : TranslationStatus.Approved;
        var approvedAt = trimmed is null ? (DateTime?)null : DateTime.UtcNow;
        var approvedBy = trimmed is null ? null : currentUserId;

        if (existing is null)
        {
            key.Values.Add(new TranslationValue
            {
                LanguageId = languageId,
                Value = trimmed,
                Status = status,
                ApprovedAt = approvedAt,
                ApprovedByUserId = approvedBy,
            });
        }
        else
        {
            existing.Value = trimmed;
            existing.Status = status;
            existing.ApprovedAt = approvedAt;
            existing.ApprovedByUserId = approvedBy;
        }
    }

    /// <summary>
    /// Bir varlığın TÜM dillerdeki değerleri: (EntityId, FieldName, LanguageId) → değer.
    /// Panel formu hangi dilde ne yazdığını böyle gösterir.
    /// </summary>
    public async Task<Dictionary<(int EntityId, string FieldName, int LanguageId), string>> GetAllValuesAsync(
        string entityType, IReadOnlyCollection<int> entityIds, CancellationToken ct)
    {
        if (entityIds.Count == 0) return [];

        var rows = await db.TranslationValues.AsNoTracking()
            .Where(v => v.TranslationKey.EntityType == entityType
                     && v.TranslationKey.EntityId != null
                     && entityIds.Contains(v.TranslationKey.EntityId!.Value)
                     && v.TranslationKey.FieldName != null
                     && v.Value != null)
            .Select(v => new
            {
                EntityId = v.TranslationKey.EntityId!.Value,
                FieldName = v.TranslationKey.FieldName!,
                v.LanguageId,
                Value = v.Value!,
            })
            .ToListAsync(ct);

        return rows.ToDictionary(r => (r.EntityId, r.FieldName, r.LanguageId), r => r.Value);
    }

    /// <summary>
    /// Varlık silindiğinde ona bağlı anahtarları ve değerlerini kaldırır.
    /// Yetim çeviri anahtarı bırakmak, çeviri editöründe hiçbir yerde
    /// görünmeyen bir metnin onay beklemesi demek olurdu.
    /// </summary>
    public async Task RemoveForEntityAsync(string entityType, int entityId, CancellationToken ct)
    {
        var keys = await db.TranslationKeys
            .Include(k => k.Values)
            .Where(k => k.EntityType == entityType && k.EntityId == entityId)
            .ToListAsync(ct);

        if (keys.Count == 0) return;

        db.TranslationValues.RemoveRange(keys.SelectMany(k => k.Values));
        db.TranslationKeys.RemoveRange(keys);
    }

    /// <summary>
    /// Panel listeleri için kaynak dildeki metinleri toplu çeker.
    /// Dönen sözlüğün anahtarı (EntityId, FieldName).
    /// </summary>
    public async Task<Dictionary<(int EntityId, string FieldName), string?>> GetSourceValuesAsync(
        string entityType, IReadOnlyCollection<int> entityIds, CancellationToken ct)
    {
        if (entityIds.Count == 0) return [];

        var rows = await db.TranslationValues.AsNoTracking()
            .Where(v => v.TranslationKey.EntityType == entityType
                     && v.TranslationKey.EntityId != null
                     && entityIds.Contains(v.TranslationKey.EntityId!.Value)
                     && v.Language.IsDefault)
            .Select(v => new
            {
                EntityId = v.TranslationKey.EntityId!.Value,
                v.TranslationKey.FieldName,
                v.Value,
            })
            .ToListAsync(ct);

        return rows
            .Where(r => r.FieldName != null)
            .ToDictionary(r => (r.EntityId, r.FieldName!), r => r.Value);
    }

    /// <summary>
    /// Public yüzey için çeviri çözümü. Kural PublicCatalogController ile aynı:
    /// YALNIZCA onaylanmış değerler. İstenen dilde yoksa varsayılan dile düşer;
    /// o da yoksa anahtar sözlükte HİÇ görünmez ve çağıran satırı gizler.
    /// Sunucu burada metin uydurmaz.
    /// </summary>
    public async Task<Dictionary<(int EntityId, string FieldName), string>> ResolvePublishedAsync(
        string entityType, int languageId, int fallbackLanguageId, CancellationToken ct)
    {
        var rows = await db.TranslationValues.AsNoTracking()
            .Where(v => v.TranslationKey.EntityType == entityType
                     && v.TranslationKey.EntityId != null
                     && v.Value != null
                     && v.Status == TranslationStatus.Approved
                     && (v.LanguageId == languageId || v.LanguageId == fallbackLanguageId))
            .Select(v => new
            {
                EntityId = v.TranslationKey.EntityId!.Value,
                v.TranslationKey.FieldName,
                v.LanguageId,
                v.Value,
            })
            .ToListAsync(ct);

        var result = new Dictionary<(int, string), string>();

        foreach (var group in rows.Where(r => r.FieldName != null)
                                  .GroupBy(r => (r.EntityId, r.FieldName!)))
        {
            var wanted = group.FirstOrDefault(r => r.LanguageId == languageId)
                      ?? group.FirstOrDefault(r => r.LanguageId == fallbackLanguageId);

            if (wanted?.Value is { Length: > 0 }) result[group.Key] = wanted.Value;
        }

        return result;
    }
}
