using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Application.Dashboard;

/// <summary>
/// Panel ana ekranının tek çağrılık özeti.
///
/// KAPSAM KURALI: buraya YALNIZCA arkasında gerçek bir veri kaynağı olan sayı girer.
/// Panel taslağında yer alan ama bu sistemde karşılığı OLMAYAN metrikler bilinçli
/// olarak dışarıda bırakılmıştır; gerekçeleri:
///
///  • Site trafiği / görüntülenme: analitik tablosu yok. Uydurulmuş bir sayı,
///    ekranda gerçek sayılarla yan yana durduğu için hepsinin güvenilirliğini bozar.
///
///  • Ürün kayıt doluluk yüzdesi (Product.CompletionPercent): kolon şemada VAR ve
///    ProductsController'da sıralama anahtarı olarak kullanılıyor, AMA hiçbir yazma
///    yolunda HESAPLANMIYOR — bugün tüm satırlarda 0. Ortalamasını "%0 doluluk"
///    diye basmak, dolu kayıtları eksik göstermek olurdu.
///
///  • Trend / önceki döneme göre değişim: anlık görüntü (snapshot) tablosu yok,
///    geçmiş yalnızca QuoteRequestStatusHistory'de ve o da durum geçişlerini tutuyor.
///    "Geçen aya göre +%12" üretmek için tarihsel sayaç gerekir.
///
/// Dil kapsama metriği burada TEKRARLANMAZ: /api/translations/coverage zaten
/// dil × durum kırılımını veriyor. Panel iki ucu paralel çağırır.
/// </summary>
/// <param name="Rfq">Teklif talebi sayıları ve bekleyen işin yaşı.</param>
/// <param name="Pipeline">Açık taleplerin parasal büyüklüğü.</param>
/// <param name="PendingVolume">Açık taleplerdeki hacim — yalnızca ton cinsinden olanlar.</param>
/// <param name="Products">Ürün kataloğunun durum dağılımı.</param>
/// <param name="GeneratedAt">Sunucu okuma anı (UTC) — panelin "son güncelleme" damgası.</param>
public record DashboardMetricsDto(
    DashboardRfqMetricsDto Rfq,
    DashboardPipelineMetricsDto Pipeline,
    DashboardPendingVolumeDto PendingVolume,
    DashboardProductMetricsDto Products,
    DateTime GeneratedAt);

/// <summary>
/// Teklif talebi sayaçları.
///
/// "Bekleyen" (New + UnderReview) ile "açık" (New/UnderReview/OnHold/SampleSent/Quoted)
/// AYNI ŞEY DEĞİLDİR ve bilinçli olarak iki ayrı sayı taşınır:
/// bekleyen = operatörün BUGÜN dokunması gereken iş; açık = henüz kapanmamış her talep.
/// Numunesi gönderilmiş bir talep açıktır ama operatörden bir şey beklemez.
/// </summary>
/// <param name="TotalCount">Silinmemiş tüm talepler (her durum dahil).</param>
/// <param name="NewCount">Hiç dokunulmamış talepler (Status = New).</param>
/// <param name="PendingCount">Sizde bekleyenler: New + UnderReview.</param>
/// <param name="OldestPendingCreatedAt">
/// En eski bekleyen talebin geliş anı (UTC). Bekleyen talep yoksa null —
/// istemci bu durumda sayı yerine "—" gösterir, 0 gün YAZMAZ.
/// </param>
/// <param name="OldestPendingAgeInDays">
/// Aynı talebin gün cinsinden yaşı. Sunucuda hesaplanır çünkü istemcinin saati
/// operatörün makine saatidir; "kaç gündür bekliyor" ölçüsü sunucu saatine bağlı olmalı.
/// </param>
/// <param name="StatusBreakdown">
/// Durum başına adet. Tek sorgudan bedavaya geldiği için taşınıyor: panelin durum
/// filtresi çipleri sayılarını buradan basar, sekiz ayrı liste çağrısı atmaz.
///
/// Sözlük DEĞİL, SIRALI LİSTE: sekiz durumun tamamı — adedi sıfır olanlar dahil —
/// yaşam döngüsü sırasında (New → Irrelevant) döner. Sözlük olsaydı hem sıra
/// garanti edilemezdi hem de istemcinin "anahtar yoksa 0" varsayımı yapması gerekirdi.
/// </param>
/// <param name="WonCount">Kazanılan talepler.</param>
/// <param name="LostCount">
/// Kaybedilen talepler. Kapanma oranı BİLİNÇLİ olarak burada hesaplanmaz:
/// paydanın ne olacağı (Won+Lost mi, Won+Lost+Irrelevant mi) bir sunum kararıdır
/// ve Irrelevant/spam kayıtları paydaya katmak oranı yapay olarak düşürür.
/// </param>
/// <param name="IrrelevantCount">İlgisiz/spam olarak kapatılanlar.</param>
public record DashboardRfqMetricsDto(
    int TotalCount,
    int NewCount,
    int PendingCount,
    DateTime? OldestPendingCreatedAt,
    int? OldestPendingAgeInDays,
    IReadOnlyList<DashboardStatusCountDto> StatusBreakdown,
    int WonCount,
    int LostCount,
    int IrrelevantCount);

