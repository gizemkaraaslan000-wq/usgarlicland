using USGarlicLand.Domain.Common;
using USGarlicLand.Domain.Enums;

namespace USGarlicLand.Domain.Entities;

/// <summary>
/// Ürünün fiziksel yükleme verisi. Product ile 1:1 — PK aynı zamanda FK'dır.
///
/// AYRI TABLO OLMA GEREKÇESİ (DATA_MODELS.md §1, Karar 1):
///  • Panelde kendi tamamlanma yüzdesi, kendi "Eksik Alanlar Var" durumu var
///  • Farklı kişi giriyor (Sefa Özel — Kalite Kontrol & Lojistik)
///  • Public katalog listesi bu 9 nullable kolonu okumaz
///  • Gümrük/navlun etkisi taşıdığı için ayrıca denetlenir
///
/// TÜM ALANLAR NULLABLE: müşteride bu verilerin hiçbiri yok, panel tam olarak
/// bunları toplamak için var.
/// </summary>
public class ProductLogistics : IAuditable, IHasRowVersion
{
    /// <summary>PK + FK (1:1).</summary>
    public int ProductId { get; set; }

    // Koli
    public decimal? CartonLengthCm { get; set; }
    public decimal? CartonWidthCm { get; set; }
    public decimal? CartonHeightCm { get; set; }
    public string? CartonMaterial { get; set; }
    public int? UnitsPerCarton { get; set; }
    public decimal? CartonGrossWeightKg { get; set; }

    // Palet ve konteyner
    public int? CartonsPerPallet { get; set; }
    public PalletType? PalletType { get; set; }
    public int? PalletsPer20ft { get; set; }
    public int? PalletsPer40ftHq { get; set; }
    public decimal? MaxPayloadKg20ft { get; set; }
    public decimal? MaxPayloadKg40ftHq { get; set; }

    // Sipariş
    public decimal? MoqValue { get; set; }
    public MoqUnit? MoqUnit { get; set; }

    // Depolama / soğuk zincir
    public decimal? StorageTempMinC { get; set; }
    public decimal? StorageTempMaxC { get; set; }
    public int? StorageHumidityMinPct { get; set; }
    public int? StorageHumidityMaxPct { get; set; }
    public bool RequiresReefer { get; set; }

    // Tedarik
    public int? LeadTimeMinDays { get; set; }
    public int? LeadTimeMaxDays { get; set; }
    public int? DefaultPortId { get; set; }

    /// <summary>
    /// Dokuz zorunlu alanın tamamı dolu mu.
    /// FALSE İKEN türetilmiş konteyner/tonaj hesabı API'den DÖNDÜRÜLMEZ —
    /// onaylı tasarım kuralı: lojistik boşken hiçbir ekran konteyner çevrimi göstermez.
    /// </summary>
    public bool IsComplete { get; set; }

    public DateTime CreatedAt { get; set; }
    public int? CreatedByUserId { get; set; }
    public DateTime? UpdatedAt { get; set; }
    public int? UpdatedByUserId { get; set; }
    public byte[]? RowVersion { get; set; }

    public Product Product { get; set; } = null!;
    public Port? DefaultPort { get; set; }
}

/// <summary>
/// Gümrük tarife kodu — ürün başına BİRDEN ÇOK olabilir.
///
/// AYRI 1:N TABLO GEREKÇESİ (DATA_MODELS.md §1, Karar 2):
/// Admin ekranı 12 haneli GTİP (0703.20.00.00.11), public ürün detayı HS-8 (0703.20.00)
/// gösteriyor. Ayrıca ürünün hedef pazarları farklı (EU / GCC / UK) ve gümrük kodu
/// varış ülkesine göre değişir. Tek kolon bunu taşıyamaz.
///
/// Unique index: (ProductId, CountryId, CodeSystem)
/// </summary>
public class ProductHsCode : BaseEntity
{
    public int ProductId { get; set; }

    /// <summary>null = varsayılan / uluslararası kod.</summary>
    public int? CountryId { get; set; }

    /// <summary>Ülke yerine bölge bazlı tanım: "EU", "GCC", "UK".</summary>
    public string? RegionCode { get; set; }

    public string Code { get; set; } = null!;
    public HsCodeSystem CodeSystem { get; set; }

    public decimal? DutyRatePercent { get; set; }
    public string? Note { get; set; }

    /// <summary>Gümrük müşaviri teyidi alınmadan public API'den yayınlanmaz.</summary>
    public bool IsVerified { get; set; }

    public Product Product { get; set; } = null!;
    public Country? Country { get; set; }
}

/// <summary>Ürün ↔ teslim şekli (N:N). Kaynak: ürün detayı "Incoterms available upon tender".</summary>
public class ProductIncoterm
{
    public int ProductId { get; set; }
    public int IncotermId { get; set; }
    public int SortOrder { get; set; }

    public Product Product { get; set; } = null!;
    public Incoterm Incoterm { get; set; } = null!;
}

/// <summary>Ürün ↔ hedef pazar (N:N). Kaynak: admin ekranı "Hedef Pazarlar" bloğu.</summary>
public class ProductTargetMarket
{
    public int ProductId { get; set; }
    public int CountryId { get; set; }

    public Product Product { get; set; } = null!;
    public Country Country { get; set; } = null!;
}

/// <summary>Ürün ↔ görsel (N:N), sürükle-bırak sıralamalı ve kapak işaretli.</summary>
public class ProductMedia
{
    public int ProductId { get; set; }
    public int MediaAssetId { get; set; }

    public int SortOrder { get; set; }

    /// <summary>Ürün başına yalnızca bir tane true olabilir (filtered unique index).</summary>
    public bool IsCover { get; set; }

    public Product Product { get; set; } = null!;
    public MediaAsset MediaAsset { get; set; } = null!;
}
