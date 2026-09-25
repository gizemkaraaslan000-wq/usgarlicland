using System.Net;
using System.Text;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Options;
using USGarlicLand.Application.Storage;
using USGarlicLand.Infrastructure.Storage;
using USGarlicLand.Api.Infrastructure;
using USGarlicLand.Infrastructure.Data;
using USGarlicLand.Infrastructure.Data.Seeding;
using USGarlicLand.Application.Notifications;
using USGarlicLand.Infrastructure.Identity;
using USGarlicLand.Infrastructure.Notifications;
using USGarlicLand.Infrastructure.Localization;

var builder = WebApplication.CreateBuilder(args);

// ─────────────────────── Ters vekil (reverse proxy) başlıkları ───────────────────────
/*
 * Hız sınırı bölümleme anahtarı ve KVKK rıza kanıtı (QuoteRequest.IpAddress)
 * Connection.RemoteIpAddress'e dayanır. nginx/Vercel arkasında bu VEKİLİN
 * adresidir: tüm dünya tek hız sınırı kovasını paylaşır ve her rıza kaydına
 * aynı IP yazılır.
 *
 * ⚠ ÖLÇÜLDÜ (.NET 10.0.5): KnownProxies VE KnownIPNetworks'ün İKİSİ DE boşken
 * çerçeve güven denetimini HİÇ YAPMAZ. Yani boş listeyle eklenen ara katman
 * "etkisiz" değil, TAM AÇIKTIR — istemci kendi X-Forwarded-For'unu uydurup
 * hız sınırını atlar. Bu yüzden liste boşsa ara katman HİÇ EKLENMEZ.
 */

// Çerçevenin "her şeye güven" kısayolunu reddet: bu değişken true iken .NET
// ara katmanı kendisi ekler ve İKİ GÜVEN LİSTESİNİ DE temizler.
foreach (var anahtar in new[] { "FORWARDEDHEADERS_ENABLED", "ForwardedHeaders_Enabled" })
{
    if (string.Equals(builder.Configuration[anahtar], "true", StringComparison.OrdinalIgnoreCase))
    {
        throw new InvalidOperationException(
            "ASPNETCORE_FORWARDEDHEADERS_ENABLED=true tanımlı. Bu kısayol X-Forwarded-* işlemeyi "
            + "açar ama KnownProxies/KnownIPNetworks listelerini TEMİZLER; boş listede güven "
            + "denetimi hiç yapılmaz ve her istemci kendi IP'sini uydurabilir. Değişkeni kaldırın; "
            + "güvenilir vekiller ForwardedHeaders:TrustedProxies ile verilir.");
    }
}

/*
 * Güvenilir vekil listesi. Tek adres ("10.0.0.5", "::1") veya CIDR bloğu
 * ("10.0.0.0/8") kabul eder.
 *
 * DİZİDİR — Cors:AllowedOrigins ile aynı tuzak: ortam değişkeniyle verilirken
 * indeks yazılmalıdır (ForwardedHeaders__TrustedProxies__0).
 */
var trustedProxyEntries = builder.Configuration
    .GetSection("ForwardedHeaders:TrustedProxies").Get<string[]>() ?? [];

// Sağdan kaç X-Forwarded-For girdisi tüketilecek. Tek nginx için 1 doğrudur:
// gerçek istemci en sağa eklenir, istemcinin uydurduğu sol taraf yok sayılır.
var forwardLimit = builder.Configuration.GetValue<int?>("ForwardedHeaders:ForwardLimit") ?? 1;

var knownProxies = new List<IPAddress>();
var knownNetworks = new List<System.Net.IPNetwork>();