/// <summary>Tek bir durumun adedi. Durum adı JSON'a metin olarak gider (JsonStringEnumConverter).</summary>
public record DashboardStatusCountDto(QuoteRequestStatus Status, int Count);

/// <summary>
/// Açık taleplerin parasal büyüklüğü.
/// </summary>
/// <param name="OpenCount">Kapanmamış talep adedi (New/UnderReview/OnHold/SampleSent/Quoted).</param>
/// <param name="EstimatedValueEur">
/// Açık taleplerin EstimatedValueEur toplamı. Değer girilmemiş talepler toplama
/// 0 olarak DEĞİL, hiç katılmadan geçer (SQL SUM null'ları atlar).
/// </param>
/// <param name="ValuedOpenCount">
/// Toplamı gerçekten besleyen talep adedi (EstimatedValueEur dolu olanlar).
/// Bu sayı OLMADAN toplam yanıltıcıdır: 40 açık talebin 2'sine değer girilmişse
/// ekrandaki rakam "40 talebin değeri" gibi okunur. İstemci 0 gördüğünde
/// tutar yerine "—" göstermelidir.
/// </param>
public record DashboardPipelineMetricsDto(
    int OpenCount,
    decimal EstimatedValueEur,
    int ValuedOpenCount);

/// <summary>
/// Açık taleplerdeki bekleyen hacim.
///
/// ⚠ BİRİM ÇEVRİMİ YAPILMAZ — kasıtlı bir eksiklik değil, veri yokluğudur.
/// VolumeUnit dört değer alır: Kg, MetricTon, Fcl20Reefer, Fcl40Reefer.
/// Kg → ton çevrimi sabittir ama FCL → ton çevrimi konteyner başına palet,
/// palet başına koli ve koli net ağırlığını gerektirir; bunlar ProductLogistics'in
/// dokuz zorunlu alanında tutuluyor ve o profil şu an TAMAMEN BOŞ.
/// Kg'ı çevirip FCL'i atlamak da tek bir "toplam ton" üretemez, çünkü sonuç
/// talebin bir kısmını sessizce yutar.
///
/// Bu yüzden yalnızca ZATEN ton cinsinden girilmiş satırlar toplanır; geri kalan
/// açık talepler sayı olarak ayrıca taşınır ki panel "X talep farklı birimde"
/// diyerek eksikliği GÖSTEREBİLSİN — gizlemesin.
/// </summary>
/// <param name="MetricTonTotal">VolumeUnit = MetricTon olan açık taleplerin VolumeAmount toplamı.</param>
/// <param name="MetricTonRequestCount">Bu toplamı oluşturan talep adedi.</param>
/// <param name="OtherUnitRequestCount">Kg/FCL cinsinden girilmiş, toplama GİRMEYEN açık talep adedi.</param>
public record DashboardPendingVolumeDto(
    decimal MetricTonTotal,
    int MetricTonRequestCount,
    int OtherUnitRequestCount);

/// <summary>
/// Ürün kataloğunun durum dağılımı.
/// Toplam, üç durumun toplamıdır (soft-delete edilmiş ürünler global query filter
/// tarafından zaten düşürülür); istemci ayrıca toplamayı yeniden yapmasın diye taşınır.
/// </summary>
public record DashboardProductMetricsDto(
    int TotalCount,
    int DraftCount,
    int PublishedCount,
    int ArchivedCount);
