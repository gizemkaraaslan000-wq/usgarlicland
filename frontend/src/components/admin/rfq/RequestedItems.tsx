import Link from "next/link";
import type { QuoteRequestItem } from "@/lib/api-types";
import { formatVolume } from "./format";
import { EmptyText } from "./ReadOnlyField";

/**
 * Talep edilen ürün satırları.
 *
 * ⚠ ÜRÜN ADI YOKTUR VE UYDURULMAZ. Ad dört dilde TranslationKey üzerinden
 * çözülür; QuoteRequestItemDto yalnızca SKU ve slug taşır. SKU burada ürünün
 * KİMLİĞİDİR — bu yüzden mono, birinci sütunda ve ürün kaydına bağlantılı.
 *
 * Tablo kuralları (DESIGN_SYSTEM.md §5.1): başlık satırı BEYAZ, 40px; satır
 * arasında yalnızca 1px kural çizgisi; zebra şerit ve dikey çizgi yok; sayısal
 * sütun sağa hizalı ve tabular.
 */
export function RequestedItems({ items }: { items: QuoteRequestItem[] }) {
  if (items.length === 0) {
    return (
      <div className="rounded border border-border-light px-4 py-8 text-center">
        <p className="text-[13px] text-text-muted">
          Bu talepte ürün satırı yok.
        </p>
        <p className="mt-1 text-[12px] text-text-faint">
          Alıcı formda ürün seçmeden yalnızca hacim ve serbest metin
          bırakmış olabilir; özel istekler bölümüne bakın.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="scroll-x rounded border border-border-light">
        <table className="w-full min-w-[720px] border-collapse text-left">
          <thead>
            <tr className="border-b border-border-light">
              <th
                scope="col"
                className="h-10 bg-card px-4 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted"
              >
                SKU
              </th>
              <th
                scope="col"
                className="h-10 bg-card px-4 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted"
              >
                Slug
              </th>
              <th
                scope="col"
                className="h-10 bg-card px-4 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted"
              >
                Talep edilen hacim
              </th>
              <th
                scope="col"
                className="h-10 bg-card px-4 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted"
              >
                Satır notu
              </th>
            </tr>
          </thead>

          <tbody>
            {items.map((item) => {
              const volume = formatVolume(item.requestedVolume, item.volumeUnit);

              return (
                <tr
                  key={item.id}
                  className="border-b border-row-rule transition-colors last:border-b-0 hover:bg-surface-subtle"
                >
                  <td className="px-4 py-2.5 align-middle">
                    <Link
                      href={`/admin/products/${item.productId}`}
                      className="rounded font-mono text-[13px] font-medium text-sage-deep underline-offset-2 transition-colors duration-[120ms] hover:underline focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2"
                    >
                      {item.productSku}
                    </Link>
                  </td>

                  <td className="px-4 py-2.5 align-middle text-[13px] text-text-main">
                    {item.productSlug}
                  </td>

                  <td className="px-4 py-2.5 text-right align-middle text-[13px] tabular-nums text-text-main">
                    {volume ?? (
                      <EmptyText hint="Bu satır için ayrı hacim girilmemiş; talebin toplam hacmi geçerlidir" />
                    )}
                  </td>

                  <td className="max-w-[280px] px-4 py-2.5 align-middle text-[13px] text-text-main">
                    {item.notes ? (
                      <span className="block whitespace-pre-wrap break-words">
                        {item.notes}
                      </span>
                    ) : (
                      <EmptyText hint="Satır notu girilmemiş" />
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="text-[11px] text-text-muted">
        Ürün adı bilinçli olarak gösterilmiyor: ad dört dilde çeviri
        kataloğundan çözülür ve bu uçtan dönmez. Satırın kimliği SKU&apos;dur —
        ürün kaydına gitmek için SKU&apos;ya tıklayın.
      </p>
    </div>
  );
}
