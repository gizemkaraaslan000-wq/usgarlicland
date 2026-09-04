using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using USGarlicLand.Infrastructure.Identity;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Kimlik doğrulama. Panelin tüm uçları buradan alınan erişim jetonunu bekler.
///
/// Jeton stratejisi: kısa ömürlü erişim jetonu (15 dk) + rotasyonlu yenileme
/// jetonu (14 gün). Yenileme jetonunun yalnızca SHA-256 özeti saklanır.
/// </summary>
// Sınıf seviyesinde [Authorize]: varsayılan KAPALI.
// Anonim erişim yalnızca [AllowAnonymous] ile TEK TEK açılır (login ve refresh).
// Ters kurgu (sınıfta AllowAnonymous + metotta Authorize) çalışmaz — dıştaki
// AllowAnonymous içteki Authorize'ı ezer ve uçlar sessizce açık kalır (ASP0026).
[ApiController]
[Route("api/[controller]")]
[Authorize]
public class AuthController(AuthService auth, ILogger<AuthController> logger) : ControllerBase
{
    /// <summary>
    /// Giriş. Başarısız denemeler sayılır; eşiği aşınca hesap geçici kilitlenir.
    /// Hız sınırı uygulanır — kaba kuvvet denemesine karşı.
    /// </summary>
    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting("login")]
    [ProducesResponseType<TokenResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status423Locked)]
    public async Task<IActionResult> Login([FromBody] LoginRequest request, CancellationToken ct)
    {
        var result = await auth.LoginAsync(request.Email, request.Password, ClientIp, ct);

        if (result.Succeeded) return Ok(ToResponse(result.Tokens!));

        return result.Failure switch
        {
            AuthFailure.Locked => Problem(
                detail: result.Message, statusCode: StatusCodes.Status423Locked, title: "Hesap kilitli"),
            AuthFailure.Inactive or AuthFailure.PasswordNotSet => Problem(
                detail: result.Message, statusCode: StatusCodes.Status403Forbidden, title: "Erişim reddedildi"),
            _ => Problem(
                detail: result.Message, statusCode: StatusCodes.Status401Unauthorized, title: "Giriş başarısız"),
        };
    }

    /// <summary>
    /// Erişim jetonunu yeniler ve yenileme jetonunu döndürür (rotasyon).
    /// İptal edilmiş bir jeton sunulursa kullanıcının tüm oturumları kapatılır.
    /// </summary>
    [HttpPost("refresh")]
    [AllowAnonymous]
    [EnableRateLimiting("login")]
    [ProducesResponseType<TokenResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Refresh([FromBody] RefreshRequest request, CancellationToken ct)
    {
        var result = await auth.RefreshAsync(request.RefreshToken, ClientIp, ct);

        return result.Succeeded
            ? Ok(ToResponse(result.Tokens!))
            : Problem(detail: result.Message, statusCode: StatusCodes.Status401Unauthorized, title: "Oturum geçersiz");
    }

    /// <summary>Oturumu kapatır. Gövdede jeton verilirse yalnız o oturum, verilmezse hepsi düşer.</summary>
    [HttpPost("logout")]
    [Authorize]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Logout([FromBody] LogoutRequest? request, CancellationToken ct)
    {
        await auth.LogoutAsync(request?.RefreshToken, CurrentUserId, ClientIp, ct);
        return NoContent();
    }

    /// <summary>Oturumdaki kullanıcı ve rolleri. Panel açılışta bunu çağırır.</summary>
    [HttpGet("me")]
    [Authorize(Policy = AuthorizationPolicies.AdminPanel)]
    [ProducesResponseType<AuthenticatedUser>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Me(CancellationToken ct)
    {
        if (CurrentUserId is not { } userId) return Unauthorized();

        var user = await auth.GetCurrentUserAsync(userId, ct);
        return user is null ? Unauthorized() : Ok(user);
    }

    /// <summary>Şifre değiştirir ve kullanıcının diğer tüm oturumlarını kapatır.</summary>
    [HttpPost("change-password")]
    [Authorize]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordRequest request, CancellationToken ct)
    {
        if (CurrentUserId is not { } userId) return Unauthorized();

        var ok = await auth.ChangePasswordAsync(userId, request.CurrentPassword, request.NewPassword, ct);
        if (ok)
        {
            logger.LogInformation("Şifre değiştirildi: UserId {UserId}", userId);
            return NoContent();
        }

        ModelState.AddModelError(nameof(request.CurrentPassword), "Mevcut şifre hatalı.");
        return ValidationProblem(ModelState);
    }

    private int? CurrentUserId =>
        int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;

    private string? ClientIp => HttpContext.Connection.RemoteIpAddress?.ToString();

    private static TokenResponse ToResponse(TokenPair pair) => new(
        pair.AccessToken,
        pair.AccessTokenExpiresAt,
        pair.RefreshToken,
        pair.RefreshTokenExpiresAt,
        pair.User);
}

// ─────────────────────────────── İstek / yanıt ───────────────────────────────

public record LoginRequest
{
    [Required(ErrorMessage = "E-posta zorunludur.")]
    [EmailAddress(ErrorMessage = "Geçerli bir e-posta adresi girin.")]
    [MaxLength(200)]
    public string Email { get; init; } = null!;

    [Required(ErrorMessage = "Şifre zorunludur.")]
    [MaxLength(200)]
    public string Password { get; init; } = null!;
}

public record RefreshRequest
{
    [Required]
    [MaxLength(200)]
    public string RefreshToken { get; init; } = null!;
}

public record LogoutRequest
{
    [MaxLength(200)]
    public string? RefreshToken { get; init; }
}

public record ChangePasswordRequest
{
    [Required]
    [MaxLength(200)]
    public string CurrentPassword { get; init; } = string.Empty;

    [Required(ErrorMessage = "Yeni şifre zorunludur.")]
    [MinLength(10, ErrorMessage = "Şifre en az 10 karakter olmalıdır.")]
    [MaxLength(200)]
    public string NewPassword { get; init; } = null!;
}

public record TokenResponse(
    string AccessToken,
    DateTime AccessTokenExpiresAt,
    string RefreshToken,
    DateTime RefreshTokenExpiresAt,
    AuthenticatedUser User);
