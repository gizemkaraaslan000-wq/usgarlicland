using Ganss.Xss;

namespace USGarlicLand.Application.Content;

/// <summary>
/// Serbest sayfa içeriğinin temizleyicisi — kasa: HTML-Sayfalar §4.4.
///
/// ── NEDEN EN SIKI YER BURASI ─────────────────────────────────────────────
/// Kasa §4.4: "Bu modül EN GENİŞ HTML girişini alan yerdir; yasal metinler
/// kopyala-yapıştır gelir ve içinde script, stil, gömülü içerik taşıyabilir."
/// Projedeki başka hiçbir alan HTML kabul etmiyor. Bu yüzden kural tersinden
/// kurulur: her şey yasak, yalnızca listedekiler serbest.
///
/// ── TEMİZLİK YAZARKEN YAPILIR, OKURKEN DEĞİL ─────────────────────────────
/// Veritabanına yalnızca temizlenmiş HTML girer. Okurken temizlemek, bir gün
/// temizlemeyi unutan bir okuma yolunun açılmasına bağlı olurdu; ayrıca her
/// sayfa gösteriminde aynı işi tekrar yapmak demekti.
///
/// Yine de ön yüz `dangerouslySetInnerHTML` kullanacak. Oradaki güvence bu
/// sınıftır — bu yüzden liste genişletilirken dikkatli olunmalı.
/// </summary>
public static class PageHtmlSanitizer
{
    /*
     * İZİN VERİLEN ETİKETLER — dar ve net (kasa §4.4).
     *
     * Yasal bir metnin ihtiyacı budur: paragraf, başlık, liste, vurgu, bağlantı,
     * tablo. Görsel YOK: sayfaya görsel gömmek isteyen Medya Kitaplığı'ndan
     * geçmeli, editöre serbest <img src> bırakmak dış kaynak yüklenmesine
     * (ve izleme pikseline) kapı açar.
     *
     * <style>, <script>, <iframe>, <object>, <embed>, <form>, <input> hiç yok.
     */
    private static readonly string[] AllowedTags =
    [
        "p", "br", "hr",
        "h2", "h3", "h4",
        "strong", "b", "em", "i", "u", "s",
        "ul", "ol", "li",
        "blockquote",
        "a",
        "table", "thead", "tbody", "tr", "th", "td",
        "sup", "sub",
    ];

    /*
     * İZİN VERİLEN ÖZNİTELİKLER.
     *
     * `style` ve `class` YOK: ikisi de sayfanın tasarımını bozar ve `style`
     * ile görsel kimlik avı (bir bağlantıyı butona benzetmek) yapılabilir.
     * `id` YOK: sayfadaki mevcut id'lerle çakışıp CSS'i bozabilir.
     */
    private static readonly string[] AllowedAttributes =
    [
        "href", "title", "colspan", "rowspan",
    ];

    /// <summary>
    /// `javascript:` ve `data:` şemaları DIŞARIDA. `data:` bırakılsaydı
    /// bağlantıya gömülü bir HTML belgesi sitenin kendi kökeninde açılabilirdi.
    /// `mailto` ve `tel` iletişim metinleri için gerekli.
    /// </summary>
    private static readonly string[] AllowedSchemes = ["http", "https", "mailto", "tel"];

    private static readonly HtmlSanitizer Sanitizer = Create();

    private static readonly System.Text.RegularExpressions.Regex TagPattern =
        new("<[^>]*>", System.Text.RegularExpressions.RegexOptions.Compiled);

    private static HtmlSanitizer Create()
    {
        var sanitizer = new HtmlSanitizer();

        sanitizer.AllowedTags.Clear();
        foreach (var tag in AllowedTags) sanitizer.AllowedTags.Add(tag);

        sanitizer.AllowedAttributes.Clear();
        foreach (var attribute in AllowedAttributes) sanitizer.AllowedAttributes.Add(attribute);

        sanitizer.AllowedSchemes.Clear();
        foreach (var scheme in AllowedSchemes) sanitizer.AllowedSchemes.Add(scheme);

        // CSS'in tamamı kapalı: `style` özniteliği zaten yok, bu ikinci kilit.
        sanitizer.AllowedCssProperties.Clear();
        sanitizer.AllowedAtRules.Clear();

        /*
         * Dış bağlantılar yeni sekmede ve `rel` ile açılır.
         *
         * `noopener`: hedef sayfa `window.opener` üzerinden bizim sekmemizi
         * başka bir adrese yönlendirebilirdi (tabnabbing).
         * `nofollow`: yasal metne yapıştırılmış bir bağlantı bizim itibar
         * oyumuzu taşımamalı.
         */
        sanitizer.PostProcessNode += (_, e) =>
        {
            if (e.Node is not AngleSharp.Html.Dom.IHtmlAnchorElement anchor) return;

            var href = anchor.GetAttribute("href");
            if (href is null || !href.StartsWith("http", StringComparison.OrdinalIgnoreCase)) return;

            anchor.SetAttribute("target", "_blank");
            anchor.SetAttribute("rel", "noopener noreferrer nofollow");
        };

        return sanitizer;
    }

    /// <summary>Temizlenmiş HTML. Girdi boşsa boş dize döner.</summary>
    public static string Sanitize(string? html) =>
        string.IsNullOrWhiteSpace(html) ? string.Empty : Sanitizer.Sanitize(html);

    /// <summary>
    /// İçeriğin GERÇEKTEN boş olup olmadığı — kasa §4.5: "Boş sayfa
    /// yayınlanamaz." `&lt;p&gt;&lt;br&gt;&lt;/p&gt;` gibi bir gövde HTML
    /// olarak doludur ama ziyaretçi için boştur; editörler tam olarak bunu
    /// üretir.
    /// </summary>
    public static bool IsEffectivelyEmpty(string? html)
    {
        if (string.IsNullOrWhiteSpace(html)) return true;

        // Etiketleri attıktan sonra görünür karakter kalıyor mu? Girdi bu
        // noktada zaten temizlenmiş olmalı; buradaki sıyırma yalnızca "dolu
        // görünen boş gövde" ayrımı için.
        var stripped = TagPattern.Replace(html, string.Empty)
            .Replace("&nbsp;", " ")
            .Replace("&#160;", " ")
            .Trim();

        return stripped.Length == 0;
    }
}
