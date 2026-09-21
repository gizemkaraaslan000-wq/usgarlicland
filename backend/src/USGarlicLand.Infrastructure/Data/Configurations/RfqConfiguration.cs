using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using USGarlicLand.Domain.Entities;

namespace USGarlicLand.Infrastructure.Data.Configurations;

public class QuoteRequestConfiguration : IEntityTypeConfiguration<QuoteRequest>
{
    public void Configure(EntityTypeBuilder<QuoteRequest> e)
    {
        e.ToTable("QuoteRequests");

        e.Property(x => x.ReferenceNo).HasMaxLength(20).IsRequired();
        e.Property(x => x.CompanyLegalName).HasMaxLength(200).IsRequired();
        e.Property(x => x.ContactPerson).HasMaxLength(150).IsRequired();
        e.Property(x => x.CorporateEmail).HasMaxLength(200).IsRequired();
        e.Property(x => x.PhoneCountryCode).HasMaxLength(8);
        e.Property(x => x.PhoneNumber).HasMaxLength(30);
        e.Property(x => x.DischargePortText).HasMaxLength(200);
        e.Property(x => x.VatOrRegistrationNo).HasMaxLength(80);
        e.Property(x => x.Website).HasMaxLength(200);
        e.Property(x => x.IpAddress).HasMaxLength(45);

        e.Property(x => x.VolumeAmount).HasPrecision(12, 2);
        e.Property(x => x.EstimatedValueEur).HasPrecision(14, 2);

        e.HasIndex(x => x.ReferenceNo).IsUnique();

        // Panel varsayılan görünümü: duruma göre filtre + tarihe göre sıralama
        e.HasIndex(x => new { x.Status, x.CreatedAt });
        e.HasIndex(x => x.CountryId);
        e.HasIndex(x => x.AssignedUserId);

        e.HasOne(x => x.Country)
            .WithMany()
            .HasForeignKey(x => x.CountryId)
            .OnDelete(DeleteBehavior.Restrict);

        e.HasOne(x => x.DischargePort)
            .WithMany()
            .HasForeignKey(x => x.DischargePortId)
            .OnDelete(DeleteBehavior.Restrict);

        e.HasOne(x => x.Incoterm)
            .WithMany()
            .HasForeignKey(x => x.IncotermId)
            .OnDelete(DeleteBehavior.Restrict);

        e.HasOne(x => x.AssignedUser)
            .WithMany(x => x.AssignedQuoteRequests)
            .HasForeignKey(x => x.AssignedUserId)
            .OnDelete(DeleteBehavior.Restrict);

        e.HasOne(x => x.SubmittedLanguage)
            .WithMany()
            .HasForeignKey(x => x.SubmittedLanguageId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class QuoteRequestItemConfiguration : IEntityTypeConfiguration<QuoteRequestItem>
{
    public void Configure(EntityTypeBuilder<QuoteRequestItem> e)
    {
        e.ToTable("QuoteRequestItems");
        // Principal soft-delete edildiginde bagimli kayitlar da sorgulardan duser
        e.HasQueryFilter(x => !x.QuoteRequest.IsDeleted && !x.Product.IsDeleted);

        e.Property(x => x.RequestedVolume).HasPrecision(12, 2);
        e.Property(x => x.Notes).HasMaxLength(500);

        e.HasIndex(x => new { x.QuoteRequestId, x.ProductId }).IsUnique();

        e.HasOne(x => x.QuoteRequest)
            .WithMany(x => x.Items)
            .HasForeignKey(x => x.QuoteRequestId)
            .OnDelete(DeleteBehavior.Cascade);

        // Talep edilmiş ürün silinemez
        e.HasOne(x => x.Product)
            .WithMany(x => x.QuoteRequestItems)
            .HasForeignKey(x => x.ProductId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class QuoteRequestStatusHistoryConfiguration : IEntityTypeConfiguration<QuoteRequestStatusHistory>
{
    public void Configure(EntityTypeBuilder<QuoteRequestStatusHistory> e)
    {
        e.ToTable("QuoteRequestStatusHistories");
        // Principal soft-delete edildiginde bagimli kayitlar da sorgulardan duser
        e.HasQueryFilter(x => !x.QuoteRequest.IsDeleted);

        e.Property(x => x.Note).HasMaxLength(500);
        e.HasIndex(x => new { x.QuoteRequestId, x.CreatedAt });

        e.HasOne(x => x.QuoteRequest)
            .WithMany(x => x.StatusHistory)
            .HasForeignKey(x => x.QuoteRequestId)
            .OnDelete(DeleteBehavior.Cascade);

        e.HasOne(x => x.ChangedByUser)
            .WithMany()
            .HasForeignKey(x => x.ChangedByUserId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class ContactMessageConfiguration : IEntityTypeConfiguration<ContactMessage>
{
    public void Configure(EntityTypeBuilder<ContactMessage> e)
    {
        e.ToTable("ContactMessages");

        e.Property(x => x.FullName).HasMaxLength(150).IsRequired();
        e.Property(x => x.Email).HasMaxLength(200).IsRequired();
        e.Property(x => x.Phone).HasMaxLength(30);
        // İstek 4000 ile sınırlıydı ama kolon nvarchar(max) idi; API dışı bir yazma yolu sınırsız kalıyordu.
        e.Property(x => x.Message).HasMaxLength(4000).IsRequired();
        e.Property(x => x.IpAddress).HasMaxLength(45);

        e.HasIndex(x => new { x.Status, x.CreatedAt });

        e.HasOne(x => x.HandledByUser)
            .WithMany()
            .HasForeignKey(x => x.HandledByUserId)
            .OnDelete(DeleteBehavior.Restrict);

        e.HasOne(x => x.SubmittedLanguage)
            .WithMany()
            .HasForeignKey(x => x.SubmittedLanguageId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
