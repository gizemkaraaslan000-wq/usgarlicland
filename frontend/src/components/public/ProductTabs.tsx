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
 *
 * ⚠ ÇEVİRİ: sabit metinler `tr` PROP'undan geçer. İstemci bileşeni olduğu
 * için `getTranslations` buradan ÇAĞRILMAZ — paket sunucuda çekilir.
 * Prop verilmezse koddaki Türkçe basılır (bkz. TR_FALLBACK). Sunucudan
 * gelen değerler (iddia etiketi, HS kodu, renk/aroma metni, Incoterm kodu)
 * çeviri anahtarına ÇEVRİLMEZ: onlar kendi çeviri yollarından gelir.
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

/* ── Çeviri okuyucusu ────────────────────────────────────────────────────
 * Bu bir İSTEMCİ bileşenidir: `getTranslations` SUNUCU işidir ve buradan
 * ÇAĞRILMAZ. Paket çağıran sayfada çekilir, okuyucu buraya PROP olarak iner.
 *
 * Her çağrının ikinci argümanı koddaki Türkçe metindir ve zorunludur:
 * paket alınamazsa (API kapalı) ekrana o basılır. Aynı metin backend
 * seed'indeki Tr değeriyle BİREBİR aynıdır (TranslationSeedProductTabs.cs).
 * -------------------------------------------------------------------- */

export type Translate = (key: string, kodIcindekiTurkce: string) => string;

/**
 * Prop verilmediğinde kullanılan yedek: anahtarı yok sayar, koddaki
 * Türkçeyi döndürür. Böylece `tr` geçmeyen bir çağıran ne derlemeyi kırar
 * ne de ekrana ham anahtar adı düşürür.
 */
const TR_FALLBACK: Translate = (_key: string, fb: string) => fb;

/* ── Enum sözlükleri ─────────────────────────────────────────────────────
 * Her giriş [çeviri anahtarı, koddaki Türkçe] çiftidir; ikinci eleman hem
 * son çare metin hem de anahtarın ne demek olduğunun kod içi belgesidir.
 * -------------------------------------------------------------------- */

type LabelEntry = readonly [key: string, tr: string];

const DOCUMENT_TYPE_LABEL: Record<string, LabelEntry> = {
  Phytosanitary: ["product.doctype.phytosanitary", "Bitki Sağlık Sertifikası"],
  MrlAnalysis: ["product.doctype.mrlAnalysis", "Pestisit Kalıntı (MRL) Analizi"],
  GlobalGap: ["product.doctype.globalGap", "GLOBALG.A.P. Sertifikası"],
  CertificateOfOrigin: [
    "product.doctype.certificateOfOrigin",
    "Menşe Şahadetnamesi",
  ],
  Eur1: ["product.doctype.eur1", "EUR.1 Dolaşım Belgesi"],
  SpecSheet: ["product.doctype.specSheet", "Ürün Spesifikasyon Formu"],
  LabAnalysis: ["product.doctype.labAnalysis", "Laboratuvar Analiz Raporu"],
};

const PALLET_TYPE_LABEL: Record<string, LabelEntry> = {
  Euro1200x800: ["product.pallet.euro1200x800", "Euro palet (1200 × 800 mm)"],
  Iso1200x1000: ["product.pallet.iso1200x1000", "ISO palet (1200 × 1000 mm)"],
};

const MOQ_UNIT_LABEL: Record<string, LabelEntry> = {
  Kg: ["product.moq.unit.kg", "kg"],
  MetricTon: ["product.moq.unit.metricTon", "ton"],
  Carton: ["product.moq.unit.carton", "koli"],
  Fcl: ["product.moq.unit.fcl", "konteyner (FCL)"],
};

/** Bilinmeyen enum değeri gizlenmez, ham hâliyle gösterilir. */
function labelOf(
  dictionary: Record<string, LabelEntry>,
  tr: Translate,
  key: string | null,
): string {
  if (!key) return "";
  const entry = dictionary[key];
  return entry ? tr(entry[0], entry[1]) : key;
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
  { key: "logistics", trKey: "product.tabs.logistics", label: "Lojistik" },
  { key: "documents", trKey: "product.tabs.documents", label: "Kalite Belgeleri" },
  { key: "claims", trKey: "product.tabs.claims", label: "İddialar" },
] as const;

