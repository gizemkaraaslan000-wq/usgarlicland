/**
 * Yatay çubuk listesi — ürün, ülke ve dil dağılımı için ortak bileşen.
 *
 * Bu bir "grafik" olduğu kadar bir TABLODUR: her satırda etiket, çubuk ve
 * sayı yan yana. dataviz kuralının istediği tablo görünümü ayrı bir şey
 * değil, bileşenin kendisi. Tek seri (sage-deep), legend yok; büyüklük
 * çubuğun uzunluğunda, kimlik soldaki etikette, değer sağdaki sayıda —
 * hiçbir bilgi yalnızca renkle taşınmıyor.
 *
 * Çubuk kalınlığı 8px: liste satırında 24px'lik çubuk gürültü olur.
 * Yuvarlak uç veri tarafında, taban düz.
 */

export interface DemandRow {
  key: string;
  /** Ana etiket — ürün için slug, ülke için ad. */
  label: string;
  /** Soldaki mono rozet — SKU ya da ISO kodu. Yoksa rozet çizilmez. */
  code?: string;
  count: number;
}

interface Props {
  rows: DemandRow[];
  /** Yüzde paydası. Verilmezse satırların toplamı kullanılır. */
  total?: number;
  emptyTitle: string;
  emptyBody: string;
  /** Yüzde çubuğun ölçeği: satırların en büyüğü (default) mü, payda mı? */
  scale?: "max" | "total";
}

const numberFormat = new Intl.NumberFormat("tr-TR");

export function DemandBars({
  rows,
  total,
  emptyTitle,
  emptyBody,
  scale = "max",
}: Props) {
  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded border border-dashed border-border-light px-4 py-10 text-center">
        <p className="text-[13px] font-medium text-text-main">{emptyTitle}</p>
        <p className="mt-1 max-w-xs text-[12px] leading-5 text-text-muted">{emptyBody}</p>
      </div>
    );
  }

  const payda = total ?? rows.reduce((s, r) => s + r.count, 0);
  const enBuyuk = Math.max(...rows.map((r) => r.count));
  const olcek = scale === "total" ? payda : enBuyuk;

  return (
    <ol className="divide-y divide-row-rule">
      {rows.map((r) => {
        const pay = payda > 0 ? Math.round((r.count / payda) * 100) : 0;
        const genislik = olcek > 0 ? (r.count / olcek) * 100 : 0;

        return (
          <li
            key={r.key}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 py-2.5 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_auto]"
            title={`${r.label}: ${numberFormat.format(r.count)} talep (%${pay})`}
          >
            {/* Etiket — metin token'ı, veri rengi değil */}
            <div className="flex min-w-0 items-center gap-2">
              {r.code && (
                <span className="shrink-0 rounded-badge bg-surface-subtle px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-text-muted">
                  {r.code}
                </span>
              )}
              <span className="truncate text-[13px] text-text-main">{r.label}</span>
            </div>

            {/* Değer — sağa hizalı, tabular; dar ekranda etiketle aynı satırda */}
            <span className="text-end text-[13px] font-medium tabular-nums text-text-main sm:order-last">
              {numberFormat.format(r.count)}
              <span className="ms-1.5 text-[11px] font-normal text-text-muted">%{pay}</span>
            </span>

            {/* Çubuk — dar ekranda ikinci satıra iner ve tam genişlik alır */}
            <div
              className="col-span-2 h-2 overflow-hidden rounded-e bg-surface-subtle sm:col-span-1"
              role="img"
              aria-label={`${r.label} yüzde ${pay}`}
            >
              <div
                className="h-full rounded-e bg-sage-deep"
                style={{ width: `${Math.max(genislik, r.count > 0 ? 2 : 0)}%` }}
              />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