foreach (var raw in trustedProxyEntries)
{
    var entry = raw?.Trim();
    if (string.IsNullOrEmpty(entry)) continue;

    if (entry.Contains('/'))
    {
        if (!System.Net.IPNetwork.TryParse(entry, out var network))
        {
            throw new InvalidOperationException(
                $"ForwardedHeaders:TrustedProxies içindeki '{entry}' geçerli bir CIDR bloğu değil. "
                + "Beklenen biçim: 10.0.0.0/8");
        }
        knownNetworks.Add(network);
    }
    else
    {
        if (!IPAddress.TryParse(entry, out var address))
        {
            throw new InvalidOperationException(
                $"ForwardedHeaders:TrustedProxies içindeki '{entry}' geçerli bir IP adresi değil. "
                + "Tek adres için 10.0.0.5, blok için 10.0.0.0/8 yazın.");
        }
        knownProxies.Add(address);
    }
}

var trustProxyHeaders = knownProxies.Count > 0 || knownNetworks.Count > 0;

if (trustProxyHeaders)
{
    builder.Services.Configure<ForwardedHeadersOptions>(options =>
    {
        // XForwardedHost BİLİNÇLİ olarak açılmıyor: açılacaksa AllowedHosts da
        // doldurulmalıdır, yoksa host sahteciliğine kapı açılır.
        options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
        options.ForwardedForHeaderName = ForwardedHeadersDefaults.XForwardedForHeaderName;
        options.ForwardLimit = forwardLimit;

        // true YAPMAYIN: nginx X-Forwarded-For'u zincirlerken X-Forwarded-Proto'yu
        // tek değer yazar; asimetride ara katman HİÇBİR ŞEY uygulamaz (ölçüldü).
        options.RequireHeaderSymmetry = false;

        // Varsayılan güven (KnownProxies=[::1], KnownIPNetworks=[127.0.0.0/8])
        // temizlenir; güvenilecek adresler tek kaynaktan gelir.
        // ⚠ ::1 ile 127.0.0.0/8 AYRI şeylerdir: nginx aynı makinedeyse İKİSİ de yazılmalı.
        options.KnownProxies.Clear();
        options.KnownIPNetworks.Clear();

        foreach (var proxy in knownProxies) options.KnownProxies.Add(proxy);
        foreach (var network in knownNetworks) options.KnownIPNetworks.Add(network);
    });
}

builder.Services.AddOpenApi();
builder.Services.AddProblemDetails();

builder.Services.AddControllers()
    .AddJsonOptions(o =>
        // Enum'lar veritabanında nvarchar olarak saklanıyor ve query string'de
        // isimle bağlanıyor. Gövdede sayı beklemek asimetri yaratır ve panel
        // istemcisini enum sıralamasına bağımlı kılar — isimle serileştirilir.
        o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

// ─────────────────────────────── EF Core ───────────────────────────────

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(
        builder.Configuration.GetConnectionString("DefaultConnection"),
        sql => sql
            .MigrationsAssembly(typeof(AppDbContext).Assembly.FullName)
            // Detay uçları birden çok koleksiyon projekte ediyor; tek sorguda
            // kartezyen patlama olur (EF Query[20504] uyarısı).
            .UseQuerySplittingBehavior(QuerySplittingBehavior.SplitQuery)));

// ─────────────────────────────── Kimlik doğrulama ───────────────────────────────

builder.Services.Configure<JwtSettings>(builder.Configuration.GetSection(JwtSettings.SectionName));

var jwt = builder.Configuration.GetSection(JwtSettings.SectionName).Get<JwtSettings>() ?? new JwtSettings();

// İmzalama anahtarı olmadan veya zayıf anahtarla açılış YAPILMAZ.
// Sessizce varsayılan bir anahtara düşmek, üretimde herkesin jeton üretebilmesi demektir.
if (string.IsNullOrWhiteSpace(jwt.SigningKey) || Encoding.UTF8.GetByteCount(jwt.SigningKey) < 32)
{
    throw new InvalidOperationException(
        "Jwt:SigningKey tanımlı değil veya 32 bayttan kısa. "
        + "Geliştirmede appsettings.Development.json, üretimde Jwt__SigningKey ortam değişkeni kullanın.");
}

builder.Services.AddScoped<ITokenService, TokenService>();
builder.Services.AddScoped<AuthService>();

