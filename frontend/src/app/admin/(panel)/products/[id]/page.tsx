import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { apiGet } from "@/lib/api";
import type {
  AuthenticatedUser,
  LanguageDto,
  PackagingFormat,
  PagedResult,
  ProductDocument,
  ProductDocumentChecklistItem,
  ProductDocumentType,
  ProductStatus,
  SizeGrade,
  TranslationRow,
} from "@/lib/api-types";
import { Topbar } from "@/components/admin/Topbar";
import {
  DefinitionRow,
  EmptyValue,
  Field,
  Meter,
  MissingCountBadge,
  NumberInput,
  ProductStatusPill,
  RangeField,
  SegmentField,
  TextInput,
  ToggleField,
  type SelectOption,
} from "@/components/admin/products/FormField";
import {
  TabbedPanel,
  resolveSection,
  type SectionFill,
  type TabSection,
} from "@/components/admin/SectionTabs";
import {
  InheritedSpecBlock,
  type VarietalSpecification,
} from "@/components/admin/products/InheritedSpecBlock";
import {
  LogisticsSection,
  REQUIRED_LOGISTICS_FIELD_COUNT,
  countMissingLogisticsFields,
  type ProductHsCode,
  type ProductLogistics,
} from "@/components/admin/products/LogisticsSection";
import { DocumentDropzone } from "@/components/admin/products/DocumentDropzone";

export const metadata: Metadata = {
  title: "Ürün detayı · US Garlic Land",
};

/* ── Tipler ───────────────────────────────────────────────────────────── */

/** Backend: ProductDetailDto (USGarlicLand.Application.Catalog). */
interface ProductDetail {
  id: number;
  sku: string;
  slug: string;
  categoryId: number;
  categorySlug: string | null;
  packagingFormat: PackagingFormat;
  sizeGrade: SizeGrade;
  bulbsPerPack: number | null;
  netWeightMinG: number | null;
  netWeightMaxG: number | null;
  weightTolerancePercent: number | null;
  caliberMinMm: number | null;
  caliberMaxMm: number | null;
  harvestSeason: string | null;
  originText: string;
  status: ProductStatus;
  completionPercent: number;
  sortOrder: number;
  publishedVersion: string | null;
  draftVersion: string | null;
  publishedAt: string | null;
  logisticsComplete: boolean;
  missingLogisticsFieldCount: number;
  createdAt: string;
  updatedAt: string | null;
  varietalSpecification: VarietalSpecification | null;
  logistics: ProductLogistics | null;
  hsCodes: ProductHsCode[];
  incotermCodes: string[];
  targetMarkets: {
    countryId: number;
    isoAlpha2: string;
    nameTr: string;
    nameEn: string;
    region: string | null;
  }[];
}

/* ── Etiket sözlükleri ────────────────────────────────────────────────── */

const numberFormat = new Intl.NumberFormat("tr-TR");
const decimalFormat = new Intl.NumberFormat("tr-TR", {
  maximumFractionDigits: 1,
});

const PACKAGING_OPTIONS: SelectOption[] = [
  { value: "WithStalk", label: "Saplı" },
  { value: "Stemless", label: "Sapsız" },
  { value: "Peeled", label: "Soyulmuş" },
  { value: "Powder", label: "Toz" },
];

const SIZE_OPTIONS: SelectOption[] = [
  { value: "Large", label: "İri" },
  { value: "Medium", label: "Orta" },
  { value: "Small", label: "Küçük" },
  { value: "NotApplicable", label: "Uygulanmaz" },
];

const GRAM_UNIT: SelectOption[] = [{ value: "g", label: "g" }];
const MM_UNIT: SelectOption[] = [{ value: "mm", label: "mm" }];

const DOCUMENT_TYPE_LABEL: Record<ProductDocumentType, string> = {
  Phytosanitary: "Bitki Sağlık Sertifikası",
  MrlAnalysis: "Pestisit Kalıntı Analiz Raporu (MRL)",
  CertificateOfOrigin: "Menşe Şahadetnamesi",
  SpecSheet: "Spesifikasyon Föyü",
  GlobalGap: "GlobalG.A.P. Sertifikası",
  Eur1: "EUR.1 Dolaşım Belgesi",
  LabAnalysis: "Laboratuvar Analiz Raporu",
};

/* ── Biçimleyiciler ───────────────────────────────────────────────────── */

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("tr-TR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }).format(date);
}

