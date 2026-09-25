using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Domain.Common;
using USGarlicLand.Domain.Entities;

namespace USGarlicLand.Infrastructure.Data;

/// <summary>
/// US GARLIC LAND ihracat portalı veritabanı bağlamı.
/// Mimari kararlar için bkz. _DOCS/DATA_MODELS.md
/// </summary>
public class AppDbContext : DbContext
{
    private readonly ICurrentUserProvider? _currentUser;

    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public AppDbContext(DbContextOptions<AppDbContext> options, ICurrentUserProvider currentUser)
        : base(options) => _currentUser = currentUser;

    // ── Kimlik ──
    public DbSet<User> Users => Set<User>();
    public DbSet<Role> Roles => Set<Role>();
    public DbSet<UserRole> UserRoles => Set<UserRole>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();

    // ── Referans ──
    public DbSet<Country> Countries => Set<Country>();
    public DbSet<Port> Ports => Set<Port>();
    public DbSet<Incoterm> Incoterms => Set<Incoterm>();
    public DbSet<Language> Languages => Set<Language>();

    // ── i18n ──
    public DbSet<TranslationKey> TranslationKeys => Set<TranslationKey>();
    public DbSet<TranslationValue> TranslationValues => Set<TranslationValue>();
    public DbSet<TranslationGlossary> TranslationGlossaries => Set<TranslationGlossary>();

    // ── Medya ──
    public DbSet<MediaAsset> MediaAssets => Set<MediaAsset>();
    public DbSet<MediaAssetAltText> MediaAssetAltTexts => Set<MediaAssetAltText>();
    public DbSet<MediaTag> MediaTags => Set<MediaTag>();
    public DbSet<MediaAssetTag> MediaAssetTags => Set<MediaAssetTag>();

    // ── Katalog ──
    public DbSet<GeographicalIndication> GeographicalIndications => Set<GeographicalIndication>();
    public DbSet<VarietalSpecification> VarietalSpecifications => Set<VarietalSpecification>();
    public DbSet<VarietalOverride> VarietalOverrides => Set<VarietalOverride>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Product> Products => Set<Product>();

    // ── Lojistik ──
    public DbSet<ProductLogistics> ProductLogistics => Set<ProductLogistics>();
    public DbSet<ProductHsCode> ProductHsCodes => Set<ProductHsCode>();
    public DbSet<ProductIncoterm> ProductIncoterms => Set<ProductIncoterm>();
    public DbSet<ProductTargetMarket> ProductTargetMarkets => Set<ProductTargetMarket>();
    public DbSet<ProductMedia> ProductMedia => Set<ProductMedia>();

    // ── Belgeler ──
    public DbSet<ProductDocument> ProductDocuments => Set<ProductDocument>();
    public DbSet<ProductClaim> ProductClaims => Set<ProductClaim>();

    // ── RFQ ──
    public DbSet<QuoteRequest> QuoteRequests => Set<QuoteRequest>();
    public DbSet<QuoteRequestItem> QuoteRequestItems => Set<QuoteRequestItem>();
    public DbSet<QuoteRequestStatusHistory> QuoteRequestStatusHistories => Set<QuoteRequestStatusHistory>();

    // ── İçerik ──
    public DbSet<Page> Pages => Set<Page>();
    public DbSet<PageSection> PageSections => Set<PageSection>();
    public DbSet<PageSlugHistory> PageSlugHistory => Set<PageSlugHistory>();
    public DbSet<MenuItem> MenuItems => Set<MenuItem>();
    public DbSet<Video> Videos => Set<Video>();
    public DbSet<ProcessStep> ProcessSteps => Set<ProcessStep>();
    public DbSet<TeamMember> TeamMembers => Set<TeamMember>();
    public DbSet<TeamMemberSocialLink> TeamMemberSocialLinks => Set<TeamMemberSocialLink>();
    public DbSet<SocialAccount> SocialAccounts => Set<SocialAccount>();
    public DbSet<PageHeaderSetting> PageHeaderSettings => Set<PageHeaderSetting>();
    public DbSet<Brand> Brands => Set<Brand>();
    public DbSet<Testimonial> Testimonials => Set<Testimonial>();
    public DbSet<CallToAction> CallToActions => Set<CallToAction>();

    // Vitrin icerik modulleri (kasa: SSS, Ozellikler, Sayaclar)
    public DbSet<FaqItem> FaqItems => Set<FaqItem>();
    public DbSet<SiteFeature> SiteFeatures => Set<SiteFeature>();
    public DbSet<SiteCounter> SiteCounters => Set<SiteCounter>();
    public DbSet<Catalog> Catalogs => Set<Catalog>();
    public DbSet<PhotoAlbum> PhotoAlbums => Set<PhotoAlbum>();
    public DbSet<AlbumPhoto> AlbumPhotos => Set<AlbumPhoto>();
    public DbSet<CookieConsentSettings> CookieConsentSettings => Set<CookieConsentSettings>();
    public DbSet<MaintenanceSettings> MaintenanceSettings => Set<MaintenanceSettings>();
    public DbSet<MaintenanceMessage> MaintenanceMessages => Set<MaintenanceMessage>();

