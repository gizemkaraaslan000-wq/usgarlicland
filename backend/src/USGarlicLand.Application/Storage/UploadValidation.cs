namespace USGarlicLand.Application.Storage;

/// <summary>
/// İzin verilen dosya türleri ve boyut sınırları.
///
/// Uzantı TEK BAŞINA güvenlik değildir — trivially sahtelenebilir. Bu yüzden
/// FileSignatureInspector ile dosyanın ilk baytları da doğrulanır. Üçü birden
/// (uzantı + MIME + imza) tutmazsa dosya reddedilir.
/// </summary>
public static class UploadPolicy
{
    /// <summary>Spesifikasyon ve sertifika belgeleri. Müşteri kararı: 10 MB, yalnız PDF.</summary>
    public const long MaxDocumentBytes = 10 * 1024 * 1024;

    /// <summary>Ürün görselleri. Katalog fotoğrafları 3-4 MB'a kadar çıkıyor.</summary>
    public const long MaxImageBytes = 15 * 1024 * 1024;

    public static readonly IReadOnlySet<string> DocumentExtensions =
        new HashSet<string>(StringComparer.OrdinalIgnoreCase) { ".pdf" };

    public static readonly IReadOnlySet<string> DocumentContentTypes =
        new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "application/pdf" };

    public static readonly IReadOnlySet<string> ImageExtensions =
        new HashSet<string>(StringComparer.OrdinalIgnoreCase) { ".jpg", ".jpeg", ".png", ".webp" };

    public static readonly IReadOnlySet<string> ImageContentTypes =
        new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        { "image/jpeg", "image/png", "image/webp" };
}

public enum UploadKind
{
    Document,
    Image,
}

public record UploadValidationResult(bool IsValid, string? Error)
{
    public static readonly UploadValidationResult Valid = new(true, null);
    public static UploadValidationResult Invalid(string error) => new(false, error);
}

/// <summary>
/// Yüklenen dosyanın gerçekten iddia ettiği tür olup olmadığını ilk baytlarından
/// (magic bytes) doğrular. ".pdf" adı verilmiş bir yürütülebilir dosya buradan geçemez.
/// </summary>
public static class FileSignatureInspector
{
    private static readonly byte[] Pdf = "%PDF-"u8.ToArray();
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
    private static readonly byte[] JpegSoi = [0xFF, 0xD8, 0xFF];
    private static readonly byte[] Riff = "RIFF"u8.ToArray();
    private static readonly byte[] Webp = "WEBP"u8.ToArray();

    /// <summary>İmza kontrolü için okunması yeterli bayt sayısı.</summary>
    public const int HeaderSize = 16;

    public static bool IsPdf(ReadOnlySpan<byte> header) => header.StartsWith(Pdf);

    public static bool IsPng(ReadOnlySpan<byte> header) => header.StartsWith(Png);

    public static bool IsJpeg(ReadOnlySpan<byte> header) => header.StartsWith(JpegSoi);

    public static bool IsWebp(ReadOnlySpan<byte> header) =>
        header.Length >= 12 && header[..4].SequenceEqual(Riff) && header[8..12].SequenceEqual(Webp);

    public static bool IsImage(ReadOnlySpan<byte> header) =>
        IsPng(header) || IsJpeg(header) || IsWebp(header);

    /// <summary>İmzadan türetilen gerçek MIME — istemcinin beyanına güvenilmez.</summary>
    public static string? ResolveContentType(ReadOnlySpan<byte> header)
    {
        if (IsPdf(header)) return "application/pdf";
        if (IsPng(header)) return "image/png";
        if (IsJpeg(header)) return "image/jpeg";
        if (IsWebp(header)) return "image/webp";
        return null;
    }
}

public static class UploadValidator
{
    /// <summary>
    /// Uzantı, boyut ve imza üçlüsünü doğrular.
    /// header, dosyanın ilk FileSignatureInspector.HeaderSize baytı olmalıdır.
    /// </summary>
    public static UploadValidationResult Validate(
        UploadKind kind,
        string fileName,
        long sizeBytes,
        ReadOnlySpan<byte> header)
    {
        if (sizeBytes <= 0)
            return UploadValidationResult.Invalid("Dosya boş.");

        var extension = Path.GetExtension(fileName);
        if (string.IsNullOrWhiteSpace(extension))
            return UploadValidationResult.Invalid("Dosya uzantısı okunamadı.");

        return kind switch
        {
            UploadKind.Document => ValidateDocument(extension, sizeBytes, header),
            UploadKind.Image => ValidateImage(extension, sizeBytes, header),
            _ => UploadValidationResult.Invalid("Bilinmeyen dosya türü."),
        };
    }

    private static UploadValidationResult ValidateDocument(
        string extension, long sizeBytes, ReadOnlySpan<byte> header)
    {
        if (!UploadPolicy.DocumentExtensions.Contains(extension))
            return UploadValidationResult.Invalid("Yalnızca PDF dosyası yüklenebilir.");

        if (sizeBytes > UploadPolicy.MaxDocumentBytes)
            return UploadValidationResult.Invalid(
                $"Dosya boyutu en fazla {UploadPolicy.MaxDocumentBytes / (1024 * 1024)} MB olabilir "
                + $"(yüklenen: {sizeBytes / (1024.0 * 1024.0):0.0} MB).");

        if (!FileSignatureInspector.IsPdf(header))
            return UploadValidationResult.Invalid(
                "Dosya içeriği PDF değil. Uzantısı değiştirilmiş bir dosya olabilir.");

        return UploadValidationResult.Valid;
    }

    private static UploadValidationResult ValidateImage(
        string extension, long sizeBytes, ReadOnlySpan<byte> header)
    {
        if (!UploadPolicy.ImageExtensions.Contains(extension))
            return UploadValidationResult.Invalid("Yalnızca JPG, PNG veya WEBP görseli yüklenebilir.");

        if (sizeBytes > UploadPolicy.MaxImageBytes)
            return UploadValidationResult.Invalid(
                $"Görsel boyutu en fazla {UploadPolicy.MaxImageBytes / (1024 * 1024)} MB olabilir.");

        if (!FileSignatureInspector.IsImage(header))
            return UploadValidationResult.Invalid(
                "Dosya içeriği geçerli bir görsel değil. Uzantısı değiştirilmiş bir dosya olabilir.");

        return UploadValidationResult.Valid;
    }
}
