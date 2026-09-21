using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Infrastructure.Data.Seeding;

/// <summary>
/// Firma bilgileri, sistem ayarları, çalışma saatleri ve panel kullanıcıları.
/// Kurumsal veriler müşteri tarafından yazılı olarak verilmiştir (SeedConstants).
/// </summary>
internal static class CompanyDataSeeder
{
    public static async Task SeedAsync(AppDbContext db, string? adminPassword, CancellationToken ct)
    {
        await SeedCompanyAsync(db, ct);
        await SeedSystemSettingsAsync(db, ct);
        await EnsureNotificationTypesAsync(db, ct);
        await SeedBusinessHoursAsync(db, ct);
        await SeedUsersAsync(db, adminPassword, ct);
        await SeedTeamMembersAsync(db, ct);
    }

    private static async Task SeedCompanyAsync(AppDbContext db, CancellationToken ct)
    {
        if (await db.CompanySettings.AnyAsync(ct)) return;

        db.CompanySettings.Add(new CompanySettings
        {
            LegalTitle = SeedConstants.LegalTitle,
            DisplayName = "US GARLIC LAND",
            TaxOffice = SeedConstants.TaxOffice,
            TaxNumber = SeedConstants.TaxNumber,

            // MERSİS, ticaret sicil ve ihracatçı birlik kodu müşteriden HENÜZ alınmadı.
            // Stitch'teki değerler uydurma olduğu için boş bırakılıyor.
            TradeRegistryNo = null,
            MersisNo = null,
            ExporterRegistrationCode = null,

            AddressLine = SeedConstants.AddressLine,
            District = SeedConstants.District,
            City = SeedConstants.City,
            CountryCode = "TR",

            Email = SeedConstants.ContactEmail,
            Phone1 = SeedConstants.ContactPhone1,
            Phone2 = SeedConstants.ContactPhone2,
            WhatsAppNumber = SeedConstants.ContactPhone1,

            // Taşköprü ilçe merkezi. Tesisin kesin koordinatı müşteriden alınacak.
            Latitude = 41.510m,
            Longitude = 34.214m,
        });

        /*
         * Instagram hesabı (müşteri kataloğundan) — kasa Sosyal-Medya ile kendi
         * tablosunda. Firma kaydıyla AYNI koşulda, yalnızca ilk kurulumda yazılır:
         * "tablo boşsa ekle" deseniyle yazılsaydı, operatörün sildiği hesap bir
         * sonraki açılışta geri gelirdi.
         */
        db.SocialAccounts.Add(new SocialAccount
        {
            Platform = SocialPlatform.Instagram,
            Url = SeedConstants.InstagramUrl,
            SortOrder = 1,
            IsActive = true,
        });

        await db.SaveChangesAsync(ct);
    }

    private static async Task SeedSystemSettingsAsync(AppDbContext db, CancellationToken ct)
    {
        if (await db.SystemSettings.AnyAsync(ct)) return;

        var tr = await db.Languages.SingleAsync(l => l.Code == "tr", ct);

        db.SystemSettings.Add(new SystemSettings
        {
            TimeZoneId = "Turkey Standard Time",
            CurrencyCode = "EUR",
            DateFormat = "dd.MM.yyyy",
            DefaultLanguageId = tr.Id,
            RfqRateLimitPerHour = 5,
        });

        db.NotificationSettings.AddRange(
            new NotificationSetting { NotificationType = NotificationType.NewRfqEmail, IsEnabled = true },
            new NotificationSetting { NotificationType = NotificationType.DailyDigest, IsEnabled = true, ScheduleTime = new TimeOnly(8, 30) },
            new NotificationSetting { NotificationType = NotificationType.WeeklyReport, IsEnabled = true, ScheduleTime = new TimeOnly(9, 0), ScheduleDayOfWeek = DayOfWeek.Monday },
            new NotificationSetting { NotificationType = NotificationType.NewContactMessage, IsEnabled = true });

        await db.SaveChangesAsync(ct);
    }

    /// <summary>
    /// Sonradan eklenen bildirim türleri için: SystemSettings zaten varsa yukarıdaki
    /// blok atlanır, bu yüzden eksik satırlar burada tek tek tamamlanır.
    /// Mevcut satırlara DOKUNULMAZ — kullanıcı bir bildirimi kapattıysa açık kalmaz.
    /// </summary>
    private static async Task EnsureNotificationTypesAsync(AppDbContext db, CancellationToken ct)
    {
        var existing = await db.NotificationSettings
            .Where(n => n.UserId == null)
            .Select(n => n.NotificationType)
            .ToListAsync(ct);

        var missing = Enum.GetValues<NotificationType>().Except(existing).ToList();
        if (missing.Count == 0) return;

        db.NotificationSettings.AddRange(missing.Select(t => new NotificationSetting
        {
            NotificationType = t,
            IsEnabled = true,
        }));

        await db.SaveChangesAsync(ct);
    }

