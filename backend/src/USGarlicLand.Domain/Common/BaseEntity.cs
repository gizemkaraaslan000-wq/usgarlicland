namespace USGarlicLand.Domain.Common;

/// <summary>
/// Denetim (audit) alanları. AppDbContext.SaveChangesAsync içinde otomatik doldurulur.
/// Kendi PK'sı olmayan 1:1 entity'ler (ör. ProductLogistics) bunu doğrudan uygular.
/// </summary>
public interface IAuditable
{
    DateTime CreatedAt { get; set; }
    int? CreatedByUserId { get; set; }
    DateTime? UpdatedAt { get; set; }
    int? UpdatedByUserId { get; set; }
}

/// <summary>
/// Tüm entity'ler için ortak kimlik ve denetim alanları.
/// </summary>
public abstract class BaseEntity : IAuditable
{
    public int Id { get; set; }

    public DateTime CreatedAt { get; set; }
    public int? CreatedByUserId { get; set; }

    public DateTime? UpdatedAt { get; set; }
    public int? UpdatedByUserId { get; set; }
}

/// <summary>
/// Kayıt fiziksel olarak silinmez; global query filter ile gizlenir.
/// </summary>
public interface ISoftDeletable
{
    bool IsDeleted { get; set; }
    DateTime? DeletedAt { get; set; }
}

/// <summary>
/// Panelde iki operatör aynı anda çalıştığı için eşzamanlılık koruması gereken entity'ler.
/// </summary>
public interface IHasRowVersion
{
    byte[]? RowVersion { get; set; }
}
