using System.Net;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using USGarlicLand.Application.Storage;

namespace USGarlicLand.Infrastructure.Storage;

public class SupabaseStorageOptions
{
    public const string SectionName = "Supabase";

    /// <summary>Proje adresi, ör. https://abcdefgh.supabase.co</summary>
    public string Url { get; set; } = "";

    /// <summary>
    /// service_role anahtarı. SUNUCUDA KALIR — tarayıcıya asla gönderilmez;
    /// bu anahtar tüm depoya tam yetkilidir. Ortam değişkeninden gelir
    /// (Supabase__ServiceKey), yapılandırma dosyasına yazılmaz.
    /// </summary>
    public string ServiceKey { get; set; } = "";

    /// <summary>Herkese açık dosyalar (ürün görselleri, logolar, galeri).</summary>
    public string PublicBucket { get; set; } = "public-assets";

    /// <summary>Yetki kontrolüyle servis edilenler (PDF belgeler, sertifikalar).</summary>
    public string PrivateBucket { get; set; } = "private-assets";

    public bool IsConfigured => !string.IsNullOrWhiteSpace(Url) && !string.IsNullOrWhiteSpace(ServiceKey);
}

/// <summary>
/// Supabase Storage deposu — Railway'in diski her dağıtımda sıfırlandığı için
/// yüklenen dosyalar sunucuda TUTULAMAZ (dağıtımdan sonra tüm görseller
/// kaybolurdu). Dosyalar veritabanıyla aynı yerde, Supabase'te durur.
///
/// ── VERİTABANI DEĞİŞMEDİ ─────────────────────────────────────────────────
/// StoragePath yine sağlayıcıdan bağımsız göreli anahtar: "public/2026/09/xyz.png".
/// İlk parça hangi bucket olduğunu söyler, kalanı bucket içindeki yoldur; yani
/// mevcut satırlar olduğu gibi çalışır, taşıma sırasında veri düzeltmesi gerekmez.
///
/// ── GÖRÜNÜRLÜK ───────────────────────────────────────────────────────────
/// İki ayrı bucket: public-assets herkese açık (CDN'den servis edilir),
/// private-assets kapalı. Kapalı bucket'taki dosya yalnızca service_role
/// anahtarıyla, yani API üzerinden yetki kontrolünden geçerek okunur —
/// LocalFileStorageService'teki kuralın aynısı.
/// </summary>
public class SupabaseStorageService : IStorageService
{
    private readonly HttpClient _http;
    private readonly SupabaseStorageOptions _options;
    private readonly ILogger<SupabaseStorageService> _logger;
    private readonly string _baseUrl;

    public SupabaseStorageService(
        HttpClient http,
        IOptions<SupabaseStorageOptions> options,
        ILogger<SupabaseStorageService> logger)
    {
        _options = options.Value;
        _logger = logger;
        _baseUrl = _options.Url.TrimEnd('/');

        _http = http;
        _http.DefaultRequestHeaders.Add("apikey", _options.ServiceKey);
        _http.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", _options.ServiceKey);
    }

    public async Task<StoredFile> SaveAsync(
        Stream content,
        string originalFileName,
        string contentType,
        StorageVisibility visibility,
        CancellationToken ct = default)
    {
        // Özet ve boyut için içerik bir kez belleğe alınır: HTTP gövdesi
        // yeniden okunamaz, özet de yükleme sonrası hesaplanamaz.
        using var buffer = new MemoryStream();
        await content.CopyToAsync(buffer, ct);
        var bytes = buffer.ToArray();
        var hash = Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();

        // Dosya adı İSTEMCİDEN gelmez (yerel sürücüdeki kuralla aynı): yeni GUID
        // + doğrulanmış uzantı. Orijinal ad yalnızca veritabanında saklanır.
        var extension = Path.GetExtension(originalFileName);
        var storedName = $"{Guid.NewGuid():N}{extension}";
        var folder = visibility == StorageVisibility.Public ? "public" : "private";
        var now = DateTime.UtcNow;
        var storagePath = $"{folder}/{now:yyyy}/{now:MM}/{storedName}";

        var (bucket, key) = Split(storagePath);

        using var request = new HttpRequestMessage(
            HttpMethod.Post, $"{_baseUrl}/storage/v1/object/{bucket}/{Escape(key)}")
        {
            Content = new ByteArrayContent(bytes),
        };
        request.Content.Headers.ContentType = MediaTypeHeaderValue.Parse(contentType);
        // Üzerine yazma KAPALI: GUID çakışması pratikte imkânsız, ama açık
        // bırakmak bir hata durumunda sessizce dosya kaybettirirdi.
        request.Headers.Add("x-upsert", "false");

        var response = await _http.SendAsync(request, ct);
        if (!response.IsSuccessStatusCode)
        {
            var body = await response.Content.ReadAsStringAsync(ct);
            throw new InvalidOperationException(
                $"Supabase Storage yükleme başarısız ({(int)response.StatusCode}): {Trim(body)}");
        }

        return new StoredFile(
            storagePath, storedName, originalFileName, contentType, bytes.LongLength, hash, visibility);
    }

