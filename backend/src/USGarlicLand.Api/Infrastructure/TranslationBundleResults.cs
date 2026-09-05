using Microsoft.AspNetCore.Mvc;
using USGarlicLand.Infrastructure.Localization;

namespace USGarlicLand.Api.Infrastructure;

/// <summary>
/// Çeviri paketi sonucunu HTTP yanıtına çevirir.
///
/// Panel ve public uç aynı paketi sunduğu için koşullu istek (ETag / 304)
/// davranışı da tek yerde tutulur; iki uçtan biri 304 kısayolunu kaybederse
/// site her sayfa yüklemesinde tüm sözlüğü yeniden indirmeye başlar.
/// </summary>
internal static class TranslationBundleResults
{
    public static IActionResult ToActionResult(this ControllerBase controller, TranslationBundleResult result)
    {
        switch (result.Outcome)
        {
            case TranslationBundleOutcome.LanguageNotFound:
                return controller.NotFound();

            case TranslationBundleOutcome.NoDefaultLanguage:
                return controller.Problem(
                    "Varsayılan dil tanımlı değil.",
                    statusCode: StatusCodes.Status500InternalServerError);
        }

        var etag = result.ETag!;

        // ETag 304'te de yazılır (RFC 9110 §15.4.5): istemcinin elindeki damgayı
        // tazelemesi gerekir, aksi halde bir sonraki istekte koşulsuz indirir.
        controller.Response.Headers.ETag = etag;

        if (controller.Request.Headers.IfNoneMatch.Contains(etag))
            return controller.StatusCode(StatusCodes.Status304NotModified);

        return controller.Ok(result.Bundle);
    }
}
