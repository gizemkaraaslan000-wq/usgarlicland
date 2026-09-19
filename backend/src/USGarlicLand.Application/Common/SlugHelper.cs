namespace USGarlicLand.Application.Common;

/// <summary>
/// Başlıktan okunabilir slug üretir.
///
/// ── NEDEN ORTAK ──────────────────────────────────────────────────────────
/// Slug ÇEVİRİ ANAHTARININ adına giriyor (ör. "faq.item.&lt;slug&gt;.question"),
/// yani üretim kuralı iki ekranda farklı davranırsa anahtar adları da farklı
/// biçimlenir. Tek yerde durması şart.
///
/// ⚠ ToLowerInvariant() TEK BAŞINA YETMEZ: değişmez kültür Türkçe büyük
/// harfleri bilmez ve 'İ' olduğu gibi kalır; ASCII olmadığı için de düşerdi.
/// "İhracat yapılan ülke" → "hracat-yapilan-ulke" oluyordu (ölçüldü).
/// Bu yüzden eşleme BÜYÜK harfler dahil, küçültmeden ÖNCE uygulanıyor.
/// </summary>
public static class SlugHelper
{
    private static readonly Dictionary<char, string> TurkishToAscii = new()
    {
        ['ı'] = "i", ['İ'] = "i", ['I'] = "i", ['ğ'] = "g", ['Ğ'] = "g",
        ['ü'] = "u", ['Ü'] = "u", ['ş'] = "s", ['Ş'] = "s",
        ['ö'] = "o", ['Ö'] = "o", ['ç'] = "c", ['Ç'] = "c",
        ['â'] = "a", ['Â'] = "a", ['î'] = "i", ['Î'] = "i", ['û'] = "u", ['Û'] = "u",
    };

    public static string Slugify(string value)
    {
        var chars = new List<char>();

        foreach (var c in value.Trim())
        {
            if (TurkishToAscii.TryGetValue(c, out var replacement)) chars.AddRange(replacement);
            else if (char.IsAsciiLetterOrDigit(c)) chars.Add(char.ToLowerInvariant(c));
            else if (chars.Count > 0 && chars[^1] != '-') chars.Add('-');
        }

        var slug = new string([.. chars]).Trim('-');
        return slug.Length > 60 ? slug[..60].TrimEnd('-') : slug;
    }
}
