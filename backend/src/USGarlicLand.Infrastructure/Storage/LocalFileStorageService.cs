using System.Security.Cryptography;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using USGarlicLand.Application.Storage;

namespace USGarlicLand.Infrastructure.Storage;

public class LocalStorageOptions
{
    public const string SectionName = "Storage";

    /// <summary>Fiziksel kök. Varsayılan: wwwroot/uploads</summary>
    public string RootPath { get; set; } = "wwwroot/uploads";

    /// <summary>Public dosyaların servis edildiği URL öneki.</summary>
    public string PublicUrlPrefix { get; set; } = "/uploads/public";
}

/// <summary>
/// Lokal dosya sistemi deposu.
///
/// Dizin düzeni:
///   wwwroot/uploads/public/{yyyy}/{MM}/{guid}{ext}    → statik servis edilir
///   wwwroot/uploads/private/{yyyy}/{MM}/{guid}{ext}   → statik servise KAPALI
///
/// Güvenlik kararları:
///  • Dosya adı olarak İSTEMCİNİN gönderdiği ad KULLANILMAZ. Her dosya yeni bir
///    GUID + doğrulanmış uzantı ile kaydedilir. Orijinal ad yalnızca veritabanında
///    görüntüleme amaçlı tutulur. Bu, path traversal ve üzerine yazmayı imkânsız kılar.
///  • Çözülen mutlak yolun kökün altında kaldığı ayrıca doğrulanır (defense in depth).
///  • Aylık klasörleme: tek dizinde on binlerce dosya biriktirmek dosya sistemini yavaşlatır.
///
/// Buluta taşıma: IStorageService'in S3/Blob implementasyonu yazılır, DI kaydı
/// değiştirilir. Veritabanındaki StoragePath değerleri aynı kalır çünkü sağlayıcıdan
/// bağımsız göreli anahtardır.
/// </summary>
public class LocalFileStorageService : IStorageService
{
    private readonly string _root;
    private readonly string _publicUrlPrefix;
    private readonly ILogger<LocalFileStorageService> _logger;

    public LocalFileStorageService(
        IOptions<LocalStorageOptions> options,
        ILogger<LocalFileStorageService> logger)
    {
        _logger = logger;
        _publicUrlPrefix = options.Value.PublicUrlPrefix.TrimEnd('/');

        // Sondaki ayraç kırpılır ki ResolveWithinRoot'taki karşılaştırma
        // "kök + ayraç" üzerinden yapılabilsin.
        _root = Path.GetFullPath(options.Value.RootPath).TrimEnd(Path.DirectorySeparatorChar);

        Directory.CreateDirectory(Path.Combine(_root, "public"));
        Directory.CreateDirectory(Path.Combine(_root, "private"));
    }

    public async Task<StoredFile> SaveAsync(
        Stream content,
        string originalFileName,
        string contentType,
        StorageVisibility visibility,
        CancellationToken ct = default)
    {
        var extension = Path.GetExtension(originalFileName).ToLowerInvariant();
        var storedFileName = $"{Guid.NewGuid():N}{extension}";

        var folder = visibility == StorageVisibility.Public ? "public" : "private";
        var now = DateTime.UtcNow;
        var relativeDir = Path.Combine(folder, now.ToString("yyyy"), now.ToString("MM"));

        var absoluteDir = ResolveWithinRoot(relativeDir);
        Directory.CreateDirectory(absoluteDir);

        var absolutePath = Path.Combine(absoluteDir, storedFileName);

        long size;
        string hash;

        // Akışı diske yazarken aynı anda özetini alıyoruz: dosyayı ikinci kez
        // okumaya gerek kalmıyor.
        await using (var target = new FileStream(
            absolutePath, FileMode.CreateNew, FileAccess.Write, FileShare.None,
            bufferSize: 81920, useAsync: true))
        using (var sha = SHA256.Create())
        await using (var crypto = new CryptoStream(target, sha, CryptoStreamMode.Write, leaveOpen: true))
        {
            await content.CopyToAsync(crypto, ct);
            await crypto.FlushFinalBlockAsync(ct);

            size = target.Length;
            hash = Convert.ToHexString(sha.Hash!).ToLowerInvariant();
        }

        // Depoda ayraç her zaman "/" — Windows'ta üretilip Linux'ta okunan yol bozulmasın.
        var storagePath = Path.Combine(relativeDir, storedFileName).Replace('\\', '/');

        _logger.LogInformation(
            "Dosya kaydedildi: {StoragePath} ({Size} bayt, {Visibility})", storagePath, size, visibility);

        return new StoredFile(
            storagePath, storedFileName, originalFileName, contentType, size, hash, visibility);
    }

    public Task<Stream?> OpenReadAsync(string storagePath, CancellationToken ct = default)
    {
        var absolutePath = ResolveWithinRoot(storagePath);

        if (!File.Exists(absolutePath))
            return Task.FromResult<Stream?>(null);

        Stream stream = new FileStream(
            absolutePath, FileMode.Open, FileAccess.Read, FileShare.Read,
            bufferSize: 81920, useAsync: true);

        return Task.FromResult<Stream?>(stream);
    }

    public Task<bool> DeleteAsync(string storagePath, CancellationToken ct = default)
    {
        var absolutePath = ResolveWithinRoot(storagePath);

        if (!File.Exists(absolutePath)) return Task.FromResult(false);

        File.Delete(absolutePath);
        _logger.LogInformation("Dosya silindi: {StoragePath}", storagePath);
        return Task.FromResult(true);
    }

    public Task<bool> ExistsAsync(string storagePath, CancellationToken ct = default) =>
        Task.FromResult(File.Exists(ResolveWithinRoot(storagePath)));

    public string? GetPublicUrl(string storagePath)
    {
        if (!storagePath.StartsWith("public/", StringComparison.Ordinal)) return null;

        // "public/" öneki URL yolunda tekrarlanmaz.
        var relative = storagePath["public/".Length..];
        return $"{_publicUrlPrefix}/{relative}";
    }

    /// <summary>
    /// Göreli yolu köke göre çözer ve kökün DIŞINA çıkmadığını doğrular.
    /// Dosya adları GUID üretimi olduğu için buraya kötü niyetli girdi gelmemeli;
    /// yine de veritabanı bozulursa veya ileride yol dışarıdan gelirse diye kapı kapalı.
    /// </summary>
    private string ResolveWithinRoot(string relativePath)
    {
        var combined = Path.GetFullPath(Path.Combine(_root, relativePath));

        // Ayraçsız önek karşılaştırması yetmez: ".../uploads" kökü için
        // ".../uploads_backup" da StartsWith'i geçerdi. Karşılaştırma kökün
        // ARDINDAN ayraç gelmesini şart koşar.
        var rootWithSeparator = _root + Path.DirectorySeparatorChar;

        var isInsideRoot =
            combined.Equals(_root, StringComparison.OrdinalIgnoreCase) ||
            combined.StartsWith(rootWithSeparator, StringComparison.OrdinalIgnoreCase);

        if (!isInsideRoot)
            throw new UnauthorizedAccessException($"Depo kökü dışına erişim reddedildi: {relativePath}");

        return combined;
    }
}
