/**
 * Backend DTO'larının TypeScript karşılıkları.
 *
 * Kaynak: USGarlicLand.Application katmanındaki record'lar.
 * Enum'lar API'de İSİM olarak serileşiyor (JsonStringEnumConverter), bu yüzden
 * burada da string birleşim tipi olarak tanımlıdır — sayısal sıraya bağımlılık yok.
 */

export type QuoteRequestStatus =
  | "New"
  | "UnderReview"
  | "OnHold"
  | "SampleSent"
  | "Quoted"
  | "Won"
  | "Lost"
  | "Irrelevant";

export type VolumeUnit = "Kg" | "MetricTon" | "Fcl20Reefer" | "Fcl40Reefer";

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface QuoteRequestListItem {
  id: number;
  referenceNo: string;
  companyLegalName: string;
  contactPerson: string;
  corporateEmail: string;
  countryId: number;
  countryIsoAlpha2: string;
  countryNameTr: string;
  volumeAmount: number;
  volumeUnit: VolumeUnit;
  incotermCode: string | null;
  dischargePortText: string | null;
  status: QuoteRequestStatus;
  estimatedValueEur: number | null;
  assignedUserId: number | null;
  assignedUserInitials: string | null;
  createdAt: string;
  productCount: number;
}

export interface LanguageCoverage {
  languageCode: string;
  nativeName: string;
  isRtl: boolean;
  isDefault: boolean;
  totalKeys: number;
  translatedCount: number;
  missingCount: number;
  needsReviewCount: number;
  outdatedCount: number;
  approvedCount: number;
  /** Çevirmen ilerlemesi — Draft ve NeedsReview de sayılır. */
  completionPercent: number;
  /** Ziyaretçinin gerçekten gördüğü oran — yalnızca Approved sayılır. */
  publishedPercent: number;
}

export interface TranslationCoverage {
  sourceLanguageCode: string;
  totalKeys: number;
  languages: LanguageCoverage[];
}

export interface AuthenticatedUser {
  id: number;
  fullName: string;
  initials: string;
  email: string;
  jobTitle: string | null;
  panelLanguageCode: string;
  mustChangePassword: boolean;
  roles: string[];
}

export interface TokenResponse {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  user: AuthenticatedUser;
}

// ─────────────────────────────── Katalog ───────────────────────────────

export type ProductStatus = "Draft" | "Published" | "Archived";
export type PackagingFormat = "WithStalk" | "Stemless" | "Peeled" | "Powder";
export type SizeGrade = "Large" | "Medium" | "Small" | "NotApplicable";
export type MoqUnit = "Kg" | "MetricTon" | "Carton" | "Fcl";
export type PalletType = "Euro1200x800" | "Iso1200x1000";

export type ProductDocumentType =
  | "Phytosanitary"
  | "MrlAnalysis"
  | "GlobalGap"
  | "CertificateOfOrigin"
  | "Eur1"
  | "SpecSheet"
  | "LabAnalysis";

export interface ProductListItem {
  id: number;
  sku: string;
  slug: string;
  categoryId: number;
  packagingFormat: PackagingFormat;
  sizeGrade: SizeGrade;
  bulbsPerPack: number | null;
  netWeightMinG: number | null;
  netWeightMaxG: number | null;
  status: ProductStatus;
  completionPercent: number;
  sortOrder: number;
  logisticsComplete: boolean;
  missingLogisticsFieldCount: number;
  updatedAt: string | null;
}

export interface ProductDocumentChecklistItem {
  documentType: ProductDocumentType;
  label: string;
  isRequired: boolean;
  isUploaded: boolean;
  isExpired: boolean;
  productDocumentId: number | null;
  version: number | null;
}

export interface ProductDocument {
  id: number;
  productId: number;
  documentType: ProductDocumentType;
  languageId: number | null;
  languageCode: string | null;
  mediaAssetId: number;
  originalFileName: string;
  fileSizeBytes: number;
  pageCount: number | null;
  version: number;
  isCurrent: boolean;
  status: string;
  validFrom: string | null;
  validUntil: string | null;
  documentNumber: string | null;
  issuingBody: string | null;
  isPubliclyDownloadable: boolean;
  createdAt: string;
  uploadedByUserId: number | null;
  uploadedByUserFullName: string | null;
  isExpired: boolean;
}

// ─────────────────────────────── i18n ───────────────────────────────

export type TranslationStatus =
  | "Missing"
  | "Draft"
  | "NeedsReview"
  | "Outdated"
  | "Approved";

export type TranslationModule =
  | "Common"
  | "Marketing"
  | "ProductCatalog"
  | "ProformaLogistics";

export interface TranslationRow {
  translationKeyId: number;
  keyName: string;
  module: TranslationModule;
  contextNote: string | null;
  maxLength: number | null;
  entityType: string | null;
  entityId: number | null;
  fieldName: string | null;
  sourceLanguageCode: string;
  sourceValue: string | null;
  sourceUpdatedAt: string | null;
  targetLanguageCode: string;
  targetIsRtl: boolean;
  targetValue: string | null;
  targetStatus: TranslationStatus;
  isMachineTranslated: boolean;
  targetUpdatedAt: string | null;
  targetUpdatedBy: string | null;
  exceedsMaxLength: boolean;
  targetLength: number;
}

export interface LanguageDto {
  id: number;
  code: string;
  nativeName: string;
  englishName: string;
  isRtl: boolean;
  isDefault: boolean;
  isActive: boolean;
  sortOrder: number;
}

