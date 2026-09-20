import type { VideoProvider } from "./public-api";

/**
 * Gömme adresini İSTEMCİ üretir — kasa: Videolar §8.
 *
 * ── NEDEN SUNUCU ÜRETMİYOR ───────────────────────────────────────────────
 * Sözleşme sağlayıcı + kimlik döndürüyor; gömme kodunu sunucunun üretip
 * göndermesi, kasanın §4.2'de reddettiği "ham HTML alanı"nın başka kılıkta
 * geri gelmesi olurdu. Mobil uygulama da `<iframe>` kullanamaz, kendi yerel
 * oynatıcısını kurar — sözleşme bu yüzden parçalanmış.
 *
 * ── GİZLİLİK PARAMETRELERİ MERKEZÎ ───────────────────────────────────────
 * Kasa §4.2: "Gömme parametreleri (izleme, öneri kapatma, gizlilik modu)
 * MERKEZÎ olarak yönetilir." Tek yer burası; içerikçinin yapıştırdığı
 * bağlantıdaki parametreler kullanılmaz, kimlik dışında hiçbir şey taşınmaz.
 */

/**
 * Oynatıcı adresi. YALNIZCA tıklamadan sonra kullanılır — kasa §4.5:
 * oynatıcı sayfa açılışında yüklenmez.
 */
export function embedUrl(provider: VideoProvider, videoKey: string): string {
  // Kimlik sunucuda dar bir desenle doğrulandı (VideoLinkParser); yine de
  // adrese girerken kaçışlanır — iki kapı bir kapıdan iyidir.
  const key = encodeURIComponent(videoKey);

  if (provider === "YouTube") {
    /*
     * youtube-nocookie.com: YouTube'un "gelişmiş gizlilik" alan adı.
     * Ziyaretçi videoyu OYNATANA kadar izleme çerezi yazmaz.
     *
     * rel=0        → video bitince başka kanalların önerisi çıkmasın
     * modestbranding=1 → oynatıcıdaki YouTube logosu küçülsün
     * autoplay=1   → tıklama zaten bir oynatma isteğiydi; ikinci tıklama
     *                istemek ziyaretçiyi iki kez tıklatmak olurdu
     */
    return `https://www.youtube-nocookie.com/embed/${key}?rel=0&modestbranding=1&autoplay=1`;
  }

  // dnt=1 → Vimeo'nun "do not track" parametresi: oturum takibi yapmaz.
  return `https://player.vimeo.com/video/${key}?dnt=1&autoplay=1`;
}

/** Ekran okuyucuya ve `title` özniteliğine yazılan sağlayıcı adı. */
export function providerLabel(provider: VideoProvider): string {
  return provider === "YouTube" ? "YouTube" : "Vimeo";
}
