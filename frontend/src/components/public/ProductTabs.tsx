"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import {
  SpecTable,
  formatNumberTr,
  formatRangeTr,
  formatValueTr,
  maybeRow,
  type SpecRow,
} from "./SpecTable";

/**
 * ProductTabs — ürün detayının üç sekmesi.
 *
 *   1) Lojistik  2) Kalite Belgeleri  3) İddialar
 *
 * İstemci bileşenidir; tek nedeni aktif sekmeyi tutmak. Veri çekme YOK —
 * her şey sunucudan prop olarak gelir, böylece anonim public API'ye ikinci
 * bir istek atılmaz.
 *
 * ⚠ DÜRÜSTLÜK: bu bileşen eksik veriyi tahmin etmez, ortalama almaz,
 * yerine "tipik" bir değer koymaz. Alan boşsa satır kurulmaz; bölümün
 * tamamı boşsa neden boş olduğu açıkça yazılır.
 */

/* ── API sözleşmesi (PublicCatalogDtos.cs) ───────────────────────────────
 * lib/public-api.ts birleştiğinde bu tipler oraya taşınacak.
 * -------------------------------------------------------------------- */

export interface PublicVarietalSpec {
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

export interface PublicLogistics {
  /** false ise TEK BİR lojistik değeri bile dönmez (backend Kural 4). */
  isAvailable: boolean;
  cartonLengthCm: number | null;
  cartonWidthCm: number | null;
  cartonHeightCm: number | null;
  unitsPerCarton: number | null;
  cartonsPerPallet: number | null;
  palletType: string | null;
  palletsPer20ft: number | null;
  palletsPer40ftHq: number | null;
  moqValue: number | null;
  moqUnit: string | null;
  leadTimeMinDays: number | null;
  leadTimeMaxDays: number | null;
  storageTempMinC: number | null;
  storageTempMaxC: number | null;
  requiresReefer: boolean;
  /** Incoterms lojistik tamamlanma kuralından BAĞIMSIZ döner. */
  incoterms: string[];
}

export interface PublicClaim {
  claimType: string;
  label: string;
  minValue: number | null;
  maxValue: number | null;
  unit: string | null;
  comparisonMinValue: number | null;
  comparisonMaxValue: number | null;
  comparisonLabel: string | null;
}

export interface PublicDocument {
  documentType: string;
  languageCode: string | null;
  fileName: string;
  fileSizeBytes: number;
  pageCount: number | null;
  /** API'nin verdiği göreli yol: /api/public/documents/{mediaAssetId} */
  downloadUrl: string;
}

export interface PublicHsCode {
  code: string;
  codeSystem: string;
  countryIso: string | null;
  regionCode: string | null;
}

/* ── Enum sözlükleri ─────────────────────────────────────────────────── */

const DOCUMENT_TYPE_LABEL: Record<string, string> = {
  Phytosanitary: "Bitki Sağlık Sertifikası",
  MrlAnalysis: "Pestisit Kalıntı (MRL) Analizi",
  GlobalGap: "GLOBALG.A.P. Sertifikası",
  CertificateOfOrigin: "Menşe Şahadetnamesi",
  Eur1: "EUR.1 Dolaşım Belgesi",
  SpecSheet: "Ürün Spesifikasyon Formu",
  LabAnalysis: "Laboratuvar Analiz Raporu",
};

const PALLET_TYPE_LABEL: Record<string, string> = {
  Euro1200x800: "Euro palet (1200 × 800 mm)",
  Iso1200x1000: "ISO palet (1200 × 1000 mm)",
};

const MOQ_UNIT_LABEL: Record<string, string> = {
  Kg: "kg",
  MetricTon: "ton",
  Carton: "koli",
  Fcl: "konteyner (FCL)",
};

/** Bilinmeyen enum değeri gizlenmez, ham hâliyle gösterilir. */
function labelOf(dictionary: Record<string, string>, key: string | null): string {
  if (!key) return "";
  return dictionary[key] ?? key;
}

/** Dosya boyutu — Türkçe ondalık ayracı virgül. */
function formatFileSize(bytes: number): string {
  if (bytes >= 1_048_576) {
    return `${new Intl.NumberFormat("tr-TR", {
      maximumFractionDigits: 1,
    }).format(bytes / 1_048_576)} MB`;
  }
  return `${new Intl.NumberFormat("tr-TR", {
    maximumFractionDigits: 0,
  }).format(Math.max(1, bytes / 1024))} KB`;
}

/* ── Sekme kabuğu ────────────────────────────────────────────────────── */

const TABS = [
  { key: "logistics", label: "Lojistik" },
  { key: "documents", label: "Kalite Belgeleri" },
  { key: "claims", label: "İddialar" },
] as const;

export function ProductTabs({
  spec,
  logistics,
  claims,
  documents,
  hsCodes,
  downloadOrigin,
  isRtl = false,
}: {
  spec: PublicVarietalSpec;
  logistics: PublicLogistics;
  claims: PublicClaim[];
  documents: PublicDocument[];
  hsCodes: PublicHsCode[];
  /**
   * Belge indirme bağlantılarının tarayıcıdan erişilebilir kökü.
   * SUNUCUDA hesaplanıp buraya prop olarak geçilir: process.env.API_BASE_URL
   * istemci paketinde bulunmaz.
   */
  downloadOrigin: string;
  isRtl?: boolean;
}) {
  const [active, setActive] = useState(0);
  const baseId = useId();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  /**
   * Ok tuşları. RTL'de sağ ok "önceki"dir — görsel yön mantıksal yönün
   * tersine döner. dir="rtl" bunu kendiliğinden yapmaz, elle çevrilmeli.
   */
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const forward = isRtl ? "ArrowLeft" : "ArrowRight";
    const backward = isRtl ? "ArrowRight" : "ArrowLeft";

    let next = active;
    if (event.key === forward) next = (active + 1) % TABS.length;
    else if (event.key === backward) next = (active - 1 + TABS.length) % TABS.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = TABS.length - 1;
    else return;

    event.preventDefault();
    setActive(next);
    tabRefs.current[next]?.focus();
  }

