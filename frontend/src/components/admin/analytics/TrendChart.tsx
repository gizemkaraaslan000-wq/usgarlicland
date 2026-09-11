import type { TrendPoint } from "@/lib/api-types";

/**
 * Talep eğilimi — sütun grafiği.
 *
 * ── NEDEN SVG DEĞİL, HTML ─────────────────────────────────────────────────
 * SVG'yi viewBox ile ölçeklemek yazıyı da ölçekler: 600 birimlik bir çizim
 * 375px telefonda küçülünce eksen etiketleri 6px'e iner. HTML sütunlar
 * (yükseklik yüzde, genişlik esnek) kapsayıcıya uyar, etiketler gerçek metin
 * kalır ve yatay kaydırma oluşmaz. Tek seri olduğu için legend YOK — başlık
 * neyin çizildiğini söylüyor.
 *
 * ── İŞARET ÖLÇÜLERİ ──────────────────────────────────────────────────────
 *  • sütun en fazla 24px, 4px yuvarlak tepe, taban düz
 *  • ızgara: hairline, row-rule, kesiksiz — sessiz
 *  • yalnızca EN YÜKSEK sütun doğrudan etiketli; kalanı hover (title) ve
 *    ekran okuyucu tablosu taşır. Her noktaya sayı basmak okunmaz.
 *
 * Renk veriyi taşır (sage-deep), metin asla veri rengini giymez.
 */

interface Props {
  points: TrendPoint[];
  /** "hafta" | "ay" — etiket biçimini seçer. */
  granularity: "hafta" | "ay";
}

const AYLAR = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
const numberFormat = new Intl.NumberFormat("tr-TR");

/** "2026-09-07" → hafta: "7 Eyl", ay: "Eyl 26" (yıl yalnızca ocakta ve son noktada değil, kısa kalsın diye hep). */
function etiket(iso: string, granularity: "hafta" | "ay"): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const [, y, mo, d] = m;
  const ay = AYLAR[Number(mo) - 1] ?? mo;
  return granularity === "hafta" ? `${Number(d)} ${ay}` : `${ay} ${y.slice(2)}`;
}

/** Tam tarih — hover ve ekran okuyucu için. */
function uzunEtiket(iso: string, granularity: "hafta" | "ay"): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const [, y, mo, d] = m;
  return granularity === "hafta"
    ? `${Number(d)} ${AYLAR[Number(mo) - 1]} ${y} haftası`
    : `${AYLAR[Number(mo) - 1]} ${y}`;
}

/** Y ekseni için temiz üst sınır: 0→4, 5→5, 7→8, 23→25, 130→150. */
function tavan(max: number): number {
  if (max <= 4) return 4;
  const mag = 10 ** Math.floor(Math.log10(max));
  const adim = mag / 2;
  return Math.ceil(max / adim) * adim;
}

export function TrendChart({ points, granularity }: Props) {
  const max = Math.max(0, ...points.map((p) => p.count));
  const toplam = points.reduce((s, p) => s + p.count, 0);

  if (toplam === 0) {
    return (
      <EmptyTrend granularity={granularity} span={points.length} />
    );
  }

  const ust = tavan(max);
  const ticks = [ust, ust / 2, 0];
  const maxIndex = points.findIndex((p) => p.count === max);

  return (
    <figure>
      <div className="relative">
        {/* ── Izgara: hairline, sessiz, kesiksiz ── */}
        {ticks.map((t) => (
          <div
            key={t}
            aria-hidden
            className="pointer-events-none absolute inset-x-0 flex items-center gap-2"
            style={{ bottom: `${(t / ust) * 100}%` }}
          >
            <span className="w-7 shrink-0 text-right text-[10px] tabular-nums leading-none text-text-faint">
              {numberFormat.format(t)}
            </span>
            <span className="h-px flex-1 bg-row-rule" />
          </div>
        ))}

        {/* ── Sütunlar ── */}
        <ol
          className="relative ms-9 flex h-40 items-end gap-1 sm:gap-2"
          aria-label="Dönem başına talep adedi"
        >
          {points.map((p, i) => {
            const yuzde = (p.count / ust) * 100;
            const enYuksek = i === maxIndex && p.count > 0;
            return (
              <li
                key={p.periodStart}
                className="relative flex h-full flex-1 flex-col items-center justify-end"
                title={`${uzunEtiket(p.periodStart, granularity)}: ${numberFormat.format(p.count)} talep`}
              >
                {/* Yalnızca en yüksek sütun doğrudan etiketlenir. */}
                {enYuksek && (
                  <span className="mb-1 text-[11px] font-semibold tabular-nums leading-none text-text-main">
                    {numberFormat.format(p.count)}
                  </span>
                )}
                <span
                  className="w-full max-w-6 rounded-t bg-sage-deep transition-[height] duration-300"
                  style={{ height: p.count === 0 ? "2px" : `${yuzde}%` }}
                  /* Sıfır dönem 2px'lik bir iz bırakır: "veri yok" ile "sıfır
                     talep" ekranda ayrışsın, boş dönem kaybolmasın. */
                  data-count={p.count}
                />
              </li>
            );
          })}
        </ol>

        {/* ── X ekseni ── dar ekranda her ikinci etiket gizlenir ki çakışmasın */}
        <ol className="ms-9 mt-2 flex gap-1 sm:gap-2" aria-hidden>
          {points.map((p, i) => (
            <li
              key={p.periodStart}
              className={[
                "flex-1 truncate text-center text-[10px] leading-none text-text-muted",
                i % 2 === 1 ? "invisible sm:visible" : "",
              ].join(" ")}
            >
              {etiket(p.periodStart, granularity)}
            </li>
          ))}
        </ol>
      </div>

      {/* Ekran okuyucu ve kopyalama için tablo görünümü — dataviz kuralı:
          grafik varsa tablo da vardır. */}
      <table className="sr-only">
        <caption>Dönem başına talep adedi</caption>
        <thead>
          <tr>
            <th scope="col">Dönem</th>
            <th scope="col">Talep</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.periodStart}>
              <td>{uzunEtiket(p.periodStart, granularity)}</td>
              <td>{p.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/**
 * Boş durum. Eksen yine çizilir: operatör 12 dönemlik bir pencereye baktığını
 * görsün — "grafik yüklenmedi" ile "hiç talep gelmedi" aynı şey değil.
 */
function EmptyTrend({ granularity, span }: { granularity: "hafta" | "ay"; span: number }) {
  return (
    <div className="flex h-40 flex-col items-center justify-center rounded border border-dashed border-border-light text-center">
      <p className="text-[13px] font-medium text-text-main">
        Bu pencerede talep yok
      </p>
      <p className="mt-1 max-w-xs text-[12px] leading-5 text-text-muted">
        Son {span} {granularity === "hafta" ? "haftada" : "ayda"} hiç teklif talebi
        gelmemiş. İlk talep düştüğünde sütunlar burada belirecek.
      </p>
    </div>
  );
}
