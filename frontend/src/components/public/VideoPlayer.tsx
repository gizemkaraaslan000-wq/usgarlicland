"use client";

import { useState } from "react";
import type { PublicVideo } from "@/lib/public-api";
import { embedUrl, providerLabel } from "@/lib/videoEmbed";
import { useConsent } from "@/lib/useConsent";

/**
 * Oynatıcının GERÇEKTEN ihtiyaç duyduğu alanlar.
 *
 * Tam `PublicVideo` istenseydi detay sayfası (`PublicVideoDetail`, sıra alanı
 * yok) bu bileşeni kullanamazdı. Bileşen sıralamayla ilgilenmiyor; sözleşmeyi
 * ihtiyaca daraltmak iki yüzeyde de çalışmasını sağlıyor.
 */
export type PlayableVideo = Pick<
  PublicVideo,
  "slug" | "title" | "provider" | "videoKey" | "thumbnailUrl" | "watchUrl"
>;

/**
 * Tıklamayla yüklenen oynatıcı — kasa: Videolar §4.5, §7, §10, §14.
 *
 * ── OYNATICI SAYFA AÇILIŞINDA YÜKLENMEZ ──────────────────────────────────
 * Kasa §10: "Her gömülü oynatıcı YÜZLERCE KB script indirir; bir sayfada 9
 * video varsa sayfa kullanılamaz hâle gelir. §4.5'teki tıklamayla yükleme bu
 * yüzden OPSİYONEL DEĞİL." İlk çizimde yalnızca küçük resim var; `<iframe>`
 * DOM'a ancak tıklandıktan sonra giriyor.
 *
 * ── ÇEREZ ONAYI OLMADAN ÜÇÜNCÜ TARAF YÜKLENMEZ ───────────────────────────
 * Kasa §4.5: gömülü oynatıcı üçüncü taraf çerezi yazar. Onay verilmemişse
 * tıklama oynatıcıyı YÜKLEMEZ; bunun yerine ne olduğu açıkça söylenir ve
 * videoyu platformda açan gerçek bir bağlantı sunulur. Ziyaretçi videoyu
 * yine izleyebilir — ama çerez bizim sayfamızda yazılmaz.
 *
 * Onay bilinmiyorken (ilk çizim, sunucu) da yüklenmez: bilinmeyen bir kararı
 * "evet" saymak rıza kapısını delerdi.
 *
 * ── SAYAÇ OYNATMADA ARTAR ────────────────────────────────────────────────
 * Kasa §4.4 iki seçeneği sayıyor ("sayfa açılışı mı, oynatma mı?") ve
 * "ikincisi anlamlıdır" diyor. Bildirim tam da oynatıcı yüklenirken gider;
 * sayfayı açıp geçen ziyaretçi sayılmaz.
 */

export interface VideoPlayerTexts {
  /** "Videoyu oynat" — küçük resmin üzerindeki düğmenin erişilebilir adı. */
  play: string;
  /** Onay yokken gösterilen açıklama. */
  consentNotice: string;
  /** "YouTube'da aç" gibi; sağlayıcı adı `{provider}` ile yerleştirilir. */
  openOnProvider: string;
}