// ─────────────────────────── RFQ detayı (Faz 7) ───────────────────────────
// Kaynak: USGarlicLand.Application/Rfq/Dtos/QuoteRequestDtos.cs

export type RequestFrequency = "Spot" | "Monthly" | "Quarterly" | "Annual";

export type ShipmentWindow =
  | "Immediate"
  | "Within15Days"
  | "Within30Days"
  | "NextHarvest";

export type QuoteRequestSource = "WebForm" | "Manual" | "Email";

/**
 * Talep edilen ürün satırı.
 * Ürün ADI YOKTUR — ad dört dilde TranslationKey üzerinden çözülür, bu yüzden
 * ekranda SKU ve slug gösterilir.
 */
export interface QuoteRequestItem {
  id: number;
  productId: number;
  productSku: string;
  productSlug: string;
  requestedVolume: number | null;
  volumeUnit: VolumeUnit | null;
  notes: string | null;
}

/** Durum geçişi. İlk kayıtta `fromStatus` null'dur ("yoktan New'e"). */
export interface QuoteRequestStatusHistoryEntry {
  id: number;
  fromStatus: QuoteRequestStatus | null;
  toStatus: QuoteRequestStatus;
  changedByUserId: number | null;
  changedByUserFullName: string | null;
  note: string | null;
  createdAt: string;
}

export interface QuoteRequestDetail {
  id: number;
  referenceNo: string;
  // 01 Firma
  companyLegalName: string;
  contactPerson: string;
  corporateEmail: string;
  phoneCountryCode: string | null;
  phoneNumber: string | null;
  countryId: number;
  countryIsoAlpha2: string;
  countryNameTr: string;
  dischargePortText: string | null;
  dischargePortId: number | null;
  dischargePortName: string | null;
  vatOrRegistrationNo: string | null;
  website: string | null;
  // 02 Talep
  volumeAmount: number;
  volumeUnit: VolumeUnit;
  frequency: RequestFrequency;
  incotermId: number | null;
  incotermCode: string | null;
  shipmentWindow: ShipmentWindow;
  // 03 Özel istekler
  specialRequirements: string | null;
  requestsCatalogue: boolean;
  requestsSamples: boolean;
  // KVKK
  consentGiven: boolean;
  consentAt: string | null;
  // CRM
  status: QuoteRequestStatus;
  source: QuoteRequestSource;
  estimatedValueEur: number | null;
  assignedUserId: number | null;
  assignedUserFullName: string | null;
  assignedUserInitials: string | null;
  internalNotes: string | null;
  submittedLanguageId: number | null;
  submittedLanguageCode: string | null;
  firstRespondedAt: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string | null;
  items: QuoteRequestItem[];
  statusHistory: QuoteRequestStatusHistoryEntry[];
  ageInDays: number;
}

/**
 * PUT /api/quoterequests/{id} gövdesi.
 *
 * ⚠ Müşteri beyanı (form alanları) BİLİNÇLİ olarak güncellenmez — talebi alıcı
 * doldurdu, operatörün sonradan değiştirmesi kaydın delil değerini bozar.
 * Bu yüzden gövdede yalnızca dört CRM alanı vardır.
 *
 * ⚠ Uç 204 No Content döner; kaydettikten sonra kayıt YENİDEN ÇEKİLMELİDİR.
 */
export interface UpdateQuoteRequestBody {
  status: QuoteRequestStatus;
  assignedUserId?: number | null;
  estimatedValueEur?: number | null;
  internalNotes?: string | null;
}

// ─────────────────────── Panel metrikleri (Faz 7) ───────────────────────
// Kaynak: USGarlicLand.Application/Dashboard/Dtos/DashboardDtos.cs
// GET /api/dashboard/metrics — tek istek, iki SQL sorgusu.

export interface DashboardStatusCount {
  status: QuoteRequestStatus;
  count: number;
}

export interface DashboardRfqMetrics {
  totalCount: number;
  newCount: number;
  /** New + UnderReview — operatörden aksiyon bekleyenler. */
  pendingCount: number;
  oldestPendingCreatedAt: string | null;
  /** Bekleyen YOKSA null döner, 0 DEĞİL: "bugün geldi" ile "hiç yok" ayrı şeyler. */
  oldestPendingAgeInDays: number | null;
  /** Sekiz durumun TAMAMI, adedi 0 olanlar dahil, yaşam döngüsü sırasında. */
  statusBreakdown: DashboardStatusCount[];
  wonCount: number;
  lostCount: number;
  irrelevantCount: number;
}

export interface DashboardPipelineMetrics {
  /** New/UnderReview/OnHold/SampleSent/Quoted */
  openCount: number;
  estimatedValueEur: number;
  /**
   * Değeri GİRİLMİŞ açık talep adedi. SUM null'ları atladığı için bu sayı
   * olmadan tutar "tüm açık taleplerin değeri" gibi yanlış okunur.
   */
  valuedOpenCount: number;
}

export interface DashboardVolumeMetrics {
  /**
   * YALNIZCA MetricTon cinsinden girilmiş açık talepler.
   * ⚠ Birim çevrimi YAPILMAZ: Kg/FCL → ton çevrimi ProductLogistics'in dokuz
   * zorunlu alanını gerektirir ve o profil şu an boş.
   */
  metricTonTotal: number;
  metricTonRequestCount: number;
  /** Ton dışı birimdeki açık talep adedi — gizlenmez, ayrıca gösterilir. */
  otherUnitRequestCount: number;
}

export interface DashboardProductMetrics {
  totalCount: number;
  draftCount: number;
  publishedCount: number;
  archivedCount: number;
}

