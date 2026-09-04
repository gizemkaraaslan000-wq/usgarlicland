using USGarlicLand.Domain.Entities;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Application.Catalog;

/// <summary>
/// Lojistik doluluk kurallarının TEK kaynağı.
///
/// GEREKÇE: "eksik alan sayısı" hem ürün listesinde (rozet), hem ürün detayında
/// (eksik alan adları), hem de kaydetme sonrası IsComplete hesabında kullanılıyor.
/// Kural üç yere ayrı ayrı yazılırsa listede "tamam", detayda "eksik" görünen
/// tutarsız kayıtlar oluşur; bu yüzden hesap burada toplanmıştır.
///
/// Dokuz zorunlu alan, konteyner/tonaj çevrimi için matematiksel olarak gereken
/// asgari kümedir: koli boyutu (3), koli/palet, palet/20ft, palet/40ftHQ,
/// MOQ değeri + birimi, tedarik süresi.
/// </summary>
public static class ProductLogisticsCompleteness
{
    /// <summary>Zorunlu alan sayısı. Lojistik satırı hiç yoksa eksik sayısı budur.</summary>
    public const int RequiredFieldCount = 9;

    /// <summary>
    /// Doluluk hesabına giren alanların taşıyıcısı.
    ///
    /// Entity yerine ara bir yapı kullanılır: liste sorgusu performans için
    /// entity'yi materyalize etmeden yalnızca bu dokuz kolonu çeker, detay ucu ise
    /// DTO üzerinden geçer. Her iki yol da aynı fonksiyona girer.
    ///
    /// MoqUnit alanı bilinçli olarak "MoqUnitValue" adını taşır — pozisyonel
    /// record parametresinin kendi tip adıyla çakışmasını önlemek için.
    /// </summary>
    public readonly record struct LogisticsRequiredFields(
        decimal? CartonLengthCm,
        decimal? CartonWidthCm,
        decimal? CartonHeightCm,
        int? CartonsPerPallet,
        int? PalletsPer20ft,
        int? PalletsPer40ftHq,
        decimal? MoqValue,
        MoqUnit? MoqUnitValue,
        int? LeadTimeMinDays);

    /// <summary>Entity'den hesap kümesi çıkarır — PUT sonrası IsComplete tazelemesi bunu kullanır.</summary>
    public static LogisticsRequiredFields Fields(ProductLogistics logistics) => new(
        logistics.CartonLengthCm,
        logistics.CartonWidthCm,
        logistics.CartonHeightCm,
        logistics.CartonsPerPallet,
        logistics.PalletsPer20ft,
        logistics.PalletsPer40ftHq,
        logistics.MoqValue,
        logistics.MoqUnit,
        logistics.LeadTimeMinDays);

    /// <summary>DTO'dan hesap kümesi çıkarır — detay ucu projeksiyon sonrası bunu kullanır.</summary>
    public static LogisticsRequiredFields Fields(ProductLogisticsDto dto) => new(
        dto.CartonLengthCm,
        dto.CartonWidthCm,
        dto.CartonHeightCm,
        dto.CartonsPerPallet,
        dto.PalletsPer20ft,
        dto.PalletsPer40ftHq,
        dto.MoqValue,
        dto.MoqUnit,
        dto.LeadTimeMinDays);

    /// <summary>
    /// Eksik alanların entity property adları. Panel bu adları kendi etiket
    /// sözlüğüne çevirir; bu yüzden çeviri değil, kararlı teknik ad döndürülür.
    /// </summary>
    public static IReadOnlyList<string> MissingFields(LogisticsRequiredFields f)
    {
        var missing = new List<string>(RequiredFieldCount);

        if (f.CartonLengthCm is null) missing.Add(nameof(ProductLogistics.CartonLengthCm));
        if (f.CartonWidthCm is null) missing.Add(nameof(ProductLogistics.CartonWidthCm));
        if (f.CartonHeightCm is null) missing.Add(nameof(ProductLogistics.CartonHeightCm));
        if (f.CartonsPerPallet is null) missing.Add(nameof(ProductLogistics.CartonsPerPallet));
        if (f.PalletsPer20ft is null) missing.Add(nameof(ProductLogistics.PalletsPer20ft));
        if (f.PalletsPer40ftHq is null) missing.Add(nameof(ProductLogistics.PalletsPer40ftHq));
        if (f.MoqValue is null) missing.Add(nameof(ProductLogistics.MoqValue));
        if (f.MoqUnitValue is null) missing.Add(nameof(ProductLogistics.MoqUnit));
        if (f.LeadTimeMinDays is null) missing.Add(nameof(ProductLogistics.LeadTimeMinDays));

        return missing;
    }

    /// <summary>Lojistik satırı hiç yoksa (null) dokuz alanın tamamı eksik sayılır.</summary>
    public static int MissingCount(LogisticsRequiredFields f) => MissingFields(f).Count;

    public static bool IsComplete(LogisticsRequiredFields f) => MissingFields(f).Count == 0;

    public static bool IsComplete(ProductLogistics logistics) => IsComplete(Fields(logistics));

    /// <summary>
    /// Türetilmiş konteyner özeti.
    ///
    /// KRİTİK KURAL: dokuz alan tamamlanmadan HİÇBİR konteyner/tonaj değeri
    /// döndürülmez — eksik veriden üretilen tahmin sahada navlun hatasına dönüşür.
    /// Bu yüzden fonksiyon eksik kayıtta null döner ve DTO'daki özet alanı boş kalır.
    ///
    /// Adet/tonaj kalemleri ayrıca kendi girdilerine bağlıdır (UnitsPerCarton,
    /// CartonGrossWeightKg zorunlu dokuzun içinde değildir); yoksa o kalem null kalır.
    /// </summary>
    public static ContainerSummaryDto? BuildContainerSummary(ProductLogisticsDto dto)
    {
        if (!IsComplete(Fields(dto))) return null;

        var cartonsPer20ft = dto.CartonsPerPallet!.Value * dto.PalletsPer20ft!.Value;
        var cartonsPer40ftHq = dto.CartonsPerPallet!.Value * dto.PalletsPer40ftHq!.Value;

        return new ContainerSummaryDto(
            CartonsPer20ft: cartonsPer20ft,
            CartonsPer40ftHq: cartonsPer40ftHq,
            UnitsPer20ft: dto.UnitsPerCarton is int u1 ? cartonsPer20ft * u1 : null,
            UnitsPer40ftHq: dto.UnitsPerCarton is int u2 ? cartonsPer40ftHq * u2 : null,
            GrossWeightKg20ft: dto.CartonGrossWeightKg is decimal w1 ? cartonsPer20ft * w1 : null,
            GrossWeightKg40ftHq: dto.CartonGrossWeightKg is decimal w2 ? cartonsPer40ftHq * w2 : null);
    }
}