export function VideoPlayer({
  video,
  texts,
  apiOrigin,
  retentionMonths,
  isConsentRequired,
  className,
}: {
  video: PlayableVideo;
  texts: VideoPlayerTexts;
  /**
   * Tarayıcının gördüğü backend kökü. Sayaç bildirimi istemciden gidiyor ve
   * ziyaretçinin oturumu YOK; BFF vekili (/api/backend) oturum şart koştuğu
   * için kullanılamaz. İletişim ve teklif formlarıyla aynı yol.
   */
  apiOrigin: string;
  retentionMonths: number;
  /**
   * Çerez bandı kapalıysa rıza kapısı da yok (sitede hiç izleme yok demektir);
   * o durumda tıklama doğrudan oynatır.
   */
  isConsentRequired: boolean;
  className?: string;
}) {
  const consent = useConsent(retentionMonths);
  const [isPlaying, setIsPlaying] = useState(false);

  const mayLoad = !isConsentRequired || consent === "accepted";
  const provider = providerLabel(video.provider);

  function play() {
    if (!mayLoad) return;

    setIsPlaying(true);

    /*
     * Sayaç bildirimi — ateşle ve unut.
     *
     * `catch` boş DEĞİL, sessiz: bildirim başarısız olursa ziyaretçinin
     * izlemesi etkilenmemeli. Hata konsola yazılır ki geliştirme sırasında
     * sessizce kaybolmasın.
     */
    void fetch(`${apiOrigin}/api/public/videos/${encodeURIComponent(video.slug)}/view`, {
      method: "POST",
      keepalive: true,
    }).catch((error: unknown) => {
      console.warn("[video] izlenme bildirilemedi", error);
    });
  }

  return (
    <div
      className={
        className ??
        "relative aspect-video w-full overflow-hidden rounded-lg border border-border-light bg-surface-subtle"
      }
    >
      {isPlaying ? (
        <iframe
          src={embedUrl(video.provider, video.videoKey)}
          title={video.title}
          // Kasa §4.2: parametreler merkezî. İzinler de dar tutuluyor —
          // gömülü içeriğe kamera/mikrofon/konum verilmez.
          allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="absolute inset-0 h-full w-full"
        />
      ) : (
        <>
          {/*
            Küçük resim `<img>`: burada DEKORATİF DEĞİL, videonun kendisini
            temsil ediyor ve tıklanabilir yüzeyin ta kendisi. `alt` boş
            bırakılmaz; başlık okunur.

            next/image kullanılmıyor — küçük resim YouTube'un alan adından
            gelebiliyor ve uzak alan adı yapılandırması gerektirirdi.
          */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={video.thumbnailUrl}
            alt={video.title}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
          />

          <div aria-hidden="true" className="absolute inset-0 bg-sage-dark/35" />

          {mayLoad ? (
            <button
              type="button"
              onClick={play}
              aria-label={`${texts.play}: ${video.title}`}
              className="absolute inset-0 flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-canvas"
            >
              <span className="flex size-16 items-center justify-center rounded-full bg-canvas/90 transition-transform duration-[120ms] hover:scale-105">
                {/* Üçgen: ikon kütüphanesi yok, tek path yeter. */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="ms-1 size-7 fill-sage-deep"
                >
                  <path d="M8 5v14l11-7z" />
                </svg>
              </span>
            </button>
          ) : (
            /*
              Onay yok: oynatıcı yüklenmez. Ziyaretçiye NE OLDUĞU söylenir ve
              videoyu platformda açan gerçek bir bağlantı verilir — böylece
              izleme engellenmiş olmaz, yalnızca çerez bizim sayfamızda
              yazılmaz.

              ── NEDEN ALT ŞERİT, ORTALANMIŞ KUTU DEĞİL ────────────────────
              Önce kutunun TAMAMINI kaplayan ortalanmış bir blok vardı. Dar
              ekranda metin 16:9 kutuya sığmıyor ve `overflow-hidden` "aç"
              düğmesini KESİYORDU — yani onay vermemiş ziyaretçinin videoyu
              izlemesinin tek yolu görünmez oluyordu (ölçüldü). Şerit aşağıda
              duruyor, yüksekliği içeriğe göre büyüyor ve küçük resim
              üstünde görünmeye devam ediyor.
            */
            <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-between gap-3 bg-sage-dark/90 p-3 sm:p-4">
              <p className="min-w-0 flex-1 text-[12px] leading-5 text-canvas">
                <bdi>{texts.consentNotice}</bdi>
              </p>
              <a
                href={video.watchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 shrink-0 items-center rounded bg-canvas px-3 text-[12px] font-semibold text-text-main transition-colors duration-[120ms] hover:bg-surface-subtle"
              >
                <bdi>{texts.openOnProvider.replace("{provider}", provider)}</bdi>
              </a>
            </div>
          )}
        </>
      )}
    </div>
  );
}
