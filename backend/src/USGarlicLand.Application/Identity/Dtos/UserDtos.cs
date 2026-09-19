using System.ComponentModel.DataAnnotations;

namespace USGarlicLand.Application.Identity;

/*
 * Panel kullanıcıları — kasa "Yöneticiler" modülü.
 *
 * Şifre HİÇBİR DTO'da dışarı çıkmaz (kasa §5: "Başka bir yöneticinin
 * şifresini görmek — hiç kimse"). Tek istisna CreateUserResult /
 * ResetPasswordResult'taki GEÇİCİ şifre: bir kez üretilir, bir kez döner,
 * veritabanında yalnızca özeti durur; ilk girişte değiştirilmesi zorunludur.
 */

public record UserListItemDto(
    int Id,
    string FullName,
    string Initials,
    string Email,
    string? JobTitle,
    IReadOnlyList<string> Roles,
    bool IsActive,
    bool MustChangePassword,
    DateTime? LockoutEndAt,
    /// <summary>Kilit ŞU AN geçerli mi — sunucu saatiyle hesaplanır, istemci saat karşılaştırmaz.</summary>
    bool IsLockedOut,
    DateTime? LastLoginAt,
    DateTime CreatedAt);

public record UserDetailDto(
    int Id,
    string FullName,
    string Initials,
    string Email,
    string? JobTitle,
    string? PhoneNumber,
    string PanelLanguageCode,
    IReadOnlyList<string> Roles,
    bool IsActive,
    bool MustChangePassword,
    int FailedLoginAttempts,
    DateTime? LockoutEndAt,
    bool IsLockedOut,
    DateTime? LastLoginAt,
    DateTime CreatedAt,
    DateTime? UpdatedAt);

/// <summary>Rol açılır listesi: ad + açıklama. Yetki matrisi Program.cs'te, burada yalnızca etiket.</summary>
public record RoleOptionDto(string Name, string? Description, int ActiveUserCount);

/// <summary>Atama açılır listesi (RFQ) — yalnızca aktif kullanıcılar, yalnızca ad.</summary>
public record AssignableUserDto(int Id, string FullName, string Initials);

/// <summary>Giriş kaydı (kasa §4.7): ne zaman, başarılı mı, nereden.</summary>
public record UserLoginEventDto(DateTime At, bool Succeeded, string? IpAddress);

public record CreateUserRequest
{
    [Required(ErrorMessage = "Ad soyad zorunludur.")]
    [MaxLength(150)]
    public string FullName { get; init; } = null!;

    [Required(ErrorMessage = "E-posta zorunludur.")]
    [EmailAddress(ErrorMessage = "Geçerli bir e-posta adresi girin.")]
    [MaxLength(200)]
    public string Email { get; init; } = null!;

    [MaxLength(120)]
    public string? JobTitle { get; init; }

    [MaxLength(30)]
    public string? PhoneNumber { get; init; }

    /// <summary>En az bir rol. Rolsüz hesap panele giremez (AdminPanel politikası).</summary>
    [Required]
    [MinLength(1, ErrorMessage = "En az bir rol seçilmelidir.")]
    public string[] Roles { get; init; } = [];
}

/// <summary>
/// Geçici şifre YALNIZCA burada ve yalnızca bir kez döner. Panel bunu ekranda
/// gösterir; yönetici kullanıcıya güvenli bir kanaldan iletir. Kasa §5 "sıfırlama
/// bağlantısı gönderilir" der — e-posta altyapısı yokken bilinçli sapma
/// (kullanıcı onaylı). SMTP geldiğinde bağlantı akışı bunun yerini alır.
/// </summary>
public record CreateUserResult(int Id, string TemporaryPassword);

public record ResetPasswordResult(string TemporaryPassword);

public record UpdateUserRequest
{
    [Required(ErrorMessage = "Ad soyad zorunludur.")]
    [MaxLength(150)]
    public string FullName { get; init; } = null!;

    [MaxLength(120)]
    public string? JobTitle { get; init; }

    [MaxLength(30)]
    public string? PhoneNumber { get; init; }

    [Required]
    [MinLength(1, ErrorMessage = "En az bir rol seçilmelidir.")]
    public string[] Roles { get; init; } = [];
}

public record SetUserActiveRequest
{
    public bool IsActive { get; init; }
}
