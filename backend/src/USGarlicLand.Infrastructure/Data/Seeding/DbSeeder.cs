using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace USGarlicLand.Infrastructure.Data.Seeding;

/// <summary>
/// Başlangıç verisi orkestratörü.
///
/// HasData yerine seeder sınıfları tercih edildi çünkü:
///  • rowversion taşıyan entity'ler (Product, ProductLogistics, TranslationValue)
///    HasData ile sorun çıkarır
///  • seed verisi müşteri girdisiyle evrilecek; migration'ları şema ile sınırlı
///    tutmak daha temiz
///  • idempotent ve tekrar çalıştırılabilir
///
/// Referans verisi (diller, ülkeler, roller, limanlar, teslim şekilleri) uygulamanın
/// çalışması için zorunludur ve HER ortamda seed edilir.
/// </summary>
public class DbSeeder(AppDbContext db, ILogger<DbSeeder> logger)
{
    /// <param name="adminPassword">
    /// Yapılandırmadan gelen panel şifresi (Seed:AdminPassword).
    /// Boş bırakılırsa kullanıcılar şifresiz oluşturulur ve ilk girişte
    /// şifre belirlemeleri gerekir. Koda gömülü varsayılan şifre yoktur.
    /// </param>
    public async Task SeedAsync(string? adminPassword = null, CancellationToken ct = default)
    {
        if ((await db.Database.GetPendingMigrationsAsync(ct)).Any())
        {
            logger.LogWarning("Uygulanmamış migration var. Seed atlandı — önce veritabanını güncelleyin.");
            return;
        }

        logger.LogInformation("Seed başlıyor...");

        await ReferenceDataSeeder.SeedAsync(db, ct);
        await CompanyDataSeeder.SeedAsync(db, adminPassword, ct);
        await CatalogDataSeeder.SeedAsync(db, ct);

        // Dillere bağımlı: ReferenceDataSeeder'dan SONRA çalışmalıdır.
        await TranslationDataSeeder.SeedAsync(db, ct);

        // Menü: koda gömülü navigasyonun tabloya taşınmış hâli. Dillere
        // bağımlı ve kendi çeviri satırlarını yazdığı için en sonda.
        await MenuSeeder.SeedAsync(db, ct);

        // Kategori adları: kategoriler vardı ama adları yoktu (bkz. sınıf notu).
        await CategoryNameSeeder.SeedAsync(db, ct);

        // Sayfa başlık şeritleri: kodun tanıdığı her anahtar için bir kayıt.
        await PageHeaderSeeder.SeedAsync(db, ct);

        if (string.IsNullOrWhiteSpace(adminPassword))
        {
            logger.LogWarning(
                "Panel kullanıcıları ŞİFRESİZ oluşturuldu. Seed:AdminPassword yapılandırılmalı "
                + "veya kimlik doğrulama fazında şifre sıfırlama akışı kullanılmalıdır.");
        }

        logger.LogInformation(
            "Seed tamam. Dil: {Lang}, Ülke: {Country}, Ürün: {Product}, Sertifika: {Cert}, Çeviri anahtarı: {Key}",
            await db.Languages.CountAsync(ct),
            await db.Countries.CountAsync(ct),
            await db.Products.IgnoreQueryFilters().CountAsync(ct),
            await db.CompanyCertificates.CountAsync(ct),
            await db.TranslationKeys.CountAsync(ct));
    }
}