    // ── Sistem ──
    public DbSet<CompanySettings> CompanySettings => Set<CompanySettings>();
    public DbSet<CompanyCertificate> CompanyCertificates => Set<CompanyCertificate>();
    public DbSet<SystemSettings> SystemSettings => Set<SystemSettings>();
    public DbSet<BusinessHours> BusinessHours => Set<BusinessHours>();
    public DbSet<NotificationSetting> NotificationSettings => Set<NotificationSetting>();
    public DbSet<ContactMessage> ContactMessages => Set<ContactMessage>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<ProductSlugHistory> ProductSlugHistory => Set<ProductSlugHistory>();
    public DbSet<OutboundEmail> OutboundEmails => Set<OutboundEmail>();
    public DbSet<NewsletterSubscriber> NewsletterSubscribers => Set<NewsletterSubscriber>();
    public DbSet<NewsletterCampaign> NewsletterCampaigns => Set<NewsletterCampaign>();
    public DbSet<NewsletterCampaignText> NewsletterCampaignTexts => Set<NewsletterCampaignText>();

    /// <summary>
    /// TÜM DateTime kolonları UTC'dir — bu projede her zaman damgası
    /// DateTime.UtcNow ile yazılıyor.
    ///
    /// ── NEDEN BURADA ─────────────────────────────────────────────────────
    /// datetime2 saat dilimi taşımaz; EF okurken Kind=Unspecified verir ve
    /// System.Text.Json "Z" eklemeden yazar. Tarayıcı bunu YEREL saat sanıp
    /// 3 saat kaydırıyordu. Uçlarda tek tek SpecifyKind çağrılarak
    /// yamanıyordu (14 yer) ve her yeni uç aynı hatayı yeniden doğuruyordu.
    /// Okumada Utc işaretlemek hepsini bir kerede çözer; eski yamalar zararsız.
    ///
    /// Yazmada: Local gelen değer UTC'ye çevrilir; Unspecified gelen değer
    /// (ör. istekten saat dilimsiz ayrıştırılmış) UTC KABUL edilir, kaydırılmaz.
    /// </summary>
    protected override void ConfigureConventions(ModelConfigurationBuilder c)
    {
        c.Properties<DateTime>().HaveConversion<UtcDateTimeConverter>();
        c.Properties<DateTime?>().HaveConversion<NullableUtcDateTimeConverter>();
    }

    private sealed class UtcDateTimeConverter()
        : Microsoft.EntityFrameworkCore.Storage.ValueConversion.ValueConverter<DateTime, DateTime>(
            v => v.Kind == DateTimeKind.Local ? v.ToUniversalTime() : DateTime.SpecifyKind(v, DateTimeKind.Utc),
            v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

    private sealed class NullableUtcDateTimeConverter()
        : Microsoft.EntityFrameworkCore.Storage.ValueConversion.ValueConverter<DateTime?, DateTime?>(
            v => v == null ? v : v.Value.Kind == DateTimeKind.Local ? v.Value.ToUniversalTime() : DateTime.SpecifyKind(v.Value, DateTimeKind.Utc),
            v => v == null ? v : DateTime.SpecifyKind(v.Value, DateTimeKind.Utc));

    protected override void OnModelCreating(ModelBuilder b)
    {
        base.OnModelCreating(b);

        b.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);

        ApplyGlobalConventions(b);
        ApplySoftDeleteFilters(b);
    }

    /// <summary>
    /// DATA_MODELS.md §9 konvansiyonları:
    /// enum'lar nvarchar, decimal precision açıkça verilir, string'ler sınırlıdır.
    /// </summary>
    private static void ApplyGlobalConventions(ModelBuilder b)
    {
        foreach (var entity in b.Model.GetEntityTypes())
        {
            foreach (var prop in entity.GetProperties())
            {
                var type = Nullable.GetUnderlyingType(prop.ClrType) ?? prop.ClrType;

                // Enum'lar okunabilirlik için metin olarak saklanır
                if (type.IsEnum)
                {
                    prop.SetProviderClrType(typeof(string));
                    prop.SetMaxLength(40);
                }

                // Varsayılan decimal precision bırakılmaz
                if (type == typeof(decimal) && prop.GetPrecision() is null)
                {
                    prop.SetPrecision(12);
                    prop.SetScale(3);
                }

                // Sınırsız nvarchar(max) kolonlarını engelle (uzun metin alanları hariç)
                if (type == typeof(string) && prop.GetMaxLength() is null && !IsLongText(prop.Name))
                {
                    prop.SetMaxLength(256);
                }
            }
        }

        static bool IsLongText(string name) =>
            name is "Value" or "Message" or "InternalNotes" or "SpecialRequirements"
                 or "ContextNote" or "SettingsJson" or "OldValues" or "NewValues"
                 or "Description" or "Caption" or "AddressLine" or "Reason"
                 or "AltText" or "SourceNote" or "Note" or "UserAgent" or "TextBody" or "Body";
    }