export function ProductTabs({
  spec,
  logistics,
  claims,
  documents,
  hsCodes,
  downloadOrigin,
  isRtl = false,
  tr = TR_FALLBACK,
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
  /**
   * Çeviri okuyucusu — SUNUCUDA `translator(bundle)` ile kurulup buraya
   * prop olarak geçilir. Verilmezse koddaki Türkçe metinler basılır.
   */
  tr?: Translate;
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
        aria-label={tr("product.tabs.ariaLabel", "Ürün teknik bilgileri")}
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
              {/*
                SINIF A — sekme adı Türkçe bir sözcük öbeğidir ve solunda
                "01" sıra numarası durur. Rakam dizisi nötr açılış yapar;
                RTL kapta ad ile numara birbirine göre kayabilir. <bdi> yönü
                SABİTLEMEZ: ad çevrildiğinde kendi yönünü çözer.
              */}
              <bdi>{tr(tab.trKey, tab.label)}</bdi>
            </button>
          );
        })}
      </div>

      <div className="pt-10">
        <TabPanel id={baseId} tabKey="logistics" hidden={active !== 0}>
          <LogisticsPanel logistics={logistics} hsCodes={hsCodes} tr={tr} />
        </TabPanel>

        <TabPanel id={baseId} tabKey="documents" hidden={active !== 1}>
          <DocumentsPanel
            documents={documents}
            spec={spec}
            downloadOrigin={downloadOrigin}
            tr={tr}
          />
        </TabPanel>

        <TabPanel id={baseId} tabKey="claims" hidden={active !== 2}>
          <ClaimsPanel claims={claims} tr={tr} />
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
  tr,
}: {
  logistics: PublicLogistics;
  hsCodes: PublicHsCode[];
  tr: Translate;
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
      ...maybeRow(tr("product.logistics.cartonDimensions", "Koli ölçüleri"), carton),
      ...maybeRow(
        tr("product.logistics.unitsPerCarton", "Koli içi adet"),
        formatValueTr(logistics.unitsPerCarton, tr("product.unit.piece", "adet")),
      ),
      ...maybeRow(
        tr("product.logistics.cartonsPerPallet", "Palet başına koli"),
        formatValueTr(logistics.cartonsPerPallet, tr("product.unit.carton", "koli")),
      ),
      ...maybeRow(
        tr("product.logistics.palletType", "Palet tipi"),
        labelOf(PALLET_TYPE_LABEL, tr, logistics.palletType),
      ),
      ...maybeRow(
        tr("product.logistics.palletsPer20ft", "20ft konteyner"),
        formatValueTr(logistics.palletsPer20ft, tr("product.unit.pallet", "palet")),
      ),
      ...maybeRow(
        tr("product.logistics.palletsPer40ftHq", "40ft HQ konteyner"),
        formatValueTr(logistics.palletsPer40ftHq, tr("product.unit.pallet", "palet")),
      ),
      ...maybeRow(
        tr("product.logistics.moq", "Asgari sipariş (MOQ)"),
        logistics.moqValue != null
          ? `${formatNumberTr(logistics.moqValue, true)} ${labelOf(
              MOQ_UNIT_LABEL,
              tr,
              logistics.moqUnit,
            )}`.trim()
          : null,
      ),
      ...maybeRow(
        tr("product.logistics.leadTime", "Tedarik süresi"),
        formatRangeTr(
          logistics.leadTimeMinDays,
          logistics.leadTimeMaxDays,
          tr("product.unit.day", "gün"),
        ),
      ),
      ...maybeRow(
        tr("product.logistics.storageTemp", "Depolama sıcaklığı"),
        formatRangeTr(
          logistics.storageTempMinC,
          logistics.storageTempMaxC,
          "°C",
          true,
        ),
      ),
      {
        label: tr("product.logistics.reefer", "Soğutmalı konteyner"),
        /*
          SINIF A — değer tam bir Türkçe cümledir ("Gerekmiyor — havalandırmalı
          kuru konteyner yeterli"). SpecTable her değeri <bdi dir="ltr"> içine
          alır; oraya çıplak bırakılırsa Arapça karşılık LTR bir kapta kalır.
          İçeriye ikinci bir <bdi> koyup yönü SERBEST bırakıyoruz: cümle
          çevrildiğinde kendi yönünü çözer, dıştaki izolasyon ise sayısal
          değerleri korumaya devam eder.
        */
        value: (
          <bdi>
            {logistics.requiresReefer
              ? tr("product.logistics.reefer.required", "Gerekli (reefer)")
              : tr(
                  "product.logistics.reefer.notRequired",
                  "Gerekmiyor — havalandırmalı kuru konteyner yeterli",
                )}
          </bdi>
        ),
      },
    );
  }

  return (
    <div className="space-y-10">
      {logistics.isAvailable ? (
        <SpecTable
          caption={tr("product.logistics.caption", "Yükleme ve sevkiyat")}
          rows={rows}
        />
      ) : (
        /*
         * ⚠ Backend Kural 4: dokuz zorunlu alan tamamlanmadan HİÇBİR lojistik
         * değeri dönmez. Buraya "yaklaşık" bir konteyner/palet sayısı yazmak
         * alıcıyı yanlış navlun hesabına götürür. Boş bırakılıyor.
         */
        <UnavailableBlock
          title={tr(
            "product.logistics.empty.title",
            "Konteyner yükleme ve palet bilgileri henüz yayınlanmadı",
          )}
          body={tr(
            "product.logistics.empty.body",
            "Bu ürün için lojistik detaylarını — koli ölçüleri, palet konfigürasyonu, konteyner kapasitesi ve asgari sipariş miktarı — teklif talebiyle birlikte paylaşıyoruz.",
          )}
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
              {tr(
                "product.logistics.incoterms.heading",
                "Teslim şekilleri (Incoterms)",
              )}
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
              {tr(
                "product.logistics.incoterms.note",
                "Yükleme limanı ve varış limanı teklif aşamasında netleşir.",
              )}
            </bdi>
          </p>
        </section>
      ) : null}

      {hsCodes.length > 0 ? (
        <section>
          <h4 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
            {/*
              SINIF A — Türkçe başlık. Yön SABİTLENMEZ: Arapçaya çevrildiğinde
              <bdi> onu kendiliğinden RTL çözer.
            */}
            <bdi>
              {tr("product.logistics.hsCodes.heading", "Gümrük tarife kodları")}
            </bdi>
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
              {tr(
                "product.logistics.hsCodes.note",
                "Yalnızca doğrulanmış kodlar listelenir. Varış ülkesinin güncel tarifesi yükleme öncesi ayrıca teyit edilir.",
              )}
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
  tr,
}: {
  documents: PublicDocument[];
  spec: PublicVarietalSpec;
  downloadOrigin: string;
  tr: Translate;
}) {
  const specRows = buildVarietalRows(spec, tr);

  return (
    <div className="space-y-12">
      <section>
        <h4 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
          {/*
            SINIF A — Türkçe başlık; yön SABİTLENMEZ, çeviri geldiğinde <bdi>
            kendi kararını versin.
          */}
          <bdi>{tr("product.documents.heading", "İndirilebilir belgeler")}</bdi>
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
                    <bdi>
                      {labelOf(DOCUMENT_TYPE_LABEL, tr, document.documentType)}
                    </bdi>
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
                          ? `${formatNumberTr(document.pageCount)} ${tr(
                              "product.unit.page",
                              "sayfa",
                            )}`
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
                    {/*
                      SINIF A — buton metni tek Türkçe sözcük; yön SERBEST
                      bırakılır, çeviri geldiğinde <bdi> onu kendi yönünde çözer.
                    */}
                    <bdi>{tr("product.documents.download", "İndir")}</bdi>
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
              {tr(
                "product.documents.empty",
                "Kalite belgeleri talep üzerine paylaşılır.",
              )}
            </bdi>
          </p>
        )}
      </section>

      <section>
        <h4 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
          {/*
            SINIF A — Türkçe başlık; yön SABİTLENMEZ, çeviri geldiğinde <bdi>
            kendi kararını versin.
          */}
          <bdi>{tr("product.documents.spec.heading", "Çeşit özellikleri")}</bdi>
        </h4>
        <p className="mt-2 mb-5 max-w-2xl text-[13px] leading-6 text-text-muted">
          {/*
            SINIF A — sekme açıklama paragrafı; noktalı virgül ve cümle sonu
            noktası RTL kapta satır başına kaçar. Yön SABİTLENMEZ.
          */}
          <bdi>
            {tr(
              "product.documents.spec.note",
              "Aşağıdaki değerler Taşköprü sarımsağının kayıtlı çeşit tanımından gelir; her ürün için ayrıca ölçülen parti değerleri değildir.",
            )}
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
              {tr(
                "product.documents.spec.empty",
                "Çeşit özellikleri henüz yayınlanmadı.",
              )}
            </bdi>
          </p>
        )}
      </section>
    </div>
  );
}