/*
 * ── E-POSTA: KUYRUK + ARKA PLAN DAĞITICI ─────────────────────────────────
 * Kasa E-Bulten §4.4 ve §13: gönderim istek iş parçacığında YAPILMAZ.
 * Çağıran kod kuyruğa yazar (QueuedEmailSender), dağıtıcı SMTP ile gönderir.
 *
 * Kuyruğa yazan SCOPED: AppDbContext'e bağlı, istek ömrüyle çalışır.
 * Dağıtıcı kendi kapsamını açar (IServiceScopeFactory) çünkü barındırılan
 * iş singleton'dır ve scoped bir DbContext'i doğrudan tutamaz.
 *
 * SMTP yapılandırılmamışsa dağıtıcı hiç başlamaz; e-postalar kuyrukta
 * görünür kalır ve panel "gönderilemedi" diyebilir — uydurma bir
 * "gönderildi" hiçbir yerde oluşmaz.
 */
builder.Services.Configure<EmailOptions>(builder.Configuration.GetSection("Email"));
builder.Services.AddScoped<IEmailSender, QueuedEmailSender>();
builder.Services.AddSingleton<SmtpEmailTransport>();
builder.Services.AddHostedService<EmailDispatcher>();

// Kişisel veri saklama süresi (kasa Teklif-Formu §4.6): 2 yıl sonra anonimleştirme.
builder.Services.AddScoped<USGarlicLand.Infrastructure.Privacy.PersonalDataRetention>();
builder.Services.AddHostedService<USGarlicLand.Infrastructure.Privacy.PersonalDataRetentionService>();

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwt.Issuer,
            ValidAudience = jwt.Audience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.SigningKey)),
            // Varsayılan 5 dakikalık tolerans, 15 dakikalık jetonun ömrünü %33 uzatır.
            ClockSkew = TimeSpan.Zero,
        };
    });

builder.Services.AddAuthorizationBuilder()
    // EMNİYET KEMERİ: [Authorize] yazmayı unutan her uç yine de kimlik ister.
    // Anonim erişim bilinçli bir karardır ve [AllowAnonymous] ile açıkça belirtilir.
    .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build())
    // Panelin asgari kapısı: kimlik doğrulanmış VE beş panel rolünden birine sahip.
    .AddPolicy(AuthorizationPolicies.AdminPanel, p => p.RequireAuthenticatedUser().RequireRole(RoleNames.All))
    .AddPolicy(AuthorizationPolicies.CatalogWrite, p => p.RequireRole(
        RoleNames.Admin, RoleNames.QualityLogistics, RoleNames.ContentEditor))
    .AddPolicy(AuthorizationPolicies.RfqWrite, p => p.RequireRole(
        RoleNames.Admin, RoleNames.ExportOperator))
    .AddPolicy(AuthorizationPolicies.TranslationWrite, p => p.RequireRole(
        RoleNames.Admin, RoleNames.Translator, RoleNames.ContentEditor))
    .AddPolicy(AuthorizationPolicies.RfqRead, p => p.RequireRole(
        RoleNames.Admin, RoleNames.ExportOperator, RoleNames.QualityLogistics))
    .AddPolicy(AuthorizationPolicies.SettingsWrite, p => p.RequireRole(RoleNames.Admin))
    .AddPolicy(AuthorizationPolicies.InboxAccess, p => p.RequireRole(
        RoleNames.Admin, RoleNames.ExportOperator))
    .AddPolicy(AuthorizationPolicies.UserManage, p => p.RequireRole(RoleNames.Admin));