/** Dosya boyutu — Türkçe ondalık ayracı virgül (1,8 MB). */
function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${numberFormat.format(bytes)} B`;
  if (bytes < 1024 * 1024) return `${decimalFormat.format(bytes / 1024)} KB`;
  return `${decimalFormat.format(bytes / (1024 * 1024))} MB`;
}

/** Doluluk noktasının üç durumu. Toplam sıfırsa "boş" — bölünme yapılmaz. */
function fillOf(filled: number, total: number): SectionFill {
  if (total === 0 || filled === 0) return "empty";
  return filled >= total ? "full" : "partial";
}

function fillTitle(filled: number, total: number, unavailable?: string): string {
  if (unavailable) return unavailable;
  if (total === 0) return "Bu bölüm için veri kaynağı yok";
  return `${numberFormat.format(filled)} / ${numberFormat.format(total)} alan dolu`;
}

function countFilled(values: unknown[]): number {
  return values.filter(
    (value) => value !== null && value !== undefined && value !== "",
  ).length;
}

/* ── Sayfa ────────────────────────────────────────────────────────────── */

/**
 * Yedi bölüm, yedi sekme (`?bolum=`).
 *
 * Önce hepsi alt alta duruyordu ve solda kaydırmayı izleyen bir bölüm menüsü
 * vardı; ekran yaklaşık beş ekran boyuydu. Lojistiği düzeltmek isteyen operatör
 * her açılışta temel bilgileri ve çeşit özelliklerini geçmek zorundaydı.
 * Sekmeye çevrilince yalnızca AÇIK bölüm render ediliyor — hem ekran hem de
 * sunucunun ürettiği HTML küçülüyor.
 *
 * Etiketler ve sıra korundu: menüde ezber olmuş bir sıra vardı, sekmeye
 * geçerken onu değiştirmek gereksiz bir yeniden öğrenme maliyeti olurdu.
 */
const PRODUCT_SECTION_META = [
  {
    id: "temel-bilgiler",
    label: "Temel Bilgiler",
    description: "Ürünün kimliği ve fiziksel tanımı.",
  },
  {
    id: "ambalaj",
    label: "Ambalaj",
    description: "Perakende ve toptan sunum biçimi.",
  },
  {
    id: "cesit-ozellikleri",
    label: "Çeşit Özellikleri",
    description: "Çeşide ait, ürüne değil. Salt okunur.",
  },
  {
    id: "lojistik",
    label: "Lojistik ve İhracat",
    description: "Konteyner ve navlun hesabının dayanağı.",
  },
  {
    id: "cografi-isaret",
    label: "Coğrafi İşaret",
    description: "Tescil kaydı — salt okunur referans veri.",
  },
  {
    id: "belgeler",
    label: "Belgeler",
    description: "Spesifikasyon föyü, sertifikalar ve analiz raporları.",
  },
  {
    id: "ceviri",
    label: "Çeviri Durumu",
    description: "Bu ürüne bağlı çeviri anahtarlarının dil bazında durumu.",
  },
] as const;

export default async function ProductDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const productId = Number(id);

  if (!Number.isInteger(productId) || productId <= 0) notFound();

  const activeSection = resolveSection(
    (await searchParams).bolum,
    PRODUCT_SECTION_META,
  );

  const [detailResult, documentsResult, checklistResult, meResult, languagesResult] =
    await Promise.all([
      apiGet<ProductDetail>(`/api/products/${productId}`),
      apiGet<ProductDocument[]>(`/api/products/${productId}/documents`),
      apiGet<ProductDocumentChecklistItem[]>(
        `/api/products/${productId}/documents/checklist`,
      ),
      apiGet<AuthenticatedUser>("/api/auth/me"),
      apiGet<LanguageDto[]>("/api/languages"),
    ]);

  if (!detailResult.ok) {
    if (detailResult.status === 404) notFound();
    return (
      <>
        <Topbar
          title="Ürün detayı"
          crumbs={[
            { label: "Panel", href: "/admin/dashboard" },
            { label: "Ürünler", href: "/admin/products" },
            { label: `#${productId}` },
          ]}
          userInitials={meResult.ok ? meResult.data.initials : "?"}
        />
        <main className="mx-auto max-w-[1440px] p-6">
          <div className="rounded border border-border-light bg-card px-6 py-12 text-center">
            <p className="text-[15px] font-medium text-status-danger-fg">
              Ürün yüklenemedi
            </p>
            <p className="mx-auto mt-2 max-w-md rounded border border-border-light bg-surface-subtle p-3 font-mono text-[11px] text-text-muted">
              {detailResult.error}
            </p>
          </div>
        </main>
      </>
    );
  }

  const product = detailResult.data;
  const documents = documentsResult.ok ? documentsResult.data : [];
  const checklist = checklistResult.ok ? checklistResult.data : [];
  const languages = languagesResult.ok ? languagesResult.data : [];

  /*
   * Çeviri durumu ürün bazında sorgulanır: çeviri anahtarları EntityType/EntityId
   * ile varlığa bağlanabiliyor. Bu ürün için hiç anahtar tanımlı değilse uç boş
   * döner ve ekranda "—" gösterilir — sıfır yüzde yazmak, çevirinin başladığı
   * ama ilerlemediği izlenimi verirdi.
   */
  const translationResults = await Promise.all(
    languages.map((language) =>
      apiGet<PagedResult<TranslationRow>>(
        `/api/translations?TargetLanguage=${encodeURIComponent(language.code)}` +
          `&EntityType=Product&EntityId=${productId}&Page=1&PageSize=200`,
      ),
    ),
  );

  const translationRows = languages.map((language, index) => {
    const result = translationResults[index];
    const rows = result.ok ? result.data.items : [];
    const total = result.ok ? result.data.totalCount : 0;
    const approved = rows.filter((row) => row.targetStatus === "Approved").length;

    return {
      language,
      available: result.ok,
      total,
      approved,
      percent: total > 0 ? Math.round((approved / total) * 100) : 0,
    };
  });

  const translationKeyTotal = translationRows.reduce(
    (sum, row) => sum + row.total,
    0,
  );
  const translationApprovedTotal = translationRows.reduce(
    (sum, row) => sum + row.approved,
    0,
  );

  /* ── Bölüm doluluk hesapları — hepsi gerçek veriden ── */

  const basicValues = [
    product.slug,
    product.sku,
    product.packagingFormat,
    product.sizeGrade,
    product.bulbsPerPack,
    product.netWeightMinG,
    product.netWeightMaxG,
    product.originText,
    product.harvestSeason,
  ];
  const basicFilled = countFilled(basicValues);

  // Ambalaj bölümünün dört alanından yalnızca "ambalaj tipi" karşılığı
  // (ProductLogistics.CartonMaterial) API'de var; diğer üçünün kaynağı yok.
  const packagingFilled = countFilled([product.logistics?.cartonMaterial]);

  const spec = product.varietalSpecification;
  const specValues = spec
    ? [
        spec.bulbDiameterMinMm,
        spec.bulbDiameterMaxMm,
        spec.bulbWeightMinG,
        spec.bulbWeightMaxG,
        spec.clovesPerBulbMin,
        spec.clovesPerBulbMax,
        spec.protectiveScalesMin,
        spec.protectiveScalesMax,
        spec.avgCloveWeightMinG,
        spec.avgCloveWeightMaxG,
        spec.shelfLifeMinMonths,
        spec.shelfLifeMaxMonths,
        spec.bulbScaleColor,
        spec.cloveScaleColor,
        spec.fleshColor,
        spec.anthocyaninLevel,
        spec.aromaProfile,
        spec.dryMatterLevel,
        spec.transportResistance,
      ]
    : [];
  const specFilled = countFilled(specValues);

  const missingLogistics = countMissingLogisticsFields(product.logistics);
  const logisticsFilled = REQUIRED_LOGISTICS_FIELD_COUNT - missingLogistics;

  const requiredDocuments = checklist.filter((entry) => entry.isRequired);
  const uploadedRequired = requiredDocuments.filter(
    (entry) => entry.isUploaded,
  ).length;

  /*
   * Doluluk noktaları sekmelere TAŞINDI. Menü kaybolduğu için bu bilgi de
   * kaybolsaydı, operatör hangi bölümün eksik olduğunu ancak tek tek açarak
   * görebilirdi — sekmeli düzenin tek gerçek maliyeti bu olurdu ve nokta onu
   * kapatıyor.
   */
  const sectionFills: Record<string, { fill: SectionFill; fillTitle: string }> = {
    "temel-bilgiler": {
      fill: fillOf(basicFilled, basicValues.length),
      fillTitle: fillTitle(basicFilled, basicValues.length),
    },
    ambalaj: {
      fill: fillOf(packagingFilled, 4),
      fillTitle: `${packagingFilled} / 4 alan dolu · üç alanın API karşılığı henüz yok`,
    },
    "cesit-ozellikleri": {
      fill: fillOf(specFilled, specValues.length),
      fillTitle: fillTitle(specFilled, specValues.length),
    },
    lojistik: {
      fill: fillOf(logisticsFilled, REQUIRED_LOGISTICS_FIELD_COUNT),
      fillTitle: fillTitle(logisticsFilled, REQUIRED_LOGISTICS_FIELD_COUNT),
    },
    "cografi-isaret": {
      fill: "empty",
      fillTitle: "Coğrafi işaret kaydı için henüz bir API ucu yok",
    },
    belgeler: {
      fill: fillOf(uploadedRequired, requiredDocuments.length),
      fillTitle: `${uploadedRequired} / ${requiredDocuments.length} zorunlu belge yüklü`,
    },
    ceviri: {
      fill: fillOf(translationApprovedTotal, translationKeyTotal),
      fillTitle:
        translationKeyTotal === 0
          ? "Bu ürün için çeviri anahtarı tanımlı değil"
          : `${translationApprovedTotal} / ${translationKeyTotal} anahtar onaylı`,
    },
  };

  const sections: TabSection[] = PRODUCT_SECTION_META.map((meta) => ({
    id: meta.id,
    label: meta.label,
    ...sectionFills[meta.id],
  }));

  const activeMeta =
    PRODUCT_SECTION_META.find((meta) => meta.id === activeSection) ??
    PRODUCT_SECTION_META[0];

  const sectionHref = (sectionId: string) =>
    `/admin/products/${productId}?bolum=${sectionId}`;

  const userInitials = meResult.ok ? meResult.data.initials : "?";

  return (
    <>
      <Topbar
        title={product.slug}
        crumbs={[
          { label: "Panel", href: "/admin/dashboard" },
          { label: "Ürünler", href: "/admin/products" },
          { label: product.sku },
        ]}
        userInitials={userInitials}
      />

      <main className="mx-auto max-w-[1440px] p-6 pb-6">
        {/* ── HERO ── */}
        <section className="rounded border border-border-light bg-card">
          <header className="flex flex-wrap items-start justify-between gap-4 px-6 pt-5">
            <div className="min-w-0">
              <h2 className="flex flex-wrap items-center gap-3 text-[20px] font-semibold leading-tight tracking-[-0.01em] text-text-main">
                {product.slug}
                <span className="font-mono text-[13px] font-medium text-text-muted">
                  {product.sku}
                </span>
              </h2>
              <p className="mt-1 text-[12px] text-text-muted">
                {product.categorySlug
                  ? `Kategori: ${product.categorySlug}`
                  : "Kategori bilgisi dönmedi"}
                {product.incotermCodes.length > 0 &&
                  ` · Teslim şekli: ${product.incotermCodes.join(", ")}`}
              </p>
            </div>

            <ProductStatusPill status={product.status} />
          </header>

          <dl className="mt-5 grid grid-cols-1 divide-y divide-row-rule border-t border-row-rule sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4">
            <HeroCell
              term="Kayıt doluluğu"
              value={`%${numberFormat.format(product.completionPercent)}`}
            />
            <HeroCell
              term="Eksik lojistik alan"
              value={numberFormat.format(missingLogistics)}
              hint={`${REQUIRED_LOGISTICS_FIELD_COUNT} zorunlu alan içinde`}
              tone={missingLogistics > 0 ? "warning" : "default"}
              withBorder
            />
            <HeroCell
              term="Çeviri durumu"
              value={
                translationKeyTotal === 0
                  ? "—"
                  : `%${numberFormat.format(
                      Math.round(
                        (translationApprovedTotal / translationKeyTotal) * 100,
                      ),
                    )}`
              }
              hint={
                translationKeyTotal === 0
                  ? "Ürüne bağlı çeviri anahtarı yok"
                  : `${numberFormat.format(translationApprovedTotal)} / ${numberFormat.format(translationKeyTotal)} onaylı`
              }
              tone={translationKeyTotal === 0 ? "muted" : "default"}
              withBorder
            />
            <HeroCell
              term="Son güncelleme"
              value={formatDate(product.updatedAt)}
              hint={
                product.updatedAt
                  ? undefined
                  : "Kayıt oluşturulduğundan beri değişmedi"
              }
              tone={product.updatedAt ? "default" : "muted"}
              withBorder
            />
          </dl>

          <div className="px-6 pb-5">
            <Meter
              percent={product.completionPercent}
              label="Kayıt doluluğu"
            />
          </div>
        </section>

        {/* Bu turun kapsamı — ekranda açıkça yazılır ki kimse kaydettiğini sanmasın */}
        <p className="mt-4 rounded border border-border-light bg-surface-subtle px-4 py-2.5 text-[12px] text-text-muted">
          Bu ekran şu an <span className="font-medium text-text-main">salt
          okuma</span> ve <span className="font-medium text-text-main">belge
          yükleme</span> için bağlıdır. Form alanları düzenlenebilir görünür
          ancak kaydetme (PUT) uçları henüz bağlanmadı — girdiğiniz değerler
          sayfadan ayrılınca kaybolur.
        </p>

        <div className="mt-6">
          <TabbedPanel
            sections={sections}
            activeId={activeSection}
            buildHref={sectionHref}
            label="Ürün bölümleri"
            description={activeMeta.description}
          >
            {/* ── TEMEL BİLGİLER ── */}
            {activeSection === "temel-bilgiler" && (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <Field label="Ürün adı (slug)" htmlFor="basic-slug">
                  <TextInput id="basic-slug" value={product.slug} />
                </Field>

                <Field label="SKU" htmlFor="basic-sku">
                  <TextInput id="basic-sku" value={product.sku} mono />
                </Field>

                <SegmentField
                  label="Format"
                  name="basic-packagingFormat"
                  options={PACKAGING_OPTIONS}
                  value={product.packagingFormat}
                />

                <SegmentField
                  label="Boy"
                  name="basic-sizeGrade"
                  options={SIZE_OPTIONS}
                  value={product.sizeGrade}
                  note={
                    product.sizeGrade === "NotApplicable"
                      ? "Toz ve soyulmuş üründe boy sınıfı uygulanmaz."
                      : undefined
                  }
                />

                <Field
                  label="Baş adedi"
                  htmlFor="basic-bulbsPerPack"
                  missing={product.bulbsPerPack === null}
                >
                  <NumberInput
                    id="basic-bulbsPerPack"
                    value={product.bulbsPerPack}
                    placeholder="örn. 3"
                  />
                </Field>

                <RangeField
                  label="Net ağırlık"
                  id="basic-netWeight"
                  min={product.netWeightMinG}
                  max={product.netWeightMaxG}
                  unitOptions={GRAM_UNIT}
                  placeholderMin="asgari"
                  placeholderMax="azami"
                  missing={
                    product.netWeightMinG === null &&
                    product.netWeightMaxG === null
                  }
                />

                <Field label="Menşei" htmlFor="basic-originText">
                  <TextInput id="basic-originText" value={product.originText} />
                </Field>

                <Field
                  label="Hasat sezonu"
                  htmlFor="basic-harvestSeason"
                  missing={!product.harvestSeason}
                >
                  <TextInput
                    id="basic-harvestSeason"
                    value={product.harvestSeason}
                    placeholder="örn. Temmuz – Ağustos"
                  />
                </Field>

                <RangeField
                  label="Kalibre"
                  id="basic-caliber"
                  min={product.caliberMinMm}
                  max={product.caliberMaxMm}
                  unitOptions={MM_UNIT}
                  placeholderMin="asgari"
                  placeholderMax="azami"
                  note="Müşteri teyidi bekliyor. Kalibre değerleri teyit alınmadan doldurulmaz; boş olması normaldir."
                  className="md:col-span-2"
                />
              </div>
            )}

            {/* ── AMBALAJ ── */}
            {activeSection === "ambalaj" && (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <Field
                  label="Ambalaj tipi"
                  htmlFor="packaging-cartonMaterial"
                  missing={!product.logistics?.cartonMaterial}
                  note="Kaynak: lojistik kaydındaki koli malzemesi alanı."
                >
                  <TextInput
                    id="packaging-cartonMaterial"
                    value={product.logistics?.cartonMaterial ?? null}
                    placeholder="örn. file torba, oluklu mukavva koli"
                  />
                </Field>

                <Field
                  label="File rengi"
                  htmlFor="packaging-netColor"
                  note="Veri kaynağı yok: ürün modelinde bu alanın karşılığı henüz tanımlı değil."
                >
                  <TextInput
                    id="packaging-netColor"
                    value={null}
                    placeholder="veri kaynağı bekleniyor"
                  />
                </Field>

                <Field
                  label="Kapatma şekli"
                  htmlFor="packaging-closure"
                  note="Veri kaynağı yok: ürün modelinde bu alanın karşılığı henüz tanımlı değil."
                >
                  <TextInput
                    id="packaging-closure"
                    value={null}
                    placeholder="veri kaynağı bekleniyor"
                  />
                </Field>

                <ToggleField
                  label="Perakende etiketi"
                  id="packaging-retailLabel"
                  checked={false}
                  description="Veri kaynağı yok — anahtar kapalı başlar, bu bir kayıt değeri değildir."
                />
              </div>
            )}

            {/* ── ÇEŞİT ÖZELLİKLERİ ── */}
            {activeSection === "cesit-ozellikleri" && (
              <InheritedSpecBlock spec={spec} />
            )}

            {/* ── LOJİSTİK ── */}
            {activeSection === "lojistik" && (
              <div className="space-y-4">
                {/* Eksik alan rozeti bölüm başlığından buraya taşındı: sekme
                    çubuğunda başlık şeridi yok, rozetin yeri içeriğin üstü. */}
                <div className="flex justify-end">
                  <MissingCountBadge count={missingLogistics} />
                </div>

                <LogisticsSection
                  logistics={product.logistics}
                  hsCodes={product.hsCodes}
                />
              </div>
            )}

            {/* ── COĞRAFİ İŞARET ── */}
            {activeSection === "cografi-isaret" && <GeographicalIndicationCard />}

            {/* ── BELGELER ── */}
            {activeSection === "belgeler" && (
              <div className="space-y-6">
                <p className="flex justify-end">
                  <span className="inline-flex h-[22px] items-center gap-1.5 rounded-badge bg-surface-subtle px-2 text-[11px] font-semibold text-text-muted">
                    {numberFormat.format(uploadedRequired)} /{" "}
                    {numberFormat.format(requiredDocuments.length)} zorunlu belge
                  </span>
                </p>

                <DocumentDropzone
                  productId={product.id}
                  documentTypes={checklist.map((entry) => ({
                    value: entry.documentType,
                    label: entry.label,
                  }))}
                  languages={languages.map((language) => ({
                    code: language.code,
                    nativeName: language.nativeName,
                  }))}
                />

                <DocumentTable
                  documents={documents}
                  failed={!documentsResult.ok}
                  error={documentsResult.ok ? null : documentsResult.error}
                />

                <ChecklistBlock
                  checklist={checklist}
                  failed={!checklistResult.ok}
                />
              </div>
            )}

            {/* ── ÇEVİRİ DURUMU ── */}
            {activeSection === "ceviri" &&
              (languages.length === 0 ? (
                <p className="text-[13px] text-text-muted">
                  Dil listesi alınamadı; çeviri durumu gösterilemiyor.
                </p>
              ) : (
                <div className="space-y-3">
                  {translationRows.map((row) => (
                    <TranslationRowView key={row.language.code} row={row} />
                  ))}

                  {translationKeyTotal === 0 && (
                    <p className="rounded border border-border-light bg-surface-subtle px-3 py-2 text-[12px] text-text-muted">
                      Bu ürün için{" "}
                      <span className="font-mono">
                        EntityType=Product
                      </span>{" "}
                      ile tanımlanmış çeviri anahtarı bulunmuyor. Ürün adı ve
                      açıklaması çeviri kataloğuna eklendiğinde bu satırlar
                      dolacak.
                    </p>
                  )}
                </div>
              ))}
          </TabbedPanel>
        </div>
      </main>

      {/* ── Alt aksiyon barı ── */}
      <div className="sticky bottom-0 z-20 border-t border-border-light bg-card">
        <div className="mx-auto flex h-actionbar max-w-[1440px] items-center justify-between gap-4 px-6">
          {/*
            Otomatik kayıt göstergesi DOLU DEĞİL: bu turda PUT ucu bağlanmadı,
            "Taslak kaydedildi" yazmak kaydedilmemiş bir formu kaydedilmiş
            göstermek olurdu. Nokta içi boş halka olarak durur.
          */}
          <p className="flex items-center gap-2 text-[12px] text-text-muted">
            <span
              aria-hidden
              className="size-1.5 shrink-0 rounded-full border border-border-light"
            />
            Otomatik kayıt bağlı değil · değişiklikler saklanmıyor
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-disabled="true"
              title="Public site henüz yayında değil"
              className="h-8 rounded px-3 text-[13px] text-sage-deep transition-colors duration-[120ms] hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2"
            >
              Sitede önizle
            </button>

            <button
              type="button"
              aria-disabled="true"
              title="Yayınlama ucu bu turda bağlanmadı"
              className="h-8 rounded bg-sage-deep px-4 text-[13px] font-semibold text-white transition-colors duration-[120ms] hover:bg-sage-secondary focus-visible:outline-2 focus-visible:outline-sage-deep focus-visible:outline-offset-2"
            >
              Yayınla
            </button>
          </div>
        </div>
      </div>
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
  tone?: "default" | "warning" | "muted";
  withBorder?: boolean;
}) {
  const valueClass =
    tone === "muted" ? "text-text-faint" : "text-text-main";
  const hintClass =
    tone === "warning"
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

/* ── Coğrafi işaret kartı ─────────────────────────────────────────────── */

/**
 * Coğrafi işaret tescil kaydı.
 *
 * Veri tabanında GeographicalIndications tablosu var ve seed edilmiş, ancak
 * hiçbir API ucu bu kaydı DÖNDÜRMÜYOR (ProductDetailDto'da da yok). Katalogdan
 * bilinen değerleri buraya elle yazmak, panelin geri kalanının dürüstlüğünü
 * bozardı: ekrandaki her değer bir uçtan gelmelidir. Bu yüzden alanlar boş.
 */
function GeographicalIndicationCard() {
  const rows = [
    "Tür",
    "Dosya No",
    "Tescil No",
    "Tescil Tarihi",
    "İl",
    "Başvuru Sahibi",
  ];

  return (
    <div
      className="rounded border bg-card"
      style={{ borderColor: "#8C8517" }}
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3" style={{ borderColor: "#8C8517" }}>
        <h3 className="text-[13px] font-semibold text-text-main">
          Tescil kaydı
        </h3>
        <span className="inline-flex h-[22px] items-center gap-1.5 rounded-badge px-2 text-[11px] font-semibold" style={{ color: "#8C8517", border: "1px solid #8C8517" }}>
          <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: "#8C8517" }} />
          Salt okunur
        </span>
      </header>

      <dl className="px-5 py-2">
        {rows.map((term) => (
          <DefinitionRow key={term} term={term} mono>
            <EmptyValue hint="Bu alan için bir API ucu yok" />
          </DefinitionRow>
        ))}
      </dl>

      <p className="border-t border-row-rule px-5 py-3 text-[11px] leading-relaxed text-text-muted">
        Tescil kaydı veri tabanında mevcut, ancak henüz bir API ucundan
        dönmüyor. Katalogdaki değerleri buraya elle yazmak yerine alanlar boş
        bırakıldı — panelde gösterilen her değerin arkasında bir uç olmalı.
      </p>
    </div>
  );
}

