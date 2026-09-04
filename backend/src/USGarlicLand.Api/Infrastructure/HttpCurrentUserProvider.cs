using System.Security.Claims;
using USGarlicLand.Infrastructure.Data;

namespace USGarlicLand.Api.Infrastructure;

/// <summary>
/// Oturumdaki kullanıcıyı HttpContext'ten okur; AppDbContext denetim alanlarını
/// (CreatedByUserId / UpdatedByUserId) bununla doldurur.
/// Kimlik doğrulama Faz 2.1'de eklenene kadar null döner — bu beklenen davranıştır.
/// </summary>
public class HttpCurrentUserProvider(IHttpContextAccessor accessor) : ICurrentUserProvider
{
    public int? UserId =>
        int.TryParse(accessor.HttpContext?.User.FindFirstValue(ClaimTypes.NameIdentifier), out var id)
            ? id
            : null;
}
