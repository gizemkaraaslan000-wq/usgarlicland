import { assetUrl, type PublicBrand, type PublicTestimonial } from "@/lib/public-api";

/**
 * Ana sayfadaki pazarlama blokları: marka şeridi ve müşteri görüşleri
 * (kasa: Markalar, Yorumlar).
 *
 * İKİSİ DE SUNUCU BİLEŞENİDİR ve JavaScript göndermez — kayma saf CSS.
 * Boş durumda bölüm HİÇ BASILMAZ (ShowcaseSections ile aynı kural).
 */

type Tr = (key: string, kodIcindekiTurkce: string) => string;

/* ── Markalar ─────────────────────────────────────────────────────────── */

/** Bu sayıdan azsa kaydırmak anlamsız: iki logo boş bir bantta dolaşırdı. */
const MARQUEE_MIN = 3;

/**
 * Referans logoları.
 *
 * Logo SABİT YÜKSEKLİKTE, genişlik oranla; kırpılmaz, arkasına zemin
 * konmaz (şeffaf PNG/SVG kendi zeminini korur). Bağlantısı olan logo yeni
 * sekmede açılır; `noopener noreferrer` hedefin bu sekmeye erişmesini keser.
 *
 * 3+ logo: kayan şerit (üzerine gelince/odakta durur). Hareket azaltma
 * tercihinde kayan şerit hiç çizilmez, yerine sabit ızgara gelir — sadece
 * animasyonu kapatmak listenin yarısını taşma dışında bırakırdı.
 */
export function BrandStrip({ brands, tr }: { brands: PublicBrand[]; tr: Tr }) {
  if (brands.length === 0) return null;

  const marquee = brands.length >= MARQUEE_MIN;

  return (
    <section className="bg-card px-6 py-12 md:py-16" aria-labelledby="brands-heading">
      <div className="mx-auto max-w-[1440px]">
        <h2
          id="brands-heading"
          className="text-center text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted"
        >
          <bdi>{tr("brands.heading", "Birlikte çalıştığımız firmalar")}</bdi>
        </h2>
        <span aria-hidden="true" className="mx-auto mt-3 block h-px w-16 bg-gold-accent" />

        {marquee ? (
          <>
            {/*
              dir="ltr": kayma yönü soldan sağa hesaplanıyor; Arapça sayfada
              iz sağa hizalanıp boşluğu gösterirdi. Logoların okuma yönü yok.
            */}
            <div
              dir="ltr"
              className="brand-marquee mt-8 hidden overflow-hidden motion-safe:block"
              style={{ "--brand-marquee-duration": `${Math.max(20, brands.length * 5)}s` } as React.CSSProperties}
            >
              <div className="brand-marquee-track flex w-max">
                <BrandList brands={brands} className="flex shrink-0 items-center gap-14 pe-14" />
                {/* Dikişsiz döngü için ikinci kopya: ekran okuyucu ve klavye için yok. */}
                <BrandList brands={brands} className="flex shrink-0 items-center gap-14 pe-14" duplicate />
              </div>
            </div>

            <BrandList
              brands={brands}
              className="mt-8 flex flex-wrap items-center justify-center gap-x-12 gap-y-8 motion-safe:hidden"
            />
          </>
        ) : (
          <BrandList brands={brands} className="mt-8 flex flex-wrap items-center justify-center gap-x-12 gap-y-8" />
        )}
      </div>
    </section>
  );
}

function BrandList({
  brands,
  className,
  duplicate = false,
}: {
  brands: PublicBrand[];
  className: string;
  duplicate?: boolean;
}) {
  return (
    <ul className={className} aria-hidden={duplicate || undefined}>
      {brands.map((brand, index) => {
        const logo = (
          // eslint-disable-next-line @next/next/no-img-element -- backend depo alanından mutlak adres (ProductCard ile aynı gerekçe)
          <img
            src={assetUrl(brand.logoUrl)}
            alt={duplicate ? "" : brand.name}
            loading="lazy"
            className="h-10 w-auto max-w-[180px] object-contain md:h-12"
          />
        );

        return (
          <li key={`${brand.name}-${index}`} className="shrink-0">
            {brand.url ? (
              <a
                href={brand.url}
                target="_blank"
                rel="noopener noreferrer"
                tabIndex={duplicate ? -1 : undefined}
                className="block rounded opacity-80 transition-opacity duration-[120ms] hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sage-deep"
              >
                {logo}
              </a>
            ) : (
              logo
            )}
          </li>
        );
      })}
    </ul>
  );
}

/* ── Müşteri görüşleri ────────────────────────────────────────────────── */

/**
 * Görüş kartları — kasa: Yorumlar.
 *
 * SABİT IZGARA, kaydırma yok: kendiliğinden dönen bir karusel durdurma
 * düğmesi isterdi (WCAG 2.2.2) ve okunmadan geçen alıntı işe yaramaz.
 * Metin düz metindir; React kaçışıyla basılır, satır sonları korunur.
 * Yıldız puanı yok (modül kararı). Portre yoksa baş harfler çizilir (Ekip gibi).
 */
export function TestimonialGrid({ items, tr }: { items: PublicTestimonial[]; tr: Tr }) {
  if (items.length === 0) return null;

  return (
    <section className="bg-card px-6 py-16 md:py-20">
      <div className="mx-auto max-w-[1440px]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">
          <bdi>{tr("testimonials.eyebrow", "Müşteri görüşleri")}</bdi>
        </p>
        <span aria-hidden="true" className="mt-3 block h-px w-16 bg-gold-accent" />
        <h2 className="mt-6 max-w-[24ch] text-[26px] leading-tight font-semibold text-text-main md:text-[32px]">
          <bdi>{tr("testimonials.heading", "Alıcılarımız ne diyor")}</bdi>
        </h2>

        <ul className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {items.map((item, index) => (
            <li
              key={`${item.authorName}-${index}`}
              className="flex flex-col rounded-lg border border-border-light bg-canvas/40 p-6"
            >
              <figure className="flex flex-1 flex-col">
                <blockquote className="flex-1 whitespace-pre-line text-[15px] leading-7 text-text-main">
                  <bdi>{item.content}</bdi>
                </blockquote>

                <figcaption className="mt-6 flex items-center gap-3">
                  {item.portraitUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={assetUrl(item.portraitUrl)}
                      alt=""
                      loading="lazy"
                      className="size-11 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-[13px] font-semibold text-text-muted"
                    >
                      {initials(item.authorName)}
                    </span>
                  )}

                  <span className="min-w-0">
                    <span className="block text-[14px] font-semibold text-text-main">
                      <bdi>{item.authorName}</bdi>
                    </span>
                    {item.authorTitle && (
                      <span className="block text-[12px] text-text-muted">
                        <bdi>{item.authorTitle}</bdi>
                      </span>
                    )}
                  </span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function initials(fullName: string): string {
  return fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase("tr-TR") ?? "")
    .join("");
}
