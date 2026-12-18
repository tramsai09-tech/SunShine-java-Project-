export type Role = 'PLATFORM_ADMIN' | 'COMMUNITY_MANAGER' | 'MEMBER';
export type MemberType = 'PROSUMER' | 'CONSUMER';
export type AccountStatus = 'ACTIVE' | 'INACTIVE' | 'LOCKED';
export type CommunityStatus = 'PENDING' | 'ACTIVE' | 'INACTIVE' | 'REJECTED';
export type InstallationType = 'ROOFTOP_SOLAR' | 'SHARED_SOLAR' | 'HYBRID' | 'WIND' | 'OTHER';
export type InstallationStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'CORRECTION_REQUESTED';
export type MeterType = 'CONSUMPTION' | 'PRODUCTION';
export type SourceType = 'GRID_METER' | 'SOLAR_INVERTER' | 'SMART_APP' | 'MANUAL';
export type ReadingType = 'PRODUCTION' | 'CONSUMPTION';
export type ReadingMode = 'PERIOD_VALUE' | 'CUMULATIVE_VALUE';
export type ReadingStatus =
  | 'SUBMITTED'
  | 'AUTOMATIC_VALIDATION'
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'CORRECTION_REQUESTED';
export type EvidenceType =
  | 'ELECTRICITY_BILL'
  | 'METER_PHOTO'
  | 'INVERTER_SCREENSHOT'
  | 'CSV_EXPORT'
  | 'OTHER';
export type AnomalyType =
  | 'NEGATIVE_VALUE'
  | 'DUPLICATE_PERIOD'
  | 'MISSING_PERIOD'
  | 'CAPACITY_EXCEEDED'
  | 'HISTORICAL_SPIKE'
  | 'CUMULATIVE_SEQUENCE_ERROR'
  | 'MISSING_EVIDENCE'
  | 'INVALID_PERIOD';
export type AnomalySeverity = 'LOW' | 'MEDIUM' | 'HIGH';
export type AnomalyStatus = 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED' | 'DISMISSED';
export type PostCategory =
  | 'SOLAR_INTEREST'
  | 'GROUP_PURCHASE'
  | 'AWARENESS'
  | 'ENERGY_SAVING'
  | 'SUSTAINABILITY';
export type PostStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'ARCHIVED';
export type NotificationType =
  | 'INSTALLATION_SUBMITTED'
  | 'INSTALLATION_APPROVED'
  | 'INSTALLATION_REJECTED'
  | 'INSTALLATION_CORRECTION_REQUESTED'
  | 'READING_SUBMITTED'
  | 'READING_APPROVED'
  | 'READING_REJECTED'
  | 'READING_CORRECTION_REQUESTED'
  | 'ANOMALY_DETECTED'
  | 'COMMUNITY_ANNOUNCEMENT'
  | 'PASSWORD_RESET';

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
  first: boolean;
  last: boolean;
  empty: boolean;
}

export interface ApiErrorResponse {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  path: string;
  fieldErrors?: Record<string, string>;
}

export interface PublicStatsResponse {
  registeredCommunities: number;
  participatingResidences: number;
  registeredInstallations: number;
  approvedGenerationKwh: number;
  totalRecordedConsumptionKwh: number;
}

export interface CommunityResponse {
  id: number;
  name: string;
  address: string;
  city: string;
  state: string;
  contactNumber: string;
  contactEmail: string | null;
  description: string | null;
  approxResidences: number | null;
  numBlocks: number | null;
  status: CommunityStatus;
  createdAt: string;
}

export interface CommunityRegistrationRequest {
  name: string;
  address: string;
  city: string;
  state: string;
  contactNumber: string;
  contactEmail?: string;
  description?: string;
  approxResidences?: number;
  numBlocks?: number;
}

export type CommunityUpdateRequest = CommunityRegistrationRequest;

