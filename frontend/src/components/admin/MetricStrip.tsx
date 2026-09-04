/**
 * Metrik şeridi.
 *
 * TASARIM KARARI: altı ayrı kart değil, TEK beyaz kart altı hücreye bölünmüş.
 * Havada duran altı kutu şablon panellerinin imzasıdır; tek kart + ince ayraç
 * hem daha sakin durur hem de hücreleri optik olarak hizalar.
 *
 * Sayaç animasyonu YOKTUR. Rakamlar tabular hizalıdır (globals.css base katmanı).
 */

export interface Metric {
  /** 11px büyük harf overline */
  label: string;
  /** Ana değer. Veri kaynağı yoksa "—" geçilir. */
  value: string;
  /** Değerin yanındaki küçük birim */
  unit?: string;
  /** Değerin altındaki açıklama satırı */
  hint?: string;
  /** Açıklamanın vurgu rengi */
  tone?: "default" | "warning" | "muted";
  /** Bu metriğin arkasında gerçek bir uç yoksa işaretlenir. */
  unavailable?: boolean;
}

const TONE_CLASS: Record<NonNullable<Metric["tone"]>, string> = {
  default: "text-text-muted",
  warning: "text-status-warning-fg",
  muted: "text-text-faint",
};

export function MetricStrip({ metrics }: { metrics: Metric[] }) {
  return (
    <section
      aria-label="Özet göstergeler"
      className="overflow-hidden rounded border border-border-light bg-card"
    >
      <div className="grid grid-cols-1 divide-y divide-row-rule sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-3 xl:grid-cols-6">
        {metrics.map((metric, index) => (
          <div
            key={metric.label}
            className={[
              "px-6 py-5",
              // Ayraçlar yalnızca hücreler arasında; kenarlarda çift çizgi olmaz.
              index > 0 ? "border-row-rule sm:border-l" : "",
              "sm:[&:nth-child(2n+1)]:border-l-0",
              "lg:[&:nth-child(2n+1)]:border-l lg:[&:nth-child(3n+1)]:border-l-0",
              "xl:[&:nth-child(3n+1)]:border-l xl:[&:nth-child(6n+1)]:border-l-0",
              "sm:[&:nth-child(n+3)]:border-t lg:[&:nth-child(n+4)]:border-t xl:[&:nth-child(n)]:border-t-0",
            ].join(" ")}
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
              {metric.label}
            </p>

            <p className="mt-2 flex items-baseline gap-1.5">
              <span
                className={[
                  "text-[32px] font-semibold leading-9 tracking-[-0.02em]",
                  metric.unavailable ? "text-text-faint" : "text-text-main",
                ].join(" ")}
              >
                {metric.value}
              </span>
              {metric.unit && (
                <span className="text-[15px] font-medium text-text-muted">
                  {metric.unit}
                </span>
              )}
            </p>

            {metric.hint && (
              <p
                className={`mt-1.5 text-[12px] ${TONE_CLASS[metric.tone ?? "default"]}`}
              >
                {metric.hint}
              </p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