// ─────────────────────────────── Hız sınırı ───────────────────────────────

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    // Giriş ve yenileme: IP başına dakikada 10 deneme.
    options.AddPolicy("login", context => RateLimitPartition.GetFixedWindowLimiter(
        partitionKey: context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        factory: _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1) }));

    /*
     * Public RFQ formu: IP başına saatlik gönderim sınırı.
     *
     * Değer YAPILANDIRMADAN okunur. Sabit kodlanmıştı; geliştirme sırasında
     * formu birkaç kez denemek limiti bitiriyor ve bir saat boyunca test
     * yapılamıyordu. Üretim varsayılanı 5 olarak kalır, geliştirmede
     * appsettings.Development.json bunu yükseltir.
     *
     * NOT: SystemSettings.RfqRateLimitPerHour veritabanında da duruyor ama
     * BURADA KULLANILMIYOR — hız sınırı DI kurulurken, veritabanına
     * erişilmeden önce yapılandırılıyor. İkisini birleştirmek için limiter'ın
     * her istekte ayarı okuması gerekir; şimdilik yapılandırma tek kaynak.
     */
    var rfqLimit = builder.Configuration.GetValue("RateLimit:PublicFormPerHour", 5);

    options.AddPolicy("public-form", context => RateLimitPartition.GetFixedWindowLimiter(
        partitionKey: context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        factory: _ => new FixedWindowRateLimiterOptions { PermitLimit = rfqLimit, Window = TimeSpan.FromHours(1) }));

    /*
     * İletişim formu: AYRI kova. Teklif formuyla aynı sayaçta olsaydı bir
     * ziyaretçinin gönderdiği mesajlar RFQ hakkını tüketirdi (ya da tersi).
     * Aynı yapılandırma anahtarı — iki form da "public form"dur; üretimde
     * ikisi birden saatte 5'te kalır, geliştirmede birlikte yükselir.
     *
     * PENCERE SAATLİK, kasanın önerdiği gibi dakikalık değil (Mesajlar §4.1:
     * "aynı kaynaktan dakikada N mesaj"). Gerekçe: üretimdeki 5/saat,
     * dakikalık herhangi bir makul sınırdan daha dardır ve projede zaten
     * kanıtlanmış tek bir yapılandırma anahtarı var; ikinci bir zaman birimi
     * eklemek iki ayrı ayarı senkron tutma yükü getirirdi.
     */
    options.AddPolicy("contact-form", context => RateLimitPartition.GetFixedWindowLimiter(
        partitionKey: context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        factory: _ => new FixedWindowRateLimiterOptions { PermitLimit = rfqLimit, Window = TimeSpan.FromHours(1) }));

    /*
     * Video izlenme sayacı — kasa Videolar §4.4, §14 "sayaç hız sınırlı".
     *
     * Sınır FORMLARDAN ÇOK DAHA GENİŞ: bu bir gönderi değil, bir olay
     * bildirimi. Aynı ziyaretçi bir oturumda birkaç video oynatabilir ve
     * her oynatma meşru. Form kovasıyla paylaşsaydı, üç video izleyen bir
     * alıcı teklif formunu dolduramaz hâle gelirdi.
     *
     * Amaç sayacı tamamen korumak değil — IP başına dakikada 20, kaba bir
     * betiğin sayacı şişirmesini engeller, gerçek ziyaretçiyi engellemez.
     */
    options.AddPolicy("video-view", context => RateLimitPartition.GetFixedWindowLimiter(
        partitionKey: context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        factory: _ => new FixedWindowRateLimiterOptions { PermitLimit = 20, Window = TimeSpan.FromMinutes(1) }));
});

// ─────────────────────────────── Diğer servisler ───────────────────────────────

builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentUserProvider, HttpCurrentUserProvider>();
builder.Services.AddScoped<DbSeeder>();

// Çeviri paketini panel ve public uç PAYLAŞIR; iki kopya ayrışırsa onaylanmamış
// çeviri public pakete sızabilir (bkz. TranslationBundleBuilder).
builder.Services.AddScoped<TranslationBundleBuilder>();
builder.Services.AddScoped<EntityTranslationService>();

/*
 * Menü önbelleği — kasa Header-Menu §10, Footer-Menu §10.
 *
 * Singleton: sürüm sayacı süreç ömrü boyunca yaşamalı. Scoped olsaydı her
 * istek kendi sayacıyla başlar ve geçersiz kılma hiçbir şeyi etkilemezdi.
 */
