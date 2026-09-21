using Microsoft.Extensions.Logging;
using SkiaSharp;
using USGarlicLand.Application.Storage;

namespace USGarlicLand.Infrastructure.Storage;

/// <summary>
/// SkiaSharp ile önizleme üretimi (kütüphane seçimi: kullanıcı kararı,
/// 21.09.2026 — MIT lisansı, ciro şartı yok).
///
/// ── YÖNLENDİRME (EXIF) ───────────────────────────────────────────────────
/// Telefonla çekilmiş bir belge fotoğrafı piksel olarak yan durur ve EXIF
/// ile "90° döndür" der. Tarayıcı orijinali bu bilgiye göre döndürerek
/// gösteriyor; önizleme döndürülmezse şeritte belge yan, büyütmede düz
/// çıkar. Önizleme bu yüzden kodek'in bildirdiği yöne göre çiziliyor.
///
/// ── BİÇİM ─────────────────────────────────────────────────────────────────
/// Önizleme her zaman JPEG (kalite 85): taranmış belge fotoğrafa benzer,
/// PNG'de aynı önizleme birkaç kat büyük olur. Saydamlık beyaza serilir —
/// JPEG saydamlık taşımaz ve siyaha düşen bir arka plan belgeyi okunmaz yapar.
/// </summary>
public class SkiaImageVariantService(
    IStorageService storage,
    ILogger<SkiaImageVariantService> logger) : IImageVariantService
{
    private const int JpegQuality = 85;

    public async Task<ImageVariant?> CreateThumbnailAsync(string storagePath, CancellationToken ct = default)
    {
        try
        {
            await using var source = await storage.OpenReadAsync(storagePath, ct);
            if (source is null) return null;

            // SKCodec aranabilir bir akış ister; yerel depo akışı aranabilir
            // olsa da ileride bulut deposuna geçildiğinde öyle olmayabilir.
            using var buffer = new MemoryStream();
            await source.CopyToAsync(buffer, ct);
            buffer.Position = 0;

            using var codec = SKCodec.Create(buffer);
            if (codec is null) return null;

            using var decoded = SKBitmap.Decode(codec);
            if (decoded is null) return null;

            using var oriented = ApplyOrigin(decoded, codec.EncodedOrigin);

            var longEdge = Math.Max(oriented.Width, oriented.Height);
            if (longEdge <= IImageVariantService.ThumbnailMaxEdge) return null;

            var scale = (double)IImageVariantService.ThumbnailMaxEdge / longEdge;
            var width = Math.Max(1, (int)Math.Round(oriented.Width * scale));
            var height = Math.Max(1, (int)Math.Round(oriented.Height * scale));

            using var surface = SKSurface.Create(new SKImageInfo(width, height, SKColorType.Rgba8888, SKAlphaType.Premul));
            var canvas = surface.Canvas;
            canvas.Clear(SKColors.White);

            using (var image = SKImage.FromBitmap(oriented))
            {
                // Mitchell: küçültmede metin kenarlarını bulandırmadan yumuşatır.
                canvas.DrawImage(image, new SKRect(0, 0, width, height),
                    new SKSamplingOptions(SKCubicResampler.Mitchell));
            }

            using var snapshot = surface.Snapshot();
            using var encoded = snapshot.Encode(SKEncodedImageFormat.Jpeg, JpegQuality);
            if (encoded is null) return null;

            await using var output = encoded.AsStream();
            var stored = await storage.SaveAsync(
                output, "thumbnail.jpg", "image/jpeg", StorageVisibility.Public, ct);

            return new ImageVariant(stored.StoragePath, width, height);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "Önizleme üretilemedi: {Path}", storagePath);
            return null;
        }
    }

    /// <summary>EXIF yönünü piksele uygular; yön zaten düzse aynı bitmap'in kopyası döner.</summary>
    private static SKBitmap ApplyOrigin(SKBitmap bitmap, SKEncodedOrigin origin)
    {
        var swap = origin is SKEncodedOrigin.LeftTop or SKEncodedOrigin.RightTop
            or SKEncodedOrigin.RightBottom or SKEncodedOrigin.LeftBottom;

        var width = swap ? bitmap.Height : bitmap.Width;
        var height = swap ? bitmap.Width : bitmap.Height;

        var result = new SKBitmap(width, height, bitmap.ColorType, bitmap.AlphaType);
        using var canvas = new SKCanvas(result);

        switch (origin)
        {
            case SKEncodedOrigin.TopRight:
                canvas.Scale(-1, 1, width / 2f, 0);
                break;
            case SKEncodedOrigin.BottomRight:
                canvas.RotateDegrees(180, width / 2f, height / 2f);
                break;
            case SKEncodedOrigin.BottomLeft:
                canvas.Scale(1, -1, 0, height / 2f);
                break;
            case SKEncodedOrigin.LeftTop:
                canvas.Translate(width, 0);
                canvas.RotateDegrees(90);
                canvas.Scale(1, -1, 0, bitmap.Height / 2f);
                break;
            case SKEncodedOrigin.RightTop:
                canvas.Translate(width, 0);
                canvas.RotateDegrees(90);
                break;
            case SKEncodedOrigin.RightBottom:
                canvas.Translate(width, 0);
                canvas.RotateDegrees(90);
                canvas.Scale(-1, -1, bitmap.Width / 2f, bitmap.Height / 2f);
                break;
            case SKEncodedOrigin.LeftBottom:
                canvas.Translate(0, height);
                canvas.RotateDegrees(-90);
                break;
        }

        canvas.DrawBitmap(bitmap, 0, 0);
        return result;
    }
}