export interface DashboardMetrics {
  rfq: DashboardRfqMetrics;
  pipeline: DashboardPipelineMetrics;
  pendingVolume: DashboardVolumeMetrics;
  products: DashboardProductMetrics;
  generatedAt: string;
}

// ─────────────────────── Panel analitiği ───────────────────────
// Kaynak: USGarlicLand.Application/Dashboard/Dtos/DashboardAnalyticsDtos.cs
// GET /api/dashboard/analytics — son 12 ay/hafta, dört SQL sorgusu.

export interface TrendPoint {
  /** "yyyy-aa-gg". Hafta için pazartesi, ay için ayın 1'i. */
  periodStart: string;
  count: number;
}

export interface DashboardTrend {
  /** 12 nokta, en eskiden yeniye; sıfırlar dahil. */
  weekly: TrendPoint[];
  monthly: TrendPoint[];
}

export interface ProductDemand {
  productId: number;
  sku: string;
  slug: string;
  requestCount: number;
}

export interface CountryDemand {
  countryId: number;
  isoAlpha2: string;
  nameTr: string;
  requestCount: number;
}

export interface LanguageDemand {
  /** "?" = formun dili kaydedilmemiş; satır gizlenmez, "bilinmiyor" yazılır. */
  code: string;
  nativeName: string;
  requestCount: number;
}

export interface DashboardAnalytics {
  trend: DashboardTrend;
  /** En fazla 5, azalan. */
  topProducts: ProductDemand[];
  countries: CountryDemand[];
  languages: LanguageDemand[];
  windowStartUtc: string;
  /** Son 12 aydaki toplam talep — yüzde paydası. */
  totalInWindow: number;
  generatedAt: string;
}

// ─────────────────────────── Medya kütüphanesi ───────────────────────────
// Kaynak: USGarlicLand.Application/Media/Dtos/MediaDtos.cs

export type MediaType = "Image" | "Pdf" | "Document";

export interface MediaAssetListItem {
  id: number;
  /** Depodaki ad — GUID'dir, operatöre gösterilmez. */
  fileName: string;
  /** Yüklendiği andaki gerçek ad. Ekranda gösterilen budur. */
  originalFileName: string;
  mimeType: string;
  mediaType: MediaType;
  fileSizeBytes: number;
  width: number | null;
  height: number | null;
  pageCount: number | null;
  /** Herhangi bir kayda bağlı mı. false ise güvenle silinebilir. */
  isUsed: boolean;
  /**
   * Yalnızca Public görünürlükteki dosyalarda dolu; GÖRELİ yoldur.
   * <img src> içine konmadan önce assetUrl() ile mutlaklaştırılmalıdır.
   */
  publicUrl: string | null;
  uploadedByUserId: number | null;
  uploadedByUserFullName: string | null;
  createdAt: string;
  tags: string[];
}

export interface MediaAltText {
  languageCode: string;
  languageName: string;
  isRtl: boolean;
  altText: string | null;
}

export interface MediaAssetDetail extends MediaAssetListItem {
  hash: string | null;
  title: string | null;
  caption: string | null;
  isPublic: boolean;
  /** Yetkili indirme adresi — private dosyanın TEK erişim yolu. */
  contentUrl: string;
  updatedAt: string | null;
  /** HER ZAMAN aktif dil sayısı kadar satır; karşılığı yoksa altText null. */
  altTexts: MediaAltText[];
}

// ─────────────────────────── Sistem durumu ───────────────────────────
// Kaynak: USGarlicLand.Application/SystemStatus/Dtos/SystemStatusDtos.cs
// GET /api/system/status — Ayarlar ekranının tek okuması.

export interface ApplicationInfo {
  name: string;
  version: string;
  environment: string;
  frameworkDescription: string;
  /** Okunamazsa null — çalışma süresi uydurulmaz. */
  startedAtUtc: string | null;
  serverTimeUtc: string;
  serverTimeZoneId: string;
}

export interface TableCount {
  name: string;
  rowCount: number;
}

export interface DatabaseInfo {
  provider: string;
  serverName: string | null;
  databaseName: string | null;
  canConnect: boolean;
  appliedMigrations: string[];
  /** Dolu ise şema koddan geride: `dotnet ef database update` gerekiyor. */
  pendingMigrations: string[];
  tables: TableCount[];
}

export interface LanguageState {
  code: string;
  nativeName: string;
  isDefault: boolean;
  isActive: boolean;
  isRtl: boolean;
  /** Girilmiş satır sayısı. */
  valueCount: number;
  /** Public sitede GERÇEKTEN yayınlanan satır sayısı. */
  approvedCount: number;
}

export interface ConfigurationInfo {
  hasSystemSettingsRow: boolean;
  timeZoneId: string | null;
  currencyCode: string | null;
  dateFormat: string | null;
  defaultLanguageCode: string | null;
  /*
   * NOT — buradan `maintenanceMode` KALDIRILDI.
   *
   * SystemSettings tablosunda böyle bir sütun vardı ve Ayarlar ekranında
   * gösteriliyordu, ama hiçbir yer onu UYGULAMIYORDU: panel "Açık" yazarken
   * site yayındaydı. Bakım modunun tek kaynağı artık MaintenanceSettings ve
   * onu okuyan iki kapı (Next vekili + MaintenanceGateMiddleware).
   */
  rfqRateLimitPerHour: number | null;
  languages: LanguageState[];
  corsAllowedOrigins: string[];
  forwardedHeadersEnabled: boolean;
  trustedProxyCount: number;
  storageRootPath: string | null;
  storagePublicUrlPrefix: string | null;
  /** E-posta gönderim durumu — kasa E-Bulten §12. */
  email: EmailStatus;
}

