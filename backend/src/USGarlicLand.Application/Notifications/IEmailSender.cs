namespace USGarlicLand.Application.Notifications;

/// <summary>
/// E-posta gönderim kancası.
///
/// ── NEDEN ŞİMDİ, GERÇEK GÖNDERİCİ YOKKEN ─────────────────────────────────
/// Mesajlar (§4.3 yöneticiye bildirim, §4.4 otomatik yanıt) ve Yöneticiler
/// (§4.4 şifre sıfırlama) modülleri e-posta ister; projede SMTP altyapısı ve
/// kimlik bilgisi YOK. Modülleri e-postayı bekletmeden kurmak için arayüz
/// bugünden var: çağıran kod bu sözleşmeye yazılır, SMTP geldiğinde yalnızca
/// uygulama sınıfı değişir — controller'lara dokunulmaz.
///
/// ── SÖZLEŞME ─────────────────────────────────────────────────────────────
/// FIRLATMAZ. Gönderim başarısız olursa false döner ve sebebi günlüğe yazar.
/// Kasa §4.3: "bildirim gönderimi mesajın KAYDEDİLMESİNİ engellememeli".
/// Çağıran taraf dönüş değerini beklemek zorunda değildir; kayıt önce
/// SaveChanges ile diske iner, e-posta ondan sonra denenir.
/// </summary>
public interface IEmailSender
{
    /// <summary>
    /// Gerçek bir gönderici bağlı mı? Panel bunu "e-posta bildirimi kapalı"
    /// uyarısı için okur; uydurma bir "gönderildi" demesin.
    /// </summary>
    bool IsConfigured { get; }

    Task<bool> SendAsync(EmailMessage message, CancellationToken ct = default);
}

/// <param name="To">Alıcı adresi.</param>
/// <param name="Subject">Konu — düz metin.</param>
/// <param name="TextBody">Düz metin gövde. HTML gövde bilinçli olarak YOK: bu projede
/// gönderilen her şey (bildirim, sıfırlama bağlantısı) düz metinle yeterlidir ve
/// kullanıcı girdisini HTML'e gömme riski hiç doğmaz.</param>
/// <param name="ReplyTo">Yanıt adresi — yönetici bildiriminde ziyaretçinin e-postası,
/// böylece "Yanıtla" doğru kişiye gider (kasa §4.5: yanıt e-postayla).</param>
public record EmailMessage(
    string To,
    string Subject,
    string TextBody,
    string? ReplyTo = null);
