using USGarlicLand.Domain.Common;

namespace USGarlicLand.Domain.Entities;

/// <summary>
/// Panel kullanıcısı. Seed: Uğur Sönmez (US), Sefa Özel (SÖ).
/// Stitch çıktısındaki "Ahmet Yılmaz" mock veridir, seed'e alınmaz (DATA_MODELS.md §0).
/// </summary>
public class User : BaseEntity, ISoftDeletable
{
    public string FullName { get; set; } = null!;

    /// <summary>Sidebar ve tablo "Sahip" sütununda gösterilen baş harfler: "US", "SÖ".</summary>
    public string Initials { get; set; } = null!;

    public string Email { get; set; } = null!;
    public string PasswordHash { get; set; } = null!;

    /// <summary>Sidebar altındaki görev etiketi: "İhracat Operasyonları", "Kalite Kontrol & Lojistik".</summary>
    public string? JobTitle { get; set; }

    public string? PhoneNumber { get; set; }
    public int? AvatarMediaAssetId { get; set; }

    public bool IsActive { get; set; } = true;
    public DateTime? LastLoginAt { get; set; }

    /// <summary>
    /// Ardışık başarısız giriş sayısı. Başarılı girişte sıfırlanır.
    /// Panel internete açık olacağı için kaba kuvvet denemesine karşı gerekli.
    /// </summary>
    public int FailedLoginAttempts { get; set; }

    /// <summary>Bu tarihe kadar giriş engellenir. Null ise kilit yok.</summary>
    public DateTime? LockoutEndAt { get; set; }

    /// <summary>
    /// Şifre henüz belirlenmemişse true. Seed sırasında Seed:AdminPassword
    /// verilmediyse kullanıcı bu durumda oluşur ve giriş yapamaz.
    /// </summary>
    public bool MustChangePassword { get; set; }

    /// <summary>Panelin kendi arayüz dili (TR/EN) — sitenin içerik dillerinden bağımsızdır.</summary>
    public string PanelLanguageCode { get; set; } = "tr";

    public bool IsDeleted { get; set; }
    public DateTime? DeletedAt { get; set; }

    public MediaAsset? AvatarMediaAsset { get; set; }
    public ICollection<UserRole> UserRoles { get; set; } = new List<UserRole>();
    public ICollection<QuoteRequest> AssignedQuoteRequests { get; set; } = new List<QuoteRequest>();
    public ICollection<NotificationSetting> NotificationSettings { get; set; } = new List<NotificationSetting>();
    public ICollection<RefreshToken> RefreshTokens { get; set; } = new List<RefreshToken>();
}

/// <summary>
/// Yenileme jetonu. Erişim jetonu kısa ömürlüdür (15 dk); oturum bununla uzatılır.
///
/// Jetonun KENDİSİ saklanmaz, yalnızca SHA-256 özeti tutulur — veritabanı sızsa bile
/// jetonlar kullanılamaz. Yenilemede rotasyon uygulanır: eski jeton iptal edilir ve
/// yerine geçen jetonun özeti kaydedilir, böylece çalınmış bir jetonun tekrar
/// kullanımı tespit edilebilir.
/// </summary>
public class RefreshToken : BaseEntity
{
    public int UserId { get; set; }

    /// <summary>Ham jetonun SHA-256 özeti (Base64). Ham değer asla saklanmaz.</summary>
    public string TokenHash { get; set; } = null!;

    public DateTime ExpiresAt { get; set; }
    public string? CreatedByIp { get; set; }

    public DateTime? RevokedAt { get; set; }
    public string? RevokedByIp { get; set; }

    /// <summary>Rotasyonda bu jetonun yerine geçen jetonun özeti.</summary>
    public string? ReplacedByTokenHash { get; set; }

    public bool IsExpired(DateTime utcNow) => utcNow >= ExpiresAt;
    public bool IsActive(DateTime utcNow) => RevokedAt is null && !IsExpired(utcNow);

    public User User { get; set; } = null!;
}

public class Role : BaseEntity
{
    /// <summary>Admin, ExportOperator, QualityLogistics, ContentEditor, Translator</summary>
    public string Name { get; set; } = null!;
    public string? Description { get; set; }

    public ICollection<UserRole> UserRoles { get; set; } = new List<UserRole>();
}

public class UserRole
{
    public int UserId { get; set; }
    public int RoleId { get; set; }

    public User User { get; set; } = null!;
    public Role Role { get; set; } = null!;
}