    /// <summary>
    /// Query filter'ı kendi konfigürasyon sınıfında tanımlanan entity'ler.
    /// Bunlar hem kendisi soft-delete edilebilir hem de soft-delete edilebilir bir
    /// principal'a zorunlu bağlı olduğu için birleşik filtre gerektirir; generic pass
    /// bunları ezmemelidir.
    /// </summary>
    private static readonly HashSet<Type> ExplicitlyFilteredTypes =
    [
        typeof(Product),
        typeof(ProductDocument)
    ];

    /// <summary>
    /// Soft delete uygulayan entity'ler için global query filter.
    ///
    /// Bağımlı (dependent) entity'lerin filtreleri konfigürasyon sınıflarında tanımlıdır:
    /// principal soft-delete edildiğinde alt kayıtların sorgulardan düşmesi gerekir,
    /// aksi halde silinmiş bir ürünün lojistiği/medyası/belgesi listelenmeye devam eder.
    /// </summary>
    private static void ApplySoftDeleteFilters(ModelBuilder b)
    {
        foreach (var entity in b.Model.GetEntityTypes())
        {
            if (!typeof(ISoftDeletable).IsAssignableFrom(entity.ClrType)) continue;
            if (ExplicitlyFilteredTypes.Contains(entity.ClrType)) continue;

            var param = Expression.Parameter(entity.ClrType, "e");
            var body = Expression.Equal(
                Expression.Property(param, nameof(ISoftDeletable.IsDeleted)),
                Expression.Constant(false));

            b.Entity(entity.ClrType).HasQueryFilter(Expression.Lambda(body, param));
        }
    }

    public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        ApplyAuditInformation();
        ApplyRowVersions();
        return base.SaveChangesAsync(cancellationToken);
    }

    public override int SaveChanges()
    {
        ApplyAuditInformation();
        ApplyRowVersions();
        return base.SaveChanges();
    }

    /// <summary>
    /// Eşzamanlılık damgası. SQL Server'da bunu `rowversion` kolonu kendisi
    /// üretiyordu; PostgreSQL'de öyle bir tip yok. Değeri burada üretiyoruz:
    /// her ekleme/güncellemede yeni bir rastgele damga yazılır, EF de kolonu
    /// eşzamanlılık belirteci olarak WHERE'e koyar. Sonuç aynı: paneldeki iki
    /// operatörden ikincisi eski damgayla kaydederse 0 satır etkilenir ve
    /// DbUpdateConcurrencyException fırlar ("kayıt değişmiş" uyarısı).
    ///
    /// API sözleşmesi DEĞİŞMEDİ: alan yine byte[] ve istemci onu opak taşır.
    /// </summary>
    private void ApplyRowVersions()
    {
        foreach (var entry in ChangeTracker.Entries<IHasRowVersion>())
        {
            if (entry.State is EntityState.Added or EntityState.Modified)
                entry.Entity.RowVersion = Guid.NewGuid().ToByteArray();
        }
    }

    /// <summary>CreatedAt/UpdatedAt ve kullanıcı alanlarını otomatik doldurur.</summary>
    private void ApplyAuditInformation()
    {
        var now = DateTime.UtcNow;
        var userId = _currentUser?.UserId;

        foreach (var entry in ChangeTracker.Entries<IAuditable>())
        {
            switch (entry.State)
            {
                case EntityState.Added:
                    entry.Entity.CreatedAt = now;
                    entry.Entity.CreatedByUserId ??= userId;
                    break;

                case EntityState.Modified:
                    entry.Entity.UpdatedAt = now;
                    entry.Entity.UpdatedByUserId = userId ?? entry.Entity.UpdatedByUserId;
                    break;
            }
        }

        // Soft delete: silme isteğini güncellemeye çevir
        foreach (var entry in ChangeTracker.Entries<ISoftDeletable>())
        {
            if (entry.State != EntityState.Deleted) continue;

            entry.State = EntityState.Modified;
            entry.Entity.IsDeleted = true;
            entry.Entity.DeletedAt = now;
        }
    }
}

/// <summary>
/// Denetim alanlarını doldurmak için oturumdaki kullanıcıyı sağlar.
/// Api katmanında HttpContext'ten okunan bir implementasyon ile kaydedilir.
/// </summary>
public interface ICurrentUserProvider
{
    int? UserId { get; }
}