/**
 * Giden e-posta kuyruğunun durumu.
 *
 * Panelde görünmesi şart: SMTP yapılandırılmamışken e-postalar kuyruğa
 * yazılıp GÖNDERİLMİYOR. Görünmeseydi yönetici bildirimlerin gittiğini
 * sanardı.
 */
export interface EmailStatus {
  isConfigured: boolean;
  smtpHost: string | null;
  fromAddress: string | null;
  /** Pazarlama için ayrı SMTP profili var mı (kasa §4.7). */
  marketingSeparate: boolean;
  pendingCount: number;
  failedCount: number;
  abandonedCount: number;
  sentCount: number;
  lastSentAt: string | null;
  lastError: string | null;
}

export interface CompanyInfo {
  legalTitle: string;
  displayName: string;
  taxOffice: string | null;
  taxNumber: string | null;
  tradeRegistryNo: string | null;
  mersisNo: string | null;
  exporterRegistrationCode: string | null;
  addressLine: string | null;
  district: string | null;
  city: string | null;
  postalCode: string | null;
  countryCode: string;
  email: string | null;
  phone1: string | null;
  phone2: string | null;
  whatsAppNumber: string | null;
}

export interface SystemStatus {
  application: ApplicationInfo;
  database: DatabaseInfo;
  configuration: ConfigurationInfo;
  company: CompanyInfo | null;
  generatedAt: string;
}

/* ── İletişim mesajları (Mesajlar modülü) ─────────────────────────────── */

export type ContactSubject =
  | "WholesaleExport"
  | "SpecsAndReports"
  | "FacilityVisitSample"
  | "Other";

export type ContactMessageStatus = "New" | "Read" | "Replied" | "Spam";

export interface ContactMessageListItem {
  id: number;
  fullName: string;
  company: string | null;
  email: string;
  subject: ContactSubject;
  /** Mesajın ilk satırı, sunucuda ~120 karaktere kesilmiş. */
  preview: string;
  status: ContactMessageStatus;
  submittedLanguageCode: string | null;
  createdAt: string;
  handledByFullName: string | null;
}

