using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using USGarlicLand.Domain.Entities;

namespace USGarlicLand.Infrastructure.Data.Configurations;

public class LanguageConfiguration : IEntityTypeConfiguration<Language>
{
    public void Configure(EntityTypeBuilder<Language> e)
    {
        e.ToTable("Languages");
        e.Property(x => x.Code).HasMaxLength(5).IsRequired();
        e.Property(x => x.NativeName).HasMaxLength(60).IsRequired();
        e.Property(x => x.EnglishName).HasMaxLength(60).IsRequired();

        e.HasIndex(x => x.Code).IsUnique();

        // Kasa Diller §10: dil seçici aktifleri sırayla okur.
        e.HasIndex(x => new { x.IsActive, x.SortOrder });

        // Yalnızca bir varsayılan dil olabilir
        e.HasIndex(x => x.IsDefault)
            .IsUnique()
            .HasFilter("\"IsDefault\"")
            .HasDatabaseName("UX_Languages_SingleDefault");
    }
}

public class TranslationKeyConfiguration : IEntityTypeConfiguration<TranslationKey>
{
    public void Configure(EntityTypeBuilder<TranslationKey> e)
    {
        e.ToTable("TranslationKeys");

        e.Property(x => x.KeyName).HasMaxLength(200).IsRequired();
        e.Property(x => x.EntityType).HasMaxLength(60);
        e.Property(x => x.FieldName).HasMaxLength(60);

        e.HasIndex(x => x.KeyName).IsUnique();
        e.HasIndex(x => x.Module);

        // Bir kaydın belirli bir alanı için tek anahtar
        e.HasIndex(x => new { x.EntityType, x.EntityId, x.FieldName })
            .IsUnique()
            .HasFilter("\"EntityType\" IS NOT NULL")
            .HasDatabaseName("UX_TranslationKeys_Entity");

        e.HasOne(x => x.ContextMediaAsset)
            .WithMany()
            .HasForeignKey(x => x.ContextMediaAssetId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class TranslationValueConfiguration : IEntityTypeConfiguration<TranslationValue>
{
    public void Configure(EntityTypeBuilder<TranslationValue> e)
    {
        e.ToTable("TranslationValues");

        // PostgreSQL'de rowversion yok: kolon bytea, değeri AppDbContext üretir
        // (ApplyRowVersions). Eşzamanlılık davranışı ve API sözleşmesi aynı.
        e.Property(x => x.RowVersion).IsConcurrencyToken();

        e.HasIndex(x => new { x.TranslationKeyId, x.LanguageId }).IsUnique();

        // Çeviri editörünün ana sorgusu: "AR dilinde eksik olanlar"
        e.HasIndex(x => new { x.LanguageId, x.Status });

        e.HasOne(x => x.TranslationKey)
            .WithMany(x => x.Values)
            .HasForeignKey(x => x.TranslationKeyId)
            .OnDelete(DeleteBehavior.Cascade);

        e.HasOne(x => x.Language)
            .WithMany(x => x.TranslationValues)
            .HasForeignKey(x => x.LanguageId)
            .OnDelete(DeleteBehavior.Restrict);

        e.HasOne(x => x.ApprovedByUser)
            .WithMany()
            .HasForeignKey(x => x.ApprovedByUserId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class TranslationGlossaryConfiguration : IEntityTypeConfiguration<TranslationGlossary>
{
    public void Configure(EntityTypeBuilder<TranslationGlossary> e)
    {
        e.ToTable("TranslationGlossaries");

        e.Property(x => x.SourceTerm).HasMaxLength(200).IsRequired();
        e.Property(x => x.TargetTerm).HasMaxLength(200).IsRequired();

        e.HasIndex(x => new { x.LanguageId, x.SourceTerm }).IsUnique();

        e.HasOne(x => x.Language)
            .WithMany()
            .HasForeignKey(x => x.LanguageId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
