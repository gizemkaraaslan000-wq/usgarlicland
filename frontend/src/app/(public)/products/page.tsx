import { PageHeaderStrip } from "@/components/public/PageHeaderStrip";
import { cache } from "react";
import type { Metadata } from "next";
import { PublicShell } from "@/components/public/PublicShell";
import { resolveLocale, type LocaleCode } from "@/lib/locale";
import { API_BASE_URL } from "@/lib/auth";
import { assetUrl } from "@/lib/public-api";
import { getTranslations, translator } from "@/lib/translations";
import {
  ProductCard,
  type PublicProductListItem,
  type Tr,
} from "@/components/public/ProductCard";

/**
 * Public ürün kataloğu — /products
 *
 * Sunucu bileşeni. Veri anonim public API'den doğrudan çekilir: jeton yok,
 * çerez yok. lib/api.ts BURADA KULLANILMAZ — o admin içindir ve httpOnly
 * çerez okur.
 *
 * ⚠ Bu sayfada .admin-surface sınıfı ASLA kullanılmaz; o sınıf h1–h4'ü
 * Inter'a çevirir, public sitenin başlıkları Fraunces olmalıdır.
 */

/**
 * Çeviri paketi TEK KEZ çekilir.
 *
 * `generateMetadata` ile sayfa gövdesi aynı istekte aynı paketi ister;
 * react `cache()` olmadan `/api/public/translations/{lang}` iki kez
 * çağrılırdı. Aynı gerekçe products/[slug]/page.tsx → loadProduct'ta da var.
 */
const loadBundle = cache((lang: LocaleCode) => getTranslations(lang));

/**
 * Sekme başlığı ve arama motoru açıklaması da ziyaretçinin gördüğü metindir;
 * sabit `metadata` yerine `generateMetadata` kullanılıyor ki dile göre
 * değişebilsin. Paket alınamazsa ikinci argümandaki Türkçe basılır.
 */
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const lang = resolveLocale((await searchParams).lang).code;
  const tr = translator(await loadBundle(lang));

  return {
    title: tr("products.catalog.meta.title", "Ürün Kataloğu · US Garlic Land"),
    description: tr(
      "products.catalog.meta.description",
      "Taşköprü coğrafi işaretli sarımsak ürünleri: ambalaj formatları, boy sınıfları ve net ağırlık aralıkları.",
    ),
  };
}

/* ── Geçici yerel veri çekme ──────────────────────────────────────────────
 * NOT: lib/public-api.ts paralel bir görevde yazılıyor. Çakışmamak için
 * burada küçük bir yerel yardımcı duruyor; public-api.ts birleştiğinde
 * bu blok silinip oradaki yardımcı çağrılacak.
 * ---------------------------------------------------------------------- */

/*
 * Backend adresi TEK KAYNAKTAN gelir (lib/auth.ts → API_BASE_URL).
 *
 * Burada daha önce ayni ifade yeniden yazilmisti. Ayni degerin uc dosyada
 * tekrarlanmasi, launchSettings.json'daki port (5105) ile bu deger (5199)
 * ayrismasina ve her sunucu-taraf fetch'in ECONNREFUSED almasina yol acti.
 * Tek export kalinca kayma imkansiz.
 */
const API_ORIGIN = API_BASE_URL;


type CatalogResult =
  | { state: "ok"; items: PublicProductListItem[] }
  | { state: "error"; message: string };

/**
 * "Ürün yok" ile "veri gelmedi" AYRI durumlardır.
 * İkisini birbirine karıştırmak, backend kapalıyken alıcıya "katalog boş"
 * demek olurdu — bu yanlış bilgidir.
 */