export interface ContactMessageDetail {
  id: number;
  fullName: string;
  company: string | null;
  email: string;
  phone: string | null;
  subject: ContactSubject;
  message: string;
  status: ContactMessageStatus;
  kvkkConsent: boolean;
  consentAt: string | null;
  submittedLanguageCode: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  handledByUserId: number | null;
  handledByFullName: string | null;
  repliedAt: string | null;
  internalNotes: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface UpdateContactMessageBody {
  status: ContactMessageStatus;
  internalNotes: string | null;
}

export interface ContactInboxSummary {
  newCount: number;
  totalCount: number;
}

/* ── Panel kullanıcıları (Yöneticiler modülü) ─────────────────────────── */

export type RoleName =
  | "Admin"
  | "ExportOperator"
  | "QualityLogistics"
  | "ContentEditor"
  | "Translator";

export interface UserListItem {
  id: number;
  fullName: string;
  initials: string;
  email: string;
  jobTitle: string | null;
  roles: string[];
  isActive: boolean;
  mustChangePassword: boolean;
  lockoutEndAt: string | null;
  /** Kilit şu an geçerli mi — sunucu saatiyle hesaplanır. */
  isLockedOut: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface UserDetail extends UserListItem {
  phoneNumber: string | null;
  panelLanguageCode: string;
  failedLoginAttempts: number;
  updatedAt: string | null;
}

export interface RoleOption {
  name: string;
  description: string | null;
  activeUserCount: number;
}

export interface AssignableUser {
  id: number;
  fullName: string;
  initials: string;
}

export interface UserLoginEvent {
  at: string;
  succeeded: boolean;
  ipAddress: string | null;
}

export interface CreateUserBody {
  fullName: string;
  email: string;
  jobTitle: string | null;
  phoneNumber: string | null;
  roles: string[];
}

export interface CreateUserResult {
  id: number;
  temporaryPassword: string;
}

export interface UpdateUserBody {
  fullName: string;
  jobTitle: string | null;
  phoneNumber: string | null;
  roles: string[];
}

/* ── Vitrin içerik modülleri (SSS, Özellikler, Sayaçlar) ──────────────── */

export interface FaqItem {
  id: number;
  slug: string;
  /** Kaynak dildeki (Türkçe) metin; çeviriler Çeviriler ekranından yönetilir. */
  question: string | null;
  answer: string | null;
  sortOrder: number;
  showOnHome: boolean;
  isPublished: boolean;
  approvedLanguageCount: number;
  totalLanguageCount: number;
}

export interface SiteFeature {
  id: number;
  slug: string;
  iconKey: string;
  title: string | null;
  summary: string | null;
  sortOrder: number;
  showOnHome: boolean;
  isPublished: boolean;
  approvedLanguageCount: number;
  totalLanguageCount: number;
}

export interface SiteCounter {
  id: number;
  slug: string;
  label: string | null;
  value: number;
  suffix: string | null;
  iconKey: string | null;
  isAnimated: boolean;
  sortOrder: number;
  isPublished: boolean;
  updatedAt: string | null;
  approvedLanguageCount: number;
  totalLanguageCount: number;
}

export interface UpsertFaqItemBody {
  question: string;
  answer: string;
  showOnHome: boolean;
  isPublished: boolean;
}

export interface UpsertSiteFeatureBody {
  iconKey: string;
  title: string;
  summary: string | null;
  showOnHome: boolean;
  isPublished: boolean;
}

export interface UpsertSiteCounterBody {
  label: string;
  value: number;
  suffix: string | null;
  iconKey: string | null;
  isAnimated: boolean;
  isPublished: boolean;
}

/* ── Kataloglar ve Foto Galeri ────────────────────────────────────────── */

export type CatalogTargetType = "File" | "Link";

export interface CatalogItem {
  id: number;
  slug: string;
  title: string | null;
  coverMediaAssetId: number;
  coverUrl: string | null;
  targetType: CatalogTargetType;
  fileMediaAssetId: number | null;
  fileUrl: string | null;
  fileSizeBytes: number | null;
  fileOriginalName: string | null;
  pageCount: number | null;
  linkUrl: string | null;
  languageId: number | null;
  languageCode: string | null;
  sortOrder: number;
  isPublished: boolean;
  /** Hedefi boş ya da çözülemeyen katalog listede işaretlenir. */
  targetIsResolvable: boolean;
  approvedLanguageCount: number;
  totalLanguageCount: number;
}

export interface UpsertCatalogBody {
  title: string;
  coverMediaAssetId: number;
  targetType: CatalogTargetType;
  fileMediaAssetId: number | null;
  linkUrl: string | null;
  languageId: number | null;
  isPublished: boolean;
}

export interface PhotoAlbumListItem {
  id: number;
  slug: string;
  title: string | null;
  coverUrl: string | null;
  photoCount: number;
  sortOrder: number;
  showOnHome: boolean;
  isPublished: boolean;
  approvedLanguageCount: number;
  totalLanguageCount: number;
}

export interface AlbumPhoto {
  id: number;
  mediaAssetId: number;
  url: string;
  altText: string | null;
  sortOrder: number;
}

export interface PhotoAlbumDetail {
  id: number;
  slug: string;
  title: string | null;
  metaDescription: string | null;
  coverMediaAssetId: number | null;
  coverUrl: string | null;
  sortOrder: number;
  showOnHome: boolean;
  isPublished: boolean;
  photos: AlbumPhoto[];
}

export interface UpsertPhotoAlbumBody {
  title: string;
  metaDescription: string | null;
  coverMediaAssetId: number | null;
  showOnHome: boolean;
  isPublished: boolean;
}

/* ── Çerez rıza bandı ─────────────────────────────────────────────────── */

export interface GatedTracker {
  name: string;
  purpose: string;
  /** false = hiç kurulmamış; onay verilse de yüklenecek bir şey yok. */
  isConfigured: boolean;
}

export interface CookieConsentSettings {
  isEnabled: boolean;
  policyPageId: number | null;
  policyPageSlug: string | null;
  policyPageName: string | null;
  retentionMonths: number;
  gatedTrackers: GatedTracker[];
}

export interface UpdateCookieConsentBody {
  isEnabled: boolean;
  policyPageId: number | null;
  retentionMonths: number;
}

/* ── Bakım modu ─────────────────────────────────────────────────────────── */

/**
 * Panelin gördüğü satır. AKTİF DİLLERİN TAMAMI döner; metni girilmemiş dil
 * boş başlıkla gelir ki ekran hangi dilin eksik olduğunu gösterebilsin.
 */
export interface MaintenanceMessageRow {
  languageId: number;
  languageCode: string;
  languageName: string;
  title: string;
  body: string | null;
}

export interface MaintenanceSettings {
  isEnabled: boolean;
  /** UTC. Geçmişte kalmışsa bakım sayfasında GÖSTERİLMEZ. */
  estimatedEndUtc: string | null;
  contactLine: string | null;
  showBrand: boolean;
  messages: MaintenanceMessageRow[];
}

export interface UpdateMaintenanceBody {
  isEnabled: boolean;
  estimatedEndUtc: string | null;
  contactLine: string | null;
  showBrand: boolean;
  messages: { languageId: number; title: string; body: string | null }[];
}

/* ── Serbest içerik sayfaları (kasa: HTML-Sayfalar) ──────────────────────── */

export type PageStatus = "Draft" | "Published" | "Archived";

export interface PageListItem {
  id: number;
  slug: string;
  internalName: string;
  status: PageStatus;
  excludeFromSearch: boolean;
  sortOrder: number;
  contentUpdatedAt: string | null;
  /** Kaynak dildeki başlık; girilmemişse null. */
  title: string | null;
  /** GÖVDESİ girilmiş dil sayısı — başlık tek başına sayılmaz. */
  filledLanguageCount: number;
  languageCount: number;
}

export interface PageText {
  languageId: number;
  languageCode: string;
  languageName: string;
  title: string;
  /** Temizlenmiş HTML. */
  body: string;
  metaDescription: string | null;
}

export interface PageDetail {
  id: number;
  slug: string;
  internalName: string;
  status: PageStatus;
  excludeFromSearch: boolean;
  sortOrder: number;
  contentUpdatedAt: string | null;
  /** Şerit arka planı — kasa Sayfa-Basliklari §2 "arkaPlanGorsel". */
  heroMediaAssetId: number | null;
  heroImageUrl: string | null;
  /** Bu sayfaya 301 ile yönlenen eski adresler. */
  previousSlugs: string[];
  texts: PageText[];
}

export interface UpsertPageBody {
  internalName: string;
  slug: string | null;
  status: PageStatus;
  excludeFromSearch: boolean;
  sortOrder: number;
  heroMediaAssetId: number | null;
  texts: {
    languageId: number;
    title: string | null;
    body: string | null;
    metaDescription: string | null;
  }[];
}

/** Silme engeli — kasa §3: "bu sayfaya şu yerlerden bağlantı var". */
export interface PageReference {
  surface: string;
  description: string;
}

/* ── Menüler (kasa: Header-Menu, Footer-Menu) ────────────────────────────── */

export type MenuLocation = "Header" | "Footer";

/** Kasa Header-Menu §4.2: adres saklanmaz, hedef tipi + kimlik saklanır. */
export type MenuTargetType = "Page" | "Route" | "External" | "Heading";

export interface MenuItemText {
  languageId: number;
  languageCode: string;
  languageName: string;
  title: string;
}

export interface MenuItemNode {
  id: number;
  targetType: MenuTargetType;
  pageId: number | null;
  routeKey: string | null;
  externalUrl: string | null;
  openInNewTab: boolean;
  isMegaMenu: boolean;
  sortOrder: number;
  isPublished: boolean;
  /** Üretilmiş adres. `null` ise hedef çözülemiyor — panelde kırık gösterilir. */
  url: string | null;
  targetLabel: string;
  texts: MenuItemText[];
  children: MenuItemNode[];
}

export interface MenuTree {
  location: MenuLocation;
  items: MenuItemNode[];
}

export interface MenuRouteOption {
  key: string;
  path: string;
  label: string;
}

export interface MenuPageOption {
  id: number;
  slug: string;
  internalName: string;
  isPublished: boolean;
}

export interface MenuTargetCatalog {
  routes: MenuRouteOption[];
  pages: MenuPageOption[];
}

export interface UpsertMenuItemBody {
  location: MenuLocation;
  parentId: number | null;
  targetType: MenuTargetType;
  pageId: number | null;
  routeKey: string | null;
  externalUrl: string | null;
  openInNewTab: boolean;
  isMegaMenu: boolean;
  isPublished: boolean;
  texts: { languageId: number; title: string | null }[];
}

/* ── Videolar (kasa: Videolar) ───────────────────────────────────────────── */

/** Kapalı küme — kasa §4.2: tanınmayan sağlayıcı reddedilir. */
export type VideoProvider = "YouTube" | "Vimeo";

export interface VideoListItem {
  id: number;
  slug: string;
  provider: VideoProvider;
  videoKey: string;
  title: string | null;
  thumbnailUrl: string;
  /** Küçük resim platformdan mı türetildi (kasa §4.3). */
  thumbnailIsDerived: boolean;
  sortOrder: number;
  showOnHome: boolean;
  isPublished: boolean;
  viewCount: number;
  lastCheckedAt: string | null;
  watchUrl: string;
  filledLanguageCount: number;
  languageCount: number;
}

export interface VideoText {
  languageId: number;
  languageCode: string;
  languageName: string;
  title: string;
  summary: string | null;
  metaDescription: string | null;
}

export interface VideoDetail {
  id: number;
  slug: string;
  provider: VideoProvider;
  videoKey: string;
  thumbnailMediaAssetId: number | null;
  thumbnailUrl: string;
  thumbnailIsDerived: boolean;
  sortOrder: number;
  showOnHome: boolean;
  isPublished: boolean;
  viewCount: number;
  lastCheckedAt: string | null;
  watchUrl: string;
  texts: VideoText[];
}

/** Bağlantı yapıştırılır yapıştırılmaz gösterilen önizleme (kasa §6). */
export interface VideoLinkPreview {
  provider: VideoProvider;
  videoKey: string;
  watchUrl: string;
  derivedThumbnailUrl: string | null;
  requiresOwnThumbnail: boolean;
  existingVideoId: number | null;
}

export interface UpsertVideoBody {
  /** BAĞLANTI — ham gömme kodu değil (kasa §4.2). */
  link: string;
  slug: string | null;
  thumbnailMediaAssetId: number | null;
  showOnHome: boolean;
  isPublished: boolean;
  markChecked: boolean;
  texts: {
    languageId: number;
    title: string | null;
    summary: string | null;
    metaDescription: string | null;
  }[];
  /*
   * `viewCount` YOK — kasa §5: "goruntulenme değerini elle değiştirmek:
   * hiç kimse." Alanın tipte bulunmaması, yazma yolunun hiç olmaması demek.
   */
}

/* ── Bülten (kasa: E-Bulten) ─────────────────────────────────────────────── */

export type SubscriberStatus = "PendingConfirmation" | "Active" | "Unsubscribed";
export type CampaignStatus = "Draft" | "Queued";

export interface SubscriberListItem {
  id: number;
  email: string;
  status: SubscriberStatus;
  /** Rıza kanıtı: NE ZAMAN (kasa §4.1). */
  subscribedAt: string;
  confirmedAt: string | null;
  unsubscribedAt: string | null;
  languageCode: string;
  /** Rıza kanıtı: HANGİ FORMDAN. */
  signupSource: string | null;
  /** Rıza kanıtı: HANGİ METNİ onaylayarak. */
  consentText: string | null;
}

export interface SubscriberSummary {
  activeCount: number;
  pendingCount: number;
  unsubscribedCount: number;
}

export interface NewsletterCampaignText {
  languageId: number;
  languageCode: string;
  languageName: string;
  subject: string;
  body: string;
}

export interface NewsletterCampaign {
  id: number;
  internalName: string;
  status: CampaignStatus;
  queuedAt: string | null;
  recipientCount: number;
  texts: NewsletterCampaignText[];
}

export interface UpsertCampaignBody {
  internalName: string;
  texts: { languageId: number; subject: string | null; body: string | null }[];
}

/* ── Ürün kategorileri (kasa: Urun-Kategorileri) ─────────────────────────── */

export interface CategoryText {
  languageId: number;
  languageCode: string;
  languageName: string;
  title: string;
  metaDescription: string | null;
}

export interface CategoryNode {
  id: number;
  slug: string;
  title: string | null;
  iconName: string | null;
  coverMediaAssetId: number | null;
  coverUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  /** Ana sayfada KART olarak (kasa §4.5). */
  showOnHome: boolean;
  /** Ana sayfada bu kategorinin ÜRÜNLERİ blok olarak (kasa §4.5). */
  showAsGroup: boolean;
  groupSortOrder: number;
  directProductCount: number;
  /** Alt ağaç dahil (kasa §7 kararı). */
  totalProductCount: number;
  /** Üst zincirde pasif bir kategori var mı (kasa §4.3). */
  hiddenByParent: boolean;
  filledLanguageCount: number;
  languageCount: number;
  children: CategoryNode[];
}

export interface CategoryDetail {
  id: number;
  slug: string;
  parentCategoryId: number | null;
  iconName: string | null;
  coverMediaAssetId: number | null;
  isActive: boolean;
  showOnHome: boolean;
  showAsGroup: boolean;
  groupSortOrder: number;
  texts: CategoryText[];
}

export interface UpsertCategoryBody {
  slug: string | null;
  parentCategoryId: number | null;
  iconName: string | null;
  coverMediaAssetId: number | null;
  isActive: boolean;
  showOnHome: boolean;
  showAsGroup: boolean;
  groupSortOrder: number;
  texts: { languageId: number; title: string | null; metaDescription: string | null }[];
}

/** Silme engeli — kasa §3. */
export interface CategoryDeleteBlock {
  childCount: number;
  productCount: number;
}

/* ── Ekip (kasa: Ekipler) ────────────────────────────────────────────────── */

/**
 * Kapalı küme: backend `SocialPlatform` enum'u. Serbest metin kabul edilmiyor
 * çünkü panelde ikon bu değerden türetiliyor (kasa §4.2).
 */
export const SOCIAL_PLATFORMS = [
  "LinkedIn",
  "Instagram",
  "X",
  "Facebook",
  "YouTube",
] as const;

export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export interface TeamMemberText {
  languageId: number;
  languageCode: string;
  languageName: string;
  jobTitle: string;
  biography: string | null;
}

export interface TeamSocialLink {
  id: number;
  platform: SocialPlatform;
  url: string;
  sortOrder: number;
}

export interface TeamMemberListItem {
  id: number;
  fullName: string;
  jobTitle: string | null;
  photoUrl: string | null;
  /** Yalnızca panelde görünür — public sözleşmede YOK (kasa §4.3, §8). */
  email: string | null;
  phoneNumber: string | null;
  sortOrder: number;
  isActive: boolean;
  socialLinkCount: number;
  filledLanguageCount: number;
  languageCount: number;
}

export interface TeamMemberDetail {
  id: number;
  fullName: string;
  photoMediaAssetId: number | null;
  photoUrl: string | null;
  email: string | null;
  phoneNumber: string | null;
  sortOrder: number;
  isActive: boolean;
  socialLinks: TeamSocialLink[];
  texts: TeamMemberText[];
}

/** Silme sonucu: portrenin gerçekten silinip silinmediğini uç söyler. */
export interface TeamDeleteResult {
  hadPhoto: boolean;
  photoDeleted: boolean;
}

export interface UpsertTeamMemberBody {
  fullName: string;
  photoMediaAssetId: number | null;
  email: string | null;
  phoneNumber: string | null;
  isActive: boolean;
  texts: { languageId: number; jobTitle: string | null; biography: string | null }[];
  /** Kasa §6: sosyal bağlantılar kişi formunun İÇİNDE, aynı istekte. */
  socialLinks: { platform: SocialPlatform; url: string | null }[];
}

/* ── Belgeler (kasa: Belgeler) ───────────────────────────────────────────── */

export interface CertificateItem {
  id: number;
  name: string;
  standard: string | null;
  certificateNumber: string | null;
  issuingBody: string | null;
  /** DateOnly — "2027-03-31". */
  validFrom: string | null;
  validUntil: string | null;
  isVerified: boolean;
  isActive: boolean;
  sortOrder: number;
  sourceNote: string | null;
  scanMediaAssetId: number | null;
  /** Önizleme varsa o, yoksa orijinal — GÖRELİ yol. */
  scanPreviewUrl: string | null;
  scanWidth: number | null;
  scanHeight: number | null;
  documentMediaAssetId: number | null;
  documentFileName: string | null;
  /** Backend'in yayın kuralından hesaplanır — panel kuralı yeniden kurmaz. */
  isPublished: boolean;
  isExpired: boolean;
  isLowResolution: boolean;
}

export interface UpsertCertificateBody {
  name: string;
  standard: string | null;
  certificateNumber: string | null;
  issuingBody: string | null;
  validFrom: string | null;
  validUntil: string | null;
  scanMediaAssetId: number | null;
  documentMediaAssetId: number | null;
  isVerified: boolean;
  isActive: boolean;
  sourceNote: string | null;
}

export interface CertificateDeleteResult {
  scanDeleted: boolean;
  documentDeleted: boolean;
}

/* ── Sosyal medya (kasa: Sosyal-Medya) ───────────────────────────────────── */

export interface SocialAccountItem {
  id: number;
  platform: SocialPlatform;
  url: string;
  sortOrder: number;
  isActive: boolean;
}

export interface UpsertSocialAccountBody {
  platform: SocialPlatform;
  url: string;
  isActive: boolean;
  /** Kasa §4.2: alan adı platforma benzemiyorsa uç bir kez uyarır; bilerek onay. */
  allowUnrecognizedHost: boolean;
}

/* ── Sayfa başlık şeritleri (kasa: Sayfa-Basliklari) ─────────────────────── */

export type PageHeaderBackgroundKind = "Color" | "Image";
export type PageHeaderColorToken = "Canvas" | "Card" | "Subtle" | "SageDeep";
export type PageHeaderTextTone = "Dark" | "Light";
export type PageHeaderBorder = "None" | "Line" | "Gold";

export interface PageHeaderItem {
  key: string;
  label: string;
  path: string;
  /** Başlığın çeviri anahtarı — metin Çeviriler ekranından düzenlenir. */
  titleKey: string;
  title: string | null;
  backgroundKind: PageHeaderBackgroundKind;
  backgroundColor: PageHeaderColorToken;
  backgroundMediaAssetId: number | null;
  backgroundUrl: string | null;
  textTone: PageHeaderTextTone;
  border: PageHeaderBorder;
  hasShadow: boolean;
  isFullWidth: boolean;
  /** null = sayfanın kendi dolgusu. */
  paddingY: number | null;
}

export type UpdatePageHeaderBody = Omit<
  PageHeaderItem,
  "key" | "label" | "path" | "titleKey" | "title" | "backgroundUrl"
>;

/* ── Ürün düzenleme (kasa: Urunler) ──────────────────────────────────────── */

export interface ProductTextItem {
  languageId: number;
  languageCode: string;
  languageName: string;
  isRtl: boolean;
  name: string | null;
  summary: string | null;
  description: string | null;
  metaDescription: string | null;
}

export interface ProductMediaEntry {
  mediaAssetId: number;
  previewUrl: string | null;
  width: number | null;
  height: number | null;
  isCover: boolean;
  sortOrder: number;
}

export interface ProductDeleteResult {
  imagesDeleted: number;
  imagesKept: number;
  documentsDeleted: number;
  documentsKept: number;
}

/** Backend CatalogWrite politikasının aynası. */
export const CATALOG_WRITE_ROLES = ["Admin", "QualityLogistics", "ContentEditor"] as const;

/* ── Pazarlama şeritleri (kasa: Markalar, Yorumlar, Tetikleyiciler) ─────── */

export interface BrandItem {
  id: number;
  /** Logonun alt metni; çevrilmez. */
  name: string;
  logoMediaAssetId: number;
  logoUrl: string | null;
  url: string | null;
  sortOrder: number;
  isPublished: boolean;
}

export interface UpsertBrandBody {
  name: string;
  logoMediaAssetId: number;
  url: string | null;
  isPublished: boolean;
}

export interface BrandDeleteResult {
  logoDeleted: boolean;
}

/** Kasa Yorumlar: kısa alıntı. Backend TestimonialsController.ContentMaxLength ile aynı. */
export const TESTIMONIAL_CONTENT_MAX = 500;

export interface TestimonialText {
  languageId: number;
  languageCode: string;
  languageName: string;
  content: string;
  authorTitle: string | null;
}

/** Yıldız puanı YOK — modül kararı (puan ya hepsinde ya hiçbirinde; B2B'de hiçbirinde). */
export interface TestimonialListItem {
  id: number;
  authorName: string;
  content: string | null;
  authorTitle: string | null;
  portraitUrl: string | null;
  /** DateOnly — "2026-05-14". */
  receivedOn: string | null;
  /** Yalnız panel; public'te dönmez. */
  source: string | null;
  sortOrder: number;
  isPublished: boolean;
  filledLanguageCount: number;
  languageCount: number;
}

export interface TestimonialDetail {
  id: number;
  authorName: string;
  portraitMediaAssetId: number | null;
  portraitUrl: string | null;
  receivedOn: string | null;
  source: string | null;
  sortOrder: number;
  isPublished: boolean;
  texts: TestimonialText[];
}

export interface UpsertTestimonialBody {
  authorName: string;
  portraitMediaAssetId: number | null;
  receivedOn: string | null;
  source: string | null;
  isPublished: boolean;
  texts: { languageId: number; content: string | null; authorTitle: string | null }[];
}

export interface TestimonialDeleteResult {
  hadPortrait: boolean;
  portraitDeleted: boolean;
}

export type CallToActionPosition = "Top" | "Bottom";

export interface CallToActionText {
  languageId: number;
  languageCode: string;
  languageName: string;
  text: string;
  buttonText: string | null;
}

export interface CallToActionListItem {
  id: number;
  position: CallToActionPosition;
  text: string | null;
  buttonText: string | null;
  buttonUrl: string | null;
  isDismissible: boolean;
  /** UTC ISO. */
  startsAt: string | null;
  endsAt: string | null;
  isPublished: boolean;
  filledLanguageCount: number;
  languageCount: number;
}

export interface CallToActionDetail {
  id: number;
  position: CallToActionPosition;
  buttonUrl: string | null;
  isDismissible: boolean;
  startsAt: string | null;
  endsAt: string | null;
  isPublished: boolean;
  texts: CallToActionText[];
}

export interface UpsertCallToActionBody {
  position: CallToActionPosition;
  buttonUrl: string | null;
  isDismissible: boolean;
  startsAt: string | null;
  endsAt: string | null;
  isPublished: boolean;
  texts: { languageId: number; text: string | null; buttonText: string | null }[];
}
