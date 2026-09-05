import type { QuoteRequestStatusHistoryEntry } from "@/lib/api-types";
import { StatusPill } from "../StatusPill";
import { formatDateTime } from "./format";
import { EmptyText } from "./ReadOnlyField";

/**
 * Durum geçiş çizelgesi — talebin kim tarafından, ne zaman nereye taşındığı.
 *
 * SIRA ESKİDEN YENİYE: çizelge bir yaşam öyküsüdür, sondan başa okunmaz.
 * En alttaki satır kaydın BUGÜNKÜ hâlidir ve ray üzerindeki noktası dolu
 * gösterilir; geçmiş adımlar içi boş halka.
 *
 * ⚠ `changedByUserFullName` null olabilir ve bu bir hata değildir: web
 * formundan gelen ilk kayıt anonimdir, eski kayıtlarda da kullanıcı bağı
 * bulunmayabilir. Bu durumda "Sistem" gibi bir isim UYDURULMAZ — "—" durur.
 */
export function StatusTimeline({
  entries,
}: {
  entries: QuoteRequestStatusHistoryEntry[];
}) {
  if (entries.length === 0) {
    return (
      <p className="rounded border border-border-light px-4 py-8 text-center text-[13px] text-text-muted">
        Bu talep için durum geçişi kaydedilmemiş.
      </p>
    );
  }

  // Kopya üzerinde sıralanır: prop dizisini yerinde çevirmek, aynı diziyi
  // paylaşan başka bir bölümün sırasını da sessizce değiştirirdi.
  const ordered = [...entries].sort((a, b) => {
    const left = new Date(a.createdAt).getTime();
    const right = new Date(b.createdAt).getTime();

    // Geçersiz tarih varsa id'ye düşülür — sıralama sessizce rastgele olmasın.
    if (Number.isNaN(left) || Number.isNaN(right) || left === right) {
      return a.id - b.id;
    }
    return left - right;
  });

  return (
    <ol className="relative space-y-0">
      {ordered.map((entry, index) => {
        const isLast = index === ordered.length - 1;
        const when = formatDateTime(entry.createdAt);

        return (
          <li key={entry.id} className="relative flex gap-4 pb-6 last:pb-0">
            {/* Ray: son satırda çizgi çizilmez, çizelge orada biter. */}
            <div className="flex w-4 shrink-0 flex-col items-center">
              <span
                aria-hidden
                className={[
                  "mt-1.5 size-2 shrink-0 rounded-full border",
                  isLast
                    ? "border-sage-deep bg-sage-deep"
                    : "border-border-light bg-card",
                ].join(" ")}
              />
              {!isLast && (
                <span
                  aria-hidden
                  className="mt-1 w-px flex-1 bg-border-light"
                />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                {entry.fromStatus === null ? (
                  <span className="text-[12px] text-text-muted">
                    Kayıt oluşturuldu
                  </span>
                ) : (
                  <>
                    <StatusPill status={entry.fromStatus} />
                    <span aria-hidden className="text-[12px] text-text-faint">
                      →
                    </span>
                    <span className="sr-only">durumundan</span>
                  </>
                )}

                <StatusPill status={entry.toStatus} />

                {isLast && (
                  <span className="text-[11px] uppercase tracking-[0.06em] text-text-muted">
                    güncel
                  </span>
                )}
              </div>

              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-text-muted">
                <span className="tabular-nums">
                  {when ?? <EmptyText hint="Zaman damgası okunamadı" />}
                </span>
                <span aria-hidden className="text-text-faint">
                  ·
                </span>
                <span>
                  {entry.changedByUserFullName ?? (
                    <EmptyText hint="Kullanıcı bağı yok — web formundan gelen kayıt ya da eski veri" />
                  )}
                </span>
              </p>

              {entry.note && (
                <p className="mt-2 whitespace-pre-wrap break-words rounded border border-border-light bg-surface-subtle px-3 py-2 text-[12px] leading-5 text-text-main">
                  {entry.note}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