    public async Task<Stream?> OpenReadAsync(string storagePath, CancellationToken ct = default)
    {
        var (bucket, key) = Split(storagePath);

        var response = await _http.GetAsync(
            $"{_baseUrl}/storage/v1/object/{bucket}/{Escape(key)}", HttpCompletionOption.ResponseHeadersRead, ct);

        if (response.StatusCode == HttpStatusCode.NotFound) return null;

        if (!response.IsSuccessStatusCode)
        {
            _logger.LogWarning("Supabase Storage okuma başarısız ({Status}): {Path}",
                (int)response.StatusCode, storagePath);
            return null;
        }

        return await response.Content.ReadAsStreamAsync(ct);
    }

    public async Task<bool> DeleteAsync(string storagePath, CancellationToken ct = default)
    {
        var (bucket, key) = Split(storagePath);

        var response = await _http.DeleteAsync($"{_baseUrl}/storage/v1/object/{bucket}/{Escape(key)}", ct);

        if (response.IsSuccessStatusCode) return true;
        if (response.StatusCode == HttpStatusCode.NotFound) return false;

        // Silinemeyen dosya çağıranı DURDURMAZ: kayıt zaten silindi, burada
        // yapılacak şey iz bırakmak (yerel sürücüdeki davranışla aynı).
        _logger.LogWarning("Supabase Storage silme başarısız ({Status}): {Path}",
            (int)response.StatusCode, storagePath);
        return false;
    }

    public async Task<bool> ExistsAsync(string storagePath, CancellationToken ct = default)
    {
        var (bucket, key) = Split(storagePath);

        using var request = new HttpRequestMessage(
            HttpMethod.Head, $"{_baseUrl}/storage/v1/object/{bucket}/{Escape(key)}");

        var response = await _http.SendAsync(request, ct);
        return response.IsSuccessStatusCode;
    }

    /// <summary>
    /// Herkese açık bucket'ta doğrudan CDN adresi; kapalı bucket'ta null —
    /// o dosyalar yetki kontrolü yapan uç üzerinden servis edilir.
    /// </summary>
    public string? GetPublicUrl(string storagePath)
    {
        if (!storagePath.StartsWith("public/", StringComparison.Ordinal)) return null;

        var key = storagePath["public/".Length..];
        return $"{_baseUrl}/storage/v1/object/public/{_options.PublicBucket}/{Escape(key)}";
    }

    /// <summary>"public/2026/09/x.png" → (bucket, "2026/09/x.png").</summary>
    private (string Bucket, string Key) Split(string storagePath)
    {
        var normalized = storagePath.Replace('\\', '/').TrimStart('/');

        return normalized.StartsWith("private/", StringComparison.Ordinal)
            ? (_options.PrivateBucket, normalized["private/".Length..])
            : (_options.PublicBucket, normalized.StartsWith("public/", StringComparison.Ordinal)
                ? normalized["public/".Length..]
                : normalized);
    }

    /// <summary>Yol parçaları ayrı ayrı kaçışlanır; "/" ayraç olarak kalır.</summary>
    private static string Escape(string key) =>
        string.Join('/', key.Split('/').Select(Uri.EscapeDataString));

    private static string Trim(string body) =>
        body.Length <= 300 ? body : body[..300];
}
