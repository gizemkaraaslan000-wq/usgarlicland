using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using USGarlicLand.Api.Infrastructure;
using USGarlicLand.Application.Content;
using USGarlicLand.Application.Storage;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Localization;

namespace USGarlicLand.Api.Controllers;

/// <summary>
/// Pazarlama şeritlerinin public yüzeyi — kasa: Markalar, Yorumlar, Tetikleyiciler.
///
/// ── DİL ÇÖZÜMÜ ──────────────────────────────────────────────────────────
/// `?lang=` yalnızca <see cref="LanguageCatalog"/> üzerinden çözülür; ham
/// değer ne sorguya ne önbellek anahtarına girer (kasa Diller §4.1).
///
/// ── BİR KAYDIN METNİ TEK DİLDEN ──────────────────────────────────────────
/// SSS'teki kural (PublicContentController.GetFaq): yorumun metni ile unvanı,
/// şeridin metni ile düğmesi ya istenen dilden ya varsayılan dilden gelir;
/// alan alan karışmaz.
/// </summary>
[ApiController]
[Route("api/public")]
[AllowAnonymous]
public class PublicMarketingController(
    AppDbContext db,
    LanguageCatalog languages,
    IStorageService storage,
    EntityTranslationService translations,
    BrandCache brandCache) : ControllerBase
{
    /// <summary>Yayındaki logolar. Dil parametresi yok: ad çevrilmez.</summary>
    [HttpGet("brands")]
    [ProducesResponseType(typeof(IReadOnlyList<PublicBrandDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PublicBrandDto>>> GetBrands(CancellationToken ct) =>
        Ok(await brandCache.GetOrCreateAsync("public", async () =>
        {
            var rows = await db.Brands.AsNoTracking()
                .Where(x => x.IsPublished)
                .OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
                .Select(x => new
                {
                    x.Name,
                    x.Url,
                    // Şerit logoyu ~48px yükseklikte çiziyor; küçük görsel yeter.
                    Path = x.LogoMediaAsset.ThumbnailStoragePath ?? x.LogoMediaAsset.StoragePath,
                })
                .ToListAsync(ct);

            IReadOnlyList<PublicBrandDto> result = rows
                .Select(r => new { r.Name, r.Url, Logo = storage.GetPublicUrl(r.Path) })
                // Adresi çözülemeyen logo düşer: kırık görsel göstermektense yok.
                .Where(r => r.Logo is not null)
                .Select(r => new PublicBrandDto(r.Name, r.Logo!, r.Url))
                .ToList();

            return result;
        }));

    /// <summary>
    /// Yayındaki müşteri görüşleri. Kaynak (Source) ve tarih DÖNMEZ — panel içi bilgi.
    /// </summary>
    [HttpGet("testimonials")]
    [ProducesResponseType(typeof(IReadOnlyList<PublicTestimonialDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PublicTestimonialDto>>> GetTestimonials(
        [FromQuery] string lang = "tr",
        CancellationToken ct = default)
    {
        var (languageId, fallbackId) = await languages.ResolveIdsAsync(db, lang, ct);

        var rows = await db.Testimonials.AsNoTracking()
            .Where(x => x.IsPublished)
            .OrderBy(x => x.SortOrder).ThenBy(x => x.Id)
            .Select(x => new
            {
                x.Id,
                x.AuthorName,
                PortraitPath = x.PortraitMediaAsset != null
                    ? x.PortraitMediaAsset.ThumbnailStoragePath ?? x.PortraitMediaAsset.StoragePath
                    : null,
            })
            .ToListAsync(ct);

        var requested = await translations.ResolvePublishedAsync("Testimonial", languageId, languageId, ct);
        var fallback = languageId == fallbackId
            ? requested
            : await translations.ResolvePublishedAsync("Testimonial", fallbackId, fallbackId, ct);

        // Metin ZORUNLU; unvan aynı dilden gelir (yoksa unvansız kart).
        static (string Content, string? Title)? Pick(Dictionary<(int, string), string> text, int id) =>
            text.TryGetValue((id, "Content"), out var content)
                ? (content, text.GetValueOrDefault((id, "AuthorTitle")))
                : null;

        var result = rows
            .Select(r => (Row: r, Text: Pick(requested, r.Id) ?? Pick(fallback, r.Id)))
            .Where(x => x.Text is not null)
            .Select(x => new PublicTestimonialDto(
                x.Row.AuthorName,
                x.Text!.Value.Content,
                x.Text.Value.Title,
                x.Row.PortraitPath is null ? null : storage.GetPublicUrl(x.Row.PortraitPath)))
            .ToList();

        return Ok(result);
    }

    /// <summary>
    /// Şu an etkin şeritler: yayında ve zaman penceresinin içinde; konum başına
    /// en fazla bir kayıt. Önbelleklenmiyor: zamanlama saniyesi saniyesine
    /// uygulanmalı ve sorgu tek indeksli küçük bir tabloya gidiyor.
    /// </summary>
    [HttpGet("calltoactions")]
    [ProducesResponseType(typeof(IReadOnlyList<PublicCallToActionDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PublicCallToActionDto>>> GetCallToActions(
        [FromQuery] string lang = "tr",
        CancellationToken ct = default)
    {
        var (languageId, fallbackId) = await languages.ResolveIdsAsync(db, lang, ct);
        var now = DateTime.UtcNow;

        var rows = await db.CallToActions.AsNoTracking()
            .Where(x => x.IsPublished
                     && (x.StartsAt == null || x.StartsAt <= now)
                     && (x.EndsAt == null || x.EndsAt > now))
            .OrderByDescending(x => x.UpdatedAt ?? x.CreatedAt).ThenByDescending(x => x.Id)
            .Select(x => new { x.Id, x.Position, x.ButtonUrl, x.IsDismissible, Stamp = x.UpdatedAt ?? x.CreatedAt })
            .ToListAsync(ct);

        if (rows.Count == 0) return Ok(Array.Empty<PublicCallToActionDto>());

        var requested = await translations.ResolvePublishedAsync("CallToAction", languageId, languageId, ct);
        var fallback = languageId == fallbackId
            ? requested
            : await translations.ResolvePublishedAsync("CallToAction", fallbackId, fallbackId, ct);

        static (string Text, string? Button)? Pick(Dictionary<(int, string), string> text, int id) =>
            text.TryGetValue((id, "Text"), out var t)
                ? (t, text.GetValueOrDefault((id, "ButtonText")))
                : null;

        var result = rows
            .Select(r => (Row: r, Text: Pick(requested, r.Id) ?? Pick(fallback, r.Id)))
            .Where(x => x.Text is not null)
            // Uç yayına alırken eşini kapatıyor; bu yine de ikinci bir güvence.
            .GroupBy(x => x.Row.Position).Select(g => g.First())
            .OrderBy(x => x.Row.Position)
            .Select(x =>
            {
                var (text, button) = x.Text!.Value;

                // Seçilen dilde düğme metni yoksa düğme HİÇ çizilmez: etiketsiz
                // düğme ya da başka dilden etiket, kuralı (tek dil) bozardı.
                var hasButton = button is not null && x.Row.ButtonUrl is not null;

                return new PublicCallToActionDto(
                    x.Row.Id, x.Row.Position, text,
                    hasButton ? button : null,
                    hasButton ? x.Row.ButtonUrl : null,
                    x.Row.IsDismissible,
                    Version(x.Row.Stamp, text, button));
            })
            .ToList();

        return Ok(result);
    }

    /// <summary>
    /// Kapatma hafızasının sürümü. Metin de karışıyor: Çeviriler ekranından
    /// yapılan düzeltme kaydın UpdatedAt'ini değiştirmez ama yeni bir duyurudur.
    /// </summary>
    private static string Version(DateTime stamp, string text, string? button)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes($"{stamp.Ticks}|{text}|{button}"));
        return Convert.ToHexString(bytes, 0, 6).ToLowerInvariant();
    }
}
