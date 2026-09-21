using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;

namespace USGarlicLand.Infrastructure.Identity;

public record AuthenticatedUser(
    int Id,
    string FullName,
    string Initials,
    string Email,
    string? JobTitle,
    string PanelLanguageCode,
    bool MustChangePassword,
    IReadOnlyList<string> Roles);

public record TokenPair(
    string AccessToken,
    DateTime AccessTokenExpiresAt,
    string RefreshToken,
    DateTime RefreshTokenExpiresAt,
    AuthenticatedUser User);

/// <summary>Kimlik doğrulama sonucu — hata durumunda neden makine tarafından okunabilir.</summary>
public enum AuthFailure
{
    None = 0,
    InvalidCredentials,
    Locked,
    Inactive,
    PasswordNotSet,
    InvalidRefreshToken,
}

public record AuthResult(TokenPair? Tokens, AuthFailure Failure, string? Message)
{
    public bool Succeeded => Failure == AuthFailure.None && Tokens is not null;

    public static AuthResult Ok(TokenPair tokens) => new(tokens, AuthFailure.None, null);
    public static AuthResult Fail(AuthFailure failure, string message) => new(null, failure, message);
}

/// <summary>
/// Giriş, jeton yenileme ve çıkış işlemleri.
///
/// Güvenlik kararları:
///  • Kullanıcı bulunamadı ile şifre yanlış AYNI mesajı döner — e-posta numaralandırma
///    saldırısına karşı. Ancak kilit ve pasiflik ayrı bildirilir; bunlar zaten
///    kimliği doğrulanmış kullanıcının bilebileceği durumlardır.
///  • Kullanıcı bulunamasa bile şifre doğrulaması yapılır (zamanlama saldırısı).
///  • Yenileme jetonu rotasyonludur: kullanılan jeton iptal edilir.
///  • Kullanılmış (iptal edilmiş) bir jeton tekrar sunulursa, o kullanıcının TÜM
///    aktif jetonları iptal edilir — jeton çalınmış olabilir.
/// </summary>
public class AuthService(
    AppDbContext db,
    ITokenService tokenService,
    IOptions<JwtSettings> options,
    ILogger<AuthService> logger)
{
    private readonly JwtSettings _settings = options.Value;
    private readonly PasswordHasher<User> _hasher = new();

    /// <summary>Kullanıcı bulunamadığında zamanlama farkını gizlemek için kullanılan sahte özet.</summary>
    private static readonly string DummyHash =
        new PasswordHasher<User>().HashPassword(new User(), "timing-attack-placeholder");

    public async Task<AuthResult> LoginAsync(string email, string password, string? ip, CancellationToken ct)
    {
        var normalized = email.Trim().ToLowerInvariant();

        var user = await db.Users
            .Include(u => u.UserRoles).ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(u => u.Email.ToLower() == normalized, ct);

        var now = DateTime.UtcNow;

        if (user is null)
        {
            // Kullanıcı yoksa da doğrulama yap — cevap süresi bilgi sızdırmasın.
            _hasher.VerifyHashedPassword(new User(), DummyHash, password);

            // Bilinmeyen e-posta da kayda geçer (EntityId yok): hangi IP'nin
            // hesap adı taradığı ancak böyle görülür. E-posta metni SAKLANMAZ.
            WriteLoginAudit(null, AuditAction.LoginFailed, ip, now);
            await db.SaveChangesAsync(ct);
            return AuthResult.Fail(AuthFailure.InvalidCredentials, "E-posta veya şifre hatalı.");
        }

        if (user.LockoutEndAt is { } lockoutEnd && lockoutEnd > now)
        {
            var remaining = (int)Math.Ceiling((lockoutEnd - now).TotalMinutes);
            WriteLoginAudit(user.Id, AuditAction.LoginFailed, ip, now);
            await db.SaveChangesAsync(ct);
            return AuthResult.Fail(AuthFailure.Locked,
                $"Çok fazla hatalı deneme. Hesap {remaining} dakika boyunca kilitli.");
        }

        if (!user.IsActive)
        {
            WriteLoginAudit(user.Id, AuditAction.LoginFailed, ip, now);
            await db.SaveChangesAsync(ct);
            return AuthResult.Fail(AuthFailure.Inactive, "Hesap pasif durumda. Yöneticinize başvurun.");
        }

        if (string.IsNullOrEmpty(user.PasswordHash))
        {
            return AuthResult.Fail(AuthFailure.PasswordNotSet,
                "Bu hesap için henüz şifre belirlenmemiş. Yöneticinizden şifre ataması isteyin.");
        }

        var verification = _hasher.VerifyHashedPassword(user, user.PasswordHash, password);

        if (verification == PasswordVerificationResult.Failed)
        {
            user.FailedLoginAttempts++;

            if (user.FailedLoginAttempts >= _settings.MaxFailedLoginAttempts)
            {
                user.LockoutEndAt = now.AddMinutes(_settings.LockoutMinutes);
                user.FailedLoginAttempts = 0;
                logger.LogWarning("Hesap kilitlendi: {Email} (IP {Ip})", user.Email, ip);
            }

            WriteLoginAudit(user.Id, AuditAction.LoginFailed, ip, now);
            await db.SaveChangesAsync(ct);
            return AuthResult.Fail(AuthFailure.InvalidCredentials, "E-posta veya şifre hatalı.");
        }

        // Hash algoritması/parametreleri güncellendiyse sessizce yenile.
        if (verification == PasswordVerificationResult.SuccessRehashNeeded)
            user.PasswordHash = _hasher.HashPassword(user, password);

        user.FailedLoginAttempts = 0;
        user.LockoutEndAt = null;
        user.LastLoginAt = now;

        var tokens = await IssueTokensAsync(user, ip, ct);
        WriteLoginAudit(user.Id, AuditAction.Login, ip, now);
        await db.SaveChangesAsync(ct);

        logger.LogInformation("Giriş başarılı: {Email}", user.Email);
        return AuthResult.Ok(tokens);
    }

    /// <summary>
    /// Giriş kaydı (kasa Yöneticiler §4.7: "kim, ne zaman, nereden"). AuditLogs
    /// tablosuna yazılır; UsersController.GetLogins buradan okur. Yenileme (refresh)
    /// KAYDEDİLMEZ — o bir giriş değil, açık oturumun uzamasıdır.
    /// </summary>
    private void WriteLoginAudit(int? userId, AuditAction action, string? ip, DateTime at)
    {
        db.AuditLogs.Add(new AuditLog
        {
            EntityType = "User",
            EntityId = userId,
            Action = action,
            UserId = userId,
            IpAddress = ip,
            CreatedAt = at,
        });
    }

    public async Task<AuthResult> RefreshAsync(string rawRefreshToken, string? ip, CancellationToken ct)
    {
        var hash = tokenService.HashRefreshToken(rawRefreshToken);
        var now = DateTime.UtcNow;

        var stored = await db.RefreshTokens
            .Include(t => t.User).ThenInclude(u => u.UserRoles).ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(t => t.TokenHash == hash, ct);

        if (stored is null)
            return AuthResult.Fail(AuthFailure.InvalidRefreshToken, "Geçersiz oturum. Yeniden giriş yapın.");

        // Zaten kullanılmış bir jeton yeniden sunuluyorsa jeton sızmış olabilir:
        // o kullanıcının bütün aktif oturumlarını kapat.
        if (stored.RevokedAt is not null)
        {
            var active = await db.RefreshTokens
                .Where(t => t.UserId == stored.UserId && t.RevokedAt == null)
                .ToListAsync(ct);

            foreach (var token in active)
            {
                token.RevokedAt = now;
                token.RevokedByIp = ip;
            }

            await db.SaveChangesAsync(ct);
            logger.LogWarning(
                "İptal edilmiş yenileme jetonu yeniden kullanıldı (UserId {UserId}, IP {Ip}). "
                + "Tüm oturumlar kapatıldı.", stored.UserId, ip);

            return AuthResult.Fail(AuthFailure.InvalidRefreshToken,
                "Oturum güvenliği nedeniyle kapatıldı. Yeniden giriş yapın.");
        }

        if (stored.IsExpired(now))
            return AuthResult.Fail(AuthFailure.InvalidRefreshToken, "Oturum süresi doldu. Yeniden giriş yapın.");

        if (!stored.User.IsActive)
            return AuthResult.Fail(AuthFailure.Inactive, "Hesap pasif durumda.");

        var tokens = await IssueTokensAsync(stored.User, ip, ct);

        // Rotasyon: eski jeton iptal, yerine geçen kaydedilir.
        stored.RevokedAt = now;
        stored.RevokedByIp = ip;
        stored.ReplacedByTokenHash = tokenService.HashRefreshToken(tokens.RefreshToken);

        await db.SaveChangesAsync(ct);
        return AuthResult.Ok(tokens);
    }

    /// <summary>Tek oturumu veya kullanıcının tüm oturumlarını kapatır.</summary>
    public async Task LogoutAsync(string? rawRefreshToken, int? userId, string? ip, CancellationToken ct)
    {
        var now = DateTime.UtcNow;

        var query = db.RefreshTokens.Where(t => t.RevokedAt == null);

        query = rawRefreshToken is not null
            ? query.Where(t => t.TokenHash == tokenService.HashRefreshToken(rawRefreshToken))
            : query.Where(t => t.UserId == userId);

        foreach (var token in await query.ToListAsync(ct))
        {
            token.RevokedAt = now;
            token.RevokedByIp = ip;
        }

        await db.SaveChangesAsync(ct);
    }

    public async Task<bool> ChangePasswordAsync(int userId, string currentPassword, string newPassword, CancellationToken ct)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return false;

        // Şifresi hiç belirlenmemiş kullanıcı mevcut şifre sormadan belirleyebilir.
        if (!string.IsNullOrEmpty(user.PasswordHash))
        {
            var check = _hasher.VerifyHashedPassword(user, user.PasswordHash, currentPassword);
            if (check == PasswordVerificationResult.Failed) return false;
        }

        user.PasswordHash = _hasher.HashPassword(user, newPassword);
        user.MustChangePassword = false;

        // Kasa §4.7: yöneticinin sıfırlaması kayda geçiyordu, kişinin kendi
        // değişikliği geçmiyordu. Değer (şifre) değil yalnızca olay yazılır.
        db.AuditLogs.Add(new AuditLog
        {
            EntityType = "User",
            EntityId = userId,
            Action = AuditAction.Updated,
            ChangedColumns = "Password",
            UserId = userId,
            CreatedAt = DateTime.UtcNow,
        });

        // Şifre değişince diğer tüm oturumlar düşer.
        await LogoutAsync(null, userId, null, ct);
        await db.SaveChangesAsync(ct);
        return true;
    }

    public async Task<AuthenticatedUser?> GetCurrentUserAsync(int userId, CancellationToken ct)
    {
        var user = await db.Users
            .AsNoTracking()
            .Include(u => u.UserRoles).ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(u => u.Id == userId, ct);

        return user is null ? null : Map(user);
    }

    private async Task<TokenPair> IssueTokensAsync(User user, string? ip, CancellationToken ct)
    {
        var roles = user.UserRoles.Select(ur => ur.Role.Name).ToList();
        var (accessToken, accessExpires) = tokenService.CreateAccessToken(user, roles);
        var (rawRefresh, refreshHash, refreshExpires) = tokenService.CreateRefreshToken();

        db.RefreshTokens.Add(new RefreshToken
        {
            UserId = user.Id,
            TokenHash = refreshHash,
            ExpiresAt = refreshExpires,
            CreatedByIp = ip,
        });

        // Süresi dolmuş jetonları biriktirmemek için fırsat buldukça temizle.
        var stale = await db.RefreshTokens
            .Where(t => t.UserId == user.Id && t.ExpiresAt < DateTime.UtcNow.AddDays(-30))
            .ToListAsync(ct);
        db.RefreshTokens.RemoveRange(stale);

        return new TokenPair(accessToken, accessExpires, rawRefresh, refreshExpires, Map(user));
    }

    private static AuthenticatedUser Map(User user) => new(
        user.Id,
        user.FullName,
        user.Initials,
        user.Email,
        user.JobTitle,
        user.PanelLanguageCode,
        user.MustChangePassword,
        user.UserRoles.Select(ur => ur.Role.Name).OrderBy(r => r).ToList());
}
