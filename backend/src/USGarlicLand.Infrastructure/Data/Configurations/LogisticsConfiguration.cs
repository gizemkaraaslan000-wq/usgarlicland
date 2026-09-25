using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using USGarlicLand.Domain.Entities;

namespace USGarlicLand.Infrastructure.Data.Configurations;

public class ProductLogisticsConfiguration : IEntityTypeConfiguration<ProductLogistics>
{
    public void Configure(EntityTypeBuilder<ProductLogistics> e)
    {
        e.ToTable("ProductLogistics");
        // Principal soft-delete edildiginde bagimli kayitlar da sorgulardan duser
        e.HasQueryFilter(x => !x.Product.IsDeleted);

        // PK = FK (1:1). Product tarafındaki ilişki ProductConfiguration'da tanımlı.
        e.HasKey(x => x.ProductId);
        e.Property(x => x.ProductId).ValueGeneratedNever();

        e.Property(x => x.CartonLengthCm).HasPrecision(7, 2);
        e.Property(x => x.CartonWidthCm).HasPrecision(7, 2);
        e.Property(x => x.CartonHeightCm).HasPrecision(7, 2);
        e.Property(x => x.CartonGrossWeightKg).HasPrecision(9, 3);
        e.Property(x => x.MaxPayloadKg20ft).HasPrecision(10, 2);
        e.Property(x => x.MaxPayloadKg40ftHq).HasPrecision(10, 2);
        e.Property(x => x.MoqValue).HasPrecision(12, 2);
        e.Property(x => x.StorageTempMinC).HasPrecision(5, 1);
        e.Property(x => x.StorageTempMaxC).HasPrecision(5, 1);
        e.Property(x => x.CartonMaterial).HasMaxLength(150);

        // PostgreSQL'de rowversion yok: kolon bytea, değeri AppDbContext üretir
        // (ApplyRowVersions). Eşzamanlılık davranışı ve API sözleşmesi aynı.
        e.Property(x => x.RowVersion).IsConcurrencyToken();

        // "Lojistiği eksik ürünler" listesi panelin ana iş akışı
        e.HasIndex(x => x.IsComplete);

        e.HasOne(x => x.DefaultPort)
            .WithMany()
            .HasForeignKey(x => x.DefaultPortId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class ProductHsCodeConfiguration : IEntityTypeConfiguration<ProductHsCode>
{
    public void Configure(EntityTypeBuilder<ProductHsCode> e)
    {
        e.ToTable("ProductHsCodes");
        // Principal soft-delete edildiginde bagimli kayitlar da sorgulardan duser
        e.HasQueryFilter(x => !x.Product.IsDeleted);

        e.Property(x => x.Code).HasMaxLength(20).IsRequired();
        e.Property(x => x.RegionCode).HasMaxLength(10);
        e.Property(x => x.DutyRatePercent).HasPrecision(5, 2);

        // Aynı ürün + ülke + kod sistemi için tek kayıt
        e.HasIndex(x => new { x.ProductId, x.CountryId, x.CodeSystem }).IsUnique();

        e.HasOne(x => x.Product)
            .WithMany(x => x.HsCodes)
            .HasForeignKey(x => x.ProductId)
            .OnDelete(DeleteBehavior.Cascade);

        e.HasOne(x => x.Country)
            .WithMany()
            .HasForeignKey(x => x.CountryId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class ProductIncotermConfiguration : IEntityTypeConfiguration<ProductIncoterm>
{
    public void Configure(EntityTypeBuilder<ProductIncoterm> e)
    {
        e.ToTable("ProductIncoterms");
        // Principal soft-delete edildiginde bagimli kayitlar da sorgulardan duser
        e.HasQueryFilter(x => !x.Product.IsDeleted);
        e.HasKey(x => new { x.ProductId, x.IncotermId });

        e.HasOne(x => x.Product)
            .WithMany(x => x.Incoterms)
            .HasForeignKey(x => x.ProductId)
            .OnDelete(DeleteBehavior.Cascade);

        e.HasOne(x => x.Incoterm)
            .WithMany(x => x.ProductIncoterms)
            .HasForeignKey(x => x.IncotermId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class ProductTargetMarketConfiguration : IEntityTypeConfiguration<ProductTargetMarket>
{
    public void Configure(EntityTypeBuilder<ProductTargetMarket> e)
    {
        e.ToTable("ProductTargetMarkets");
        // Principal soft-delete edildiginde bagimli kayitlar da sorgulardan duser
        e.HasQueryFilter(x => !x.Product.IsDeleted);
        e.HasKey(x => new { x.ProductId, x.CountryId });

        e.HasOne(x => x.Product)
            .WithMany(x => x.TargetMarkets)
            .HasForeignKey(x => x.ProductId)
            .OnDelete(DeleteBehavior.Cascade);

        e.HasOne(x => x.Country)
            .WithMany()
            .HasForeignKey(x => x.CountryId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class ProductMediaConfiguration : IEntityTypeConfiguration<ProductMedia>
{
    public void Configure(EntityTypeBuilder<ProductMedia> e)
    {
        e.ToTable("ProductMedia");
        // Principal soft-delete edildiginde bagimli kayitlar da sorgulardan duser
        e.HasQueryFilter(x => !x.Product.IsDeleted && !x.MediaAsset.IsDeleted);
        e.HasKey(x => new { x.ProductId, x.MediaAssetId });

        // Ürün başına tek kapak görseli
        e.HasIndex(x => x.ProductId)
            .IsUnique()
            .HasFilter("\"IsCover\"")
            .HasDatabaseName("UX_ProductMedia_SingleCover");

        e.HasOne(x => x.Product)
            .WithMany(x => x.Media)
            .HasForeignKey(x => x.ProductId)
            .OnDelete(DeleteBehavior.Cascade);

        // Kullanımdaki medya silinemez
        e.HasOne(x => x.MediaAsset)
            .WithMany(x => x.ProductMedia)
            .HasForeignKey(x => x.MediaAssetId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class ProductDocumentConfiguration : IEntityTypeConfiguration<ProductDocument>
{
    public void Configure(EntityTypeBuilder<ProductDocument> e)
    {
        e.ToTable("ProductDocuments");
        // Principal soft-delete edildiginde bagimli kayitlar da sorgulardan duser
        e.HasQueryFilter(x => !x.IsDeleted && !x.Product.IsDeleted && !x.MediaAsset.IsDeleted);

        e.Property(x => x.DocumentNumber).HasMaxLength(100);
        e.Property(x => x.IssuingBody).HasMaxLength(200);

        // Aynı ürün + belge türü + dil için tek "güncel" sürüm
        e.HasIndex(x => new { x.ProductId, x.DocumentType, x.LanguageId })
            .IsUnique()
            .HasFilter("\"IsCurrent\" AND NOT \"IsDeleted\"")
            .HasDatabaseName("UX_ProductDocuments_SingleCurrent");

        e.HasIndex(x => x.ValidUntil);

        e.HasOne(x => x.Product)
            .WithMany(x => x.Documents)
            .HasForeignKey(x => x.ProductId)
            .OnDelete(DeleteBehavior.Cascade);

        e.HasOne(x => x.Language)
            .WithMany()
            .HasForeignKey(x => x.LanguageId)
            .OnDelete(DeleteBehavior.Restrict);

        e.HasOne(x => x.MediaAsset)
            .WithMany()
            .HasForeignKey(x => x.MediaAssetId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class ProductClaimConfiguration : IEntityTypeConfiguration<ProductClaim>
{
    public void Configure(EntityTypeBuilder<ProductClaim> e)
    {
        e.ToTable("ProductClaims");
        // Principal soft-delete edildiginde bagimli kayitlar da sorgulardan duser
        e.HasQueryFilter(x => !x.Product.IsDeleted);

        e.Property(x => x.Label).HasMaxLength(150).IsRequired();
        e.Property(x => x.Unit).HasMaxLength(30);
        e.Property(x => x.ComparisonLabel).HasMaxLength(200);
        e.Property(x => x.MinValue).HasPrecision(14, 4);
        e.Property(x => x.MaxValue).HasPrecision(14, 4);
        e.Property(x => x.ComparisonMinValue).HasPrecision(14, 4);
        e.Property(x => x.ComparisonMaxValue).HasPrecision(14, 4);

        // Public API "yalnızca doğrulanmış iddialar" filtresini bu index'le çalıştırır
        e.HasIndex(x => new { x.ProductId, x.IsVerified });

        e.HasOne(x => x.Product)
            .WithMany(x => x.Claims)
            .HasForeignKey(x => x.ProductId)
            .OnDelete(DeleteBehavior.Cascade);

        e.HasOne(x => x.SourceDocument)
            .WithMany()
            .HasForeignKey(x => x.SourceDocumentId)
            .OnDelete(DeleteBehavior.Restrict);

        e.HasOne(x => x.VerifiedByUser)
            .WithMany()
            .HasForeignKey(x => x.VerifiedByUserId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
