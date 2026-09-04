namespace USGarlicLand.Infrastructure.Identity;

/// <summary>
/// JWT yapılandırması. appsettings'te "Jwt" bölümünden bağlanır.
///
/// GÜVENLİK: SigningKey appsettings.json'a YAZILMAZ. Geliştirmede
/// appsettings.Development.json'da, üretimde Jwt__SigningKey ortam değişkeninde
/// tutulur. Program.cs eksik veya zayıf anahtarda başlangıçta hata fırlatır.
/// </summary>
public class JwtSettings
{
    public const string SectionName = "Jwt";

    public string Issuer { get; set; } = "usgarlicland-api";
    public string Audience { get; set; } = "usgarlicland-panel";

    /// <summary>HMAC-SHA256 için en az 32 bayt (256 bit) olmalıdır.</summary>
    public string SigningKey { get; set; } = string.Empty;

    /// <summary>Erişim jetonu ömrü. Kısa tutulur; oturum yenileme jetonuyla uzatılır.</summary>
    public int AccessTokenMinutes { get; set; } = 15;

    /// <summary>Yenileme jetonu ömrü.</summary>
    public int RefreshTokenDays { get; set; } = 14;

    /// <summary>Kilitlenmeden önceki ardışık başarısız giriş sayısı.</summary>
    public int MaxFailedLoginAttempts { get; set; } = 5;

    /// <summary>Kilit süresi (dakika).</summary>
    public int LockoutMinutes { get; set; } = 15;
}
