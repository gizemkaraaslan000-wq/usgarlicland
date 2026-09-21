using System.Security.Cryptography;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Application.Identity;
using USGarlicLand.Application.Notifications;
using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Identity;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Panel kullanıcıları — kasa "Yöneticiler" modülü.
///
/// Her eylem UserManage (yalnızca Admin) ister; tek istisna RFQ atama listesi
/// (`assignable`), o AdminPanel'e açık: operatör talebi bir meslektaşına
/// atayabilmeli ama kullanıcı yönetemez.
///
/// Kasadan sapmalar:
///  • SİLME YOK — kasa §3 ile aynı: pasife alınır. DELETE ucu bilerek yazılmadı.
///  • Şifre sıfırlama bağlantı yerine GEÇİCİ ŞİFRE (§5) — e-posta altyapısı yok;
///    kullanıcı onaylı sapma. Geçici şifre bir kez döner, MustChangePassword=true
///    olur, kullanıcının diğer oturumları düşer.
///  • Giriş kaydı (§4.7) AuditLogs tablosunda: AuthService her denemeyi yazar.
///
/// Korumalar (§3):
///  • Kendi hesabını pasife alamazsın.
///  • Son aktif Admin pasife alınamaz, Admin rolü elinden alınamaz.
///  • Kendi Admin rolünü kaldıramazsın (yanlışlıkla kilit dışında kalmayı önler).
/// </summary>
[ApiController]
[Route("api/[controller]")]
// Politika SINIFTA DEĞİL, eylemlerde: ASP.NET Core birden çok [Authorize]
// niteliğini VE ile birleştirir, üstteki alttakini ezmez. Sınıfa UserManage
// yazılsaydı `assignable` ucu da Admin isterdi (ölçüldü: operatör 403 aldı).
[Authorize]
public class UsersController(
    AppDbContext db,
    ICurrentUserProvider currentUser,
    IEmailSender emailSender,
    ILogger<UsersController> logger) : ControllerBase
{
    private readonly PasswordHasher<User> _hasher = new();

    // ───────────────────────────── Listeler ─────────────────────────────

    [HttpGet]
    [Authorize(Policy = AuthorizationPolicies.UserManage)]
    [ProducesResponseType(typeof(IReadOnlyList<UserListItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<UserListItemDto>>> GetList(CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        // Sayfalama yok: panel kullanıcısı onlu sayılarda kalır. Aktifler önce,
        // sonra ada göre — pasif hesaplar listenin dibinde, gizlenmeden.
        var users = await db.Users.AsNoTracking()
            .OrderByDescending(u => u.IsActive).ThenBy(u => u.FullName)
            .Select(u => new UserListItemDto(
                u.Id, u.FullName, u.Initials, u.Email, u.JobTitle,
                u.UserRoles.Select(ur => ur.Role.Name).OrderBy(n => n).ToList(),
                u.IsActive, u.MustChangePassword, u.LockoutEndAt,
                u.LockoutEndAt != null && u.LockoutEndAt > now,
                u.LastLoginAt, u.CreatedAt))
            .ToListAsync(ct);

        return Ok(users);
    }

    [HttpGet("roles")]
    [Authorize(Policy = AuthorizationPolicies.UserManage)]
    [ProducesResponseType(typeof(IReadOnlyList<RoleOptionDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<RoleOptionDto>>> GetRoles(CancellationToken ct)
    {
        var roles = await db.Roles.AsNoTracking()
            .Select(r => new RoleOptionDto(
                r.Name, r.Description,
                r.UserRoles.Count(ur => ur.User.IsActive)))
            .ToListAsync(ct);

        // Sıra yetki genişliğine göre (RoleNames.All), alfabetik değil.
        var order = RoleNames.All.Select((name, i) => (name, i)).ToDictionary(x => x.name, x => x.i);
        return Ok(roles.OrderBy(r => order.GetValueOrDefault(r.Name, int.MaxValue)).ToList());
    }

    /// <summary>RFQ atama listesi. AdminPanel'e açık; yalnızca aktif kullanıcılar, yalnızca ad.</summary>
    [HttpGet("assignable")]
    [Authorize(Policy = AuthorizationPolicies.AdminPanel)]
    [ProducesResponseType(typeof(IReadOnlyList<AssignableUserDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<AssignableUserDto>>> GetAssignable(CancellationToken ct)
    {
        var users = await db.Users.AsNoTracking()
            .Where(u => u.IsActive)
            .OrderBy(u => u.FullName)
            .Select(u => new AssignableUserDto(u.Id, u.FullName, u.Initials))
            .ToListAsync(ct);

        return Ok(users);
    }

    // ───────────────────────────── Detay ─────────────────────────────

    [HttpGet("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.UserManage)]
    [ProducesResponseType(typeof(UserDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<UserDetailDto>> GetById(int id, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var dto = await db.Users.AsNoTracking()
            .Where(u => u.Id == id)
            .Select(u => new UserDetailDto(
                u.Id, u.FullName, u.Initials, u.Email, u.JobTitle, u.PhoneNumber, u.PanelLanguageCode,
                u.UserRoles.Select(ur => ur.Role.Name).OrderBy(n => n).ToList(),
                u.IsActive, u.MustChangePassword, u.FailedLoginAttempts, u.LockoutEndAt,
                u.LockoutEndAt != null && u.LockoutEndAt > now,
                u.LastLoginAt,
                u.CreatedAt, u.UpdatedAt))
            .FirstOrDefaultAsync(ct);

        return dto is null ? NotFound() : Ok(dto);
    }

    /// <summary>Giriş kayıtları (kasa §4.7) — son 50 deneme, yeniden eskiye.</summary>
    [HttpGet("{id:int}/logins")]
    [Authorize(Policy = AuthorizationPolicies.UserManage)]
    [ProducesResponseType(typeof(IReadOnlyList<UserLoginEventDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IReadOnlyList<UserLoginEventDto>>> GetLogins(int id, CancellationToken ct)
    {
        if (!await db.Users.AnyAsync(u => u.Id == id, ct)) return NotFound();

        var events = await db.AuditLogs.AsNoTracking()
            .Where(a => a.EntityType == AuditEntityUser && a.EntityId == id
                        && (a.Action == AuditAction.Login || a.Action == AuditAction.LoginFailed))
            .OrderByDescending(a => a.CreatedAt).ThenByDescending(a => a.Id)
            .Take(50)
            .Select(a => new UserLoginEventDto(a.CreatedAt, a.Action == AuditAction.Login, a.IpAddress))
            .ToListAsync(ct);

        return Ok(events);
    }

    // ───────────────────────────── Yazma ─────────────────────────────

    [HttpPost]
    [Authorize(Policy = AuthorizationPolicies.UserManage)]
    [ProducesResponseType(typeof(CreateUserResult), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<CreateUserResult>> Create([FromBody] CreateUserRequest request, CancellationToken ct)
    {
        var email = request.Email.Trim().ToLowerInvariant();

        // Benzersizlik (kasa §10) — indeks de var ama 500 yerine alan hatası dönsün.
        // Soft-delete edilmiş bir hesap da aynı e-postayı tutar; global filtre onu
        // gizlediği için IgnoreQueryFilters ile bakılır.
        if (await db.Users.IgnoreQueryFilters().AnyAsync(u => u.Email.ToLower() == email, ct))
            ModelState.AddModelError(nameof(request.Email), "Bu e-posta adresiyle kayıtlı bir kullanıcı zaten var.");

        var roles = await ResolveRolesAsync(request.Roles, nameof(request.Roles), ct);

        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var temporaryPassword = GenerateTemporaryPassword();
        var fullName = request.FullName.Trim();

        var user = new User
        {
            FullName = fullName,
            Initials = ComputeInitials(fullName),
            Email = email,
            JobTitle = NullIfBlank(request.JobTitle),
            PhoneNumber = NullIfBlank(request.PhoneNumber),
            IsActive = true,
            MustChangePassword = true,
            PanelLanguageCode = "tr",
        };
        user.PasswordHash = _hasher.HashPassword(user, temporaryPassword);

        foreach (var role in roles!)
            user.UserRoles.Add(new UserRole { Role = role });

        db.Users.Add(user);
        await db.SaveChangesAsync(ct);

        WriteAudit(AuditAction.Created, user.Id, $"{{\"roles\":[{string.Join(",", roles.Select(r => $"\"{r.Name}\""))}]}}");
        await db.SaveChangesAsync(ct);

        // Bildirim: gerçek gönderici yok, günlüğe düşer. Geçici şifre e-postaya
        // YAZILMAZ (kasa §6: "şifreyi e-postayla düz metin gönderme").
        await emailSender.QueueAsync(new EmailMessage(
            To: email,
            Subject: "US Garlic Land paneline hesabınız açıldı",
            TextBody: $"Merhaba {fullName},\n\nPanel hesabınız oluşturuldu. Geçici şifrenizi yöneticinizden alın; ilk girişte değiştirmeniz istenecek."), ct);

        logger.LogInformation("Kullanıcı oluşturuldu: {Email} (#{Id}) — oluşturan #{By}", email, user.Id, currentUser.UserId);

        return CreatedAtAction(nameof(GetById), new { id = user.Id }, new CreateUserResult(user.Id, temporaryPassword));
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.UserManage)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateUserRequest request, CancellationToken ct)
    {
        var user = await db.Users
            .Include(u => u.UserRoles).ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(u => u.Id == id, ct);
        if (user is null) return NotFound();

        var roles = await ResolveRolesAsync(request.Roles, nameof(request.Roles), ct);
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var wantedNames = roles!.Select(r => r.Name).ToHashSet(StringComparer.Ordinal);
        var hadAdmin = user.UserRoles.Any(ur => ur.Role.Name == RoleNames.Admin);
        var losesAdmin = hadAdmin && !wantedNames.Contains(RoleNames.Admin);

        if (losesAdmin)
        {
            if (user.Id == currentUser.UserId)
            {
                ModelState.AddModelError(nameof(request.Roles), "Kendi Admin rolünüzü kaldıramazsınız.");
                return ValidationProblem(ModelState);
            }

            if (user.IsActive && await CountOtherActiveAdminsAsync(user.Id, ct) == 0)
            {
                ModelState.AddModelError(nameof(request.Roles), "Son aktif Admin'in rolü kaldırılamaz; önce başka bir Admin atayın.");
                return ValidationProblem(ModelState);
            }
        }

        var before = user.UserRoles.Select(ur => ur.Role.Name).OrderBy(n => n).ToList();

        user.FullName = request.FullName.Trim();
        user.Initials = ComputeInitials(user.FullName);
        user.JobTitle = NullIfBlank(request.JobTitle);
        user.PhoneNumber = NullIfBlank(request.PhoneNumber);

        // Rolleri eşitle: fazlaları düşür, eksikleri ekle. Bileşik anahtar
        // (UserId, RoleId) olduğu için var olan satırlara dokunulmaz.
        foreach (var ur in user.UserRoles.Where(ur => !wantedNames.Contains(ur.Role.Name)).ToList())
            user.UserRoles.Remove(ur);
        foreach (var role in roles.Where(r => user.UserRoles.All(ur => ur.RoleId != r.Id)))
            user.UserRoles.Add(new UserRole { UserId = user.Id, RoleId = role.Id, Role = role });

        var after = wantedNames.OrderBy(n => n).ToList();
        if (!before.SequenceEqual(after))
        {
            WriteAudit(AuditAction.Updated, user.Id, $"{{\"roles\":[{string.Join(",", after.Select(n => $"\"{n}\""))}]}}",
                $"{{\"roles\":[{string.Join(",", before.Select(n => $"\"{n}\""))}]}}", "Roles");

            // Roller jetonun içinde taşınıyor: eski rolle açılmış oturum
            // yenilenmeye devam etseydi, alınan yetki oturum boyunca sürerdi.
            await RevokeSessionsAsync(user.Id, ct);
        }

        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    /// <summary>
    /// Pasife alma / yeniden açma (kasa §4.6). Pasife alınan kullanıcının tüm
    /// yenileme jetonları düşer: ayrılan kişinin açık sekmesi 15 dakika içinde
    /// (erişim jetonu ömrü) kapanır, yenileyemez.
    /// </summary>
    [HttpPut("{id:int}/active")]
    [Authorize(Policy = AuthorizationPolicies.UserManage)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> SetActive(int id, [FromBody] SetUserActiveRequest request, CancellationToken ct)
    {
        var user = await db.Users
            .Include(u => u.UserRoles).ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(u => u.Id == id, ct);
        if (user is null) return NotFound();

        if (user.IsActive == request.IsActive) return NoContent();

        if (!request.IsActive)
        {
            if (user.Id == currentUser.UserId)
            {
                ModelState.AddModelError(nameof(request.IsActive), "Kendi hesabınızı pasife alamazsınız.");
                return ValidationProblem(ModelState);
            }

            var isAdmin = user.UserRoles.Any(ur => ur.Role.Name == RoleNames.Admin);
            if (isAdmin && await CountOtherActiveAdminsAsync(user.Id, ct) == 0)
            {
                ModelState.AddModelError(nameof(request.IsActive), "Son aktif Admin pasife alınamaz; sisteme giriş imkânsız kalır.");
                return ValidationProblem(ModelState);
            }

            await RevokeSessionsAsync(user.Id, ct);
        }

        user.IsActive = request.IsActive;
        WriteAudit(AuditAction.Updated, user.Id,
            $"{{\"isActive\":{(request.IsActive ? "true" : "false")}}}",
            $"{{\"isActive\":{(request.IsActive ? "false" : "true")}}}", "IsActive");

        await db.SaveChangesAsync(ct);
        logger.LogInformation("Kullanıcı #{Id} {State} — yapan #{By}", user.Id, request.IsActive ? "aktifleştirildi" : "pasife alındı", currentUser.UserId);
        return NoContent();
    }

    /// <summary>
    /// Şifre sıfırlama: yeni geçici şifre üretilir, bir kez döner, ilk girişte
    /// değiştirilmesi zorunlu olur; kullanıcının açık oturumları düşer. Kilit
    /// de sıfırlanır — yönetici "hesabım kilitlendi" diyen kişiyi buradan açar.
    /// </summary>
    [HttpPost("{id:int}/reset-password")]
    [Authorize(Policy = AuthorizationPolicies.UserManage)]
    [ProducesResponseType(typeof(ResetPasswordResult), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ResetPasswordResult>> ResetPassword(int id, CancellationToken ct)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == id, ct);
        if (user is null) return NotFound();

        if (!user.IsActive)
        {
            ModelState.AddModelError("IsActive", "Pasif hesabın şifresi sıfırlanmaz; önce hesabı aktifleştirin.");
            return ValidationProblem(ModelState);
        }

        var temporaryPassword = GenerateTemporaryPassword();
        user.PasswordHash = _hasher.HashPassword(user, temporaryPassword);
        user.MustChangePassword = true;
        user.FailedLoginAttempts = 0;
        user.LockoutEndAt = null;

        await RevokeSessionsAsync(user.Id, ct);
        WriteAudit(AuditAction.Updated, user.Id, null, null, "PasswordHash");
        await db.SaveChangesAsync(ct);

        logger.LogWarning("Şifre sıfırlandı: kullanıcı #{Id} — yapan #{By}", user.Id, currentUser.UserId);
        return Ok(new ResetPasswordResult(temporaryPassword));
    }

    // ───────────────────────────── Yardımcılar ─────────────────────────────

    private const string AuditEntityUser = "User";

    private async Task<List<Role>?> ResolveRolesAsync(string[] requested, string field, CancellationToken ct)
    {
        var names = requested.Select(r => r.Trim()).Where(r => r.Length > 0).Distinct(StringComparer.Ordinal).ToArray();
        if (names.Length == 0)
        {
            ModelState.AddModelError(field, "En az bir rol seçilmelidir.");
            return null;
        }

        var roles = await db.Roles.Where(r => names.Contains(r.Name)).ToListAsync(ct);
        var unknown = names.Except(roles.Select(r => r.Name), StringComparer.Ordinal).ToArray();
        if (unknown.Length > 0)
        {
            ModelState.AddModelError(field, $"Tanınmayan rol: {string.Join(", ", unknown)}");
            return null;
        }

        return roles;
    }

    private Task<int> CountOtherActiveAdminsAsync(int exceptUserId, CancellationToken ct) =>
        db.UserRoles.CountAsync(ur =>
            ur.Role.Name == RoleNames.Admin && ur.User.IsActive && ur.UserId != exceptUserId, ct);

    private async Task RevokeSessionsAsync(int userId, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var ip = HttpContext.Connection.RemoteIpAddress?.ToString();
        var open = await db.RefreshTokens
            .Where(t => t.UserId == userId && t.RevokedAt == null && t.ExpiresAt > now)
            .ToListAsync(ct);

        foreach (var token in open)
        {
            token.RevokedAt = now;
            token.RevokedByIp = ip;
        }
    }

    private void WriteAudit(AuditAction action, int userId, string? newValues, string? oldValues = null, string? changedColumns = null)
    {
        db.AuditLogs.Add(new AuditLog
        {
            EntityType = AuditEntityUser,
            EntityId = userId,
            Action = action,
            OldValues = oldValues,
            NewValues = newValues,
            ChangedColumns = changedColumns,
            UserId = currentUser.UserId,
            CreatedAt = DateTime.UtcNow,
            IpAddress = HttpContext.Connection.RemoteIpAddress?.ToString(),
        });
    }

    /// <summary>
    /// 14 karakter, kriptografik rastgele; karışan karakterler (0/O, 1/l/I) yok —
    /// şifre telefonda okunacak. Büyük+küçük harf ve rakam garanti edilir.
    /// </summary>
    private static string GenerateTemporaryPassword()
    {
        const string upper = "ABCDEFGHJKMNPQRSTUVWXYZ";
        const string lower = "abcdefghjkmnpqrstuvwxyz";
        const string digits = "23456789";
        const string all = upper + lower + digits;

        var chars = new char[14];
        chars[0] = upper[RandomNumberGenerator.GetInt32(upper.Length)];
        chars[1] = lower[RandomNumberGenerator.GetInt32(lower.Length)];
        chars[2] = digits[RandomNumberGenerator.GetInt32(digits.Length)];
        for (var i = 3; i < chars.Length; i++)
            chars[i] = all[RandomNumberGenerator.GetInt32(all.Length)];

        // Sabit önekleri dağıt.
        for (var i = chars.Length - 1; i > 0; i--)
        {
            var j = RandomNumberGenerator.GetInt32(i + 1);
            (chars[i], chars[j]) = (chars[j], chars[i]);
        }

        return new string(chars);
    }

    /// <summary>"Uğur Sönmez" → "US"; tek kelime → ilk iki harf. En fazla 4 (şema).</summary>
    private static string ComputeInitials(string fullName)
    {
        var parts = fullName.Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        var initials = parts.Length >= 2
            ? string.Concat(parts.Take(4).Select(p => char.ToUpperInvariant(p[0])))
            : parts.Length == 1
                ? parts[0][..Math.Min(2, parts[0].Length)].ToUpperInvariant()
                : "?";
        return initials.Length > 4 ? initials[..4] : initials;
    }

    private static string? NullIfBlank(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
