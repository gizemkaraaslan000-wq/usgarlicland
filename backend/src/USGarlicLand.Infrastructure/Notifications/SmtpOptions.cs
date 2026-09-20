namespace USGarlicLand.Infrastructure.Notifications;

/// <summary>
/// SMTP yapılandırması. `appsettings` → `Email:Smtp` ve `Email:MarketingSmtp`.
///
/// ── İKİ PROFİL, TEK SINIF — kasa E-Bulten §4.7 ───────────────────────────
/// "Pazarlama e-postası ile işlem e-postası FARKLI YOLLARDAN gitmeli."
/// Toplu gönderim adresin itibarını yakarsa şifre sıfırlama da ulaşmaz.
/// Pazarlama profili tanımlanmamışsa işlem profiline düşer ve dağıtıcı bunu
/// UYARI olarak günlüğe yazar — sessizce aynı yoldan göndermek, kasanın
/// uyardığı riski görünmez kılardı.
///
/// ── ŞİFRE YAPILANDIRMADA, KODDA DEĞİL ────────────────────────────────────
/// `appsettings.json` depoya girer; şifre oraya YAZILMAZ. Ortam değişkeni
/// (`Email__Smtp__Password`) ya da user-secrets kullanılır.
/// </summary>
public class SmtpOptions
{
    public string? Host { get; set; }
    public int Port { get; set; } = 587;

    /// <summary>Gönderen adresi — alıcının "Kimden" alanında göreceği.</summary>
    public string? FromAddress { get; set; }
    public string? FromName { get; set; }

    public string? UserName { get; set; }
    public string? Password { get; set; }

    /// <summary>
    /// STARTTLS mi (587), doğrudan TLS mi (465)? Varsayılan STARTTLS.
    /// Şifresiz bağlantı seçeneği YOK: kimlik bilgisi düz metin gitmemeli.
    /// </summary>
    public bool UseImplicitTls { get; set; }

    /// <summary>Host ve gönderen adresi yoksa bu profil kullanılamaz.</summary>
    public bool IsConfigured =>
        !string.IsNullOrWhiteSpace(Host) && !string.IsNullOrWhiteSpace(FromAddress);
}

/// <summary>Kök yapılandırma düğümü: `Email`.</summary>
public class EmailOptions
{
    public SmtpOptions Smtp { get; set; } = new();

    /// <summary>Pazarlama için ayrı profil; tanımsızsa <see cref="Smtp"/> kullanılır.</summary>
    public SmtpOptions? MarketingSmtp { get; set; }

    /// <summary>İşlem e-postasının geçerlilik süresi (saat). Bkz. OutboundEmail.ExpiresAt.</summary>
    public int TransactionalTtlHours { get; set; } = 24;

    /// <summary>Pazarlama e-postasının geçerlilik süresi (saat).</summary>
    public int MarketingTtlHours { get; set; } = 24 * 7;

    /// <summary>Bir satır kaç kez denenir; sonra Abandoned.</summary>
    public int MaxAttempts { get; set; } = 5;

    /// <summary>
    /// Dağıtıcının iki tur arasında beklediği saniye.
    ///
    /// Kuyruk boşken sık yoklamak boşa sorgu; doluyken bekletmek gönderimi
    /// geciktirir. Tur BAŞINA birden çok e-posta gönderildiği için 15 saniye
    /// pratikte "neredeyse anında" demek.
    /// </summary>
    public int PollSeconds { get; set; } = 15;

    /// <summary>Tek turda gönderilecek en fazla e-posta.</summary>
    public int BatchSize { get; set; } = 25;
}
