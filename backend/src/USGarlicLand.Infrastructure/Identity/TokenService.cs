using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using USGarlicLand.Domain.Entities;

namespace USGarlicLand.Infrastructure.Identity;

/// <summary>Erişim ve yenileme jetonu üretimi.</summary>
public interface ITokenService
{
    (string Token, DateTime ExpiresAt) CreateAccessToken(User user, IReadOnlyCollection<string> roles);

    /// <summary>Ham jeton yalnızca istemciye döner; veritabanına özeti yazılır.</summary>
    (string RawToken, string TokenHash, DateTime ExpiresAt) CreateRefreshToken();

    /// <summary>Gelen ham jetonu veritabanındaki kayıtla eşleştirmek için özetler.</summary>
    string HashRefreshToken(string rawToken);
}

public class TokenService(IOptions<JwtSettings> options) : ITokenService
{
    private readonly JwtSettings _settings = options.Value;

    public const string MustChangePasswordClaim = "must_change_pw";

    public (string Token, DateTime ExpiresAt) CreateAccessToken(User user, IReadOnlyCollection<string> roles)
    {
        var now = DateTime.UtcNow;
        var expiresAt = now.AddMinutes(_settings.AccessTokenMinutes);

        var claims = new List<Claim>
        {
            // ICurrentUserProvider bu claim'i okur; denetim alanları buradan dolar.
            new(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new(ClaimTypes.Name, user.FullName),
            new(ClaimTypes.Email, user.Email),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
            new("initials", user.Initials),
            new("panel_lang", user.PanelLanguageCode),
        };

        claims.AddRange(roles.Select(r => new Claim(ClaimTypes.Role, r)));

        // Geçici şifreyle açılan oturum: Program.cs'teki kapı bununla kapatır.
        if (user.MustChangePassword) claims.Add(new Claim(MustChangePasswordClaim, "true"));

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_settings.SigningKey));
        var token = new JwtSecurityToken(
            issuer: _settings.Issuer,
            audience: _settings.Audience,
            claims: claims,
            notBefore: now,
            expires: expiresAt,
            signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));

        return (new JwtSecurityTokenHandler().WriteToken(token), expiresAt);
    }

    public (string RawToken, string TokenHash, DateTime ExpiresAt) CreateRefreshToken()
    {
        // 64 bayt kriptografik rastgelelik — tahmin edilemez.
        var raw = Convert.ToBase64String(RandomNumberGenerator.GetBytes(64));
        return (raw, HashRefreshToken(raw), DateTime.UtcNow.AddDays(_settings.RefreshTokenDays));
    }

    public string HashRefreshToken(string rawToken) =>
        Convert.ToBase64String(SHA256.HashData(Encoding.UTF8.GetBytes(rawToken)));
}
