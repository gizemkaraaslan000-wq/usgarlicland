using Microsoft.EntityFrameworkCore;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Infrastructure.Data.Seeding;

/// <summary>
/// Coğrafi işaret kaydı, paylaşılan çeşit özellikleri, kategoriler, 7 SKU,
/// üretim döngüsü adımları ve firma sertifikaları.
///
/// Ürünlerin lojistik satırları BİLEREK BOŞ oluşturulur: müşteride bu veri yok,
/// panel tam olarak bunları toplamak için var (DATA_MODELS.md §3.5).
/// </summary>
internal static class CatalogDataSeeder
{
    public static async Task SeedAsync(AppDbContext db, CancellationToken ct)
    {
        var giId = await SeedGeographicalIndicationAsync(db, ct);
        var specId = await SeedVarietalSpecificationAsync(db, giId, ct);
        await SeedCategoriesAsync(db, ct);
        await SeedProductsAsync(db, specId, ct);
        await SeedProcessStepsAsync(db, ct);
        await SeedCompanyCertificatesAsync(db, ct);
    }

    /// <summary>Tüm değerler müşteri kataloğu PDF'inden doğrulanmıştır.</summary>
    private static async Task<int> SeedGeographicalIndicationAsync(AppDbContext db, CancellationToken ct)
    {
        var existing = await db.GeographicalIndications
            .FirstOrDefaultAsync(g => g.RegistrationNumber == SeedConstants.GiRegistrationNumber, ct);
        if (existing is not null) return existing.Id;

        var gi = new GeographicalIndication
        {
            ProductName = "Taşköprü Sarımsağı",
            IndicationType = "Menşe Adı",
            FileNumber = "C2009/010",
            ApplicationDate = new DateOnly(2009, 5, 28),
            RegistrationNumber = SeedConstants.GiRegistrationNumber,
            RegistrationDate = new DateOnly(2010, 6, 15),
            ProductGroup = "İşlenmiş ve işlenmemiş meyve, sebze ve mantar",
            Province = "Kastamonu",
            Applicant = "Taşköprü Belediyesi",
            ApplicantAddress = "Harmancık Mah. Muzafferettin Gazi Cad. No:2, Taşköprü / Kastamonu",
        };

        db.GeographicalIndications.Add(gi);
        await db.SaveChangesAsync(ct);
        return gi.Id;
    }

    /// <summary>
    /// Tüm SKU'larda ortak çeşit özellikleri. Değerler müşteri kataloğundan doğrulanmıştır.
    /// Ürün başına tekrar girilmez; sapma olursa VarietalOverride ile gerekçeli geçersiz kılınır.
    /// </summary>
    private static async Task<int> SeedVarietalSpecificationAsync(AppDbContext db, int giId, CancellationToken ct)
    {
        var existing = await db.VarietalSpecifications
            .FirstOrDefaultAsync(v => v.Name == SeedConstants.VarietalName, ct);
        if (existing is not null) return existing.Id;

        var spec = new VarietalSpecification
        {
            Name = SeedConstants.VarietalName,
            BotanicalName = "Allium sativum L. cv. Taşköprü",
            GeographicalIndicationId = giId,

            BulbDiameterMinMm = 25,
            BulbDiameterMaxMm = 70,
            BulbWeightMinG = 15,
            BulbWeightMaxG = 65,
            ClovesPerBulbMin = 10,
            ClovesPerBulbMax = 17,
            ProtectiveScalesMin = 5,
            ProtectiveScalesMax = 10,
            AvgCloveWeightMinG = 2m,
            AvgCloveWeightMaxG = 3m,
            ShelfLifeMinMonths = 8,
            ShelfLifeMaxMonths = 10,

            BulbScaleColor = "Beyaz",
            CloveScaleColor = "Pembe",
            FleshColor = "Krem-sarı",
            AnthocyaninLevel = "Az",
            AromaProfile = "Keskin, kendine özgü acılık",
            DryMatterLevel = "Yüksek",
            TransportResistance = "Yüksek",
            IsActive = true,
        };

        db.VarietalSpecifications.Add(spec);
        await db.SaveChangesAsync(ct);
        return spec.Id;
    }