export interface UserProfileResponse {
  id: number;
  firebaseUid: string | null;
  name: string;
  username: string;
  loginEmail: string;
  personalEmail: string | null;
  phone: string | null;
  role: Role;
  memberType: MemberType | null;
  accountStatus: AccountStatus;
  communityId: number | null;
  communityName: string | null;
  residenceId: number | null;
  blockNumber: string | null;
  flatNumber: string | null;
  mustChangePassword: boolean;
  profileCompleted: boolean;
}

export interface ForgotPasswordRequest {
  communityId: number;
  username: string;
}

export interface CompleteProfileRequest {
  name: string;
  personalEmail: string;
  phone: string;
  memberType?: MemberType;
}

export interface ResetPasswordRequest {
  userId: number;
  newPassword: string;
}

export interface CreateManagerRequest {
  name: string;
  username: string;
  email?: string;
  phone?: string;
  temporaryPassword?: string;
}

export interface MemberResponse {
  id: number;
  firebaseUid: string | null;
  name: string;
  username: string;
  loginEmail: string;
  personalEmail: string | null;
  phone: string | null;
  role: Role;
  memberType: MemberType | null;
  accountStatus: AccountStatus;
  residenceId: number | null;
  blockNumber: string | null;
  flatNumber: string | null;
  mustChangePassword: boolean;
  temporaryPassword: string | null;
}

export interface ResidenceRequest {
  blockNumber: string;
  flatNumber: string;
  street?: string;
}

export interface ResidenceResponse {
  id: number;
  communityId: number;
  blockNumber: string;
  flatNumber: string;
  street: string | null;
  status: string;
}

export interface CreateMemberRequest {
  residenceId: number;
  name: string;
  username?: string;
  memberType: MemberType;
  email?: string;
  phone?: string;
  temporaryPassword?: string;
}

export interface CsvImportRowResult {
  rowNumber: number;
  blockNumber: string;
  flatNumber: string;
  memberType: string;
  generatedUsername: string;
  loginEmail: string;
  temporaryPassword: string | null;
  valid: boolean;
  errorMessage: string | null;
}

export interface CsvImportPreviewResponse {
  totalRows: number;
  validRows: number;
  invalidRows: number;
  committed: boolean;
  rows: CsvImportRowResult[];
}

export interface BulkGenerateMembersRequest {
  blocksOrStreets?: string[];
  numberOfBlocks?: number;
  flatsPerBlock: number;
  startingFlatNumber?: number;
  defaultMemberType: MemberType;
  defaultPassword?: string;
}

export interface InstallationRequest {
  installationName: string;
  installationType: InstallationType;
  capacityKw: number;
  location?: string;
  commissionedOn?: string;
  inverterBrand?: string;
  inverterModel?: string;
}

export interface FlatOption {
  id: number;
  blockNumber: string;
  flatNumber: string;
}

export interface GroupInstallationRequest {
  installationName: string;
  totalCapacityKw: number;
  location?: string;
  commissionedOn?: string;
  inverterBrand?: string;
  inverterModel?: string;
  residenceIds: number[];
}

export interface InstallationResponse {
  id: number;
  communityId: number;
  residenceId: number;
  blockNumber: string;
  flatNumber: string;
  ownerId: number | null;
  ownerName: string;
  installationName: string;
  installationType: InstallationType;
  capacityKw: number;
  location: string | null;
  commissionedOn: string | null;
  inverterBrand: string | null;
  inverterModel: string | null;
  status: InstallationStatus;
  reviewRemarks: string | null;
  createdAt: string;
}

export interface InstallationReviewRequest {
  status: InstallationStatus;
  remarks?: string;
}

export interface ReadingEvidenceResponse {
  id: number;
  fileUrl: string;
  originalFilename: string;
  fileType: string;
  evidenceType: EvidenceType;
  uploadedAt: string;
}

export interface AnomalyResponse {
  id: number;
  readingId: number;
  anomalyType: AnomalyType;
  severity: AnomalySeverity;
  description: string;
  status: AnomalyStatus;
  detectedAt: string;
  resolvedAt: string | null;
}

