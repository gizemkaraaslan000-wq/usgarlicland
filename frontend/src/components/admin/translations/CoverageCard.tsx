import type { LanguageCoverage, TranslationCoverage } from "@/lib/api-types";
import { RtlBadge, languageLabelTr } from "./TranslationStatusPill";

/**
 * Dil kapsama kartı.
 *
 * TASARIM KARARI (MetricStrip ile aynı gerekçe): dört ayrı kart değil, TEK beyaz
 * kart dört hücreye bölünmüş. Havada duran dört kutu şablon panellerinin
 * imzasıdır; tek kart + 1px ayraç hücreleri optik olarak hizalar ve dört dilin
 * ilerlemesi tek bakışta KARŞILAŞTIRILABİLİR olur — kartın tek işi budur.
 *
 * Metre sayaç animasyonu yapmaz (DESIGN_SYSTEM.md §10).
 */

const numberFormat = new Intl.NumberFormat("tr-TR");

export function CoverageCard({
  coverage,
  error,
}: {
  coverage: TranslationCoverage | null;
  error?: string;
}) {
  if (!coverage) {
    return (
      <section className="rounded border border-border-light bg-card p-6">
        <p className="text-[13px] font-medium text-status-danger-fg">
          Kapsama verisi yüklenemedi
        </p>
        <p className="mt-2 rounded border border-border-light bg-surface-subtle p-3 font-mono text-[11px] text-text-muted">
          {error ?? "Bilinmeyen hata."}
        </p>
      </section>
    );
  }

  return (
    <section
      aria-label="Dil kapsaması"
      className="overflow-hidden rounded border border-border-light bg-card"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
        {coverage.languages.map((language, index) => (
          <CoverageCell
            key={language.languageCode}
            language={language}
            isSource={language.languageCode === coverage.sourceLanguageCode}
            /* Ayraçlar YALNIZCA hücreler arasında; kart kenarında çift çizgi olmaz. */
            className={[
              index > 0 ? "border-row-rule sm:border-l" : "",
              "sm:[&:nth-child(2n+1)]:border-l-0",
              "sm:[&:nth-child(n+3)]:border-t",
              "xl:[&:nth-child(2n+1)]:border-l xl:[&:nth-child(4n+1)]:border-l-0",
              "xl:[&:nth-child(n+3)]:border-t-0",
            ].join(" ")}
          />
        ))}
      </div>
    </section>
  );
}

function CoverageCell({
  language,
  isSource,
  className,
}: {
  language: LanguageCoverage;
  isSource: boolean;
  className: string;
}) {
  const label = languageLabelTr(language.languageCode, language.nativeName);

  return (
    <div className={`px-6 py-5 ${className}`}>
      <div className="flex items-center gap-2">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-text-main">
          {language.languageCode.toUpperCase()}
        </span>
        <span className="truncate text-[12px] text-text-muted">{label}</span>

        {language.isRtl && <RtlBadge className="ms-auto" />}
        {isSource && !language.isRtl && (
          <span className="ms-auto text-[10px] font-semibold uppercase tracking-[0.06em] text-text-muted">
            Kaynak
          </span>
        )}
      </div>

      <p className="mt-3 text-[15px] font-semibold tabular-nums text-text-main">
        {numberFormat.format(language.translatedCount)}
        <span className="mx-1 font-normal text-text-muted">/</span>
        {numberFormat.format(language.totalKeys)}
        <span className="mx-1.5 font-normal text-border-light">·</span>
        <span>%{language.completionPercent}</span>
      </p>

      {/* 6px metre. Yüzde SUNUCUDA hesaplanıyor (LanguageCoverageDto yorumu) —
          burada yeniden bölme yapılmaz, iki ekran farklı yuvarlamasın. */}
      <div
        role="img"
        aria-label={`${label} kapsaması yüzde ${language.completionPercent}`}
        className="mt-2.5 h-1.5 w-full overflow-hidden rounded-[2px] bg-row-rule"
      >
        <div
          className="h-full rounded-[2px] bg-sage-deep"
          style={{ width: `${Math.min(100, Math.max(0, language.completionPercent))}%` }}
        />
      </div>

      <p className="mt-2 text-[12px]">
        {language.missingCount > 0 ? (
          <span className="text-status-warning-fg">
            {numberFormat.format(language.missingCount)} dize eksik
          </span>
        ) : language.outdatedCount > 0 ? (
          <span className="text-status-warning-fg">
            {numberFormat.format(language.outdatedCount)} dize güncel değil
          </span>
        ) : language.needsReviewCount > 0 ? (
          /*
           * Onay bekleyen KARŞILANMIŞ SAYILMAZ.
           *
           * Public paket yalnızca Approved yayınlar; NeedsReview'de kalan bir
           * dize sitede kaynak dile düşer. Bu satır önce yalnızca eksik ve
           * eskimişe bakıyordu, dolayısıyla 311 dizesi onay bekleyen İngilizce
           * için "Tüm dizeler karşılandı" yazıyordu — çevirmene yapacak iş
           * kalmadığını söylüyordu, oysa asıl iş buydu.
           */
          <span className="text-status-warning-fg">
            {numberFormat.format(language.needsReviewCount)} dize onay bekliyor
          </span>
        ) : (
          <span className="text-text-muted">Tüm dizeler karşılandı</span>
        )}
      </p>
    </div>
  );
}
