import { cache } from "react";
import {
  assetUrl,
  getPublicPageHeaders,
  type PageHeaderColor,
  type PageHeaderKey,
} from "@/lib/public-api";

/**
 * Sayfa başlık şeridi — kasa: Sayfa-Basliklari.
 *
 * Her liste sayfasının giriş bölümü (üst etiket + h1 + açıklama) bunun
 * İÇİNE yazılır. İçerik sayfanın kendisinde kalır: başlık metni çeviri
 * anahtarından gelir (§11), h1 sayfada tektir (§9). Bu bileşen yalnızca
 * zemini, metin tonunu, kenarlığı, gölgeyi, genişliği ve dolguyu uygular.
 *
 * ── VARSAYILAN (§4.2) ────────────────────────────────────────────────────
 * Uç yanıt vermezse ya da anahtarın kaydı yoksa `className` (sayfanın kendi
 * görünümü) aynen kullanılır — boş şerit veya hata yok.
 *
 * ── STİLE HAM METİN GİRMEZ (§4.3) ────────────────────────────────────────
 * Renk bir palet JETONU; sınıfa bu dosyadaki sabit eşlemeyle çevrilir.
 * Görsel adresi `url()` içine JSON kaçışıyla girer.
 */

/** İstek başına tek çağrı; aynı sayfada birden çok kez çağrılsa da. */
const loadHeaders = cache(() => getPublicPageHeaders());

const BACKGROUND: Record<PageHeaderColor, string> = {
  Canvas: "bg-canvas",
  Card: "bg-card",
  Subtle: "bg-surface-subtle",
  SageDeep: "bg-sage-deep",
};

const BORDER = {
  None: "",
  Line: "border-b border-border-light",
  Gold: "border-b border-gold-accent",
} as const;

export async function PageHeaderStrip({
  pageKey,
  className,
  children,
}: {
  pageKey: PageHeaderKey;
  /** Sayfanın kendi giriş bölümü sınıfları — ayar yoksa aynen kullanılır. */
  className: string;
  children: React.ReactNode;
}) {
  const setting = (await loadHeaders())?.find((h) => h.key === pageKey) ?? null;

  if (!setting) {
    return <section className={className}>{children}</section>;
  }

  const isImage = setting.backgroundKind === "Image" && setting.backgroundUrl !== null;
  const background = isImage ? "" : BACKGROUND[setting.backgroundColor];

  /*
   * Sayfanın kendi sınıflarından ZEMİN ve (dolgu ayarlıysa) DİKEY DOLGU
   * çıkarılır; yatay boşluk ve kırılım davranışı korunur.
   */
  const pageClasses = className
    .split(/\s+/)
    .filter((c) => !/^bg-/.test(c))
    .filter((c) => setting.paddingY === null || !/^(md:)?p[tby]-/.test(c))
    .join(" ");

  const padding =
    setting.paddingY === null
      ? undefined
      : { paddingTop: setting.paddingY, paddingBottom: setting.paddingY };

  const imageStyle = isImage
    ? {
        backgroundImage: `url(${JSON.stringify(assetUrl(setting.backgroundUrl!))})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }
    : undefined;

  /*
   * Görsel üzerinde metin okunabilsin diye perde: açık metne koyu, koyu metne
   * açık perde. Şerit görseli dekoratiftir (§9) — `<img>` değil, alt metin yok.
   */
  const scrim = isImage ? (
    <span
      aria-hidden="true"
      className={`absolute inset-0 ${setting.textTone === "Light" ? "bg-black/55" : "bg-white/70"}`}
    />
  ) : null;

  /*
   * Ton İÇERİĞE uygulanır, şeridin kendisine DEĞİL: tonun yeniden tanımladığı
   * değişkenler (ör. --color-sage-deep) şeridin zemin ve kenarlık sınıfını da
   * değiştiriyordu — derin adaçayı zemin şampanya sarısına dönüyordu (ölçüldü).
   */
  const tone = setting.textTone === "Light" ? "light" : undefined;
  const shadow = setting.hasShadow ? "shadow-md" : "";

  if (setting.isFullWidth) {
    return (
      <section
        style={{ ...padding, ...imageStyle }}
        className={`relative ${pageClasses} ${background} ${BORDER[setting.border]} ${shadow}`}
      >
        {scrim}
        <div data-header-tone={tone} className="relative">{children}</div>
      </section>
    );
  }

  // Kapsayıcı içinde: zemin sayfa zemininde kalır, şerit ortalanmış bir kutu olur.
  const boxBorder = {
    None: "",
    Line: "border border-border-light",
    Gold: "border border-gold-accent",
  }[setting.border];

  return (
    <section className="bg-canvas px-6 py-8 md:py-10">
      <div
        style={{ ...padding, ...imageStyle }}
        className={`relative mx-auto max-w-[1440px] overflow-hidden rounded-lg ${pageClasses.replace(/\bpx-6\b/, "px-6 md:px-10")} ${background} ${boxBorder} ${shadow}`}
      >
        {scrim}
        <div data-header-tone={tone} className="relative">{children}</div>
      </div>
    </section>
  );
}