async function fetchCatalog(lang: string): Promise<CatalogResult> {
  try {
    const response = await fetch(
      `${API_ORIGIN}/api/public/products?lang=${encodeURIComponent(lang)}`,
      { cache: "no-store", headers: { Accept: "application/json" } },
    );

    if (!response.ok) {
      // Ayrıntı sunucu günlüğüne yazılır, alıcının ekranına DEĞİL.
      console.error(
        `[public/products] ${API_ORIGIN} → HTTP ${response.status}`,
      );
      return { state: "error", message: `HTTP ${response.status}` };
    }

    const items = (await response.json()) as PublicProductListItem[];

    /*
     * Görsel yolu backend'den GÖRELİ gelir ("/uploads/public/..."). <img src>
     * içine olduğu gibi konursa tarayıcı onu Next kökenine göre çözer ve 404
     * alır (ölçüldü). assetUrl tarayıcıya dönük kökeni ekler.
     */
    return {
      state: "ok",
      items: items.map((item) => ({
        ...item,
        coverImageUrl: item.coverImageUrl ? assetUrl(item.coverImageUrl) : null,
      })),
    };
  } catch (error) {
    // Adres günlüğe YAZILIR: "fetch failed" tek başına hangi porta
    // gidildiğini söylemiyor. Gerekçe için bkz. lib/public-api.ts.
    const reason = error instanceof Error ? error.message : "API'ye ulaşılamadı.";
    console.error(
      `[public/products] ${API_ORIGIN} → ${reason}` +
        (reason === "fetch failed"
          ? " — backend bu adreste çalışıyor mu? (API_BASE_URL)"
          : ""),
    );
    return { state: "error", message: reason };
  }
}

/* ── Sayfa ────────────────────────────────────────────────────────────── */

