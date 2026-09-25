using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using USGarlicLand.Domain.Entities;

namespace USGarlicLand.Infrastructure.Data.Configurations;

public class GeographicalIndicationConfiguration : IEntityTypeConfiguration<GeographicalIndication>
{
    public void Configure(EntityTypeBuilder<GeographicalIndication> e)
    {
        e.ToTable("GeographicalIndications");
        e.Property(x => x.ProductName).HasMaxLength(150).IsRequired();
        e.Property(x => x.IndicationType).HasMaxLength(80).IsRequired();
        e.Property(x => x.FileNumber).HasMaxLength(40).IsRequired();
        e.Property(x => x.RegistrationNumber).HasMaxLength(40).IsRequired();
        e.Property(x => x.Province).HasMaxLength(80).IsRequired();
        e.Property(x => x.Applicant).HasMaxLength(200).IsRequired();

        e.HasIndex(x => x.RegistrationNumber).IsUnique();

        e.HasOne(x => x.CertificateMediaAsset)
            .WithMany()
            .HasForeignKey(x => x.CertificateMediaAssetId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class VarietalSpecificationConfiguration : IEntityTypeConfiguration<VarietalSpecification>
{
    public void Configure(EntityTypeBuilder<VarietalSpecification> e)
    {
        e.ToTable("VarietalSpecifications");
        e.Property(x => x.Name).HasMaxLength(150).IsRequired();
        e.Property(x => x.BotanicalName).HasMaxLength(150);

        e.Property(x => x.AvgCloveWeightMinG).HasPrecision(6, 2);
        e.Property(x => x.AvgCloveWeightMaxG).HasPrecision(6, 2);

        e.HasOne(x => x.GeographicalIndication)
            .WithMany(x => x.VarietalSpecifications)
            .HasForeignKey(x => x.GeographicalIndicationId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class CategoryConfiguration : IEntityTypeConfiguration<Category>
{
    public void Configure(EntityTypeBuilder<Category> e)
    {
        e.ToTable("Categories");
        e.Property(x => x.Slug).HasMaxLength(80).IsRequired();
        e.Property(x => x.IconName).HasMaxLength(60);

        e.HasIndex(x => x.Slug).IsUnique();

        // Kasa Urun-Kategorileri §10: ağaç HER SAYFADA okunuyor.
        e.HasIndex(x => new { x.IsActive, x.ParentCategoryId, x.SortOrder });

        e.HasOne(x => x.ParentCategory)
            .WithMany(x => x.Children)
            .HasForeignKey(x => x.ParentCategoryId)
            .OnDelete(DeleteBehavior.Restrict);

        e.HasOne(x => x.CoverMediaAsset)
            .WithMany()
            .HasForeignKey(x => x.CoverMediaAssetId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class ProductConfiguration : IEntityTypeConfiguration<Product>
{
    public void Configure(EntityTypeBuilder<Product> e)
    {
        e.ToTable("Products");

        // Silinmis kategorinin urunleri de listelenmemeli (birlesik filtre)
        e.HasQueryFilter(x => !x.IsDeleted && !x.Category.IsDeleted);

        e.Property(x => x.Sku).HasMaxLength(50).IsRequired();
        e.Property(x => x.Slug).HasMaxLength(150).IsRequired();
        e.Property(x => x.OriginText).HasMaxLength(150).IsRequired();
        e.Property(x => x.HarvestSeason).HasMaxLength(80);
        e.Property(x => x.PublishedVersion).HasMaxLength(10);
        e.Property(x => x.DraftVersion).HasMaxLength(10);
        e.Property(x => x.WeightTolerancePercent).HasPrecision(5, 2);

        // PostgreSQL'de rowversion yok: kolon bytea, değeri AppDbContext üretir
        // (ApplyRowVersions). Eşzamanlılık davranışı ve API sözleşmesi aynı.
        e.Property(x => x.RowVersion).IsConcurrencyToken();

        e.HasIndex(x => x.Sku).IsUnique();
        e.HasIndex(x => x.Slug).IsUnique();
        e.HasIndex(x => new { x.Status, x.SortOrder });

        e.HasOne(x => x.Category)
            .WithMany(x => x.Products)
            .HasForeignKey(x => x.CategoryId)
            .OnDelete(DeleteBehavior.Restrict);

        e.HasOne(x => x.VarietalSpecification)
            .WithMany(x => x.Products)
            .HasForeignKey(x => x.VarietalSpecificationId)
            .OnDelete(DeleteBehavior.Restrict);

        e.HasOne(x => x.PublishedByUser)
            .WithMany()
            .HasForeignKey(x => x.PublishedByUserId)
            .OnDelete(DeleteBehavior.Restrict);

        // 1:1 — lojistik ayrı tabloda (DATA_MODELS.md §1, Karar 1)
        e.HasOne(x => x.Logistics)
            .WithOne(x => x.Product)
            .HasForeignKey<ProductLogistics>(x => x.ProductId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public class VarietalOverrideConfiguration : IEntityTypeConfiguration<VarietalOverride>
{
    public void Configure(EntityTypeBuilder<VarietalOverride> e)
    {
        e.ToTable("VarietalOverrides");
        e.HasQueryFilter(x => !x.Product.IsDeleted);
        e.Property(x => x.FieldName).HasMaxLength(100).IsRequired();

        // Gerekçesiz override kabul edilmez — UI kuralının veritabanı karşılığı
        e.Property(x => x.Reason).HasMaxLength(500).IsRequired();

        e.Property(x => x.OverrideMinValue).HasPrecision(12, 3);
        e.Property(x => x.OverrideMaxValue).HasPrecision(12, 3);

        e.HasIndex(x => new { x.ProductId, x.FieldName }).IsUnique();

        e.HasOne(x => x.Product)
            .WithMany(x => x.VarietalOverrides)
            .HasForeignKey(x => x.ProductId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public class ProductSlugHistoryConfiguration : IEntityTypeConfiguration<ProductSlugHistory>
{
    public void Configure(EntityTypeBuilder<ProductSlugHistory> e)
    {
        e.ToTable("ProductSlugHistory");
        e.Property(x => x.Slug).HasMaxLength(150).IsRequired();

        // Silinmiş ürünün eski adresi yönlendirmez (301 + 404 zinciri olmasın).
        e.HasQueryFilter(x => !x.Product.IsDeleted);

        // Eski adresler de güncel slug'larla aynı benzersizlik havuzunda.
        e.HasIndex(x => x.Slug).IsUnique();

        e.HasOne(x => x.Product).WithMany()
            .HasForeignKey(x => x.ProductId).OnDelete(DeleteBehavior.Cascade);
    }
}