/* ── Belge tablosu ────────────────────────────────────────────────────── */

function DocumentTable({
  documents,
  failed,
  error,
}: {
  documents: ProductDocument[];
  failed: boolean;
  error: string | null;
}) {
  if (failed) {
    return (
      <div className="rounded border border-border-light px-4 py-6 text-center">
        <p className="text-[13px] font-medium text-status-danger-fg">
          Belge listesi yüklenemedi
        </p>
        {error && (
          <p className="mx-auto mt-2 max-w-md rounded border border-border-light bg-surface-subtle p-2 font-mono text-[11px] text-text-muted">
            {error}
          </p>
        )}
      </div>
    );
  }

  if (documents.length === 0) {
    return (
      <p className="rounded border border-border-light px-4 py-6 text-center text-[13px] text-text-muted">
        Bu ürüne henüz belge yüklenmedi.
      </p>
    );
  }

  return (
    <div className="scroll-x rounded border border-border-light">
      <table className="w-full min-w-[880px] border-collapse text-left">
        <thead>
          <tr className="border-b border-border-light">
            {[
              "Dosya",
              "Tür",
              "Dil",
              "Sürüm",
              "Boyut",
              "Sayfa",
              "Yükleyen",
              "Tarih",
            ].map((label, index) => (
              <th
                key={label}
                scope="col"
                className={[
                  "h-10 bg-card px-4 text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted",
                  index >= 3 && index <= 5 ? "text-right" : "text-left",
                ].join(" ")}
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {documents.map((document) => (
            <tr
              key={document.id}
              className="border-b border-row-rule transition-colors last:border-b-0 hover:bg-surface-subtle"
            >
              <td className="px-4 py-2.5 align-middle text-[13px]">
                <span className="block truncate font-medium text-text-main">
                  {document.originalFileName}
                </span>
                {document.isExpired && (
                  <span className="mt-1 inline-flex h-[22px] items-center gap-1.5 rounded-badge bg-status-danger-bg px-2 text-[11px] font-semibold text-status-danger-fg">
                    <span
                      aria-hidden
                      className="size-1.5 rounded-full bg-status-danger-fg"
                    />
                    Süresi geçmiş
                  </span>
                )}
              </td>

              <td className="px-4 py-2.5 align-middle text-[13px] text-text-main">
                {DOCUMENT_TYPE_LABEL[document.documentType] ??
                  document.documentType}
              </td>

              <td className="px-4 py-2.5 align-middle text-[13px]">
                {document.languageCode ? (
                  <span className="rounded-[2px] border border-border-light bg-surface-subtle px-1 py-px font-mono text-[10px] uppercase text-text-muted">
                    {document.languageCode}
                  </span>
                ) : (
                  <span className="text-[11px] text-text-faint">
                    dil bağımsız
                  </span>
                )}
              </td>

              <td className="px-4 py-2.5 text-right align-middle font-mono text-[13px] text-text-main">
                v{document.version}
              </td>

              <td className="px-4 py-2.5 text-right align-middle text-[13px] tabular-nums text-text-main">
                {formatBytes(document.fileSizeBytes)}
              </td>

              <td className="px-4 py-2.5 text-right align-middle text-[13px] tabular-nums text-text-main">
                {document.pageCount === null ? (
                  <span className="text-text-faint">—</span>
                ) : (
                  numberFormat.format(document.pageCount)
                )}
              </td>

              <td className="px-4 py-2.5 align-middle text-[13px]">
                {document.uploadedByUserFullName ?? (
                  <span className="text-text-faint">—</span>
                )}
              </td>

              <td className="px-4 py-2.5 align-middle text-[13px] tabular-nums text-text-main">
                {formatDate(document.createdAt)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ── Zorunlu belge listesi ────────────────────────────────────────────── */

function ChecklistBlock({
  checklist,
  failed,
}: {
  checklist: ProductDocumentChecklistItem[];
  failed: boolean;
}) {
  if (failed) {
    return (
      <p className="rounded border border-border-light bg-surface-subtle px-4 py-3 text-[12px] text-text-muted">
        Zorunlu belge listesi alınamadı.
      </p>
    );
  }

  return (
    <div className="rounded border border-border-light bg-surface-subtle p-4">
      <h3 className="text-[13px] font-semibold text-text-main">
        Zorunlu belge listesi
      </h3>
      <p className="mt-0.5 text-[12px] text-text-muted">
        Süresi geçmiş belge yüklenmiş sayılmaz — geçersiz sertifika, olmayan
        sertifikadır.
      </p>

      <ul className="mt-3 grid grid-cols-1 gap-x-8 md:grid-cols-2">
        {checklist.map((entry) => (
          <li
            key={entry.documentType}
            className="flex items-center gap-2 border-b border-row-rule py-2 last:border-b-0"
          >
            <span
              aria-hidden
              className={[
                "w-4 shrink-0 text-center text-[13px] font-semibold",
                entry.isUploaded
                  ? "text-status-success-fg"
                  : entry.isRequired
                    ? "text-status-warning-fg"
                    : "text-text-faint",
              ].join(" ")}
            >
              {entry.isUploaded ? "✓" : "✗"}
            </span>

            <span className="min-w-0 flex-1 truncate text-[13px] text-text-main">
              {entry.label}
            </span>

            <span className="shrink-0 text-[11px] text-text-muted">
              {entry.isUploaded
                ? `v${entry.version}`
                : entry.isRequired
                  ? "zorunlu · eksik"
                  : "opsiyonel"}
            </span>

            <span className="sr-only">
              {entry.isUploaded ? "yüklendi" : "yüklenmedi"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ── Çeviri satırı ────────────────────────────────────────────────────── */

function TranslationRowView({
  row,
}: {
  row: {
    language: LanguageDto;
    available: boolean;
    total: number;
    approved: number;
    percent: number;
  };
}) {
  const hasData = row.available && row.total > 0;

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-row-rule pb-3 last:border-b-0 last:pb-0">
      <span className="flex w-[160px] shrink-0 items-center gap-2">
        <span className="rounded-[2px] border border-border-light bg-surface-subtle px-1 py-px font-mono text-[10px] uppercase text-text-muted">
          {row.language.code}
        </span>
        <span className="truncate text-[13px] text-text-main">
          {row.language.nativeName}
        </span>
      </span>

      <span className="min-w-[160px] flex-1">
        <Meter
          percent={hasData ? row.percent : 0}
          label={`${row.language.nativeName} çeviri doluluğu`}
        />
      </span>

      <span className="w-[120px] shrink-0 text-right text-[12px] tabular-nums">
        {hasData ? (
          <span className="text-text-muted">
            {numberFormat.format(row.approved)} /{" "}
            {numberFormat.format(row.total)}
          </span>
        ) : (
          <span className="text-text-faint">—</span>
        )}
      </span>

      <span className="w-[130px] shrink-0 text-right">
        {row.language.isDefault ? (
          <span className="inline-flex h-[22px] items-center gap-1.5 rounded-badge bg-status-info-bg px-2 text-[11px] font-semibold text-status-info-fg">
            <span
              aria-hidden
              className="size-1.5 rounded-full bg-status-info-fg"
            />
            Kaynak dil
          </span>
        ) : !row.available ? (
          <span className="inline-flex h-[22px] items-center gap-1.5 rounded-badge bg-status-danger-bg px-2 text-[11px] font-semibold text-status-danger-fg">
            <span
              aria-hidden
              className="size-1.5 rounded-full bg-status-danger-fg"
            />
            Alınamadı
          </span>
        ) : row.total === 0 ? (
          <span className="inline-flex h-[22px] items-center gap-1.5 rounded-badge border border-border-light bg-card px-2 text-[11px] font-semibold text-text-muted">
            <span
              aria-hidden
              className="size-1.5 rounded-full border border-border-light"
            />
            Anahtar yok
          </span>
        ) : row.percent === 100 ? (
          <span className="inline-flex h-[22px] items-center gap-1.5 rounded-badge bg-status-success-bg px-2 text-[11px] font-semibold text-status-success-fg">
            <span
              aria-hidden
              className="size-1.5 rounded-full bg-status-success-fg"
            />
            Onaylı
          </span>
        ) : (
          <span className="inline-flex h-[22px] items-center gap-1.5 rounded-badge bg-status-warning-bg px-2 text-[11px] font-semibold text-status-warning-fg">
            <span
              aria-hidden
              className="size-1.5 rounded-full bg-status-warning-fg"
            />
            Eksik
          </span>
        )}
      </span>
    </div>
  );
}
