using Microsoft.EntityFrameworkCore;
using USGarlicLand.Domain.Entities;

namespace USGarlicLand.Infrastructure.Data.Seeding;

/// <summary>
/// Uygulamanın çalışması için ZORUNLU referans verisi.
/// Her ortamda çalışır (Development, Staging, Production). İdempotenttir.
/// </summary>
internal static class ReferenceDataSeeder
{
    public static async Task SeedAsync(AppDbContext db, CancellationToken ct)
    {
        await SeedLanguagesAsync(db, ct);
        await SeedRolesAsync(db, ct);
        await SeedCountriesAsync(db, ct);
        await SeedPortsAsync(db, ct);
        await SeedIncotermsAsync(db, ct);
    }

    private static async Task SeedLanguagesAsync(AppDbContext db, CancellationToken ct)
    {
        if (await db.Languages.AnyAsync(ct)) return;

        db.Languages.AddRange(
            new Language { Code = "tr", NativeName = "Türkçe", EnglishName = "Turkish", IsRtl = false, IsDefault = true, IsActive = true, SortOrder = 1 },
            new Language { Code = "en", NativeName = "English", EnglishName = "English", IsRtl = false, IsDefault = false, IsActive = true, SortOrder = 2 },
            new Language { Code = "de", NativeName = "Deutsch", EnglishName = "German", IsRtl = false, IsDefault = false, IsActive = true, SortOrder = 3 },
            // Arapça RTL — tam yansıma gerektirir (DESIGN_SYSTEM.md §8)
            new Language { Code = "ar", NativeName = "العربية", EnglishName = "Arabic", IsRtl = true, IsDefault = false, IsActive = true, SortOrder = 4 });

        await db.SaveChangesAsync(ct);
    }

    private static async Task SeedRolesAsync(AppDbContext db, CancellationToken ct)
    {
        if (await db.Roles.AnyAsync(ct)) return;

        db.Roles.AddRange(
            new Role { Name = SeedConstants.RoleAdmin, Description = "Tam yetki" },
            new Role { Name = SeedConstants.RoleExportOperator, Description = "Teklif talepleri ve ihracat operasyonu" },
            new Role { Name = SeedConstants.RoleQualityLogistics, Description = "Kalite kontrol, lojistik ve belgeler" },
            new Role { Name = SeedConstants.RoleContentEditor, Description = "Sayfa ve ürün içeriği" },
            new Role { Name = SeedConstants.RoleTranslator, Description = "Yalnızca çeviri modülü" });

        await db.SaveChangesAsync(ct);
    }

    /// <summary>
    /// Hedef pazarlar ve RFQ formundaki ülke listesi.
    /// Bayrak emoji KULLANILMAZ; flat vector asset yolu tutulur (DESIGN_SYSTEM.md §10).
    /// </summary>
    private static async Task SeedCountriesAsync(AppDbContext db, CancellationToken ct)
    {
        if (await db.Countries.AnyAsync(ct)) return;

        (string A2, string A3, string Tr, string En, string Region, string Phone, int Sort)[] rows =
        [
            ("TR", "TUR", "Türkiye",                    "Türkiye",              "Other", "+90",  1),
            ("DE", "DEU", "Almanya",                    "Germany",              "EU",    "+49",  2),
            ("NL", "NLD", "Hollanda",                   "Netherlands",          "EU",    "+31",  3),
            ("FR", "FRA", "Fransa",                     "France",               "EU",    "+33",  4),
            ("IT", "ITA", "İtalya",                     "Italy",                "EU",    "+39",  5),
            ("ES", "ESP", "İspanya",                    "Spain",                "EU",    "+34",  6),
            ("PL", "POL", "Polonya",                    "Poland",               "EU",    "+48",  7),
            ("GB", "GBR", "Birleşik Krallık",           "United Kingdom",       "UK",    "+44",  8),
            ("AE", "ARE", "Birleşik Arap Emirlikleri",  "United Arab Emirates", "GCC",   "+971", 9),
            ("SA", "SAU", "Suudi Arabistan",            "Saudi Arabia",         "GCC",   "+966", 10),
            ("QA", "QAT", "Katar",                      "Qatar",                "GCC",   "+974", 11),
            ("MA", "MAR", "Fas",                        "Morocco",              "Other", "+212", 12),
            ("US", "USA", "Amerika Birleşik Devletleri","United States",        "Other", "+1",   13),
        ];

        db.Countries.AddRange(rows.Select(r => new Country
        {
            IsoAlpha2 = r.A2,
            IsoAlpha3 = r.A3,
            NameTr = r.Tr,
            NameEn = r.En,
            Region = r.Region,
            PhoneCode = r.Phone,
            FlagAssetPath = $"/flags/{r.A2.ToLowerInvariant()}.svg",
            SortOrder = r.Sort,
            IsActive = true,
        }));

        await db.SaveChangesAsync(ct);
    }

    private static async Task SeedPortsAsync(AppDbContext db, CancellationToken ct)
    {
        if (await db.Ports.AnyAsync(ct)) return;

        var countries = await db.Countries.ToDictionaryAsync(c => c.IsoAlpha2, ct);

        (string Country, string Name, string Locode, bool IsOrigin)[] rows =
        [
            // Kendi çıkış limanlarımız
            ("TR", "Mersin",            "TRMER", true),
            ("TR", "İstanbul / Ambarlı","TRAMB", true),
            ("TR", "Samsun",            "TRSSX", true),
            // Varış limanları
            ("DE", "Hamburg",           "DEHAM", false),
            ("NL", "Rotterdam",         "NLRTM", false),
            ("AE", "Jebel Ali",         "AEJEA", false),
            ("SA", "Cidde",             "SAJED", false),
            ("GB", "Felixstowe",        "GBFXT", false),
            ("MA", "Kazablanka",        "MACAS", false),
        ];

        db.Ports.AddRange(rows
            .Where(r => countries.ContainsKey(r.Country))
            .Select(r => new Port
            {
                CountryId = countries[r.Country].Id,
                Name = r.Name,
                UnLocode = r.Locode,
                IsOrigin = r.IsOrigin,
                IsActive = true,
            }));

        await db.SaveChangesAsync(ct);
    }

    private static async Task SeedIncotermsAsync(AppDbContext db, CancellationToken ct)
    {
        if (await db.Incoterms.AnyAsync(ct)) return;

        db.Incoterms.AddRange(
            new Incoterm { Code = "EXW", Version = "2020", DescriptionTr = "İşyerinde Teslim (Taşköprü tesisi)", DescriptionEn = "Ex Works", SortOrder = 1 },
            new Incoterm { Code = "FOB", Version = "2020", DescriptionTr = "Gemi Bordasında Teslim", DescriptionEn = "Free On Board", SortOrder = 2 },
            new Incoterm { Code = "CFR", Version = "2020", DescriptionTr = "Masraflar ve Navlun", DescriptionEn = "Cost and Freight", SortOrder = 3 },
            new Incoterm { Code = "CIF", Version = "2020", DescriptionTr = "Masraflar, Sigorta ve Navlun", DescriptionEn = "Cost, Insurance and Freight", SortOrder = 4 },
            new Incoterm { Code = "DAP", Version = "2020", DescriptionTr = "Belirlenen Yerde Teslim", DescriptionEn = "Delivered At Place", SortOrder = 5 });

        await db.SaveChangesAsync(ct);
    }
}
