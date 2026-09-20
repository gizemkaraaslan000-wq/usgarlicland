using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Application.Notifications;

/// <summary>
/// E-posta gönderim kancası — KUYRUĞA ALIR, göndermez.
///
/// ── NEDEN "GÖNDER" DEĞİL "KUYRUĞA AL" ────────────────────────────────────
/// Kasa E-Bulten §4.4 ve §13 (ASP.NET notu) açık: gönderim istek iş
/// parçacığında yapılmaz, `IHostedService` kuyruğuyla yapılır. Bu arayüz
/// önceden `SendAsync` adındaydı ve `bool` dönüşü "gitti mi" anlamına
/// geliyordu; artık dönüş "KUYRUĞA ALINDI mı" demek. İsim değişmeseydi
/// çağıran taraf `true` görüp e-postanın ulaştığını sanardı — bu projede
/// tekrar tekrar düzelttiğimiz "panel yalan söylüyor" hatasının e-posta
/// hâli olurdu.
///
/// ── SÖZLEŞME ─────────────────────────────────────────────────────────────
/// FIRLATMAZ. Kuyruğa yazılamazsa `false` döner ve sebebi günlüğe yazar.
/// Kasa Mesajlar §4.3: "bildirim gönderimi mesajın KAYDEDİLMESİNİ
/// engellememeli" — çağıran taraf kendi kaydını önce diske indirir.
/// </summary>
public interface IEmailSender
{
    /// <summary>
    /// Gerçek bir gönderim yolu yapılandırılmış mı? Panel bunu "e-posta
    /// gönderimi kapalı" uyarısı için okur; uydurma bir "gönderildi" demesin.
    ///
    /// `false` iken kuyruğa yazma YİNE DE yapılır: satır panelde görünür ve
    /// SMTP tanımlandığında (süresi dolmamışsa) yola çıkar.
    /// </summary>
    bool IsConfigured { get; }

    /// <summary>Kuyruğa alır. Dönüş: satır yazılabildi mi.</summary>
    Task<bool> QueueAsync(EmailMessage message, CancellationToken ct = default);
}

/// <param name="To">Alıcı adresi. TEK alıcı — çoklu alıcı bilinçli olarak yok;
/// kasa E-Bulten §4.6, toplu gönderimde adresler birbirine sızdırılamaz.</param>
/// <param name="Subject">Konu — düz metin.</param>
/// <param name="TextBody">Düz metin gövde. HTML gövde bilinçli olarak YOK: bu projede
/// gönderilen her şey (bildirim, sıfırlama bağlantısı) düz metinle yeterlidir ve
/// kullanıcı girdisini HTML'e gömme riski hiç doğmaz.</param>
/// <param name="ReplyTo">Yanıt adresi — yönetici bildiriminde ziyaretçinin e-postası,
/// böylece "Yanıtla" doğru kişiye gider (kasa Mesajlar §4.5).</param>
/// <param name="Kind">İşlem mi pazarlama mı — kasa E-Bulten §4.7.</param>
public record EmailMessage(
    string To,
    string Subject,
    string TextBody,
    string? ReplyTo = null,
    EmailKind Kind = EmailKind.Transactional);
