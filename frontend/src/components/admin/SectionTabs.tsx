import Link from "next/link";

/**
 * Detay ekranlarının bölüm sekmeleri.
 *
 * ── NEDEN URL SEKMESİ, İSTEMCİ STATE'İ DEĞİL ───────────────────────────────
 * Aktif sekme adres çubuğunda yaşar (`?bolum=lojistik`). Üç sonucu var:
 *  1. Sunucu bileşeni kalabiliriz — yalnızca açık sekmenin içeriği render
 *     edilir. useState ile yapılsaydı bütün bölümler her açılışta HTML'e
 *     yazılır, sekme yalnızca CSS ile gizlenirdi; ürün detayında bu, yedi
 *     bölümlük ~1100 satırlık ağacın tamamı demekti.
 *  2. Sekme paylaşılabilir: operatör meslektaşına "lojistiği eksik" derken
 *     doğrudan o sekmenin adresini yollar.
 *  3. Tarayıcının geri tuşu beklendiği gibi çalışır.
 *
 * ── JAVASCRIPT'SİZ ÇALIŞIR ────────────────────────────────────────────────
 * Sekmeler gerçek <a> bağlantısıdır. WAI-ARIA "tabs" deseni (role="tablist" +
 * ok tuşu gezinme) BİLİNÇLİ OLARAK kullanılmadı: o desen aynı belgede duran
 * panelleri varsayar ve klavye sözleşmesi (ok tuşları seçer, Tab çıkar) burada
 * yanlış olurdu — her sekme ayrı bir sayfa yüklüyor. Bu bir gezinme çubuğudur
 * ve öyle işaretlenir: <nav> + aria-current="page".
 */

export type SectionFill = "full" | "partial" | "empty";

export interface TabSection {
  id: string;
  label: string;
  /** Doluluk noktası — ürün detayında bölümün kaç alanı girilmiş. */
  fill?: SectionFill;
  /** Nokta üzerindeki açıklama; renk tek taşıyıcı olmasın diye ZORUNLU. */
  fillTitle?: string;
  /** Sekmenin sağındaki adet (satır sayısı, geçiş sayısı). */
  badge?: number;
}

interface Props {
  sections: TabSection[];
  activeId: string;
  /** Sekmenin adresini üretir. Sayfa kendi diğer parametrelerini korur. */
  buildHref: (sectionId: string) => string;
  /** Ekran okuyucu için çubuğun adı — "Ürün bölümleri", "Talep bölümleri". */
  label: string;
}

const numberFormat = new Intl.NumberFormat("tr-TR");

export function SectionTabs({ sections, activeId, buildHref, label }: Props) {
  return (
    <nav
      aria-label={label}
      /*
       * Dar ekranda sekmeler YAN YANA KAYAR, alta sarmaz. Sarma, yedi sekmede
       * üç satırlık bir blok yapıyor ve altındaki içeriği ekranın dışına
       * itiyordu. Kaydırma çubuğu gizli değil: overflow-x-auto ile taşan kısım
       * dokunmatikte parmakla, masaüstünde shift+tekerlekle gezilebilir.
       */
      className="-mx-6 overflow-x-auto border-b border-border-light px-6"
    >
      <ul className="flex min-w-max items-stretch gap-1">
        {sections.map((section) => {
          const isActive = section.id === activeId;

          return (
            <li key={section.id} className="relative">
              <Link
                href={buildHref(section.id)}
                aria-current={isActive ? "page" : undefined}
                // scroll={false}: sekme değişince sayfa başına zıplamak,
                // üstteki künye kartını okuyan operatörün yerini kaybettiriyor.
                scroll={false}
                className={[
                  "flex h-11 items-center gap-2 whitespace-nowrap px-3 text-[13px]",
                  "transition-colors duration-[120ms]",
                  "focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-[-2px]",
                  isActive
                    ? "font-semibold text-text-main"
                    : "text-text-muted hover:text-text-main",
                ].join(" ")}
              >
                {section.fill && section.fillTitle && (
                  <FillDot fill={section.fill} title={section.fillTitle} />
                )}

                <span>{section.label}</span>

                {section.badge !== undefined && (
                  <span
                    className={[
                      "rounded-badge px-1.5 py-0.5 text-[11px] tabular-nums",
                      isActive
                        ? "bg-sage-deep/12 text-text-main"
                        : "bg-surface-subtle text-text-muted",
                    ].join(" ")}
                  >
                    {numberFormat.format(section.badge)}
                  </span>
                )}
              </Link>

              {/*
                Aktif sekmenin altında 2px sage-deep ray. Sidebar'daki "seçili"
                hareketinin yatay hâli — panel aynı jesti iki yerde tekrarlar.
                Bağlantının İÇİNDE değil kardeşi: yükseklik hesabını bozmasın.
              */}
              {isActive && (
                <span
                  aria-hidden
                  className="absolute inset-x-0 bottom-0 h-[2px] bg-sage-deep"
                />
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * 6px doluluk noktası.
 * dolu = sage dolgu · kısmi = ochre dolgu · boş = içi boş, 1px halka.
 * "Boş" bilinçli olarak renksiz: kırmızıya benzeyen bir uyarı, henüz
 * toplanmamış veriyi hata gibi gösterirdi.
 */
function FillDot({ fill, title }: { fill: SectionFill; title: string }) {
  const style =
    fill === "full"
      ? "bg-sage-deep border-sage-deep"
      : fill === "partial"
        ? "bg-status-warning-fg border-status-warning-fg"
        : "border-border-light bg-transparent";

  return (
    <span
      title={title}
      aria-label={title}
      role="img"
      className={`size-1.5 shrink-0 rounded-full border ${style}`}
    />
  );
}

/**
 * Sekme çubuğu + açık bölümün gövdesi, tek kart içinde.
 *
 * Bölümlerin kendi başlık şeridi YOK: başlık zaten sekmede yazıyor, ikisini
 * birden basmak aynı kelimeyi iki kez okutur. Sekmede yer olmayan AÇIKLAMA
 * satırı burada, çubuğun hemen altında duruyor — "bu bölümde ne var"ı söyleyen
 * asıl cümle o.
 */
export function TabbedPanel({
  sections,
  activeId,
  buildHref,
  label,
  description,
  children,
}: Props & { description?: string; children: React.ReactNode }) {
  return (
    <section className="rounded border border-border-light bg-card">
      <div className="px-6">
        <SectionTabs
          sections={sections}
          activeId={activeId}
          buildHref={buildHref}
          label={label}
        />
      </div>

      {description && (
        <p className="border-b border-border-light px-6 py-3 text-[12px] text-text-muted">
          {description}
        </p>
      )}

      <div className="p-6">{children}</div>
    </section>
  );
}

/**
 * Adresten sekme okur. Tanınmayan değer İLK sekmeye düşer — elle yazılmış
 * `?bolum=zzz` boş bir ekran değil, varsayılan bölümü açar.
 */
export function resolveSection(
  raw: string | string[] | undefined,
  sections: readonly { id: string }[],
): string {
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim();
  const match = sections.find((section) => section.id === value);
  return match?.id ?? sections[0]?.id ?? "";
}