    private static async Task SeedCategoriesAsync(AppDbContext db, CancellationToken ct)
    {
        if (await db.Categories.AnyAsync(ct)) return;

        db.Categories.AddRange(
            new Category { Slug = "fileli-sarimsak", SortOrder = 1, IsActive = true },
            new Category { Slug = "soyulmus-sarimsak", SortOrder = 2, IsActive = true },
            new Category { Slug = "sarimsak-tozu", SortOrder = 3, IsActive = true });

        await db.SaveChangesAsync(ct);
    }

    private static async Task SeedProductsAsync(AppDbContext db, int specId, CancellationToken ct)
    {
        if (await db.Products.IgnoreQueryFilters().AnyAsync(ct)) return;

        var cats = await db.Categories.ToDictionaryAsync(c => c.Slug, ct);

        // Ağırlıklar ve baş adetleri müşterinin ÜRÜN FOTOĞRAFLARI dosyasından doğrulanmıştır.
        (string Sku, string Slug, string CatSlug, PackagingFormat Fmt, SizeGrade Grade,
         int? Bulbs, int? MinG, int? MaxG, int Sort)[] rows =
        [
            ("UGL-ST-L-06", "sapli-fileli-sarimsak-buyuk",   "fileli-sarimsak",   PackagingFormat.WithStalk, SizeGrade.Large,  6,  300, 350, 1),
            ("UGL-ST-M-06", "sapli-fileli-sarimsak-orta",    "fileli-sarimsak",   PackagingFormat.WithStalk, SizeGrade.Medium, 6,  200, 250, 2),
            ("UGL-ST-S-10", "sapli-fileli-sarimsak-kucuk",   "fileli-sarimsak",   PackagingFormat.WithStalk, SizeGrade.Small,  10, 250, 300, 3),
            ("UGL-NB-L-10", "sapsiz-fileli-sarimsak-buyuk",  "fileli-sarimsak",   PackagingFormat.Stemless,  SizeGrade.Large,  10, 400, 500, 4),
            ("UGL-NB-M-10", "sapsiz-fileli-sarimsak-orta",   "fileli-sarimsak",   PackagingFormat.Stemless,  SizeGrade.Medium, 10, 300, 400, 5),
            // Spesifikasyonları müşteriden HENÜZ alınmadı — ağırlık/ambalaj boş.
            ("UGL-PL-000",  "soyulmus-sarimsak",             "soyulmus-sarimsak", PackagingFormat.Peeled,    SizeGrade.NotApplicable, null, null, null, 6),
            ("UGL-PW-000",  "sarimsak-tozu",                 "sarimsak-tozu",     PackagingFormat.Powder,    SizeGrade.NotApplicable, null, null, null, 7),
        ];

        foreach (var r in rows)
        {
            var product = new Product
            {
                Sku = r.Sku,
                Slug = r.Slug,
                CategoryId = cats[r.CatSlug].Id,
                VarietalSpecificationId = specId,
                PackagingFormat = r.Fmt,
                SizeGrade = r.Grade,
                BulbsPerPack = r.Bulbs,
                NetWeightMinG = r.MinG,
                NetWeightMaxG = r.MaxG,

                // Kalibre değerleri Stitch uydurmasıdır — müşteri teyidi olmadan doldurulmaz.
                CaliberMinMm = null,
                CaliberMaxMm = null,

                OriginText = "Taşköprü / Kastamonu, Türkiye",
                Status = ProductStatus.Draft,
                SortOrder = r.Sort,
                DraftVersion = "v1.0",

                // Lojistik satırı boş oluşturulur: panelin toplayacağı 9 alan.
                Logistics = new ProductLogistics { IsComplete = false },
            };

            db.Products.Add(product);
        }

        await db.SaveChangesAsync(ct);
        await SeedProductClaimsAsync(db, ct);
    }

