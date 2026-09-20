namespace USGarlicLand.Application.SystemStatus;

/// <summary>
/// Ayarlar ekranının tek çağrılık okuması: uygulama, veritabanı ve yapılandırma.
///
/// ── BURAYA NE GİRMEZ ─────────────────────────────────────────────────────
/// SIR GİRMEZ. Bağlantı dizesinin kendisi, Jwt:SigningKey, Seed:AdminPassword
/// ve benzeri hiçbir değer bu DTO'ya konmaz — panel yetkili kullanıcıya açıktır
/// ama "yetkili görebilir" ile "ekranda durmalı" aynı şey değildir. Veritabanı
/// için yalnızca sunucu ve veritabanı ADI taşınır; kimlik bilgisi taşınmaz.
///
/// UYDURMA DEĞER GİRMEZ. Okunamayan bir şey null döner ve panel "—" basar;
/// varsayılan bir sayı yazmak, ekrandaki diğer bütün değerlerin güvenilirliğini
/// bozar (aynı gerekçe DashboardDtos'un başında da yazılı).
/// </summary>
/// <param name="Application">Sürüm, ortam ve çalışma süresi.</param>
/// <param name="Database">Bağlantı, migration durumu ve tablo sayıları.</param>
/// <param name="Configuration">Sistem ayarları tablosu + sunucu yapılandırması.</param>
/// <param name="Company">Firma künyesi — sitenin her yerinde tekrarlanan kaynak.</param>
/// <param name="GeneratedAt">Ölçümün alındığı an (UTC).</param>
public record SystemStatusDto(
    ApplicationInfoDto Application,
    DatabaseInfoDto Database,
    ConfigurationInfoDto Configuration,
    CompanyInfoDto? Company,
    DateTime GeneratedAt);

/// <param name="Name">Derleme adı.</param>
/// <param name="Version">InformationalVersion — yoksa derleme sürümü.</param>
/// <param name="Environment">Development / Staging / Production.</param>
/// <param name="FrameworkDescription">Çalışan .NET sürümü.</param>
/// <param name="StartedAtUtc">Süreç başlangıcı; panel buradan çalışma süresini yazar.</param>
/// <param name="ServerTimeUtc">Sunucunun o anki UTC saati.</param>
/// <param name="ServerTimeZoneId">Sunucunun yerel saat dilimi — SystemSettings'teki tercihten AYRIDIR.</param>
public record ApplicationInfoDto(
    string Name,
    string Version,
    string Environment,
    string FrameworkDescription,
    DateTime? StartedAtUtc,
    DateTime ServerTimeUtc,
    string ServerTimeZoneId);

/// <param name="Provider">EF Core sağlayıcısı.</param>
/// <param name="ServerName">Sunucu adı/adresi. Kimlik bilgisi İÇERMEZ.</param>
/// <param name="DatabaseName">Veritabanı adı.</param>
/// <param name="CanConnect">Ölçüm anında bağlanılabildi mi.</param>
/// <param name="AppliedMigrations">Uygulanmış migration'lar, uygulanma sırasında.</param>
/// <param name="PendingMigrations">Kodda olup veritabanına uygulanmamış olanlar. Dolu ise şema geride demektir.</param>
/// <param name="Tables">Ana tabloların satır sayıları.</param>
public record DatabaseInfoDto(
    string Provider,
    string? ServerName,
    string? DatabaseName,
    bool CanConnect,
    IReadOnlyList<string> AppliedMigrations,
    IReadOnlyList<string> PendingMigrations,
    IReadOnlyList<TableCountDto> Tables);

public record TableCountDto(string Name, int RowCount);

/// <summary>
/// İki ayrı kaynak tek kayıtta: veritabanındaki <c>SystemSettings</c> satırı ve
/// sunucunun ÇALIŞMA ZAMANI yapılandırması (CORS, ters vekil, depolama).
/// İkisi de "sistem ayarı" diye anılıyor ama biri panelden yönetilecek veridir,
/// diğeri dağıtım ortamının kararıdır; panel bu ayrımı ekranda gösterir.
/// </summary>
/// <param name="HasSystemSettingsRow">SystemSettings tablosunda satır var mı; yoksa aşağıdaki alanlar null'dır.</param>
/// <param name="CorsAllowedOrigins">İzin verilen kökenler. Boşsa tarayıcıdan gelen istek reddedilir.</param>
/// <param name="ForwardedHeadersEnabled">X-Forwarded-For işleniyor mu (güvenilen vekil tanımlı mı).</param>
/// <param name="TrustedProxyCount">Güvenilen vekil/ağ sayısı.</param>
public record ConfigurationInfoDto(
    bool HasSystemSettingsRow,
    string? TimeZoneId,
    string? CurrencyCode,
    string? DateFormat,
    string? DefaultLanguageCode,
    string? GoogleAnalyticsId,
    int? RfqRateLimitPerHour,
    IReadOnlyList<LanguageStateDto> Languages,
    IReadOnlyList<string> CorsAllowedOrigins,
    bool ForwardedHeadersEnabled,
    int TrustedProxyCount,
    string? StorageRootPath,
    string? StoragePublicUrlPrefix,
    /// <summary>E-posta gönderim durumu — kasa E-Bulten §12.</summary>
    EmailStatusDto Email);

/// <summary>
/// Giden e-posta kuyruğunun durumu.
///
/// Panelde GÖRÜNMESİ şart: SMTP yapılandırılmamışken e-postalar kuyruğa
/// yazılıp gönderilmiyor. Bu ekranda görünmeseydi yönetici teklif
/// bildirimlerinin gittiğini sanardı.
/// </summary>
/// <param name="MarketingSeparate">Pazarlama için ayrı SMTP profili var mı (§4.7).</param>
public record EmailStatusDto(
    bool IsConfigured,
    string? SmtpHost,
    string? FromAddress,
    bool MarketingSeparate,
    int PendingCount,
    int FailedCount,
    int AbandonedCount,
    int SentCount,
    DateTime? LastSentAt,
    string? LastError);

/// <param name="ValueCount">Bu dilde girilmiş çeviri satırı sayısı.</param>
/// <param name="ApprovedCount">Public sitede GERÇEKTEN yayınlanan satır sayısı.</param>
public record LanguageStateDto(
    string Code,
    string NativeName,
    bool IsDefault,
    bool IsActive,
    bool IsRtl,
    int ValueCount,
    int ApprovedCount);

/// <summary>
/// Firma künyesi — salt okunur. Panelden düzenleme ucu HENÜZ YOK; ekran bunu
/// açıkça söyler, düzenlenebilirmiş gibi görünen bir form çizmez.
/// </summary>
public record CompanyInfoDto(
    string LegalTitle,
    string DisplayName,
    string? TaxOffice,
    string? TaxNumber,
    string? TradeRegistryNo,
    string? MersisNo,
    string? ExporterRegistrationCode,
    string? AddressLine,
    string? District,
    string? City,
    string? PostalCode,
    string CountryCode,
    string? Email,
    string? Phone1,
    string? Phone2,
    string? WhatsAppNumber,
    string? InstagramHandle);
