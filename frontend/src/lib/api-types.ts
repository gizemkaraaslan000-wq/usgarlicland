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
  completionPercent: number;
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