/** Çeşit özellikleri — dolu olan alanlar sırayla, boşlar hiç kurulmadan. */
function buildVarietalRows(spec: PublicVarietalSpec, tr: Translate): SpecRow[] {
  /*
   * ⚠ Yalnızca ETİKETLER ve SÖZCÜK birimler ("diş", "kat", "ay") çeviriden
   * geçer. Sembol birimler (mm, g) ve sunucudan gelen serbest metin değerler
   * (renk, aroma, kuru madde) OLDUĞU GİBİ kalır: onlar kendi çeviri
   * yollarından gelir, burada anahtara çevrilmez.
   */
  return [
    ...maybeRow(
      tr("product.spec.bulbDiameter", "Baş çapı"),
      formatRangeTr(spec.bulbDiameterMinMm, spec.bulbDiameterMaxMm, "mm"),
    ),
    ...maybeRow(
      tr("product.spec.bulbWeight", "Baş ağırlığı"),
      formatRangeTr(spec.bulbWeightMinG, spec.bulbWeightMaxG, "g"),
    ),
    ...maybeRow(
      tr("product.spec.clovesPerBulb", "Baş başına diş sayısı"),
      formatRangeTr(
        spec.clovesPerBulbMin,
        spec.clovesPerBulbMax,
        tr("product.unit.clove", "diş"),
      ),
    ),
    ...maybeRow(
      tr("product.spec.protectiveScales", "Koruyucu dış kabuk"),
      formatRangeTr(
        spec.protectiveScalesMin,
        spec.protectiveScalesMax,
        tr("product.unit.layer", "kat"),
      ),
    ),
    ...maybeRow(
      tr("product.spec.avgCloveWeight", "Ortalama diş ağırlığı"),
      formatRangeTr(spec.avgCloveWeightMinG, spec.avgCloveWeightMaxG, "g", true),
    ),
    ...maybeRow(
      tr("product.spec.shelfLife", "Raf ömrü"),
      formatRangeTr(
        spec.shelfLifeMinMonths,
        spec.shelfLifeMaxMonths,
        tr("product.unit.month", "ay"),
      ),
    ),
    ...maybeRow(
      tr("product.spec.bulbScaleColor", "Baş kabuk rengi"),
      spec.bulbScaleColor,
    ),
    ...maybeRow(
      tr("product.spec.cloveScaleColor", "Diş kabuk rengi"),
      spec.cloveScaleColor,
    ),
    ...maybeRow(tr("product.spec.fleshColor", "Diş eti rengi"), spec.fleshColor),
    ...maybeRow(
      tr("product.spec.anthocyanin", "Antosiyanin dağılımı"),
      spec.anthocyaninLevel,
    ),
    ...maybeRow(tr("product.spec.aroma", "Aroma profili"), spec.aromaProfile),
    ...maybeRow(tr("product.spec.dryMatter", "Kuru madde"), spec.dryMatterLevel),
    ...maybeRow(
      tr("product.spec.transportResistance", "Taşımaya dayanıklılık"),
      spec.transportResistance,
    ),
  ];
}

/* ── 03 · İddialar ───────────────────────────────────────────────────── */

function ClaimsPanel({
  claims,
  tr,
}: {
  claims: PublicClaim[];
  tr: Translate;
}) {
  /*
   * ⚠ API YALNIZCA IsVerified = true iddiaları döndürür (backend Kural 2).
   * Liste boşsa doğrulanmış iddia yok demektir — katalogdaki doğrulanmamış
   * selenyum aralığı buraya YAZILMAZ. Boş kalması, doğru olmayan bir sayı
   * göstermekten iyidir.
   */
  if (claims.length === 0) {
    return (
      <UnavailableBlock
        title={tr(
          "product.claims.empty.title",
          "Bağımsız laboratuvar raporuyla doğrulanmış teknik iddia henüz yayınlanmadı",
        )}
        body={tr(
          "product.claims.empty.body",
          "Bu bölümde yalnızca arkasında bağımsız analiz raporu bulunan değerler yayınlanır. Doğrulama tamamlanmadan hiçbir sayı gösterilmez.",
        )}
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
          {tr(
            "product.claims.note",
            "Aşağıdaki her değerin arkasında yüklenmiş bir kaynak belge vardır; doğrulanmamış iddialar bu sayfada yer almaz.",
          )}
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