builder.Services.AddMemoryCache();
builder.Services.AddSingleton<USGarlicLand.Api.Infrastructure.MenuCache>();
builder.Services.AddSingleton<USGarlicLand.Api.Infrastructure.CategoryCache>();
builder.Services.AddSingleton<USGarlicLand.Api.Infrastructure.CertificateCache>();
builder.Services.AddSingleton<USGarlicLand.Api.Infrastructure.SocialCache>();
builder.Services.AddSingleton<USGarlicLand.Api.Infrastructure.PageHeaderCache>();
builder.Services.AddSingleton<USGarlicLand.Api.Infrastructure.LanguageCatalog>();
builder.Services.AddSingleton<USGarlicLand.Api.Infrastructure.CompanyCache>();
builder.Services.AddSingleton<USGarlicLand.Api.Infrastructure.BrandCache>();

// ─────────────────────────────── Dosya deposu ───────────────────────────────

builder.Services.Configure<LocalStorageOptions>(
    builder.Configuration.GetSection(LocalStorageOptions.SectionName));

// Yapılandırılmamışsa kök, uygulamanın wwwroot/uploads dizinidir.
builder.Services.PostConfigure<LocalStorageOptions>(o =>
{
    if (!Path.IsPathRooted(o.RootPath))
        o.RootPath = Path.Combine(builder.Environment.ContentRootPath, o.RootPath);
});

/*
 * DEPO SEÇİMİ — Supabase varsa o, yoksa yerel disk.
 *
 * Railway'in diski her dağıtımda sıfırlanır: orada yerel depo kullanılırsa
 * yüklenen her görsel ilk güncellemede kaybolur. Bu yüzden yayında
 * Supabase__Url ve Supabase__ServiceKey ortam değişkenleri verilir ve dosyalar
 * veritabanıyla aynı yerde durur. Geliştirici makinesinde bu değişkenler yoktur,
 * uygulama sessizce yerel diske düşer — kurulum gerektirmez.
 *
 * Veritabanındaki StoragePath değerleri iki sürücüde de aynı biçimdedir.
 */
builder.Services.Configure<SupabaseStorageOptions>(
    builder.Configuration.GetSection(SupabaseStorageOptions.SectionName));

var supabaseStorage = builder.Configuration
    .GetSection(SupabaseStorageOptions.SectionName).Get<SupabaseStorageOptions>();

if (supabaseStorage?.IsConfigured == true)
{
    builder.Services.AddHttpClient<IStorageService, SupabaseStorageService>();
}
else
{
    builder.Services.AddSingleton<IStorageService, LocalFileStorageService>();
}
builder.Services.AddScoped<IMediaUsageTracker, MediaUsageTracker>();
builder.Services.AddSingleton<IImageVariantService, SkiaImageVariantService>();
builder.Services.AddScoped<MediaAssetFiles>();

// Yükleme boyutu: en büyük izinli dosya (15 MB görsel) + çokparçalı form payı.
builder.Services.Configure<FormOptions>(o =>
{
    o.MultipartBodyLengthLimit = 16 * 1024 * 1024;
    o.ValueLengthLimit = 16 * 1024 * 1024;
});

var corsOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];

/*
 * Boş köken listesi SESSİZ bir tam blokajdır: politika sıfır kökenle kurulur,
 * uygulama sorunsuz açılır ve TÜM tarayıcı çağrıları reddedilir — hata yalnızca
 * ziyaretçinin konsolunda görünür, sunucu günlüğünde hiçbir iz kalmaz.
 *
 * Fırlatmak yerine UYARI veriliyor: backend ile ön yüzün aynı kökenden servis
 * edildiği geçerli dağıtımlarda CORS'a gerçekten ihtiyaç yoktur.
 *
 * NOT: Cors:AllowedOrigins bir DİZİDİR; ortam değişkeniyle verilirken indeks
 * yazılmalıdır (Cors__AllowedOrigins__0). Tek bir Cors__AllowedOrigins
 * değişkeni diziye bağlanmaz ve liste sessizce boş kalır.
 */
