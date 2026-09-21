import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { apiGet } from "@/lib/api";
import type {
  AssignableUser,
  AuthenticatedUser,
  QuoteRequestDetail,
} from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";
import { StatusPill } from "@/components/admin/StatusPill";
import {
  TabbedPanel,
  resolveSection,
  type TabSection,
} from "@/components/admin/SectionTabs";
import { DefinitionRow } from "@/components/admin/products/FormField";
import {
  BooleanBadge,
  EmptyText,
  IsoChip,
  ReadOnlyField,
} from "@/components/admin/rfq/ReadOnlyField";
import { RequestedItems } from "@/components/admin/rfq/RequestedItems";
import { StatusTimeline } from "@/components/admin/rfq/StatusTimeline";
import { RfqStatusForm } from "@/components/admin/rfq/RfqStatusForm";
import {
  FREQUENCY_LABEL,
  SHIPMENT_WINDOW_LABEL,
  SOURCE_LABEL,
  formatDate,
  formatDateTime,
  formatEur,
  formatNumber,
  formatPhone,
  safeExternalHref,
  volumeUnitLong,
} from "@/components/admin/rfq/format";

export const metadata: Metadata = {
  title: "Teklif talebi · US Garlic Land",
};

/**
 * Teklif talebi (RFQ) detay ekranı.
 *
 * EKRANIN İKİ YARISI VAR ve bu ayrım bilinçlidir:
 *
 *  • SOL — MÜŞTERİ BEYANI. Firma bilgileri, talep koşulları, ürün satırları ve
 *    KVKK onayı. Hepsi salt okunur; PUT gövdesi bu alanları zaten kabul etmiyor.
 *    Alıcının doldurduğu bir formu operatörün sonradan "düzeltmesi" kaydın
 *    delil değerini bozar.
 *
 *  • SAĞ — OPERATÖRÜN İŞİ. Durum, tahmini değer ve iç not. Tek yazılabilir
 *    bölüm burasıdır ve kendi istemci bileşenindedir.
 *
 * SOL YARI SEKMELİDİR (`?bolum=`). Altı bölüm alt alta dizildiğinde ekran üç
 * ekran boyu uzuyor ve operatör "özel istekler"i görmek için firma bilgilerini
 * her seferinde geçmek zorunda kalıyordu. SAĞ yarı sekmeye GİRMEZ: durum kartı
 * hangi bölüme bakılırsa bakılsın erişilebilir kalmalı — ekranın tek eylemi o.
 *
 * Veri her istekte tazedir (apiGet cache: no-store) ve kaydetmeden sonra
 * router.refresh() bu sunucu bileşenini yeniden çalıştırır.
 */

/** Sekme sırası okuma sırasıdır: kim → ne istiyor → hangi ürünler → notlar → kayıt. */
const RFQ_SECTION_META = [
  {
    id: "firma",
    label: "Firma",
    description: "Talebi gönderen tüzel kişi ve iletişim bilgileri.",
  },
  {
    id: "talep",
    label: "Talep",
    description: "Hacim, sıklık ve teslim koşulları.",
  },
  {
    id: "urunler",
    label: "Ürünler",
    description: "Alıcının seçtiği ürün satırları.",
  },
  {
    id: "ozel-istekler",
    label: "Özel istekler",
    description: "Serbest metin ve alıcının işaretlediği talepler.",
  },
  {
    id: "kvkk",
    label: "KVKK",
    description: "Kişisel verilerin işlenmesine verilen onayın kaydı.",
  },
  {
    id: "zaman-cizelgesi",
    label: "Zaman çizelgesi",
    description: "Durum geçişleri: nereden nereye, kim, ne zaman.",
  },
] as const;