    /// <summary>Kaynak: public İletişim sayfası "Çalışma Saatleri" kartı.</summary>
    private static async Task SeedBusinessHoursAsync(AppDbContext db, CancellationToken ct)
    {
        if (await db.BusinessHours.AnyAsync(ct)) return;

        var weekday = new[] { DayOfWeek.Monday, DayOfWeek.Tuesday, DayOfWeek.Wednesday, DayOfWeek.Thursday, DayOfWeek.Friday };

        db.BusinessHours.AddRange(weekday.Select(d => new BusinessHours
        {
            DayOfWeek = d,
            OpenTime = new TimeOnly(8, 30),
            CloseTime = new TimeOnly(18, 0),
            IsClosed = false,
        }));

        db.BusinessHours.Add(new BusinessHours
        {
            DayOfWeek = DayOfWeek.Saturday,
            OpenTime = new TimeOnly(9, 0),
            CloseTime = new TimeOnly(14, 0),
            IsClosed = false,
            NoteKey = "business_hours.saturday.note",
        });

        db.BusinessHours.Add(new BusinessHours { DayOfWeek = DayOfWeek.Sunday, IsClosed = true });

        await db.SaveChangesAsync(ct);
    }

    /// <summary>
    /// Panel kullanıcıları: Uğur Sönmez ve Sefa Özel.
    /// Stitch çıktısındaki "Ahmet Yılmaz" seed EDİLMEZ — uydurma veridir.
    ///
    /// Şifre yapılandırmadan okunur (Seed:AdminPassword). Yapılandırmada yoksa
    /// kullanıcı şifresiz oluşturulur ve ilk girişte şifre belirlemesi gerekir —
    /// koda gömülü varsayılan şifre bilinçli olarak YOKTUR.
    /// </summary>
    private static async Task SeedUsersAsync(AppDbContext db, string? adminPassword, CancellationToken ct)
    {
        if (await db.Users.IgnoreQueryFilters().AnyAsync(ct)) return;

        var roles = await db.Roles.ToDictionaryAsync(r => r.Name, ct);
        var hasher = new PasswordHasher<User>();

        var ugur = new User
        {
            FullName = "Uğur Sönmez",
            Initials = "US",
            Email = SeedConstants.ContactEmail,
            JobTitle = "İhracat Operasyonları",
            PhoneNumber = SeedConstants.ContactPhone1,
            PanelLanguageCode = "tr",
            IsActive = true,
            PasswordHash = string.Empty,
        };

        var sefa = new User
        {
            FullName = "Sefa Özel",
            Initials = "SÖ",
            // Kurumsal e-posta müşteriden alınana kadar geçici ayrıştırıcı.
            Email = "sefa.ozel@usgarlicland.local",
            JobTitle = "Kalite Kontrol & Lojistik",
            PhoneNumber = SeedConstants.ContactPhone2,
            PanelLanguageCode = "tr",
            IsActive = true,
            PasswordHash = string.Empty,
        };

        if (!string.IsNullOrWhiteSpace(adminPassword))
        {
            ugur.PasswordHash = hasher.HashPassword(ugur, adminPassword);
            sefa.PasswordHash = hasher.HashPassword(sefa, adminPassword);
        }

        db.Users.AddRange(ugur, sefa);
        await db.SaveChangesAsync(ct);

        db.UserRoles.AddRange(
            new UserRole { UserId = ugur.Id, RoleId = roles[SeedConstants.RoleAdmin].Id },
            new UserRole { UserId = ugur.Id, RoleId = roles[SeedConstants.RoleExportOperator].Id },
            new UserRole { UserId = sefa.Id, RoleId = roles[SeedConstants.RoleQualityLogistics].Id },
            new UserRole { UserId = sefa.Id, RoleId = roles[SeedConstants.RoleExportOperator].Id });

        await db.SaveChangesAsync(ct);
    }

    /// <summary>Public "Hikayemiz" sayfasındaki ekip kartları.</summary>
    private static async Task SeedTeamMembersAsync(AppDbContext db, CancellationToken ct)
    {
        if (await db.TeamMembers.AnyAsync(ct)) return;

        db.TeamMembers.AddRange(
            new TeamMember { FullName = "Uğur Sönmez", Email = SeedConstants.ContactEmail, PhoneNumber = SeedConstants.ContactPhone1, SortOrder = 1, IsActive = true },
            new TeamMember { FullName = "Sefa Özel", PhoneNumber = SeedConstants.ContactPhone2, SortOrder = 2, IsActive = true });

        await db.SaveChangesAsync(ct);
    }
}
