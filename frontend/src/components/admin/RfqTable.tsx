import Link from "next/link";
import type { QuoteRequestListItem } from "@/lib/api-types";
import { StatusPill } from "./StatusPill";
import {
  formatDate,
  formatEur,
  formatNumber,
  VOLUME_UNIT_LABEL,
} from "./rfq/format";

/**
 * Teklif talepleri tablosu.
 *
 * Tablo craft kuralları (DESIGN_SYSTEM.md §5.1):
 *  • Başlık satırı BEYAZ — gri başlık bandı en belirgin şablon işaretidir
 *  • Satırlar 44px, aralarında yalnızca 1px #E4E8DC kural çizgisi
 *  • Zebra şerit YOK, dikey çizgi YOK
 *  • Sayısal sütunlar sağa hizalı ve tabular
 *  • Ülke bayrağı EMOJİ DEĞİL: Windows'ta tutarsız render eder. ISO kodu
 *    ince kenarlıklı bir chip olarak gösterilir; gerçek vektör bayrak
 *    varlıkları eklendiğinde bu chip onunla değişir.
 */

/*
 * Birim etiketleri, sayı/para/tarih biçimleyicileri TEK KAYNAKTAN gelir:
 * ./rfq/format.ts
 *
 * Bu dosyada daha önce aynı tanımların bir kopyası duruyordu ve ikisi çoktan
 * AYRIŞMIŞTI ("× 20ft" burada, "× 20 ft" orada). Aynı veri iki ekranda iki
 * farklı biçimde görünüyordu; tek kaynak bunu imkânsız kılar.
 *
 * format.ts değer yoksa null döndürür ("—" basmak çağıranın işidir), bu
 * yüzden aşağıda ?? "—" ile karşılanıyor.
 */

/** Talebin kaç gündür beklediği. Yaşlanma göstergesi operatörün ana sinyali. */
function ageInDays(iso: string): number | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;

  return Math.max(
    0,
    Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24)),
  );
}

function ageTone(days: number | null): string {
  if (days === null) return "text-text-muted";
  if (days > 7) return "text-status-danger-fg";
  if (days > 3) return "text-status-warning-fg";
  return "text-text-muted";
}

/** Tablo başlığı: 11px büyük harf, BEYAZ zemin — gri başlık bandı yok. */
function Th({
  children,
  className = "",
  align = "left",
}: {
  children: React.ReactNode;
  className?: string;
  align?: "left" | "right";
}) {
  return (
    <th
      scope="col"
      className={[
        "h-10 bg-card px-4 text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted",
        align === "right" ? "text-right" : "text-left",
        className,
      ].join(" ")}
    >
      {children}
    </th>
  );
}

/** Satır hücresi: 44px satır yüksekliğini besleyen dikey boşluk. */
function Td({
  children,
  align = "left",
}: {
  children: React.ReactNode;
  align?: "left" | "right";
}) {
  return (
    <td
      className={[
        "px-4 py-2.5 align-middle text-[13px]",
        align === "right" ? "text-right" : "text-left",
      ].join(" ")}
    >
      {children}
    </td>
  );
}

interface RfqTableProps {
  items: QuoteRequestListItem[];
  /**
   * Verilirse satırlar `${rowHrefBase}/${id}` adresine tıklanabilir olur.
   *
   * NEDEN OPSİYONEL: panel özeti (dashboard) tabloyu SALT OKUNUR gösteriyor —
   * orada satır bir yere gitmiyor. Liste ekranında ise satırın tamamı detaya
   * açılıyor. Fonksiyon değil düz metin taban: bileşen ileride istemciye
   * geçerse fonksiyon prop'u serileşmez, dize geçer.
   */
  rowHrefBase?: string;
}

