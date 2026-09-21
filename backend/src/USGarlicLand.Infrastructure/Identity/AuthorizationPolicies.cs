namespace USGarlicLand.Infrastructure.Identity;

/// <summary>
/// Yetkilendirme politikaları.
///
/// AdminPanel: panelin TÜM uçlarının asgari kapısı. Kimliği doğrulanmış ve
/// beş panel rolünden en az birine sahip olmayı gerektirir.
///
/// Neden yalnızca "Admin" rolü değil: Sefa Özel'in rolleri QualityLogistics ve
/// ExportOperator; katı Admin şartı onu panelden tamamen dışarıda bırakırdı.
/// "Admin yetkisi" burada "yönetim paneli erişimi" olarak yorumlanmıştır.
///
/// Aşağıdaki daha dar politikalar ileri fazlar için hazır: ürün/lojistik yazma
/// yetkisi kalite-lojistik ekibine, RFQ yazma yetkisi ihracat operasyonuna,
/// çeviri yazma yetkisi çevirmene aittir.
/// </summary>
public static class AuthorizationPolicies
{
    public const string AdminPanel = nameof(AdminPanel);
    public const string CatalogWrite = nameof(CatalogWrite);
    public const string RfqWrite = nameof(RfqWrite);

    /// <summary>
    /// Teklif taleplerini OKUMAK. Talepler alıcının adı, e-postası, telefonu
    /// ve vergi numarasını taşır — kasa Yöneticiler §4.2: içerik editörü
    /// müşteri verisine erişmez. Önceden sınıf AdminPanel'deydi; içerik editörü
    /// ve çevirmen tüm talepleri okuyabiliyordu. Operasyon rolleri okur.
    /// </summary>
    public const string RfqRead = nameof(RfqRead);
    public const string TranslationWrite = nameof(TranslationWrite);
    public const string SettingsWrite = nameof(SettingsWrite);

    /// <summary>
    /// İletişim gelen kutusu: okuma, okundu/yanıtlandı/spam işaretleme.
    /// Kasa (Yöneticiler §4.2) "Operasyon" rolüne verir; buradaki karşılığı
    /// ExportOperator. İçerik editörü ve çevirmen ziyaretçi verisi görmez.
    /// </summary>
    public const string InboxAccess = nameof(InboxAccess);

    /// <summary>
    /// Panel kullanıcısı ekleme, rol atama, pasife alma. Kasa §5: "yalnızca en
    /// üst yetki". Kendi şifresini değiştirmek bu politikaya GİRMEZ — o herkesin
    /// hakkı ve /api/auth/change-password'da.
    /// </summary>
    public const string UserManage = nameof(UserManage);
}

/// <summary>Rol adları — ReferenceDataSeeder ile birebir aynı olmalıdır.</summary>
public static class RoleNames
{
    public const string Admin = "Admin";
    public const string ExportOperator = "ExportOperator";
    public const string QualityLogistics = "QualityLogistics";
    public const string ContentEditor = "ContentEditor";
    public const string Translator = "Translator";

    public static readonly string[] All =
        [Admin, ExportOperator, QualityLogistics, ContentEditor, Translator];
}