export interface ReadingResponse {
  id: number;
  communityId: number;
  residenceId: number;
  blockNumber: string;
  flatNumber: string;
  meterId: number;
  meterIdentifier: string;
  installationId: number | null;
  installationName: string | null;
  submittedById: number;
  submittedByName: string;
  readingType: ReadingType;
  readingMode: ReadingMode;
  periodStart: string;
  periodEnd: string;
  quantityKwh: number;
  calculatedKwh: number | null;
  effectiveKwh: number;
  correction: boolean;
  parentReadingId: number | null;
  status: ReadingStatus;
  evidences: ReadingEvidenceResponse[];
  anomalies: AnomalyResponse[];
  createdAt: string;
}

export interface ProductionReadingRequest {
  installationId: number;
  periodStart: string;
  periodEnd: string;
  quantityKwh: number;
  readingMode: ReadingMode;
  sourceType?: SourceType;
  correction?: boolean;
  parentReadingId?: number;
}

export interface ConsumptionReadingRequest {
  meterId?: number;
  periodStart: string;
  periodEnd: string;
  quantityKwh: number;
  readingMode: ReadingMode;
  sourceType?: SourceType;
  evidenceType?: EvidenceType;
  correction?: boolean;
  parentReadingId?: number;
}

export interface ReadingReviewRequest {
  decision: 'APPROVED' | 'REJECTED' | 'CORRECTION_REQUESTED';
  remarks?: string;
}

export interface ReadingReviewResponse {
  id: number;
  reviewerId: number;
  reviewerName: string;
  decision: ReadingStatus;
  remarks: string | null;
  reviewedAt: string;
}

export interface PersonalInsightResponse {
  totalApprovedConsumptionKwh: number;
  totalApprovedGenerationKwh: number;
  estimatedNetEnergyBalanceKwh: number;
  balanceDisclaimer: string;
  pendingReadingsCount: number;
  approvedReadingsCount: number;
  rejectedReadingsCount: number;
  myInstallationsCount: number;
}

export interface CommunityInsightResponse {
  communityId: number;
  communityName: string;
  totalApprovedGenerationKwh: number;
  totalApprovedConsumptionKwh: number;
  estimatedSelfConsumptionKwh: number;
  registeredInstallationsCount: number;
  activeProsumersCount: number;
  consumersCount: number;
  totalResidencesCount: number;
  pendingReadingApprovalsCount: number;
  openAnomaliesCount: number;
  readingCompletenessPercent: number;
}

export interface MonthlyTrendPoint {
  month: string;
  generationKwh: number;
  consumptionKwh: number;
}

export interface ForecastPoint {
  month: string;
  predictedGenerationKwh: number;
  predictedConsumptionKwh: number;
  estimatedNetBalanceKwh: number;
}

export interface ForecastResponse {
  scope: string;
  method: string;
  disclaimer: string;
  forecasts: ForecastPoint[];
}

export interface InstallationSummaryPoint {
  installationId: number;
  installationName: string;
  blockNumber: string;
  flatNumber: string;
  capacityKw: number;
  approvedGenerationKwh: number;
}

export interface CommunityPostRequest {
  title: string;
  description: string;
  category: PostCategory;
}

export interface CommunityPostResponse {
  id: number;
  communityId: number;
  authorId: number;
  authorName: string;
  title: string;
  description: string;
  category: PostCategory;
  status: PostStatus;
  createdAt: string;
}

export interface EmissionReportResponse {
  communityId: number;
  communityName: string;
  fromDate: string;
  toDate: string;
  approvedGenerationKwh: number;
  approvedConsumptionKwh: number;
  emissionFactorKgPerKwh: number;
  emissionFactorSource: string;
  emissionFactorEffectiveFrom: string;
  estimatedAvoidedEmissionsKgCo2: number;
  methodologyDisclosure: string;
}

export interface NotificationResponse {
  id: number;
  message: string;
  notificationType: NotificationType;
  read: boolean;
  createdAt: string;
}