export default async function ProductCatalogPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const lang = resolveLocale((await searchParams).lang).code;

  // Katalog verisi ve çeviri paketi BİRBİRİNİ BEKLEMEZ.
  const [result, bundle] = await Promise.all([
    fetchCatalog(lang),
    loadBundle(lang),
  ]);

  /*
   * Çeviri okuyucusu. İkinci argüman koddaki Türkçe metindir: paket
   * alınamazsa (API kapalı) ekrana o basılır — sayfa hiçbir koşulda boş
   * kalmaz. Ayrıntı: lib/translations.ts
   */
  const tr = translator(bundle);

  return (
    <PublicShell lang={lang}><div>
      {/* Dolgu section'a taşındı: şerit ayarı dolguyu değiştirebilsin (kasa Sayfa-Basliklari §2). */}
      <PageHeaderStrip pageKey="products" className="bg-canvas px-6 py-20 md:py-24">
        <div className="mx-auto max-w-[1440px]">
          <p className="text-start text-[11px] font-semibold uppercase tracking-[0.08em] text-text-muted">
            <bdi>{tr("products.catalog.eyebrow", "Katalog")}</bdi>
          </p>

          {/* Fraunces — public başlık kuralı. */}
          <h1 className="mt-4 max-w-3xl text-start text-[34px] leading-[42px] font-semibold text-text-main md:text-[46px] md:leading-[56px]">
            <bdi>
              {tr("products.catalog.heading", "Taşköprü sarımsağı ürün kataloğu")}
            </bdi>
          </h1>

          {/*
            SINIF A — cümle sonu noktalaması. Kabuk Arapçada dir="rtl" alıyor
            ama bu paragraf Türkçe; bidi algoritması sondaki noktayı zayıf
            karakter sayıp satırın BAŞINA atıyor ("... yer alır." →
            ".... yer alır"). <bdi> paragrafı kendi yön hesabına kapatır.
            dir SABİTLENMİYOR: metin bir gün Arapçaya çevrildiğinde aynı
            sarmalayıcı onu kendiliğinden RTL çözer.
          */}
          <p className="mt-6 max-w-2xl text-start text-[16px] leading-7 text-text-muted">
            <bdi>
              {tr(
                "products.catalog.intro",
                "Ambalaj formatı, boy sınıfı ve net ağırlık aralığı yayınlanmış her ürün burada listelenir. Teknik belgeler ve yükleme bilgileri ürün sayfalarında yer alır.",
              )}
            </bdi>
          </p>

          <div className="mt-10 h-px w-24 bg-gold-accent" />
        </div>
      </PageHeaderStrip>

      <section className="bg-card">
        <div className="mx-auto max-w-[1440px] px-6 py-20 md:py-24">
          {result.state === "error" ? (
            <LoadFailure tr={tr} />
          ) : result.items.length === 0 ? (
            <EmptyCatalog tr={tr} />
          ) : (
            <>
              {/*
                SINIF B — sayaç rakamla BAŞLIYOR. Koşu güçlü bir L harfiyle
                başlamadığı için UBA W7 kuralı devreye giremiyor ve RTL kapta
                "7 ürün" → "ürün 7" olarak TERS okunuyor: alıcı adedi yanlış
                yerde görür. Sayı ile birim AYRI metin düğümü olduğundan ikisi
                TEK bir <bdi> içinde olmalı; ayrı ayrı sarılırlarsa sıra yine
                bozulur. dir="ltr" SABİTLENİR, çünkü adet değeri her dilde
                LTR okunmalıdır (SpecTable'daki değer hücreleriyle aynı gerekçe).
              */}
              <p className="text-start text-[13px] text-text-muted">
                <bdi dir="ltr">
                  {new Intl.NumberFormat("tr-TR").format(result.items.length)}{" "}
                  {tr("products.catalog.count.unit", "ürün")}
                </bdi>
              </p>

              {/* 1 / 2 / 3 kolon — kırılma noktaları globals.css'te:
                  sm 390 · md 900 · lg 1280 */}
              <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {result.items.map((product) => (
                  <ProductCard
                    key={product.slug}
                    product={product}
                    lang={lang}
                    tr={tr}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </div></PublicShell>
  );
}

/**
 * Boş durum: yayınlanmış ürün yok.
 * SAHTE KART ÜRETİLMEZ — iskelet kart, "yakında" görseli, örnek ürün yok.
 */
function EmptyCatalog({ tr }: { tr: Tr }) {
  return (
    <div className="mx-auto max-w-xl py-16 text-center">
      <svg
        viewBox="0 0 48 48"
        aria-hidden="true"
        className="mx-auto h-12 w-12 text-text-faint"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinecap="square"
      >
        <rect x="6.5" y="12.5" width="35" height="27" />
        <path d="M6.5 20.5h35M17.5 12.5v-4h13v4" />
      </svg>

      <h2 className="mt-6 text-[22px] leading-8 font-semibold text-text-main">
        <bdi>{tr("products.catalog.empty.heading", "Katalog henüz yayınlanmadı")}</bdi>
      </h2>

      {/* Sınıf A — cümle sonundaki nokta RTL kapta satır başına kaçar. */}
      <p className="mt-3 text-[14px] leading-6 text-text-muted">
        <bdi>
          {tr(
            "products.catalog.empty.body",
            "Ürünler yönetim panelinden yayına alındığında burada listelenecek.",
          )}
        </bdi>
      </p>
    </div>
  );
}

/** Yükleme hatası — boş durumdan ayrı, çünkü sebebi ve çözümü farklı. */
function LoadFailure({ tr }: { tr: Tr }) {
  return (
    <div className="mx-auto max-w-xl py-16 text-center">
      <h2 className="text-[22px] leading-8 font-semibold text-text-main">
        <bdi>
          {tr("products.catalog.error.heading", "Katalog şu anda görüntülenemiyor")}
        </bdi>
      </h2>

      {/* Sınıf A — iki cümlenin de noktalaması RTL kapta kayar; <bdi> izole eder. */}
      <p className="mt-3 text-[14px] leading-6 text-text-muted">
        <bdi>
          {tr(
            "products.catalog.error.body",
            "Ürün verisi alınamadı. Lütfen birazdan tekrar deneyin; sorun sürerse bizimle iletişime geçebilirsiniz.",
          )}
        </bdi>
      </p>

      {/*
       * Ham hata metni ALICIYA GÖSTERİLMEZ. "HTTP 500" ya da bir Node ağ
       * hatası, müşterinin alıcısına hiçbir şey anlatmaz; yalnızca altyapı
       * hakkında bilgi sızdırır ve siteyi kırık gösterir. Ayrıntı sunucu
       * günlüğüne yazılır (aşağıdaki çağrı), ekranda kalmaz.
       */}
    </div>
  );
}
