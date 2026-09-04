import { EmptyValue } from "./FormField";

/**
 * Paylaşılan çeşit özellikleri bloğu.
 *
 * NEDEN GÖRSEL OLARAK FARKLI: bu alanlar ürüne ait DEĞİL, çeşide ait. Aynı
 * beyaz kart içinde beyaz input olarak dursaydı operatör buradaki bir değeri
 * değiştirdiğinde yalnız bu SKU'yu düzenlediğini sanırdı — oysa kayıt yedi
 * ürünün ortak referansı. Zemin, kenarlık ve kilit ikonu bu yüzden var.
 *
 * Değerler API'den (ProductDetailDto.varietalSpecification) gelir; burada
 * sabit yazılmış tek bir sayı yoktur.
 */

/** Backend: VarietalSpecificationDto (USGarlicLand.Application.Catalog). */
export interface VarietalSpecification {
  id: number;
  name: string;
  botanicalName: string | null;
  bulbDiameterMinMm: number | null;
  bulbDiameterMaxMm: number | null;
  bulbWeightMinG: number | null;
  bulbWeightMaxG: number | null;
  clovesPerBulbMin: number | null;
  clovesPerBulbMax: number | null;
  protectiveScalesMin: number | null;
  protectiveScalesMax: number | null;
  avgCloveWeightMinG: number | null;
  avgCloveWeightMaxG: number | null;
  shelfLifeMinMonths: number | null;
  shelfLifeMaxMonths: number | null;
  bulbScaleColor: string | null;
  cloveScaleColor: string | null;
  fleshColor: string | null;
  anthocyaninLevel: string | null;
  aromaProfile: string | null;
  dryMatterLevel: string | null;
  transportResistance: string | null;
}

const numberFormat = new Intl.NumberFormat("tr-TR");

/** Aralığı tek dizeye çevirir. Tek uç doluysa onu gösterir, ikisi de boşsa null. */
function range(
  min: number | null,
  max: number | null,
  unit: string,
): string | null {
  if (min === null && max === null) return null;
  if (min !== null && max !== null && min !== max) {
    return `${numberFormat.format(min)}–${numberFormat.format(max)} ${unit}`;
  }
  return `${numberFormat.format((min ?? max) as number)} ${unit}`;
}

/** Kilit ikonu — ince çizgi, ikon kütüphanesi bağımlılığı getirmemek için satır içi. */
function LockIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      className="size-4 shrink-0 text-[#5A6250]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
    >
      <rect x="3.25" y="7" width="9.5" height="6.5" rx="1.25" />
      <path d="M5.75 7V5a2.25 2.25 0 0 1 4.5 0v2" />
    </svg>
  );
}

/**
 * Tek satır. Hover'da beliren "Bu üründe geçersiz kıl" butonu GÖRSELDİR:
 * override ucu (VarietalOverride) henüz yazılmadı, bu yüzden buton aria-disabled
 * ile işaretlenir ve hiçbir şey yapmaz — tıklayınca sessizce hiçbir şey olmayan
 * bir buton, olmadığını söyleyen bir butondan daha kötüdür.
 */
function SpecRow({ term, value }: { term: string; value: string | null }) {
  return (
    <div className="group flex items-baseline justify-between gap-4 border-b border-[#DDE3D3] py-2 last:border-b-0">
      <dt className="shrink-0 text-[12px] text-text-muted">{term}</dt>

      <dd className="flex min-w-0 flex-1 items-baseline justify-end gap-3">
        <button
          type="button"
          aria-disabled="true"
          title="Çeşit özelliğini ürün bazında geçersiz kılma bu turda bağlı değil"
          className="rounded px-1.5 py-0.5 text-[11px] text-sage-deep opacity-0 transition-opacity duration-[120ms] group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2"
        >
          Bu üründe geçersiz kıl
        </button>

        <span className="text-right text-[13px] text-text-main">
          {value ?? <EmptyValue hint="Çeşit kaydında bu alan boş" />}
        </span>
      </dd>
    </div>
  );
}

export function InheritedSpecBlock({
  spec,
}: {
  spec: VarietalSpecification | null;
}) {
  if (!spec) {
    return (
      <div
        className="rounded border p-6"
        style={{ backgroundColor: "var(--color-inherited-bg)", borderColor: "var(--color-inherited-border)" }}
      >
        <p className="text-[13px] text-text-main">
          Bu ürüne bağlı çeşit tanımı dönmedi.
        </p>
        <p className="mt-1 text-[12px] text-text-muted">
          Ürün detayı <span className="font-mono">varietalSpecification</span>{" "}
          alanını boş gönderdi; burada gösterilecek paylaşılan özellik yok.
        </p>
      </div>
    );
  }

  const numeric: [string, string | null][] = [
    ["Baş çapı", range(spec.bulbDiameterMinMm, spec.bulbDiameterMaxMm, "mm")],
    ["Baş ağırlığı", range(spec.bulbWeightMinG, spec.bulbWeightMaxG, "g")],
    ["Diş sayısı", range(spec.clovesPerBulbMin, spec.clovesPerBulbMax, "adet")],
    [
      "Koruyucu kabuk",
      range(spec.protectiveScalesMin, spec.protectiveScalesMax, "kat"),
    ],
    [
      "Ortalama diş ağırlığı",
      range(spec.avgCloveWeightMinG, spec.avgCloveWeightMaxG, "g"),
    ],
    ["Raf ömrü", range(spec.shelfLifeMinMonths, spec.shelfLifeMaxMonths, "ay")],
  ];

  const qualitative: [string, string | null][] = [
    ["Baş kabuk rengi", spec.bulbScaleColor],
    ["Diş kabuk rengi", spec.cloveScaleColor],
    ["Et rengi", spec.fleshColor],
    ["Antosiyan düzeyi", spec.anthocyaninLevel],
    ["Koku profili", spec.aromaProfile],
    ["Kuru madde", spec.dryMatterLevel],
    ["Taşımaya dayanıklılık", spec.transportResistance],
  ];

  return (
    <div
      className="rounded border"
      style={{ backgroundColor: "var(--color-inherited-bg)", borderColor: "var(--color-inherited-border)" }}
    >
      <header className="flex flex-wrap items-center gap-2 border-b border-[var(--color-inherited-border)] px-5 py-3">
        <LockIcon />
        <h3 className="text-[13px] font-semibold text-text-main">
          Paylaşılan çeşit özellikleri · tüm ürünlerde ortak
        </h3>
        <span className="ml-auto font-mono text-[11px] text-text-muted">
          {spec.name}
          {spec.botanicalName ? ` · ${spec.botanicalName}` : ""}
        </span>
      </header>

      <div className="grid grid-cols-1 gap-x-8 px-5 py-3 md:grid-cols-2">
        <dl>
          {numeric.map(([term, value]) => (
            <SpecRow key={term} term={term} value={value} />
          ))}
        </dl>

        <dl>
          {qualitative.map(([term, value]) => (
            <SpecRow key={term} term={term} value={value} />
          ))}
        </dl>
      </div>

      <p className="border-t border-[var(--color-inherited-border)] px-5 py-3 text-[11px] text-text-muted">
        Bu değerler ürüne kopyalanmaz, referansla taşınır. Burada yapılacak bir
        değişiklik çeşidi kullanan tüm SKU&apos;ları etkiler; bu yüzden alan
        salt okunurdur.
      </p>
    </div>
  );
}