export default async function QuoteRequestDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const quoteRequestId = Number(id);

  if (!Number.isInteger(quoteRequestId) || quoteRequestId <= 0) notFound();

  const [detailResult, meResult, assignableResult, params_] = await Promise.all([
    apiGet<QuoteRequestDetail>(`/api/quoterequests/${quoteRequestId}`),
    apiGet<AuthenticatedUser>("/api/auth/me"),
    // Atama listesi (Yöneticiler modülüyle geldi): aktif panel kullanıcıları.
    apiGet<AssignableUser[]>("/api/users/assignable"),
    searchParams,
  ]);

  const assignableUsers = assignableResult.ok ? assignableResult.data : null;

  const activeSection = resolveSection(params_.bolum, RFQ_SECTION_META);

  const userInitials = meResult.ok ? meResult.data.initials : "?";
  // Backend RfqWrite politikasının aynası: Admin + ExportOperator.
  const canWriteRfq =
    meResult.ok && meResult.data.roles.some((r) => r === "Admin" || r === "ExportOperator");

  if (!detailResult.ok) {
    if (detailResult.status === 404) notFound();

    /*
     * "Kayıt yok" ile "veri gelmedi" AYRI hâllerdir. 404 yukarıda notFound()'a
     * gider; burası ağın veya sunucunun cevap vermediği hâldir ve backend'in
     * kendi mesajını gösterir — "bir hata oluştu" yazmak operatöre hiçbir şey
     * anlatmaz.
     */
    return (
      <>
        <Topbar
          title="Teklif talebi"
          crumbs={[
            { label: "Panel", href: "/admin/dashboard" },
            { label: "Teklif Talepleri", href: "/admin/quote-requests" },
            { label: `#${quoteRequestId}` },
          ]}
          userInitials={userInitials}
        />

        <main className="mx-auto max-w-[1440px] p-6">
          <div className="rounded border border-border-light bg-card px-6 py-12 text-center">
            <p className="text-[15px] font-medium text-status-danger-fg">
              Teklif talebi yüklenemedi
            </p>
            <p className="mx-auto mt-2 max-w-md rounded border border-border-light bg-surface-subtle p-3 font-mono text-[11px] text-text-muted">
              {detailResult.error}
            </p>
          </div>
        </main>
      </>
    );
  }

  const rfq = detailResult.data;

  const phone = formatPhone(rfq.phoneCountryCode, rfq.phoneNumber);
  const websiteHref = safeExternalHref(rfq.website);
  const estimatedValue = formatEur(rfq.estimatedValueEur);
  const firstResponded = formatDate(rfq.firstRespondedAt);
  const closed = formatDate(rfq.closedAt);
  const createdAt = formatDateTime(rfq.createdAt);

  /*
   * Boşaltma limanı iki kolondan gelir: kayıtlı liman (dischargePortId +
   * dischargePortName) ya da alıcının serbest metni (dischargePortText).
   * Hangisi olduğu ekranda yazar — "İzmir" yazan bir alanın referans tablodan
   * mı yoksa alıcının klavyesinden mi geldiği navlun hesabında fark eder.
   */
  const port = rfq.dischargePortName ?? rfq.dischargePortText;
  const portNote =
    rfq.dischargePortId !== null
      ? "Kayıtlı liman referansı"
      : rfq.dischargePortText
        ? "Alıcının serbest metni — referans tabloda eşleşmedi"
        : undefined;

  /*
   * Sekme rozetleri: adet TAŞIYAN bölümlerde sayı sekmenin üstünde durur.
   * Böylece operatör "ürünler" sekmesine tıklamadan kaç satır olduğunu görür —
   * kapalı bir sekmenin içeriği hakkında verilebilecek en ucuz bilgi.
   */
  const sections: TabSection[] = RFQ_SECTION_META.map((meta) => ({
    id: meta.id,
    label: meta.label,
    badge:
      meta.id === "urunler"
        ? rfq.items.length
        : meta.id === "zaman-cizelgesi"
          ? rfq.statusHistory.length
          : undefined,
  }));

  const activeMeta =
    RFQ_SECTION_META.find((meta) => meta.id === activeSection) ??
    RFQ_SECTION_META[0];

  const sectionHref = (sectionId: string) =>
    `/admin/quote-requests/${quoteRequestId}?bolum=${sectionId}`;

  return (
    <>
      <Topbar
        title={rfq.referenceNo}
        crumbs={[
          { label: "Panel", href: "/admin/dashboard" },
          { label: "Teklif Talepleri", href: "/admin/quote-requests" },
          { label: rfq.referenceNo },
        ]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1440px] p-6">
        {/* ── HERO ── */}
        <section className="rounded border border-border-light bg-card">
          <header className="flex flex-wrap items-start justify-between gap-4 px-6 pt-5">
            <div className="min-w-0">
              <h2 className="flex flex-wrap items-center gap-3 text-[20px] font-semibold leading-tight tracking-[-0.01em] text-text-main">
                {rfq.companyLegalName}
                <span className="font-mono text-[13px] font-medium text-text-muted">
                  {rfq.referenceNo}
                </span>
              </h2>

              <p className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px] text-text-muted">
                <IsoChip code={rfq.countryIsoAlpha2} />
                <span>{rfq.countryNameTr}</span>
                <span aria-hidden className="text-text-faint">
                  ·
                </span>
                <span>{SOURCE_LABEL[rfq.source] ?? rfq.source}</span>
                <span aria-hidden className="text-text-faint">
                  ·
                </span>
                <span>
                  {rfq.submittedLanguageCode ? (
                    <>Gönderim dili {rfq.submittedLanguageCode.toUpperCase()}</>
                  ) : (
                    <>Gönderim dili kaydedilmemiş</>
                  )}
                </span>
              </p>
            </div>

            <StatusPill status={rfq.status} />
          </header>

          <dl className="mt-5 grid grid-cols-1 divide-y divide-row-rule border-t border-row-rule sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4">
            <HeroCell
              term="Talebin yaşı"
              value={`${formatNumber(rfq.ageInDays)} gün`}
              hint={createdAt ? `Geldiği an: ${createdAt}` : undefined}
              tone={ageTone(rfq.ageInDays, rfq.closedAt)}
            />
            <HeroCell
              term="Tahmini değer"
              value={estimatedValue ?? "—"}
              hint={estimatedValue ? undefined : "Operatör henüz değer girmedi"}
              tone={estimatedValue ? "default" : "muted"}
              withBorder
            />
            <HeroCell
              term="İlk yanıt"
              value={firstResponded ?? "—"}
              hint={firstResponded ? undefined : "Talebe henüz dönülmedi"}
              tone={firstResponded ? "default" : "muted"}
              withBorder
            />
            <HeroCell
              term="Kapanış"
              value={closed ?? "—"}
              hint={closed ? undefined : "Talep açık"}
              tone={closed ? "default" : "muted"}
              withBorder
            />
          </dl>
        </section>

        {/* Ekranın hangi yarısının yazılabilir olduğu açıkça söylenir. */}
        <p className="mt-4 rounded border border-border-light bg-surface-subtle px-4 py-2.5 text-[12px] text-text-muted">
          Firma, talep ve ürün bilgileri{" "}
          <span className="font-medium text-text-main">alıcının beyanıdır</span>{" "}
          ve panelden değiştirilmez. Değiştirilebilen tek bölüm sağdaki{" "}
          <span className="font-medium text-text-main">durum ve takip</span>{" "}
          kartıdır.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          {/* ── SOL: müşteri beyanı, sekmeli ── */}
          <div className="min-w-0">
            <TabbedPanel
              sections={sections}
              activeId={activeSection}
              buildHref={sectionHref}
              label="Talep bölümleri"
              description={activeMeta.description}
            >
            {/* ── FİRMA ── */}
            {activeSection === "firma" && (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <ReadOnlyField label="Ticari unvan">
                  {rfq.companyLegalName}
                </ReadOnlyField>

                <ReadOnlyField label="İlgili kişi">
                  {rfq.contactPerson}
                </ReadOnlyField>

                <ReadOnlyField label="Kurumsal e-posta">
                  <a
                    href={`mailto:${rfq.corporateEmail}`}
                    className="min-w-0 truncate rounded text-sage-deep underline-offset-2 transition-colors duration-[120ms] hover:underline focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2"
                  >
                    {rfq.corporateEmail}
                  </a>
                </ReadOnlyField>

                <ReadOnlyField
                  label="Telefon"
                  note={
                    phone
                      ? "Ülke kodu ve numara ayrı kolonlarda tutulur."
                      : undefined
                  }
                >
                  {phone ?? <EmptyText hint="Telefon girilmemiş" />}
                </ReadOnlyField>

                <ReadOnlyField label="Ülke">
                  <IsoChip code={rfq.countryIsoAlpha2} />
                  <span>{rfq.countryNameTr}</span>
                </ReadOnlyField>

                <ReadOnlyField label="Vergi / sicil no" mono>
                  {rfq.vatOrRegistrationNo ?? (
                    <EmptyText hint="Vergi veya sicil numarası girilmemiş" />
                  )}
                </ReadOnlyField>

                <ReadOnlyField
                  label="Web sitesi"
                  className="md:col-span-2"
                  note={
                    rfq.website && !websiteHref
                      ? "Bağlantıya çevrilmedi: adres http veya https değil. Metin olduğu gibi gösteriliyor."
                      : undefined
                  }
                >
                  {rfq.website ? (
                    websiteHref ? (
                      <a
                        href={websiteHref}
                        target="_blank"
                        // Alıcının yazdığı adres — noopener/noreferrer ve
                        // nofollow olmadan açılmaz.
                        rel="noopener noreferrer nofollow"
                        className="min-w-0 truncate rounded text-sage-deep underline-offset-2 transition-colors duration-[120ms] hover:underline focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2"
                      >
                        {rfq.website}
                      </a>
                    ) : (
                      <span className="min-w-0 break-all">{rfq.website}</span>
                    )
                  ) : (
                    <EmptyText hint="Web sitesi girilmemiş" />
                  )}
                </ReadOnlyField>
              </div>
            )}

            {/* ── TALEP ── */}
            {activeSection === "talep" && (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <ReadOnlyField label="Hacim">
                  {`${formatNumber(rfq.volumeAmount)} ${volumeUnitLong(rfq.volumeUnit)}`}
                </ReadOnlyField>

                <ReadOnlyField label="Talep sıklığı">
                  {FREQUENCY_LABEL[rfq.frequency] ?? rfq.frequency}
                </ReadOnlyField>

                <ReadOnlyField label="Sevkiyat penceresi">
                  {SHIPMENT_WINDOW_LABEL[rfq.shipmentWindow] ??
                    rfq.shipmentWindow}
                </ReadOnlyField>

                <ReadOnlyField label="Incoterm" mono>
                  {rfq.incotermCode ?? (
                    <EmptyText hint="Teslim şekli seçilmemiş" />
                  )}
                </ReadOnlyField>

                <ReadOnlyField
                  label="Boşaltma limanı"
                  className="md:col-span-2"
                  note={portNote}
                >
                  {port ?? <EmptyText hint="Boşaltma limanı girilmemiş" />}
                </ReadOnlyField>
              </div>
            )}

            {/* ── TALEP EDİLEN ÜRÜNLER ── */}
            {activeSection === "urunler" && <RequestedItems items={rfq.items} />}

            {/* ── ÖZEL İSTEKLER ── */}
            {activeSection === "ozel-istekler" && (
              <div className="space-y-5">
                <div>
                  <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
                    Özel istek metni
                  </span>

                  {rfq.specialRequirements ? (
                    <p className="whitespace-pre-wrap break-words rounded border border-border-light bg-surface-subtle px-3 py-2.5 text-[13px] leading-6 text-text-main">
                      {rfq.specialRequirements}
                    </p>
                  ) : (
                    <p className="rounded border border-border-light px-3 py-6 text-center text-[13px] text-text-muted">
                      Alıcı özel istek yazmamış.
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  <ReadOnlyField
                    label="Katalog talebi"
                    note="Alıcı formda katalog gönderilmesini istedi mi."
                  >
                    <BooleanBadge
                      value={rfq.requestsCatalogue}
                      yesLabel="Katalog istendi"
                      noLabel="İstenmedi"
                    />
                  </ReadOnlyField>

                  <ReadOnlyField
                    label="Numune talebi"
                    note="Numune isteyen talep numune sevkiyatı iş akışına girer."
                  >
                    <BooleanBadge
                      value={rfq.requestsSamples}
                      yesLabel="Numune istendi"
                      noLabel="İstenmedi"
                    />
                  </ReadOnlyField>
                </div>
              </div>
            )}

            {/* ── KVKK ── */}
            {activeSection === "kvkk" && (
              <ConsentBlock
                consentGiven={rfq.consentGiven}
                consentAt={rfq.consentAt}
              />
            )}

            {/* ── ZAMAN ÇİZELGESİ ── */}
            {activeSection === "zaman-cizelgesi" && (
              <StatusTimeline entries={rfq.statusHistory} />
            )}
            </TabbedPanel>
          </div>

          {/* ── SAĞ: operatörün işi ── */}
          <aside className="space-y-6 xl:sticky xl:top-[72px] xl:self-start">
            {/*
              Yazma yetkisi (RfqWrite) Admin ve İhracat Operatörü'nde. Diğer
              rollere form ÇİZİLMEZ: kaydet dediğinde 403 alacağı bir form
              göstermek, panelin yalan söylemesidir (Ayarlar ekranındaki kalıp).
            */}
            {canWriteRfq ? (
              <RfqStatusForm
                quoteRequestId={rfq.id}
                status={rfq.status}
                estimatedValueEur={rfq.estimatedValueEur}
                internalNotes={rfq.internalNotes}
                assignedUserId={rfq.assignedUserId}
                assignedUserFullName={rfq.assignedUserFullName}
                assignableUsers={assignableUsers}
                closedAt={rfq.closedAt}
                updatedAt={rfq.updatedAt}
              />
            ) : (
              <p className="rounded border border-border-light bg-surface-subtle px-4 py-3 text-[12px] leading-5 text-text-muted">
                Talebin durumunu, sorumlusunu ve notlarını yalnızca{" "}
                <span className="font-medium text-text-main">Yönetici</span> ve{" "}
                <span className="font-medium text-text-main">İhracat Operatörü</span>{" "}
                değiştirebilir. Bu ekranı görüntüleme amaçlı açtınız.
              </p>
            )}

            <section
              aria-labelledby="rfq-record-title"
              className="rounded border border-border-light bg-card"
            >
              <header className="border-b border-border-light px-5 py-4">
                <h2
                  id="rfq-record-title"
                  className="text-[15px] font-semibold text-text-main"
                >
                  Kaydın kimliği
                </h2>
                <p className="mt-0.5 text-[12px] text-text-muted">
                  Sistemin ürettiği, düzenlenmeyen alanlar.
                </p>
              </header>

              <dl className="px-5 py-2">
                <DefinitionRow term="Talep no" mono>
                  {rfq.referenceNo}
                </DefinitionRow>

                <DefinitionRow term="Kayıt no" mono>
                  {formatNumber(rfq.id)}
                </DefinitionRow>

                <DefinitionRow term="Kaynak">
                  {SOURCE_LABEL[rfq.source] ?? rfq.source}
                </DefinitionRow>

                <DefinitionRow term="Gönderim dili" mono>
                  {rfq.submittedLanguageCode?.toUpperCase() ?? (
                    <EmptyText hint="Formun hangi dilde doldurulduğu kaydedilmemiş" />
                  )}
                </DefinitionRow>

                <DefinitionRow term="Oluşturulma">
                  {formatDateTime(rfq.createdAt) ?? (
                    <EmptyText hint="Zaman damgası okunamadı" />
                  )}
                </DefinitionRow>

                <DefinitionRow term="Son güncelleme">
                  {formatDateTime(rfq.updatedAt) ?? (
                    <EmptyText hint="Kayıt oluşturulduğundan beri değişmedi" />
                  )}
                </DefinitionRow>

                <DefinitionRow term="İlk yanıt">
                  {formatDateTime(rfq.firstRespondedAt) ?? (
                    <EmptyText hint="Talebe henüz dönülmedi" />
                  )}
                </DefinitionRow>

                <DefinitionRow term="Kapanış">
                  {formatDateTime(rfq.closedAt) ?? (
                    <EmptyText hint="Talep hâlâ açık" />
                  )}
                </DefinitionRow>
              </dl>
            </section>
          </aside>
        </div>
      </main>
    </>
  );
}

