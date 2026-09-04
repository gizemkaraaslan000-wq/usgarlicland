using USGarlicLand.Domain.Common;

namespace USGarlicLand.Domain.Entities;

/// <summary>
/// Ülke referans verisi. RFQ tablosundaki ülke sütunu ve telefon kodu seçicisi bunu kullanır.
/// Bayrak emoji ile DEĞİL, flat vector asset ile gösterilir (DESIGN_SYSTEM.md §10).
/// </summary>
public class Country : BaseEntity
{
    public string IsoAlpha2 { get; set; } = null!;   // "DE"
    public string IsoAlpha3 { get; set; } = null!;   // "DEU"
    public string NameTr { get; set; } = null!;      // "Almanya"
    public string NameEn { get; set; } = null!;      // "Germany"

    /// <summary>EU, GCC, UK, Other — hedef pazar gruplaması ve GTİP kodu eşlemesi için.</summary>
    public string? Region { get; set; }

    public string? PhoneCode { get; set; }           // "+49"
    public string? FlagAssetPath { get; set; }       // "/flags/de.svg"
    public bool IsActive { get; set; } = true;
    public int SortOrder { get; set; }

    public ICollection<Port> Ports { get; set; } = new List<Port>();
}

/// <summary>Yükleme ve boşaltma limanları. UN/LOCODE ile tanımlı.</summary>
public class Port : BaseEntity
{
    public int CountryId { get; set; }
    public string Name { get; set; } = null!;        // "Hamburg"
    public string? UnLocode { get; set; }            // "DEHAM"

    /// <summary>true = kendi çıkış limanımız (Mersin, İstanbul/Ambarlı).</summary>
    public bool IsOrigin { get; set; }
    public bool IsActive { get; set; } = true;

    public Country Country { get; set; } = null!;
}

/// <summary>Teslim şekilleri. Kaynak: RFQ formu ve ürün detayı Incoterms listesi.</summary>
public class Incoterm : BaseEntity
{
    public string Code { get; set; } = null!;        // "CIF"
    public string Version { get; set; } = "2020";
    public string? DescriptionTr { get; set; }
    public string? DescriptionEn { get; set; }

    /// <summary>FOB Mersin gibi limana bağlı teslim şekilleri için.</summary>
    public int? DefaultPortId { get; set; }

    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;

    public Port? DefaultPort { get; set; }
    public ICollection<ProductIncoterm> ProductIncoterms { get; set; } = new List<ProductIncoterm>();
}

/// <summary>
/// Sitenin içerik dilleri: tr (varsayılan), en, de, ar (RTL).
/// Panelin kendi arayüz dilinden (User.PanelLanguageCode) ayrıdır.
/// </summary>
public class Language : BaseEntity
{
    public string Code { get; set; } = null!;        // "tr", "en", "de", "ar"
    public string NativeName { get; set; } = null!;  // "Türkçe"
    public string EnglishName { get; set; } = null!; // "Turkish"

    /// <summary>Yalnızca ar = true. Tam RTL yansıması gerektirir (DESIGN_SYSTEM.md §8).</summary>
    public bool IsRtl { get; set; }

    /// <summary>Kaynak dil. Çeviri editöründe kilitli referans kolonu bu dildir.</summary>
    public bool IsDefault { get; set; }

    public bool IsActive { get; set; } = true;
    public int SortOrder { get; set; }

    public ICollection<TranslationValue> TranslationValues { get; set; } = new List<TranslationValue>();
}