if (corsOrigins.Length == 0)
{
    Console.WriteLine(
        "UYARI: Cors:AllowedOrigins boş. Tarayıcıdan gelen tüm çapraz köken "
        + "istekleri reddedilecek. Ortam değişkeni indeksli yazılmalıdır: "
        + "Cors__AllowedOrigins__0=https://alan-adiniz");
}

builder.Services.AddCors(options =>
    options.AddDefaultPolicy(policy => policy
        .WithOrigins(corsOrigins)
        .AllowAnyHeader()
        .AllowAnyMethod()));

var app = builder.Build();

// "dotnet run -- --seed" → yalnızca seed çalıştırır ve çıkar.
// Migration UYGULAMAZ; şema değişikliği her zaman açık komutla yapılır.
if (args.Contains("--seed"))
{
    using var scope = app.Services.CreateScope();
    var seeder = scope.ServiceProvider.GetRequiredService<DbSeeder>();
    await seeder.SeedAsync(app.Configuration["Seed:AdminPassword"]);
    return;
}

// ─────────────── Ters vekil: boru hattının İLK adımı ───────────────
// Buradan sonra çalışan HER ŞEY (hız sınırı, HTTPS yönlendirme, kimlik
// doğrulama, denetleyiciler) düzeltilmiş IP ve şemayı görür.
if (trustProxyHeaders)
{
    app.UseForwardedHeaders();

    // Etkin güveni açılışta yaz: konteynerde vekil loopback'ten DEĞİL köprü
    // ağından bağlanır; liste tutmazsa başlıklar SESSİZCE yok sayılır.
    app.Logger.LogInformation(
        "Ters vekil güveni AÇIK. Adresler: [{Proxies}] Ağlar: [{Networks}] ForwardLimit={Limit}",
        string.Join(", ", knownProxies), string.Join(", ", knownNetworks), forwardLimit);
}
else
{
    app.Logger.LogWarning(
        "ForwardedHeaders:TrustedProxies BOŞ — X-Forwarded-For işlenmiyor. Hız sınırı ve KVKK "
        + "IP damgası TCP bağlantısının kaynak adresini kullanacak. Ters vekil arkasındaysanız "
        + "ForwardedHeaders__TrustedProxies__0 tanımlayın (dizidir, indeksli yazılır).");
}

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseExceptionHandler();
app.UseStatusCodePages();

/*
 * SIRA ÖNEMLİ: UseCors, UseHttpsRedirection'dan ÖNCE.
 *
 * HTTPS portu belirlenebildiğinde (https launch profili ya da
 * ASPNETCORE_HTTPS_PORT tanımlıyken) yönlendirme ara katmanı HER isteği
 * 307 ile karşılıyordu — CORS ön kontrol (preflight) OPTIONS isteği dahil.
 * Tarayıcılar preflight'ta yönlendirme İZLEMEZ; dolayısıyla public teklif
 * formunun tarayıcıdan backend'e attığı POST tamamen kırılıyordu.
 *
 * Ölçüldü (ASPNETCORE_HTTPS_PORT=7138 ile):
 *   ÖNCE:  OPTIONS /api/quoterequests -> 307, Access-Control-* başlığı YOK
 *   SONRA: OPTIONS /api/quoterequests -> 204 + Access-Control-Allow-Origin
 *
 * CORS ara katmanı preflight'ı kendisi kısa devre yapıp 204 döndürdüğü için
 * istek yönlendirmeye hiç ulaşmaz. Gerçek istekler yönlendirilmeye devam eder.
 */
app.UseCors();
app.UseHttpsRedirection();