/* ── Hero hücresi ─────────────────────────────────────────────────────── */

function HeroCell({
  term,
  value,
  hint,
  tone = "default",
  withBorder,
}: {
  term: string;
  value: string;
  hint?: string;
  tone?: "default" | "warning" | "danger" | "muted";
  withBorder?: boolean;
}) {
  const valueClass = tone === "muted" ? "text-text-faint" : "text-text-main";
  const hintClass =
    tone === "danger"
      ? "text-status-danger-fg"
      : tone === "warning"
        ? "text-status-warning-fg"
        : tone === "muted"
          ? "text-text-faint"
          : "text-text-muted";

  return (
    <div
      className={[
        "px-6 py-4",
        withBorder ? "border-row-rule sm:border-l" : "",
        "sm:[&:nth-child(2n+1)]:border-l-0 xl:[&:nth-child(n)]:border-l xl:[&:nth-child(4n+1)]:border-l-0",
      ].join(" ")}
    >
      <dt className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
        {term}
      </dt>
      <dd
        className={`mt-1.5 text-[24px] font-semibold leading-8 tracking-[-0.015em] ${valueClass}`}
      >
        {value}
      </dd>
      {hint && <p className={`mt-1 text-[12px] ${hintClass}`}>{hint}</p>}
    </div>
  );
}