  return (
    <div>
      <div
        role="tablist"
        aria-label="Ürün teknik bilgileri"
        onKeyDown={onKeyDown}
        className="scroll-x flex gap-8 border-b border-border-light"
      >
        {TABS.map((tab, index) => {
          const selected = index === active;
          return (
            <button
              key={tab.key}
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${tab.key}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${tab.key}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(index)}
              className={[
                "-mb-px shrink-0 border-b-2 px-1 pb-4 pt-2 text-[14px] font-medium transition-colors duration-[120ms] ease-out",
                selected
                  ? "border-sage-deep text-text-main"
                  : "border-transparent text-text-muted hover:text-text-main",
              ].join(" ")}
            >
              <span className="me-2 font-mono text-[11px] text-text-faint">
                {`0${index + 1}`}
              </span>
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="pt-10">
        <TabPanel id={baseId} tabKey="logistics" hidden={active !== 0}>
          <LogisticsPanel logistics={logistics} hsCodes={hsCodes} />
        </TabPanel>

        <TabPanel id={baseId} tabKey="documents" hidden={active !== 1}>
          <DocumentsPanel
            documents={documents}
            spec={spec}
            downloadOrigin={downloadOrigin}
          />
        </TabPanel>

        <TabPanel id={baseId} tabKey="claims" hidden={active !== 2}>
          <ClaimsPanel claims={claims} />
        </TabPanel>
      </div>
    </div>
  );
}

function TabPanel({
  id,
  tabKey,
  hidden,
  children,
}: {
  id: string;
  tabKey: string;
  hidden: boolean;
  children: ReactNode;
}) {
  return (
    <div
      role="tabpanel"
      id={`${id}-panel-${tabKey}`}
      aria-labelledby={`${id}-tab-${tabKey}`}
      hidden={hidden}
      tabIndex={0}
    >
      {children}
    </div>
  );
}

/* ── 01 · Lojistik ───────────────────────────────────────────────────── */

function LogisticsPanel({
  logistics,
  hsCodes,
}: {
  logistics: PublicLogistics;
  hsCodes: PublicHsCode[];
}) {
  const rows: SpecRow[] = [];

  if (logistics.isAvailable) {
    const carton =
      logistics.cartonLengthCm != null &&
      logistics.cartonWidthCm != null &&
      logistics.cartonHeightCm != null
        ? `${formatNumberTr(logistics.cartonLengthCm, true)} × ${formatNumberTr(
            logistics.cartonWidthCm,
            true,
          )} × ${formatNumberTr(logistics.cartonHeightCm, true)} cm`
        : null;

    rows.push(
      ...maybeRow("Koli ölçüleri", carton),
      ...maybeRow(
        "Koli içi adet",
        formatValueTr(logistics.unitsPerCarton, "adet"),
      ),
      ...maybeRow(
        "Palet başına koli",
        formatValueTr(logistics.cartonsPerPallet, "koli"),
      ),
      ...maybeRow("Palet tipi", labelOf(PALLET_TYPE_LABEL, logistics.palletType)),
      ...maybeRow(
        "20ft konteyner",
        formatValueTr(logistics.palletsPer20ft, "palet"),
      ),
      ...maybeRow(
        "40ft HQ konteyner",
        formatValueTr(logistics.palletsPer40ftHq, "palet"),
      ),
      ...maybeRow(
        "Asgari sipariş (MOQ)",
        logistics.moqValue != null
          ? `${formatNumberTr(logistics.moqValue, true)} ${labelOf(
              MOQ_UNIT_LABEL,
              logistics.moqUnit,
            )}`.trim()
          : null,
      ),
      ...maybeRow(
        "Tedarik süresi",
        formatRangeTr(logistics.leadTimeMinDays, logistics.leadTimeMaxDays, "gün"),
      ),
      ...maybeRow(
        "Depolama sıcaklığı",
        formatRangeTr(
          logistics.storageTempMinC,
          logistics.storageTempMaxC,
          "°C",
          true,
        ),
      ),
      {
        label: "Soğutmalı konteyner",
        value: logistics.requiresReefer
          ? "Gerekli (reefer)"
          : "Gerekmiyor — havalandırmalı kuru konteyner yeterli",
      },
    );
  }

  return (
    <div className="space-y-10">
      {logistics.isAvailable ? (
        <SpecTable caption="Yükleme ve sevkiyat" rows={rows} />
      ) : (
        /*
         * ⚠ Backend Kural 4: dokuz zorunlu alan tamamlanmadan HİÇBİR lojistik
         * değeri dönmez. Buraya "yaklaşık" bir konteyner/palet sayısı yazmak
         * alıcıyı yanlış navlun hesabına götürür. Boş bırakılıyor.
         */
        <UnavailableBlock
          title="Konteyner yükleme ve palet bilgileri henüz yayınlanmadı"
          body="Bu ürün için lojistik detaylarını — koli ölçüleri, palet konfigürasyonu, konteyner kapasitesi ve asgari sipariş miktarı — teklif talebiyle birlikte paylaşıyoruz."
        />
      )}

      {logistics.incoterms.length > 0 ? (
        <section>
          <h4 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
            {/*
              SINIF A — başlık sonundaki ")" nötr bir karakter; RTL kapta
              satırın başına kaçar ve parantez aynalanır. <bdi> yönü
              SABİTLEMEZ, başlık Arapçaya çevrildiğinde kendiliğinden RTL çözer.
            */}
            <bdi>
              Teslim şekilleri (Incoterms)
            </bdi>
          </h4>
          <ul className="mt-3 flex flex-wrap gap-2">
            {logistics.incoterms.map((code) => (
              <li
                key={code}
                className="rounded-badge border border-border-light bg-surface-subtle px-2 py-1 font-mono text-[12px] text-text-main"
              >
                {code}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[12px] leading-5 text-text-muted">
            {/*
              SINIF A — Türkçe cümle. RTL kapta cümle sonu noktalaması satır
              başına düşer. <bdi> yönü SABİTLEMEZ (dir="auto" gibi davranır);
              metin çevrildiğinde aynı sarmalayıcı onu RTL olarak çözer.
            */}
            <bdi>
              Yükleme limanı ve varış limanı teklif aşamasında netleşir.
            </bdi>
          </p>
        </section>
      ) : null}

      {hsCodes.length > 0 ? (
        <section>
          <h4 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
            Gümrük tarife kodları
          </h4>
          <SpecTable
            rows={hsCodes.map((hs) => ({
              label: [hs.codeSystem, hs.countryIso, hs.regionCode]
                .filter(Boolean)
                .join(" · "),
              value: <span className="font-mono">{hs.code}</span>,
            }))}
          />
          <p className="mt-3 text-[12px] leading-5 text-text-muted">
            {/*
              SINIF A — iki Türkçe cümle; ikisinin de sonundaki nokta RTL kapta
              satır başına kaçar. Yön SERBEST bırakılır, çeviri geldiğinde
              <bdi> metni kendi yönüne göre çözsün.
            */}
            <bdi>
              Yalnızca doğrulanmış kodlar listelenir. Varış ülkesinin güncel
              tarifesi yükleme öncesi ayrıca teyit edilir.
            </bdi>
          </p>
        </section>
      ) : null}
    </div>
  );
}

/* ── 02 · Kalite Belgeleri ───────────────────────────────────────────── */

function DocumentsPanel({
  documents,
  spec,
  downloadOrigin,
}: {
  documents: PublicDocument[];
  spec: PublicVarietalSpec;
  downloadOrigin: string;
}) {
  const specRows = buildVarietalRows(spec);

  return (
    <div className="space-y-12">
      <section>
        <h4 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
          İndirilebilir belgeler
        </h4>

        {documents.length > 0 ? (
          <ul className="mt-4 border-t border-row-rule">
            {documents.map((document) => (
              <li
                key={document.downloadUrl}
                className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-row-rule py-4"
              >
                <div className="min-w-0">
                  <p className="text-start text-[14px] font-medium text-text-main">
                    {/*
                      SINIF A — Türkçe belge adı; sözlükte nokta ve parantez
                      taşıyanlar var ("EUR.1 Dolaşım Belgesi", "Pestisit Kalıntı
                      (MRL) Analizi"). RTL kapta bu nötrler yer değiştirir.
                      Yön SABİTLENMEZ: etiket çevrildiğinde kendi yönünü bulsun.
                    */}
                    <bdi>{labelOf(DOCUMENT_TYPE_LABEL, document.documentType)}</bdi>
                  </p>
                  <p className="mt-1 text-start font-mono text-[12px] break-all text-text-muted">
                    {/*
                      SINIF B — dosya adı bir tanımlayıcıdır ve rakamla
                      başlayabilir ("2024-mrl-analizi.pdf"); güçlü bir L
                      harfiyle başlamadığı için RTL kapta parçaları ters diziler.
                      Yön SABİTLENİR: dosya adı her dilde LTR okunur.
                    */}
                    <bdi dir="ltr">{document.fileName}</bdi>
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <span className="text-[12px] text-text-muted">
                    {/*
                      SINIF B — sayfa sayısı ve dosya boyutu rakamla başlar
                      ("12 sayfa · 1,4 MB"); dil kodu yoksa koşu doğrudan
                      rakamla açılır ve RTL kapta " · " ayraçlarıyla birlikte
                      ters döner. Yön SABİTLENİR: ölçü değerleri her dilde LTR.
                    */}
                    <bdi dir="ltr">
                      {[
                        document.languageCode
                          ? document.languageCode.toUpperCase()
                          : null,
                        document.pageCount != null
                          ? `${formatNumberTr(document.pageCount)} sayfa`
                          : null,
                        formatFileSize(document.fileSizeBytes),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </bdi>
                  </span>

                  <a
                    href={`${downloadOrigin}${document.downloadUrl}`}
                    className="shrink-0 rounded border border-gold-accent px-3 py-1.5 text-[13px] font-medium text-text-main transition-colors duration-[120ms] ease-out hover:bg-surface-subtle"
                  >
                    İndir
                  </a>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-[14px] leading-6 text-text-muted">
            {/*
              SINIF A — boş durum cümlesi; sondaki nokta RTL kapta satır başına
              kaçar. Yön SERBEST, çeviri geldiğinde <bdi> kendi kararını versin.
            */}
            <bdi>
              Kalite belgeleri talep üzerine paylaşılır.
            </bdi>
          </p>
        )}
      </section>

      <section>
        <h4 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
          Çeşit özellikleri
        </h4>
        <p className="mt-2 mb-5 max-w-2xl text-[13px] leading-6 text-text-muted">
          {/*
            SINIF A — sekme açıklama paragrafı; noktalı virgül ve cümle sonu
            noktası RTL kapta satır başına kaçar. Yön SABİTLENMEZ.
          */}
          <bdi>
            Aşağıdaki değerler Taşköprü sarımsağının kayıtlı çeşit tanımından
            gelir; her ürün için ayrıca ölçülen parti değerleri değildir.
          </bdi>
        </p>

        {specRows.length > 0 ? (
          <SpecTable rows={specRows} />
        ) : (
          <p className="text-[14px] leading-6 text-text-muted">
            {/*
              SINIF A — "henüz yayınlanmadı" boş durum cümlesi; sondaki nokta
              RTL kapta satır başına kaçar. Yön SERBEST bırakılır.
            */}
            <bdi>
              Çeşit özellikleri henüz yayınlanmadı.
            </bdi>
          </p>
        )}
      </section>
    </div>
  );
}

/** Çeşit özellikleri — dolu olan alanlar sırayla, boşlar hiç kurulmadan. */
function buildVarietalRows(spec: PublicVarietalSpec): SpecRow[] {
  return [
    ...maybeRow(
      "Baş çapı",
      formatRangeTr(spec.bulbDiameterMinMm, spec.bulbDiameterMaxMm, "mm"),
    ),
    ...maybeRow(
      "Baş ağırlığı",
      formatRangeTr(spec.bulbWeightMinG, spec.bulbWeightMaxG, "g"),
    ),
    ...maybeRow(
      "Baş başına diş sayısı",
      formatRangeTr(spec.clovesPerBulbMin, spec.clovesPerBulbMax, "diş"),
    ),
    ...maybeRow(
      "Koruyucu dış kabuk",
      formatRangeTr(spec.protectiveScalesMin, spec.protectiveScalesMax, "kat"),
    ),
    ...maybeRow(
      "Ortalama diş ağırlığı",
      formatRangeTr(spec.avgCloveWeightMinG, spec.avgCloveWeightMaxG, "g", true),
    ),
    ...maybeRow(
      "Raf ömrü",
      formatRangeTr(spec.shelfLifeMinMonths, spec.shelfLifeMaxMonths, "ay"),
    ),
    ...maybeRow("Baş kabuk rengi", spec.bulbScaleColor),
    ...maybeRow("Diş kabuk rengi", spec.cloveScaleColor),
    ...maybeRow("Diş eti rengi", spec.fleshColor),
    ...maybeRow("Antosiyanin dağılımı", spec.anthocyaninLevel),
    ...maybeRow("Aroma profili", spec.aromaProfile),
    ...maybeRow("Kuru madde", spec.dryMatterLevel),
    ...maybeRow("Taşımaya dayanıklılık", spec.transportResistance),
  ];
}

/* ── 03 · İddialar ───────────────────────────────────────────────────── */

function ClaimsPanel({ claims }: { claims: PublicClaim[] }) {
  /*
   * ⚠ API YALNIZCA IsVerified = true iddiaları döndürür (backend Kural 2).
   * Liste boşsa doğrulanmış iddia yok demektir — katalogdaki doğrulanmamış
   * selenyum aralığı buraya YAZILMAZ. Boş kalması, doğru olmayan bir sayı
   * göstermekten iyidir.
   */
  if (claims.length === 0) {
    return (
      <UnavailableBlock
        title="Bağımsız laboratuvar raporuyla doğrulanmış teknik iddia henüz yayınlanmadı"
        body="Bu bölümde yalnızca arkasında bağımsız analiz raporu bulunan değerler yayınlanır. Doğrulama tamamlanmadan hiçbir sayı gösterilmez."
      />
    );
  }

  return (
    <div className="space-y-6">
      <p className="max-w-2xl text-[13px] leading-6 text-text-muted">
        {/*
          SINIF A — sekme açıklama paragrafı; noktalı virgül ve cümle sonu
          noktası RTL kapta satır başına düşer. Yön SABİTLENMEZ.
        */}
        <bdi>
          Aşağıdaki her değerin arkasında yüklenmiş bir kaynak belge vardır;
          doğrulanmamış iddialar bu sayfada yer almaz.
        </bdi>
      </p>

      <ul className="border-t border-row-rule">
        {claims.map((claim) => {
          const value = formatRangeTr(
            claim.minValue,
            claim.maxValue,
            claim.unit ?? undefined,
            true,
          );
          const comparison = formatRangeTr(
            claim.comparisonMinValue,
            claim.comparisonMaxValue,
            claim.unit ?? undefined,
            true,
          );

          return (
            <li
              key={`${claim.claimType}-${claim.label}`}
              className="border-b border-row-rule py-5"
            >
              <p className="text-start text-[13px] text-text-muted">
                {/*
                  SINIF A — iddia başlığı serbest Türkçe metin; sonunda ya da
                  içinde nötr noktalama taşıyabilir ve RTL kapta yeri kayar.
                  Yön SABİTLENMEZ: başlık çevrildiğinde kendi yönünü çözsün.
                */}
                <bdi>{claim.label}</bdi>
              </p>

              {value ? (
                <p className="mt-1 text-start text-[22px] font-medium leading-8 text-text-main">
                  {/*
                    SINIF B — EN KRİTİK. Değer formatRangeTr çıktısıdır ve
                    rakamla başlar ("0,04–0,06 mg/kg"). Güçlü bir L harfiyle
                    açılmadığı için UBA W7 devreye giremez; RTL kapta aralık
                    ters döner ve alıcı laboratuvar değerini YANLIŞ okur.
                    Yön SABİTLENİR: ölçü değeri her dilde LTR okunmalıdır.
                  */}
                  <bdi dir="ltr">{value}</bdi>
                </p>
              ) : null}

              {comparison && claim.comparisonLabel ? (
                <p className="mt-2 text-start text-[13px] leading-6 text-text-muted">
                  {/*
                    SINIF A (etiket) + SINIF B (değer): karşılaştırma etiketi
                    Türkçe metin, karşılaştırma değeri ise rakamla başlayan bir
                    aralıktır. Değerin yönü SABİTLENİR, aksi hâlde iki değer
                    (asıl ve karşılaştırma) birbirine göre ters dizilir.
                  */}
                  <bdi>{claim.comparisonLabel}</bdi>:{" "}
                  <bdi dir="ltr">{comparison}</bdi>
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ── Ortak "veri yok" bloğu ──────────────────────────────────────────── */

export function UnavailableBlock({
  title,
  body,
}: {
  title: string;
  body: string;
}) {
  return (
    <div className="flex gap-4 rounded border border-border-light bg-surface-subtle p-6">
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="mt-0.5 h-5 w-5 shrink-0 text-text-faint"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7.5v5.5" strokeLinecap="round" />
        <path d="M12 16.2h0.01" strokeLinecap="round" />
      </svg>

      <div>
        <p className="text-start text-[14px] font-medium text-text-main">
          {/*
            SINIF A — "… henüz yayınlanmadı" başlığı Türkçe bir cümledir; RTL
            kapta cümle sonu noktalaması ve parantezler satır başına kaçar.
            Yön SABİTLENMEZ: metin çevrildiğinde <bdi> onu RTL çözer.
          */}
          <bdi>{title}</bdi>
        </p>
        <p className="mt-2 max-w-2xl text-start text-[13px] leading-6 text-text-muted">
          {/*
            SINIF A — boş durum açıklaması; birden çok cümle ve tire/parantez
            içerir, hepsi RTL kapta yer değiştirir. Yön SERBEST bırakılır.
          */}
          <bdi>{body}</bdi>
        </p>
      </div>
    </div>
  );
}
