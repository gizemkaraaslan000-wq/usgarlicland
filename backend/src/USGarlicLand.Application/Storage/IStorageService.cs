namespace USGarlicLand.Application.Storage;

/// <summary>
/// Dosya deposu soyutlaması.
///
/// Bugün lokal dosya sistemi (wwwroot/uploads), yarın S3 veya Azure Blob.
/// Controller'lar hiçbir zaman File.WriteAllBytes çağırmaz; yalnızca bu arayüzü
/// kullanır. Buluta taşıma tek bir implementasyon eklemekten ibaret olmalıdır.
///
/// StoragePath, sağlayıcıdan bağımsız göreli anahtardır (ör. "public/images/ab/cd/xyz.jpg").
/// Sağlayıcı bunu kendi kök dizinine veya bucket'ına göre çözer — veritabanında
/// mutlak yol veya bucket adı SAKLANMAZ, aksi halde sağlayıcı değişimi veriyi bozar.
/// </summary>
public interface IStorageService
{
    /// <summary>Dosyayı kaydeder ve sağlayıcıdan bağımsız yolunu döndürür.</summary>
    Task<StoredFile> SaveAsync(
        Stream content,
        string originalFileName,
        string contentType,
        StorageVisibility visibility,
        CancellationToken ct = default);

    Task<Stream?> OpenReadAsync(string storagePath, CancellationToken ct = default);

    Task<bool> DeleteAsync(string storagePath, CancellationToken ct = default);

    Task<bool> ExistsAsync(string storagePath, CancellationToken ct = default);

    /// <summary>
    /// Tarayıcının doğrudan çekebileceği URL. Yalnızca Public görünürlükte anlamlıdır;
    /// Private dosyalar için null döner ve yetkili uç üzerinden servis edilmelidir.
    /// </summary>
    string? GetPublicUrl(string storagePath);
}

/// <summary>
/// Dosyanın kimlere açık olduğu.
///
/// Public : ürün görselleri — statik olarak servis edilir, CDN'e taşınabilir.
/// Private : spesifikasyon PDF'leri, sertifika taramaları, analiz raporları.
///           Statik servise KAPALI dizinde tutulur; yalnızca yetki kontrolü yapan
///           uç üzerinden indirilebilir. Doğrulanmamış bir sertifikanın URL'i
///           tahmin edilerek indirilebilmesi kabul edilemez.
/// </summary>
public enum StorageVisibility
{
    Private = 0,
    Public = 1,
}

public record StoredFile(
    string StoragePath,
    string StoredFileName,
    string OriginalFileName,
    string ContentType,
    long SizeBytes,
    string Sha256Hash,
    StorageVisibility Visibility);