// ─────────────────────────────── Statik dosyalar ───────────────────────────────
//
// DİKKAT: çıplak app.UseStaticFiles() ÇAĞRILMIYOR. Çağrılsaydı wwwroot altındaki
// HER ŞEY — uploads/private dahil — anonim olarak servis edilirdi. Yalnızca
// uploads/public açılıyor; spesifikasyon PDF'leri, sertifika taramaları ve analiz
// raporları statik servise kapalı kalıyor ve /api/media/{id}/content üzerinden,
// yetki kontrolüyle indiriliyor.
{
    // Statik kök, deponun KENDİ yapılandırmasından türetilir. Sabit kodlanırsa
    // Storage:RootPath değiştiğinde ikisi ayrışır ve "private" alt dizini statik
    // servis ağacının içine düşerek sertifika/analiz PDF'lerini anonim erişime açabilir.
    var storageOptions = app.Services.GetRequiredService<IOptions<LocalStorageOptions>>().Value;
    var storageRoot = Path.GetFullPath(storageOptions.RootPath);

    var publicUploads = Path.Combine(storageRoot, "public");
    var privateUploads = Path.Combine(storageRoot, "private");

    Directory.CreateDirectory(publicUploads);
    Directory.CreateDirectory(privateUploads);

    // Açılışta doğrula: private dizini public ağacının altına DÜŞEMEZ.
    if (privateUploads.StartsWith(publicUploads + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
    {
        throw new InvalidOperationException(
            "Storage yapılandırması hatalı: private dizini public ağacının altında. "
            + "Bu yapılandırmayla sertifika ve analiz belgeleri anonim indirilebilir olurdu.");
    }

    app.UseStaticFiles(new StaticFileOptions
    {
        FileProvider = new PhysicalFileProvider(publicUploads),
        RequestPath = storageOptions.PublicUrlPrefix,
        ServeUnknownFileTypes = false,
    });
}

app.UseRateLimiter();
app.UseAuthentication();

/*
 * Bakım kapısı — kasa Bakim-Modu §8.
 *
 * SIRA: kimlik doğrulamadan SONRA, yetkilendirmeden ÖNCE.
 *
 * Önce kimlikten önce duruyordu; ölçünce §4.4 ("yönetici bakım sırasında
 * siteyi görebilmeli") yarım çalıştığı görüldü: vekil yöneticiyi public
 * sayfalara alıyordu ama sayfanın veri çağrıları buradan 503 alıyordu, yani
 * yönetici sitenin yarısını (90 KB yerine 46 KB) görüyordu. Kapı artık
 * kimliği okuyabildiği için oturumlu isteği geçiriyor.
 *
 * Yetkilendirmeden ÖNCE olması gerekir: aksi halde public uçların anonim
 * çağrıları önce FallbackPolicy'ye takılırdı.
 */
app.UseMiddleware<MaintenanceGateMiddleware>();

/*
 * GEÇİCİ ŞİFRE KAPISI — kasa Yöneticiler §4.4/§5.
 *
 * Yönetici geçici şifre ürettiğinde kullanıcı işaretleniyordu
 * (MustChangePassword) ama hiçbir şey bunu ZORLAMIYORDU: geçici şifre —
 * yöneticinin gördüğü ve elden ilettiği şifre — süresiz kullanılabiliyordu.
 * Artık işaretli oturum yalnızca şifre değiştirme, kimlik ve çıkış uçlarını
 * çağırabilir. Şifre değişince tüm oturumlar düşer; yeni girişte işaret yoktur.
 */
app.Use(async (context, next) =>
{
    if (context.User.HasClaim(TokenService.MustChangePasswordClaim, "true")
        && context.Request.Path.StartsWithSegments("/api")
        && !context.Request.Path.StartsWithSegments("/api/auth"))
    {
        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        await context.Response.WriteAsJsonAsync(new
        {
            title = "Önce şifrenizi değiştirin.",
            status = 403,
            detail = "Geçici şifreyle giriş yaptınız; panel, şifre değiştirilene kadar kapalı.",
        });
        return;
    }

    await next();
});

app.UseAuthorization();

app.MapControllers();
app.MapGet("/health", () => Results.Ok(new { status = "ok" })).AllowAnonymous();

app.Run();
