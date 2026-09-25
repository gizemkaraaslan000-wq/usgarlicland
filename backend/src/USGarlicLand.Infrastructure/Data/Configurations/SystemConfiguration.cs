using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using USGarlicLand.Domain.Entities;

namespace USGarlicLand.Infrastructure.Data.Configurations;

// ─────────────────────────────── Kimlik ───────────────────────────────

public class UserConfiguration : IEntityTypeConfiguration<User>
{
    public void Configure(EntityTypeBuilder<User> e)
    {
        e.ToTable("Users");

        e.Property(x => x.FullName).HasMaxLength(150).IsRequired();
        e.Property(x => x.Initials).HasMaxLength(4).IsRequired();
        e.Property(x => x.Email).HasMaxLength(200).IsRequired();
        e.Property(x => x.PasswordHash).HasMaxLength(500).IsRequired();
        e.Property(x => x.JobTitle).HasMaxLength(120);
        e.Property(x => x.PhoneNumber).HasMaxLength(30);
        e.Property(x => x.PanelLanguageCode).HasMaxLength(5).IsRequired();

        e.HasIndex(x => x.Email).IsUnique();

        e.HasOne(x => x.AvatarMediaAsset)
            .WithMany()
            .HasForeignKey(x => x.AvatarMediaAssetId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class RoleConfiguration : IEntityTypeConfiguration<Role>
{
    public void Configure(EntityTypeBuilder<Role> e)
    {
        e.ToTable("Roles");
        e.Property(x => x.Name).HasMaxLength(60).IsRequired();
        e.HasIndex(x => x.Name).IsUnique();
    }
}

public class UserRoleConfiguration : IEntityTypeConfiguration<UserRole>
{
    public void Configure(EntityTypeBuilder<UserRole> e)
    {
        e.ToTable("UserRoles");
        // Principal soft-delete edildiginde bagimli kayitlar da sorgulardan duser
        e.HasQueryFilter(x => !x.User.IsDeleted);
        e.HasKey(x => new { x.UserId, x.RoleId });

        e.HasOne(x => x.User).WithMany(x => x.UserRoles)
            .HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);

        e.HasOne(x => x.Role).WithMany(x => x.UserRoles)
            .HasForeignKey(x => x.RoleId).OnDelete(DeleteBehavior.Cascade);
    }
}


public class RefreshTokenConfiguration : IEntityTypeConfiguration<RefreshToken>
{
    public void Configure(EntityTypeBuilder<RefreshToken> e)
    {
        e.ToTable("RefreshTokens");
        // Principal soft-delete edildiginde bagimli kayitlar da sorgulardan duser
        e.HasQueryFilter(x => !x.User.IsDeleted);

        e.Property(x => x.TokenHash).HasMaxLength(64).IsRequired();
        e.Property(x => x.ReplacedByTokenHash).HasMaxLength(64);
        e.Property(x => x.CreatedByIp).HasMaxLength(45);
        e.Property(x => x.RevokedByIp).HasMaxLength(45);

        // Yenileme her istekte ozete gore aranir — benzersiz ve indeksli.
        e.HasIndex(x => x.TokenHash).IsUnique();
        e.HasIndex(x => new { x.UserId, x.RevokedAt });

        e.HasOne(x => x.User).WithMany(x => x.RefreshTokens)
            .HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
    }
}

// ─────────────────────────────── Referans ───────────────────────────────

public class CountryConfiguration : IEntityTypeConfiguration<Country>
{
    public void Configure(EntityTypeBuilder<Country> e)
    {
        e.ToTable("Countries");
        e.Property(x => x.IsoAlpha2).HasMaxLength(2).IsRequired().IsFixedLength();
        e.Property(x => x.IsoAlpha3).HasMaxLength(3).IsRequired().IsFixedLength();
        e.Property(x => x.NameTr).HasMaxLength(100).IsRequired();
        e.Property(x => x.NameEn).HasMaxLength(100).IsRequired();
        e.Property(x => x.Region).HasMaxLength(10);
        e.Property(x => x.PhoneCode).HasMaxLength(8);

        e.HasIndex(x => x.IsoAlpha2).IsUnique();
    }
}

public class PortConfiguration : IEntityTypeConfiguration<Port>
{
    public void Configure(EntityTypeBuilder<Port> e)
    {
        e.ToTable("Ports");
        e.Property(x => x.Name).HasMaxLength(120).IsRequired();
        e.Property(x => x.UnLocode).HasMaxLength(10);

        e.HasIndex(x => x.UnLocode).IsUnique().HasFilter("\"UnLocode\" IS NOT NULL");

        e.HasOne(x => x.Country).WithMany(x => x.Ports)
            .HasForeignKey(x => x.CountryId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class IncotermConfiguration : IEntityTypeConfiguration<Incoterm>
{
    public void Configure(EntityTypeBuilder<Incoterm> e)
    {
        e.ToTable("Incoterms");
        e.Property(x => x.Code).HasMaxLength(10).IsRequired();
        e.Property(x => x.Version).HasMaxLength(10).IsRequired();
        e.Property(x => x.DescriptionTr).HasMaxLength(200);
        e.Property(x => x.DescriptionEn).HasMaxLength(200);

        e.HasIndex(x => new { x.Code, x.Version }).IsUnique();

        e.HasOne(x => x.DefaultPort).WithMany()
            .HasForeignKey(x => x.DefaultPortId).OnDelete(DeleteBehavior.Restrict);
    }
}

// ─────────────────────────────── Medya ───────────────────────────────

public class MediaAssetConfiguration : IEntityTypeConfiguration<MediaAsset>
{
    public void Configure(EntityTypeBuilder<MediaAsset> e)
    {
        e.ToTable("MediaAssets");

        e.Property(x => x.FileName).HasMaxLength(255).IsRequired();
        e.Property(x => x.OriginalFileName).HasMaxLength(255).IsRequired();
        e.Property(x => x.StoragePath).HasMaxLength(500).IsRequired();
        e.Property(x => x.MimeType).HasMaxLength(100).IsRequired();
        e.Property(x => x.Hash).HasMaxLength(64);
        e.Property(x => x.Title).HasMaxLength(200);
        e.Property(x => x.ThumbnailStoragePath).HasMaxLength(500);

        // Mükerrer yükleme engeli
        e.HasIndex(x => x.Hash).IsUnique().HasFilter("\"Hash\" IS NOT NULL AND NOT \"IsDeleted\"");
        e.HasIndex(x => new { x.MediaType, x.CreatedAt });
        e.HasIndex(x => x.IsUsed);

        e.HasOne(x => x.UploadedByUser).WithMany()
            .HasForeignKey(x => x.UploadedByUserId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class MediaAssetAltTextConfiguration : IEntityTypeConfiguration<MediaAssetAltText>
{
    public void Configure(EntityTypeBuilder<MediaAssetAltText> e)
    {
        e.ToTable("MediaAssetAltTexts");
        // Principal soft-delete edildiginde bagimli kayitlar da sorgulardan duser
        e.HasQueryFilter(x => !x.MediaAsset.IsDeleted);
        e.Property(x => x.AltText).HasMaxLength(300).IsRequired();

        e.HasIndex(x => new { x.MediaAssetId, x.LanguageId }).IsUnique();

        e.HasOne(x => x.MediaAsset).WithMany(x => x.AltTexts)
            .HasForeignKey(x => x.MediaAssetId).OnDelete(DeleteBehavior.Cascade);

        e.HasOne(x => x.Language).WithMany()
            .HasForeignKey(x => x.LanguageId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class MediaTagConfiguration : IEntityTypeConfiguration<MediaTag>
{
    public void Configure(EntityTypeBuilder<MediaTag> e)
    {
        e.ToTable("MediaTags");
        e.Property(x => x.Name).HasMaxLength(80).IsRequired();
        e.Property(x => x.Slug).HasMaxLength(80).IsRequired();
        e.HasIndex(x => x.Slug).IsUnique();
    }
}

public class MediaAssetTagConfiguration : IEntityTypeConfiguration<MediaAssetTag>
{
    public void Configure(EntityTypeBuilder<MediaAssetTag> e)
    {
        e.ToTable("MediaAssetTags");
        // Principal soft-delete edildiginde bagimli kayitlar da sorgulardan duser
        e.HasQueryFilter(x => !x.MediaAsset.IsDeleted);
        e.HasKey(x => new { x.MediaAssetId, x.MediaTagId });

        e.HasOne(x => x.MediaAsset).WithMany(x => x.Tags)
            .HasForeignKey(x => x.MediaAssetId).OnDelete(DeleteBehavior.Cascade);

        e.HasOne(x => x.MediaTag).WithMany(x => x.MediaAssets)
            .HasForeignKey(x => x.MediaTagId).OnDelete(DeleteBehavior.Cascade);
    }
}

// ─────────────────────────────── İçerik ───────────────────────────────

public class PageConfiguration : IEntityTypeConfiguration<Page>
{
    public void Configure(EntityTypeBuilder<Page> e)
    {
        e.ToTable("Pages");
        e.Property(x => x.Slug).HasMaxLength(120).IsRequired();
        e.Property(x => x.InternalName).HasMaxLength(150).IsRequired();
        e.Property(x => x.Template).HasMaxLength(60);

        /*
         * Benzersizlik SİLİNMEMİŞ sayfalar arasında.
         *
         * Filtresiz bırakılsaydı silinen bir sayfanın adresi sonsuza dek
         * rezerve kalırdı — üstelik SESSİZCE: sorgular soft-delete filtresi
         * yüzünden o satırı görmez, çakışma kontrolü "boşta" der, kaydetme
         * ise veritabanı indeksinden 500 alırdı. MediaAsset.Hash ile aynı
         * kalıp.
         */
        e.HasIndex(x => x.Slug).IsUnique().HasFilter("NOT \"IsDeleted\"");

        // Kasa HTML-Sayfalar §10: "(yayinda, dil)" indeksi. Bu projede dil
        // sayfada değil çeviride; kalan ayırt edici alan yayın durumu.
        // Public liste ucunun tek sorgusu tam olarak bunu filtreliyor.
        e.HasIndex(x => new { x.Status, x.SortOrder });

        e.HasOne(x => x.HeroMediaAsset).WithMany()
            .HasForeignKey(x => x.HeroMediaAssetId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class VideoConfiguration : IEntityTypeConfiguration<Video>
{
    public void Configure(EntityTypeBuilder<Video> e)
    {
        e.ToTable("Videos");
        e.Property(x => x.Slug).HasMaxLength(120).IsRequired();
        e.Property(x => x.VideoKey).HasMaxLength(50).IsRequired();

        // Kasa Videolar §10.
        e.HasIndex(x => x.Slug).IsUnique();
        e.HasIndex(x => new { x.IsPublished, x.SortOrder });

        // Aynı video iki kez eklenmesin: sağlayıcı + kimlik birlikte benzersiz.
        // Kasa bunu istemiyor ama mükerrer kayıt vitrinde aynı videoyu iki kez
        // gösterirdi ve kimse fark etmezdi.
        e.HasIndex(x => new { x.Provider, x.VideoKey }).IsUnique();

        // MediaAsset soft-delete filtresi ile eşleşen filtre (EF uyarısı 10622);
        // Catalog ve PageSection ile aynı kalıp.
        e.HasQueryFilter(x => x.ThumbnailMediaAsset == null || !x.ThumbnailMediaAsset.IsDeleted);

        e.HasOne(x => x.ThumbnailMediaAsset).WithMany()
            .HasForeignKey(x => x.ThumbnailMediaAssetId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class NewsletterSubscriberConfiguration : IEntityTypeConfiguration<NewsletterSubscriber>
{
    public void Configure(EntityTypeBuilder<NewsletterSubscriber> e)
    {
        e.ToTable("NewsletterSubscribers");
        e.Property(x => x.Email).HasMaxLength(255).IsRequired();
        e.Property(x => x.SignupIp).HasMaxLength(45);
        e.Property(x => x.SignupSource).HasMaxLength(100);
        e.Property(x => x.ConsentText).HasMaxLength(500);
        e.Property(x => x.ConfirmToken).HasMaxLength(64);
        e.Property(x => x.UnsubscribeToken).HasMaxLength(64).IsRequired();
        e.Property(x => x.LanguageCode).HasMaxLength(5).IsRequired();

        // Kasa E-Bulten §10.
        e.HasIndex(x => x.Email).IsUnique();
        e.HasIndex(x => new { x.Status, x.SubscribedAt });
        e.HasIndex(x => x.UnsubscribeToken).IsUnique();

        // Onay belirteci kullanıldıktan sonra null olur; filtreli benzersizlik.
        e.HasIndex(x => x.ConfirmToken).IsUnique().HasFilter("\"ConfirmToken\" IS NOT NULL");
    }
}

public class NewsletterCampaignConfiguration : IEntityTypeConfiguration<NewsletterCampaign>
{
    public void Configure(EntityTypeBuilder<NewsletterCampaign> e)
    {
        e.ToTable("NewsletterCampaigns");
        e.Property(x => x.InternalName).HasMaxLength(150).IsRequired();
        e.HasIndex(x => new { x.Status, x.CreatedAt });
    }
}

public class NewsletterCampaignTextConfiguration : IEntityTypeConfiguration<NewsletterCampaignText>
{
    public void Configure(EntityTypeBuilder<NewsletterCampaignText> e)
    {
        e.ToTable("NewsletterCampaignTexts");
        e.Property(x => x.Subject).HasMaxLength(300).IsRequired();
        e.Property(x => x.Body).IsRequired();

        e.HasIndex(x => new { x.NewsletterCampaignId, x.LanguageId }).IsUnique();

        e.HasOne(x => x.Campaign).WithMany(x => x.Texts)
            .HasForeignKey(x => x.NewsletterCampaignId).OnDelete(DeleteBehavior.Cascade);

        e.HasOne(x => x.Language).WithMany()
            .HasForeignKey(x => x.LanguageId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class OutboundEmailConfiguration : IEntityTypeConfiguration<OutboundEmail>
{
    public void Configure(EntityTypeBuilder<OutboundEmail> e)
    {
        e.ToTable("OutboundEmails");
        e.Property(x => x.To).HasMaxLength(255).IsRequired();
        e.Property(x => x.Subject).HasMaxLength(300).IsRequired();
        e.Property(x => x.ReplyTo).HasMaxLength(255);
        e.Property(x => x.LastError).HasMaxLength(500);

        // Gövde uzun metin: bülten içeriği birkaç KB olabilir.
        e.Property(x => x.TextBody).IsRequired();

        // Dağıtıcının her turda attığı sorgu tam olarak bu: bekleyen ya da
        // başarısız, zamanı gelmiş satırlar, eskiden yeniye.
        e.HasIndex(x => new { x.Status, x.NotBefore });
    }
}

public class MenuItemConfiguration : IEntityTypeConfiguration<MenuItem>
{
    public void Configure(EntityTypeBuilder<MenuItem> e)
    {
        e.ToTable("MenuItems");
        e.Property(x => x.RouteKey).HasMaxLength(40);
        e.Property(x => x.ExternalUrl).HasMaxLength(500);

        // Kasa Header-Menu §10 / Footer-Menu §10: menü HER SAYFADA okunuyor.
        // Dil bu projede menüde değil çeviride; kalan alanlar bunlar.
        e.HasIndex(x => new { x.Location, x.IsPublished, x.ParentId, x.SortOrder });

        /*
         * Üst öğe silinince alt ağaç da gider — ama CASCADE DEĞİL, KODDAN.
         *
         * SQL Server kendine başvuran bir yabancı anahtarda cascade'i
         * reddediyor (hata 1785: "may cause cycles or multiple cascade
         * paths"). Bu yüzden Restrict; MenusController.Delete önce alt
         * öğeleri, sonra öğenin kendisini siliyor. Derinlik 2 olduğu için
         * tek seviye yetiyor.
         *
         * Alternatif ("alt öğeleri üst seviyeye taşı") kasa §3'te seçenek
         * olarak duruyor; silmeyi seçtik çünkü taşınan öğe bağlamını
         * kaybedip menüde anlamsız bir madde olarak kalıyor. Panel silmeden
         * önce kaç alt öğenin gideceğini söylüyor.
         */
        e.HasOne(x => x.Parent).WithMany(x => x.Children)
            .HasForeignKey(x => x.ParentId).OnDelete(DeleteBehavior.Restrict);

        /*
         * Hedef sayfa GERÇEK yabancı anahtar — kasa §4.2, §15 "Düzelt".
         * Restrict: sayfa silinmeden önce menü bağlantısı kaldırılmalı.
         * Uyarı PagesController'da, engel burada.
         *
         * Page soft-delete edildiği için eşleşen sorgu filtresi gerekiyor;
         * PageSection ve Catalog ile aynı kalıp (EF uyarısı 10622).
         */
        e.HasQueryFilter(x => x.Page == null || !x.Page.IsDeleted);

        e.HasOne(x => x.Page).WithMany()
            .HasForeignKey(x => x.PageId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class PageSlugHistoryConfiguration : IEntityTypeConfiguration<PageSlugHistory>
{
    public void Configure(EntityTypeBuilder<PageSlugHistory> e)
    {
        e.ToTable("PageSlugHistory");
        e.Property(x => x.Slug).HasMaxLength(120).IsRequired();

        // PageSection ile ayni kalip: principal soft-delete edilince
        // yonlendirme kaydi da sorgulardan duser. Silinmis bir sayfaya
        // yonlendirmek 404 yerine 301+404 zinciri yaratirdi.
        e.HasQueryFilter(x => !x.Page.IsDeleted);

        // Eski adresler de yeni slug'larla ayni benzersizlik havuzunda.
        e.HasIndex(x => x.Slug).IsUnique();

        e.HasOne(x => x.Page).WithMany(x => x.SlugHistory)
            .HasForeignKey(x => x.PageId).OnDelete(DeleteBehavior.Cascade);
    }
}

public class PageSectionConfiguration : IEntityTypeConfiguration<PageSection>
{
    public void Configure(EntityTypeBuilder<PageSection> e)
    {
        e.ToTable("PageSections");
        // Principal soft-delete edildiginde bagimli kayitlar da sorgulardan duser
        e.HasQueryFilter(x => !x.Page.IsDeleted);
        e.HasIndex(x => new { x.PageId, x.SortOrder });

        e.HasOne(x => x.Page).WithMany(x => x.Sections)
            .HasForeignKey(x => x.PageId).OnDelete(DeleteBehavior.Cascade);

        e.HasOne(x => x.MediaAsset).WithMany()
            .HasForeignKey(x => x.MediaAssetId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class ProcessStepConfiguration : IEntityTypeConfiguration<ProcessStep>
{
    public void Configure(EntityTypeBuilder<ProcessStep> e)
    {
        e.ToTable("ProcessSteps");
        e.Property(x => x.Slug).HasMaxLength(80).IsRequired();
        e.Property(x => x.IconName).HasMaxLength(60);
        e.HasIndex(x => x.StepNumber).IsUnique();

        e.HasOne(x => x.MediaAsset).WithMany()
            .HasForeignKey(x => x.MediaAssetId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class TeamMemberConfiguration : IEntityTypeConfiguration<TeamMember>
{
    public void Configure(EntityTypeBuilder<TeamMember> e)
    {
        e.ToTable("TeamMembers");
        e.Property(x => x.FullName).HasMaxLength(150).IsRequired();
        e.Property(x => x.Email).HasMaxLength(200);
        e.Property(x => x.PhoneNumber).HasMaxLength(30);

        // Kasa Ekipler §10.
        e.HasIndex(x => new { x.IsActive, x.SortOrder });

        e.HasOne(x => x.PhotoMediaAsset).WithMany()
            .HasForeignKey(x => x.PhotoMediaAssetId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class TeamMemberSocialLinkConfiguration : IEntityTypeConfiguration<TeamMemberSocialLink>
{
    public void Configure(EntityTypeBuilder<TeamMemberSocialLink> e)
    {
        e.ToTable("TeamMemberSocialLinks");
        e.Property(x => x.Url).HasMaxLength(500).IsRequired();

        // Kasa §10.
        e.HasIndex(x => new { x.TeamMemberId, x.SortOrder });

        // Kasa §3: "Aynı kişi + aynı platform İKİ KEZ EKLENEMEZ."
        e.HasIndex(x => new { x.TeamMemberId, x.Platform }).IsUnique();

        // Kasa §3: kişi silinince sosyal bağlantıları da gider. Gerçek FK +
        // cascade; kaynak projedeki yetim kayıt sorunu yapısal olarak yok.
        e.HasOne(x => x.TeamMember).WithMany(x => x.SocialLinks)
            .HasForeignKey(x => x.TeamMemberId).OnDelete(DeleteBehavior.Cascade);
    }
}

// ─────────────────────────────── Ayarlar ───────────────────────────────

public class CompanySettingsConfiguration : IEntityTypeConfiguration<CompanySettings>
{
    public void Configure(EntityTypeBuilder<CompanySettings> e)
    {
        e.ToTable("CompanySettings");

        e.Property(x => x.LegalTitle).HasMaxLength(250).IsRequired();
        e.Property(x => x.DisplayName).HasMaxLength(120).IsRequired();
        e.Property(x => x.TaxOffice).HasMaxLength(120);
        e.Property(x => x.TaxNumber).HasMaxLength(20);
        e.Property(x => x.TradeRegistryNo).HasMaxLength(40);
        e.Property(x => x.MersisNo).HasMaxLength(30);
        e.Property(x => x.ExporterRegistrationCode).HasMaxLength(40);
        e.Property(x => x.District).HasMaxLength(80);
        e.Property(x => x.City).HasMaxLength(80);
        e.Property(x => x.PostalCode).HasMaxLength(10);
        e.Property(x => x.CountryCode).HasMaxLength(2).IsRequired();
        e.Property(x => x.Email).HasMaxLength(200);
        e.Property(x => x.Phone1).HasMaxLength(30);
        e.Property(x => x.Phone2).HasMaxLength(30);
        e.Property(x => x.WhatsAppNumber).HasMaxLength(30);
        e.Property(x => x.Latitude).HasPrecision(9, 6);
        e.Property(x => x.Longitude).HasPrecision(9, 6);

        e.HasOne(x => x.LogoMediaAsset).WithMany()
            .HasForeignKey(x => x.LogoMediaAssetId).OnDelete(DeleteBehavior.Restrict);
    }
}


public class CompanyCertificateConfiguration : IEntityTypeConfiguration<CompanyCertificate>
{
    public void Configure(EntityTypeBuilder<CompanyCertificate> e)
    {
        e.ToTable("CompanyCertificates");
        e.Property(x => x.Name).HasMaxLength(120).IsRequired();
        e.Property(x => x.Standard).HasMaxLength(120);
        e.Property(x => x.CertificateNumber).HasMaxLength(60);
        e.Property(x => x.IssuingBody).HasMaxLength(200);

        e.HasIndex(x => x.CertificateNumber).IsUnique().HasFilter("\"CertificateNumber\" IS NOT NULL");

        // Kasa Belgeler §10: yayın filtresi + sıralama.
        e.HasIndex(x => new { x.IsActive, x.SortOrder });

        e.HasOne(x => x.ScanMediaAsset).WithMany()
            .HasForeignKey(x => x.ScanMediaAssetId).OnDelete(DeleteBehavior.Restrict);

        e.HasOne(x => x.DocumentMediaAsset).WithMany()
            .HasForeignKey(x => x.DocumentMediaAssetId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class SystemSettingsConfiguration : IEntityTypeConfiguration<SystemSettings>
{
    public void Configure(EntityTypeBuilder<SystemSettings> e)
    {
        e.ToTable("SystemSettings");
        e.Property(x => x.TimeZoneId).HasMaxLength(80).IsRequired();
        e.Property(x => x.CurrencyCode).HasMaxLength(3).IsRequired();
        e.Property(x => x.DateFormat).HasMaxLength(20).IsRequired();

        e.HasOne(x => x.DefaultLanguage).WithMany()
            .HasForeignKey(x => x.DefaultLanguageId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class BusinessHoursConfiguration : IEntityTypeConfiguration<BusinessHours>
{
    public void Configure(EntityTypeBuilder<BusinessHours> e)
    {
        e.ToTable("BusinessHours");
        e.Property(x => x.NoteKey).HasMaxLength(200);
        e.HasIndex(x => x.DayOfWeek).IsUnique();
    }
}

public class NotificationSettingConfiguration : IEntityTypeConfiguration<NotificationSetting>
{
    public void Configure(EntityTypeBuilder<NotificationSetting> e)
    {
        e.ToTable("NotificationSettings");
        e.HasIndex(x => new { x.UserId, x.NotificationType }).IsUnique();

        e.HasOne(x => x.User).WithMany(x => x.NotificationSettings)
            .HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
    }
}

public class AuditLogConfiguration : IEntityTypeConfiguration<AuditLog>
{
    public void Configure(EntityTypeBuilder<AuditLog> e)
    {
        e.ToTable("AuditLogs");
        e.Property(x => x.EntityType).HasMaxLength(80).IsRequired();
        e.Property(x => x.ChangedColumns).HasMaxLength(1000);
        e.Property(x => x.IpAddress).HasMaxLength(45);

        e.HasIndex(x => new { x.EntityType, x.EntityId });
        e.HasIndex(x => x.CreatedAt);

        e.HasOne(x => x.User).WithMany()
            .HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
    }
}

// ═══════════════════ Vitrin içerik modülleri ═══════════════════
//
// Üçünün de indeksi kasanın §10'unda aynı biçimde yazılı: (yayinda, dil, sira).
// `dil` bu projede satırda DEĞİL, çeviri tablosunda olduğu için indeks
// (IsPublished, SortOrder) olarak kuruluyor — kasanın istediği sorguyu
// birebir karşılıyor: "yayındakileri sıraya göre getir".

public class FaqItemConfiguration : IEntityTypeConfiguration<FaqItem>
{
    public void Configure(EntityTypeBuilder<FaqItem> e)
    {
        e.ToTable("FaqItems");
        e.Property(x => x.Slug).HasMaxLength(80).IsRequired();
        e.HasIndex(x => x.Slug).IsUnique();
        e.HasIndex(x => new { x.IsPublished, x.SortOrder });
    }
}

public class SiteFeatureConfiguration : IEntityTypeConfiguration<SiteFeature>
{
    public void Configure(EntityTypeBuilder<SiteFeature> e)
    {
        e.ToTable("SiteFeatures");
        e.Property(x => x.Slug).HasMaxLength(80).IsRequired();
        e.Property(x => x.IconKey).HasMaxLength(60).IsRequired();
        e.HasIndex(x => x.Slug).IsUnique();
        e.HasIndex(x => new { x.IsPublished, x.SortOrder });
    }
}

public class SiteCounterConfiguration : IEntityTypeConfiguration<SiteCounter>
{
    public void Configure(EntityTypeBuilder<SiteCounter> e)
    {
        e.ToTable("SiteCounters");
        e.Property(x => x.Slug).HasMaxLength(80).IsRequired();
        e.Property(x => x.IconKey).HasMaxLength(60);
        // Son ek tek karakterlik semboller icin: "+", "%", "K", "M", "sn"
        e.Property(x => x.Suffix).HasMaxLength(5);
        e.HasIndex(x => x.Slug).IsUnique();
        e.HasIndex(x => new { x.IsPublished, x.SortOrder });
    }
}

// ═══════════════════ Kataloglar ve Foto Galeri ═══════════════════

public class CatalogConfiguration : IEntityTypeConfiguration<Catalog>
{
    public void Configure(EntityTypeBuilder<Catalog> e)
    {
        e.ToTable("Catalogs");
        // Principal soft-delete edildiginde bagimli kayitlar da sorgulardan duser.
        // PageSection ile ayni kalip: kapak medyasi silinmisse katalog sorgulara
        // girmez. Pratikte olusmaz (Medya ekrani kullanimdaki dosyayi silmiyor),
        // ama davranis TANIMLI olur, EF uyarisi da kalkar.
        e.HasQueryFilter(x => !x.CoverMediaAsset.IsDeleted);
        e.Property(x => x.Slug).HasMaxLength(80).IsRequired();
        e.Property(x => x.LinkUrl).HasMaxLength(500);

        e.HasIndex(x => x.Slug).IsUnique();
        // Kasa §10: (yayinda, dil, sira). Dil burada isteğe bağlı bir süzgeç.
        e.HasIndex(x => new { x.IsPublished, x.LanguageId, x.SortOrder });

        // Kapak ve dosya PAYLAŞILAN kitaplıktan gelir: Restrict, çünkü kullanımdaki
        // bir medyanın silinmesi katalogu sessizce bozardı. Medya ekranı zaten
        // kullanımdaki dosyayı silmeyi reddediyor (IMediaUsageTracker).
        e.HasOne(x => x.CoverMediaAsset).WithMany()
            .HasForeignKey(x => x.CoverMediaAssetId).OnDelete(DeleteBehavior.Restrict);

        e.HasOne(x => x.FileMediaAsset).WithMany()
            .HasForeignKey(x => x.FileMediaAssetId).OnDelete(DeleteBehavior.Restrict);

        e.HasOne(x => x.Language).WithMany()
            .HasForeignKey(x => x.LanguageId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class PhotoAlbumConfiguration : IEntityTypeConfiguration<PhotoAlbum>
{
    public void Configure(EntityTypeBuilder<PhotoAlbum> e)
    {
        e.ToTable("PhotoAlbums");
        e.Property(x => x.Slug).HasMaxLength(80).IsRequired();

        e.HasIndex(x => x.Slug).IsUnique();
        e.HasIndex(x => new { x.IsPublished, x.SortOrder });

        e.HasOne(x => x.CoverMediaAsset).WithMany()
            .HasForeignKey(x => x.CoverMediaAssetId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class AlbumPhotoConfiguration : IEntityTypeConfiguration<AlbumPhoto>
{
    public void Configure(EntityTypeBuilder<AlbumPhoto> e)
    {
        e.ToTable("AlbumPhotos");
        // Hem albumun kapagi hem fotografin kendisi paylasilan kitapliktan gelir.
        e.HasQueryFilter(x => !x.MediaAsset.IsDeleted);

        // Kasa Foto-Galeri §3/§14'ün EN KRİTİK maddesi: gerçek yabancı anahtar.
        // Kaynak projede bu kısıt olmadığı için 15 yetim fotoğraf oluşmuş.
        // Cascade: albüm silinince bağlar da silinir, yetim satır oluşamaz.
        e.HasOne(x => x.PhotoAlbum).WithMany(x => x.Photos)
            .HasForeignKey(x => x.PhotoAlbumId).OnDelete(DeleteBehavior.Cascade);

        e.HasOne(x => x.MediaAsset).WithMany()
            .HasForeignKey(x => x.MediaAssetId).OnDelete(DeleteBehavior.Restrict);

        // Kasa §10: (albumId, sira). Albüm içi sıralama tek indeksle karşılanır.
        e.HasIndex(x => new { x.PhotoAlbumId, x.SortOrder });

        // Aynı görsel bir albüme iki kez eklenemez: ızgarada tekrar eden kare.
        e.HasIndex(x => new { x.PhotoAlbumId, x.MediaAssetId }).IsUnique();
    }
}

public class CookieConsentSettingsConfiguration : IEntityTypeConfiguration<CookieConsentSettings>
{
    public void Configure(EntityTypeBuilder<CookieConsentSettings> e)
    {
        e.ToTable("CookieConsentSettings");

        // Politika sayfası silinirse bant bağlantısız kalır, kayıt bozulmaz.
        e.HasOne(x => x.PolicyPage).WithMany()
            .HasForeignKey(x => x.PolicyPageId).OnDelete(DeleteBehavior.SetNull);
    }
}

public class MaintenanceSettingsConfiguration : IEntityTypeConfiguration<MaintenanceSettings>
{
    public void Configure(EntityTypeBuilder<MaintenanceSettings> e)
    {
        e.ToTable("MaintenanceSettings");
        e.Property(x => x.ContactLine).HasMaxLength(200);
    }
}

public class MaintenanceMessageConfiguration : IEntityTypeConfiguration<MaintenanceMessage>
{
    public void Configure(EntityTypeBuilder<MaintenanceMessage> e)
    {
        e.ToTable("MaintenanceMessages");
        e.Property(x => x.Title).HasMaxLength(200).IsRequired();
        e.Property(x => x.Body).HasMaxLength(1000);

        // Dil basina EN FAZLA BIR metin: iki satir olsaydi hangisinin
        // basilacagi rastgele olurdu.
        e.HasIndex(x => new { x.MaintenanceSettingsId, x.LanguageId }).IsUnique();

        e.HasOne(x => x.MaintenanceSettings).WithMany(x => x.Messages)
            .HasForeignKey(x => x.MaintenanceSettingsId).OnDelete(DeleteBehavior.Cascade);

        e.HasOne(x => x.Language).WithMany()
            .HasForeignKey(x => x.LanguageId).OnDelete(DeleteBehavior.Cascade);
    }
}

public class SocialAccountConfiguration : IEntityTypeConfiguration<SocialAccount>
{
    public void Configure(EntityTypeBuilder<SocialAccount> e)
    {
        e.ToTable("SocialAccounts");
        e.Property(x => x.Url).HasMaxLength(500).IsRequired();

        // Kasa Sosyal-Medya §4.4: aynı platform iki kez eklenemez.
        e.HasIndex(x => x.Platform).IsUnique();

        // Kasa §10: yayın filtresi + sıralama.
        e.HasIndex(x => new { x.IsActive, x.SortOrder });
    }
}

public class PageHeaderSettingConfiguration : IEntityTypeConfiguration<PageHeaderSetting>
{
    public void Configure(EntityTypeBuilder<PageHeaderSetting> e)
    {
        e.ToTable("PageHeaderSettings");
        e.Property(x => x.Key).HasMaxLength(50).IsRequired();

        // Kasa §3, §10: anahtar benzersiz — mükerrer kayıt sessizce yanlış sonuç üretir.
        e.HasIndex(x => x.Key).IsUnique();

        e.HasOne(x => x.BackgroundMediaAsset).WithMany()
            .HasForeignKey(x => x.BackgroundMediaAssetId).OnDelete(DeleteBehavior.Restrict);
    }
}

// ───────────── Pazarlama şeritleri (kasa: Markalar, Yorumlar, Tetikleyiciler) ─────────────

public class BrandConfiguration : IEntityTypeConfiguration<Brand>
{
    public void Configure(EntityTypeBuilder<Brand> e)
    {
        e.ToTable("Brands");
        e.Property(x => x.Name).HasMaxLength(200).IsRequired();
        e.Property(x => x.Url).HasMaxLength(500);
        e.HasIndex(x => new { x.IsPublished, x.SortOrder });

        e.HasOne(x => x.LogoMediaAsset).WithMany()
            .HasForeignKey(x => x.LogoMediaAssetId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class TestimonialConfiguration : IEntityTypeConfiguration<Testimonial>
{
    public void Configure(EntityTypeBuilder<Testimonial> e)
    {
        e.ToTable("Testimonials");
        e.Property(x => x.AuthorName).HasMaxLength(200).IsRequired();
        e.Property(x => x.Source).HasMaxLength(100);
        e.HasIndex(x => new { x.IsPublished, x.SortOrder });

        e.HasOne(x => x.PortraitMediaAsset).WithMany()
            .HasForeignKey(x => x.PortraitMediaAssetId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class CallToActionConfiguration : IEntityTypeConfiguration<CallToAction>
{
    public void Configure(EntityTypeBuilder<CallToAction> e)
    {
        e.ToTable("CallToActions");
        e.Property(x => x.ButtonUrl).HasMaxLength(500);

        // Public sorgu: "bu konumda yayındaki kayıt".
        e.HasIndex(x => new { x.Position, x.IsPublished });
    }
}