export function RfqTable({ items, rowHrefBase }: RfqTableProps) {
  if (items.length === 0) return <RfqEmptyState />;

  return (
    <div className="scroll-x">
      <table className="w-full min-w-[1080px] border-collapse text-left">
        <thead>
          <tr className="border-b border-border-light">
            <Th className="w-[100px]">Tarih</Th>
            <Th className="w-[230px]">Firma</Th>
            <Th className="w-[120px]">Ülke</Th>
            <Th className="w-[90px]">Ürün</Th>
            <Th className="w-[100px]" align="right">
              Hacim
            </Th>
            <Th className="w-[150px]">Şartlar</Th>
            <Th className="w-[100px]" align="right">
              Teklif
            </Th>
            <Th className="w-[140px]">Durum</Th>
            <Th className="w-[60px]">Sahip</Th>
          </tr>
        </thead>

        <tbody>
          {items.map((item) => {
            const days = ageInDays(item.createdAt);

            return (
              <tr
                key={item.id}
                className={[
                  "border-b border-row-rule transition-colors last:border-b-0 hover:bg-surface-subtle",
                  // Genişletilmiş bağlantının hizalandığı kapsayıcı.
                  rowHrefBase ? "relative" : "",
                ].join(" ")}
              >
                <Td>
                  <span className="block text-text-main">
                    {formatDate(item.createdAt) ?? "—"}
                  </span>
                  <span className={`block text-[11px] ${ageTone(days)}`}>
                    {days === null ? "—" : `${days} gün`}
                  </span>
                </Td>

                <Td>
                  {rowHrefBase ? (
                    /* Görünür hedef firma adı, tıklama alanı satırın tamamı:
                       bağlantı ::after ile satıra yayılır. */
                    <Link
                      href={`${rowHrefBase}/${item.id}`}
                      className="block truncate rounded font-medium text-text-main after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2"
                    >
                      {item.companyLegalName}
                    </Link>
                  ) : (
                    <span className="block truncate font-medium text-text-main">
                      {item.companyLegalName}
                    </span>
                  )}
                  <span className="block truncate text-[11px] text-text-muted">
                    {item.contactPerson} ·{" "}
                    <span className="font-mono">{item.referenceNo}</span>
                  </span>
                </Td>

                <Td>
                  <span className="inline-flex items-center gap-2">
                    <span className="rounded-[2px] border border-border-light bg-surface-subtle px-1 py-px font-mono text-[10px] uppercase text-text-muted">
                      {item.countryIsoAlpha2}
                    </span>
                    <span className="truncate text-text-main">
                      {item.countryNameTr}
                    </span>
                  </span>
                </Td>

                <Td>
                  <span className="text-text-main">
                    {item.productCount === 0
                      ? "—"
                      : `${item.productCount} ürün`}
                  </span>
                </Td>

                <Td align="right">
                  <span className="tabular-nums text-text-main">
                    {formatNumber(item.volumeAmount)}{" "}
                    <span className="text-text-muted">
                      {VOLUME_UNIT_LABEL[item.volumeUnit] ?? item.volumeUnit}
                    </span>
                  </span>
                </Td>

                <Td>
                  <span className="truncate text-text-main">
                    {[item.incotermCode, item.dischargePortText]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </span>
                </Td>

                <Td align="right">
                  <span className="tabular-nums text-text-main">
                    {item.estimatedValueEur === null
                      ? "—"
                      : (formatEur(item.estimatedValueEur) ?? "—")}
                  </span>
                </Td>

                <Td>
                  <StatusPill status={item.status} />
                </Td>

                <Td>
                  {item.assignedUserInitials ? (
                    <span className="inline-flex size-6 items-center justify-center rounded-full bg-surface-subtle text-[10px] font-semibold text-text-muted">
                      {item.assignedUserInitials}
                    </span>
                  ) : (
                    <span className="text-[11px] text-text-faint">atanmadı</span>
                  )}
                </Td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Boş durum.
 *
 * İllüstrasyon veya maskot YOK (DESIGN_SYSTEM.md §10) — ince çizgili bir işaret,
 * bir cümle ve tek bir eylem. Panel boş olduğunda da ciddi durmalı.
 */
export function RfqEmptyState() {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <svg
        aria-hidden
        viewBox="0 0 48 48"
        className="size-10 text-border-light"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <rect x="8" y="10" width="32" height="28" rx="2" />
        <path d="M8 18h32M16 26h16M16 32h10" />
      </svg>

      <p className="mt-4 text-[15px] font-medium text-text-main">
        Henüz teklif talebi yok
      </p>
      <p className="mt-1 max-w-md text-[13px] text-text-muted">
        Public sitedeki teklif formu yayına alındığında gelen talepler burada
        listelenecek.
      </p>
    </div>
  );
}
