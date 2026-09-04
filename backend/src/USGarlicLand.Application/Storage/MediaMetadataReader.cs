using System.Buffers.Binary;
using System.Text;
using System.Text.RegularExpressions;

namespace USGarlicLand.Application.Storage;

/// <summary>
/// Görsel boyutu ve PDF sayfa sayısını dosya başlıklarından okur.
///
/// Neden harici kütüphane yok: ImageSharp gibi kütüphaneler ticari kullanımda
/// lisans yükü getiriyor ve bize yalnızca genişlik/yükseklik lazım. Başlık okumak
/// birkaç düzine satır ve sıfır bağımlılık. Panelin "2400×2400" göstergesi için yeterli.
///
/// Değer okunamazsa null döner — yükleme BAŞARISIZ OLMAZ. Metadata kozmetiktir;
/// dosyanın kendisi kaydedilmiştir.
/// </summary>
public static partial class MediaMetadataReader
{
    /// <summary>Boyut okumak için başlangıçtan okunması yeterli bayt.</summary>
    public const int ProbeSize = 64 * 1024;

    public static (int? Width, int? Height) ReadImageDimensions(ReadOnlySpan<byte> data)
    {
        if (FileSignatureInspector.IsPng(data)) return ReadPng(data);
        if (FileSignatureInspector.IsJpeg(data)) return ReadJpeg(data);
        if (FileSignatureInspector.IsWebp(data)) return ReadWebp(data);
        return (null, null);
    }

    /// <summary>PNG: IHDR bloğu her zaman ilk bloktur; genişlik 16, yükseklik 20. baytta.</summary>
    private static (int?, int?) ReadPng(ReadOnlySpan<byte> d)
    {
        if (d.Length < 24) return (null, null);

        var width = BinaryPrimitives.ReadInt32BigEndian(d.Slice(16, 4));
        var height = BinaryPrimitives.ReadInt32BigEndian(d.Slice(20, 4));

        return IsSane(width, height) ? (width, height) : (null, null);
    }

    /// <summary>
    /// JPEG: SOF (Start Of Frame) işaretçisi aranır. Boyut orada tutulur;
    /// dosyanın başında sabit bir yerde değildir, bu yüzden işaretçi zinciri yürünür.
    /// </summary>
    private static (int?, int?) ReadJpeg(ReadOnlySpan<byte> d)
    {
        var i = 2; // FFD8 atlanır

        while (i + 9 < d.Length)
        {
            if (d[i] != 0xFF) { i++; continue; }

            var marker = d[i + 1];

            // Dolgu baytları
            if (marker is 0xFF or 0x00) { i++; continue; }

            // SOF0–SOF15; DHT(C4), JPG(C8), DAC(CC) boyut taşımaz
            if (marker >= 0xC0 && marker <= 0xCF && marker is not (0xC4 or 0xC8 or 0xCC))
            {
                var height = BinaryPrimitives.ReadUInt16BigEndian(d.Slice(i + 5, 2));
                var width = BinaryPrimitives.ReadUInt16BigEndian(d.Slice(i + 7, 2));
                return IsSane(width, height) ? (width, height) : (null, null);
            }

            // Bu işaretçinin bloğunu atla
            if (i + 4 > d.Length) break;
            var segmentLength = BinaryPrimitives.ReadUInt16BigEndian(d.Slice(i + 2, 2));
            if (segmentLength < 2) break;

            i += 2 + segmentLength;
        }

        return (null, null);
    }

    /// <summary>WebP'nin üç varyantı var: lossy (VP8 ), lossless (VP8L), genişletilmiş (VP8X).</summary>
    private static (int?, int?) ReadWebp(ReadOnlySpan<byte> d)
    {
        if (d.Length < 30) return (null, null);

        var format = Encoding.ASCII.GetString(d.Slice(12, 4));

        switch (format)
        {
            case "VP8 ":
            {
                var width = BinaryPrimitives.ReadUInt16LittleEndian(d.Slice(26, 2)) & 0x3FFF;
                var height = BinaryPrimitives.ReadUInt16LittleEndian(d.Slice(28, 2)) & 0x3FFF;
                return IsSane(width, height) ? (width, height) : (null, null);
            }
            case "VP8L":
            {
                var bits = BinaryPrimitives.ReadUInt32LittleEndian(d.Slice(21, 4));
                var width = (int)(bits & 0x3FFF) + 1;
                var height = (int)((bits >> 14) & 0x3FFF) + 1;
                return IsSane(width, height) ? (width, height) : (null, null);
            }
            case "VP8X":
            {
                var width = (d[24] | (d[25] << 8) | (d[26] << 16)) + 1;
                var height = (d[27] | (d[28] << 8) | (d[29] << 16)) + 1;
                return IsSane(width, height) ? (width, height) : (null, null);
            }
            default:
                return (null, null);
        }
    }

    /// <summary>
    /// PDF sayfa sayısı — EN İYİ ÇABA.
    ///
    /// Sayfa ağacındaki en büyük /Count değeri alınır; bulunamazsa /Type /Page
    /// geçişleri sayılır. Sıkıştırılmış nesne akışı (object stream) kullanan
    /// PDF'lerde ikisi de bulunamayabilir — o zaman null döner ve panel
    /// "PDF" der, sayfa sayısı göstermez. Yanlış sayı göstermektense hiç göstermemek yeğdir.
    /// </summary>
    public static int? ReadPdfPageCount(ReadOnlySpan<byte> data)
    {
        // PDF yapısı ASCII anahtar kelimeler taşır; latin1 ile güvenle taranabilir.
        var text = Encoding.Latin1.GetString(data);

        var counts = CountRegex().Matches(text)
            .Select(m => int.TryParse(m.Groups[1].Value, out var n) ? n : 0)
            .Where(n => n is > 0 and < 100_000)
            .ToList();

        if (counts.Count > 0) return counts.Max();

        var pageMatches = PageTypeRegex().Matches(text).Count;
        return pageMatches > 0 ? pageMatches : null;
    }

    private static bool IsSane(int width, int height) =>
        width is > 0 and <= 60_000 && height is > 0 and <= 60_000;

    [GeneratedRegex(@"/Count\s+(\d+)")]
    private static partial Regex CountRegex();

    [GeneratedRegex(@"/Type\s*/Page[^s]")]
    private static partial Regex PageTypeRegex();
}