    /// <summary>
    /// Selenyum iddiası. IsVerified = FALSE olarak seed edilir ve public API'den DÖNMEZ.
    ///
    /// Katalogda "3.535-9.330 mg/kg" yazıyor; bu bir gıdada ağırlıkça %0,35-0,93
    /// selenyum demektir ve fizyolojik olarak mümkün değildir. Birimin µg/kg olması
    /// muhtemel. Laboratuvar raporu gelene kadar yayınlanmaz.
    /// </summary>
    private static async Task SeedProductClaimsAsync(AppDbContext db, CancellationToken ct)
    {
        if (await db.ProductClaims.AnyAsync(ct)) return;

        var freshSkus = new[] { "UGL-ST-L-06", "UGL-ST-M-06", "UGL-ST-S-10", "UGL-NB-L-10", "UGL-NB-M-10" };
        var products = await db.Products.Where(p => freshSkus.Contains(p.Sku)).ToListAsync(ct);

        db.ProductClaims.AddRange(products.Select(p => new ProductClaim
        {
            ProductId = p.Id,
            ClaimType = ProductClaimType.Selenium,
            Label = "Selenyum içeriği",
            MinValue = 3535m,
            MaxValue = 9330m,
            Unit = "mg/kg",
            ComparisonMinValue = 2763m,
            ComparisonMaxValue = 3953m,
            ComparisonLabel = "Diğer sarımsaklarda ortalama",
            IsVerified = false,
            SourceNote = "Müşteri kataloğu s.5. BİRİM ŞÜPHELİ — µg/kg olması muhtemel. "
                       + "Laboratuvar raporu alınmadan yayınlanmayacak.",
        }));

        await db.SaveChangesAsync(ct);
    }

    /// <summary>Kaynak: müşteri kataloğu + public Kalite ve İhracat sayfası.</summary>
    private static async Task SeedProcessStepsAsync(AppDbContext db, CancellationToken ct)
    {
        if (await db.ProcessSteps.AnyAsync(ct)) return;

        (int No, string Slug, string Icon)[] steps =
        [
            (1, "elle-dikim",           "agriculture"),
            (2, "yer-alti-sulama",      "water_drop"),
            (3, "dogal-besleme",        "compost"),
            (4, "hasat",                "grass"),
            (5, "depolama",             "warehouse"),
            (6, "isleme-ve-fileleme",   "inventory_2"),
            (7, "ihracat",              "directions_boat"),
        ];

        db.ProcessSteps.AddRange(steps.Select(s => new ProcessStep
        {
            StepNumber = s.No,
            Slug = s.Slug,
            IconName = s.Icon,
            IsActive = true,
        }));

        await db.SaveChangesAsync(ct);
    }

    /// <summary>
    /// Firma sertifikaları — müşteri tarafından yazılı olarak verildi.
    ///
    /// ScanMediaAssetId null olduğu için public sitede HENÜZ GÖSTERİLMEZ.
    /// Sertifika PDF'i Medya modülünden yüklenip bu kayda bağlandığında yayına girer.
    /// GlobalG.A.P. numaraları alıcı tarafından herkese açık veritabanından
    /// doğrulanabildiği için belge olmadan yayın yapılmaz.
    /// </summary>
    private static async Task SeedCompanyCertificatesAsync(AppDbContext db, CancellationToken ct)
    {
        if (await db.CompanyCertificates.AnyAsync(ct)) return;

        db.CompanyCertificates.AddRange(
            new CompanyCertificate
            {
                Name = "GlobalG.A.P.",
                Standard = "IFA v6 — Meyve ve Sebze",
                CertificateNumber = "4059883726110",
                IssuingBody = "GlobalG.A.P. c/o FoodPLUS GmbH",
                IsVerified = true,
                SortOrder = 1,
                IsActive = true,
                SourceNote = "Müşteri tarafından yazılı olarak verildi. Sertifika taraması bekleniyor.",
            },
            new CompanyCertificate
            {
                Name = "ISO 22000",
                Standard = "ISO 22000:2018 Gıda Güvenliği Yönetim Sistemi",
                IssuingBody = null,
                IsVerified = true,
                SortOrder = 2,
                IsActive = true,
                SourceNote = "Müşteri tarafından yazılı olarak verildi. Belge no ve taraması bekleniyor.",
            },
            new CompanyCertificate
            {
                Name = "İyi Tarım Uygulamaları (İTU)",
                Standard = "Türkiye İyi Tarım Uygulamaları",
                IssuingBody = "T.C. Tarım ve Orman Bakanlığı yetkilendirilmiş kuruluş",
                IsVerified = true,
                SortOrder = 3,
                IsActive = true,
                SourceNote = "Müşteri tarafından yazılı olarak verildi. Belge no ve taraması bekleniyor.",
            });

        await db.SaveChangesAsync(ct);
    }
}