/**
 * Yaşlanma tonu — operatörün ana sinyali.
 * Kapanmış talepte yaş anlamını yitirir: bekleyen bir iş değildir, sessizleşir.
 */
function ageTone(
  days: number,
  closedAt: string | null,
): "default" | "warning" | "danger" | "muted" {
  if (closedAt !== null) return "muted";
  if (days > 7) return "danger";
  if (days > 3) return "warning";
  return "default";
}

/* ── KVKK onayı ───────────────────────────────────────────────────────── */

/**
 * KVKK açık rıza kaydı.
 *
 * Bu blok DELİL DEĞERİ taşır: bir denetimde "onay alındı mı, ne zaman alındı"
 * sorusunun cevabı burasıdır. Bu yüzden onay zamanı tarih değil, DAKİKALI
 * zaman damgası olarak yazılır ve üç hâl birbirinden ayrılır:
 *
 *   onay var + damga var  → kayıt tam
 *   onay var + damga yok  → eksik kayıt; onay işaretli ama ne zaman verildiği
 *                           bilinmiyor. Sessizce "onaylı" göstermek yanlış olur.
 *   onay yok              → pazarlama iletişimi kurulamaz.
 */
function ConsentBlock({
  consentGiven,
  consentAt,
}: {
  consentGiven: boolean;
  consentAt: string | null;
}) {
  const stamp = formatDateTime(consentAt);

  const badge = !consentGiven ? (
    <span className="inline-flex h-[22px] items-center gap-1.5 rounded-badge bg-status-danger-bg px-2 text-[11px] font-semibold text-status-danger-fg">
      <span aria-hidden className="size-1.5 rounded-full bg-status-danger-fg" />
      Onay yok
    </span>
  ) : stamp ? (
    <span className="inline-flex h-[22px] items-center gap-1.5 rounded-badge bg-status-success-bg px-2 text-[11px] font-semibold text-status-success-fg">
      <span aria-hidden className="size-1.5 rounded-full bg-status-success-fg" />
      Onay verildi
    </span>
  ) : (
    <span className="inline-flex h-[22px] items-center gap-1.5 rounded-badge bg-status-warning-bg px-2 text-[11px] font-semibold text-status-warning-fg">
      <span aria-hidden className="size-1.5 rounded-full bg-status-warning-fg" />
      Onay işaretli, zaman damgası yok
    </span>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <ReadOnlyField label="Açık rıza">{badge}</ReadOnlyField>

        <ReadOnlyField
          label="Onay zamanı"
          note={
            consentGiven && !stamp
              ? "Onay işaretli ama zaman damgası kaydedilmemiş."
              : undefined
          }
        >
          {stamp ?? (
            <EmptyText
              hint={
                consentGiven
                  ? "Onay işaretli ama zaman damgası yok"
                  : "Onay verilmediği için zaman damgası da yok"
              }
            />
          )}
        </ReadOnlyField>
      </div>

      <p className="text-[11px] leading-relaxed text-text-muted">
        {consentGiven
          ? "Bu kayıt, alıcının kişisel verilerinin işlenmesine onay verdiğini ve bunun ne zaman gerçekleştiğini gösterir; denetimde dayanak budur."
          : "Alıcı açık rıza vermemiş. Bu talebe pazarlama amaçlı iletişim kurulamaz; yalnızca talebin kendisi yanıtlanabilir."}
      </p>
    </div>
  );
}
