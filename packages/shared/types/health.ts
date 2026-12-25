export type ConsultationMode = "IN_PERSON" | "VIDEO" | "PHONE" | "HOME_VISIT";
export type AppointmentStatus = "REQUESTED" | "CONFIRMED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED" | "RESCHEDULED" | "NO_SHOW";
export type DoctorVerificationStatus = "SUBMITTED" | "UNDER_REVIEW" | "VERIFIED" | "REJECTED";
export type FamilyRelationship = "SELF" | "SPOUSE" | "CHILD" | "PARENT" | "DEPENDENT";
export type RecordType = "PRESCRIPTION" | "LAB_REPORT" | "VACCINATION" | "ALLERGY" | "CONDITION" | "DISCHARGE_SUMMARY";

export type ProviderCategory =
  | "DOCTOR"
  | "CLINIC"
  | "DENTIST"
  | "DIAGNOSTIC_CENTER"
  | "PHARMACY"
  | "PHYSIOTHERAPIST"
  | "HOME_CARE"
  | "FITNESS_TRAINER";

export interface ClinicHourSlot {
  day: string;
  morning?: string;
  evening?: string;
  isClosed?: boolean;
  is24x7?: boolean;
}

export interface AppointmentSlot {
  id: string;
  time: string;
  period: "MORNING" | "AFTERNOON" | "EVENING";
  available: boolean;
  mode: ConsultationMode;
}

export interface CommunityOffer {
  title: string;
  badge: string;
  discountPercent?: number;
  promoCode?: string;
  description: string;
  validUntil: string;
}

export interface DoctorReview {
  communication: number; // 1-5
  waitingTime: number;   // 1-5
  professionalism: number;// 1-5
  clinicExperience: number;// 1-5
  wouldRecommend: boolean;
  comment?: string;
  authorName: string;
  date: string;
}

/** A free time, as the server sends it: YYYY-MM-DD and HH:mm:ss in Indian time. */
export interface DoctorSlot {
  date: string;
  startTime: string;
  endTime: string;
}

export interface DoctorDto {
  id: string;
  name: string;
  specialty: string;
  category?: ProviderCategory;
  qualifications: string[];
  experienceYears: number;
  /** Absent until residents can review doctors. */
  rating?: number;
  reviewCount: number;
  consultationFee: number;
  consultationModes: ConsultationMode[];
  slots: DoctorSlot[];
  availableSlots?: string[];
  nextAvailableSlot: string;
  verifiedBadge: boolean;
  registrationNumber: string;
  medicalCouncil: string;
  languages: string[];
  clinicName: string;
  clinicAddress: string;
  distanceKm?: number;
  phone?: string;
  email?: string;
  hospitalAffiliations: string[];
  verifiedCommunityConsultations: number;
  about?: string;
  reviews: DoctorReview[];
  clinicHours?: ClinicHourSlot[];
  appointmentSlots?: AppointmentSlot[];
  communityOffer?: CommunityOffer;
  emergencyServicesAvailable?: boolean;
  homeVisitAvailable?: boolean;
  openNow?: boolean;
  accreditations?: string[];
  mapsUrl?: string;
  department?: string;
}

export type AmbulanceVehicleType = "BASIC" | "ADVANCED" | "ICU";
export type AmbulanceStatus = "REQUESTED" | "DISPATCHED" | "EN_ROUTE" | "ARRIVED" | "COMPLETED" | "CANCELLED";
export type EmergencyCallbackStatus = "REQUESTED" | "AGENT_ASSIGNED" | "CALLED" | "RESOLVED" | "MISSED";
export type IpdAdmissionStatus = "REQUESTED" | "CONFIRMED" | "ADMITTED" | "DISCHARGED" | "CANCELLED";
export type WardType = "GENERAL" | "SEMI_PRIVATE" | "PRIVATE" | "ICU";

export interface AmbulanceBookingDto {
  id: string;
  bookingUuid: string;
  vehicleType: AmbulanceVehicleType;
  status: AmbulanceStatus;
  pickupAddress: string;
  destinationAddress?: string;
  driverName?: string;
  driverPhone?: string;
  vehicleNumber?: string;
  estimatedMinutes?: number;
  requestedAt: string;
  dispatchedAt?: string;
  arrivedAt?: string;
}

export interface EmergencyCallbackDto {
  id: string;
  callbackUuid: string;
  callerName: string;
  callerPhone: string;
  emergencyDescription: string;
  status: EmergencyCallbackStatus;
  assignedAgentName?: string;
  requestedAt: string;
  resolvedAt?: string;
}

export interface IpdAdmissionDto {
  id: string;
  admissionUuid: string;
  patientName: string;
  hospitalName: string;
  department: string;
  admissionReason: string;
  wardType: WardType;
  status: IpdAdmissionStatus;
  expectedAdmissionDate?: string;
  actualAdmissionDate?: string;
  dischargeDate?: string;
  bedNumber?: string;
  attendingDoctorName?: string;
  requestedAt: string;
}

export type MedicineOrderStatus = "PLACED" | "PROCESSING" | "DISPATCHED" | "DELIVERED" | "CANCELLED";

export interface MedicineOrderDto {
  orderUuid: string;
  items: { medicineName: string; quantity: number }[];
  deliverySlot?: string | null;
  status: MedicineOrderStatus;
  placedAt?: string | null;
}

/** A pharmacy, clinic, hospital or scan center the society has added. */
export interface HealthProviderDto {
  providerUuid: string;
  name: string;
  primaryPhone?: string | null;
  emergencyPhone?: string | null;
  bioSummary?: string | null;
}

export interface HealthReminderDto {
  id: string;
  patientId: string;
  title: string;
  type: "VACCINATION" | "APPOINTMENT" | "MEDICATION" | "CHECKUP";
  dueDate: string;
  completed: boolean;
  notes?: string;
}

export interface CaregiverDelegationDto {
  caregiverName: string;
  relationship: string;
  phone: string;
  accessScope: "FULL_ACCESS" | "VIEW_ONLY" | "EMERGENCY_ONLY";
  active: boolean;
}

export interface FamilyMemberDto {
  id: string;
  fullName: string;
  relationship: FamilyRelationship;
  /** YYYY-MM-DD */
  dateOfBirth?: string;
  gender?: string;
  bloodGroup?: string;
}

export type CareJourneyStage = 
  | "APPOINTMENT_BOOKED" 
  | "CONSULTATION_COMPLETED" 
  | "PRESCRIPTION_ISSUED" 
  | "LAB_TEST_ORDERED" 
  | "RESULTS_READY" 
  | "FOLLOW_UP_SCHEDULED";

export interface CareJourneyDto {
  id: string;
  patientId: string;
  patientName: string;
  patientRelationship: FamilyRelationship;
  doctorId: string;
  doctorName: string;
  doctorSpecialty: string;
  currentStage: CareJourneyStage;
  appointmentId: string;
  appointmentTime: string;
  mode: ConsultationMode;
  sharedReportIds: string[];
  prescriptionId?: string;
  prescriptionDate?: string;
  prescriptionSummary?: string;
  labPackageName?: string;
  sampleCollected?: boolean;
  resultsAvailable: boolean;
  resultReadyNotificationSent: boolean;
  resultDocumentId?: string;
  clinicianRecommendedFollowUp?: {
    isAppropriate: boolean;
    dueDate: string;
    instructions: string;
    status: "PENDING" | "BOOKED" | "DISMISSED";
  };
}

export interface HealthAppointmentDto {
  id: string;
  doctorId: string;
  doctorName: string;
  doctorSpecialty: string;
  patientId: string;
  patientName: string;
  /** For people, such as "Today, 10:30 AM". */
  slotTime: string;
  /** For comparing, with its time zone. */
  startsAt: string;
  mode: ConsultationMode;
  status: AppointmentStatus;
  fee: number;
  paid: boolean;
  note?: string;
  cancellationReason?: string;
}

export interface HealthAuditEntry {
  id: string;
  timestamp: string;
  accessorName: string;
  accessorRole: string;
  action: string;
  recordTitle: string;
}

export interface MedicalRecordDto {
  id: string;
  patientId: string;
  patientName: string;
  title: string;
  type: RecordType;
  date: string;
  doctorOrLabName: string;
  fileUrl: string;
  notes?: string;
  authorizedUserIds: string[];
}

export interface LabPackageDto {
  id: string;
  providerId?: number;
  providerName?: string;
  name: string;
  price: number;
  originalPrice: number;
  testCount: number;
  testsIncluded: string[];
  homeCollectionAvailable: boolean;
  fastingRequired: boolean;
  fastingHours?: number;
  reportTurnaroundHours: number;
  category?: string;
}

export type LabCollectionStatus =
  | "BOOKED"
  | "PHLEBOTOMIST_ASSIGNED"
  | "SAMPLE_COLLECTED"
  | "PROCESSING"
  | "REPORT_READY"
  | "CANCELLED";

export interface LabHomeCollectionDto {
  id?: number;
  bookingUuid: string;
  patientId?: string;
  packageName: string;
  providerName?: string;
  price?: number;
  collectionDate: string;
  collectionSlot: string;
  phlebotomistName?: string;
  phlebotomistPhone?: string;
  status: LabCollectionStatus;
  reportUrl?: string;
  bookedAt?: string;
}

export type HomecareBookingStatus =
  | "BOOKED"
  | "CAREGIVER_ASSIGNED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED";

export interface HomecareBookingDto {
  bookingUuid: string;
  providerId: number;
  providerName?: string;
  patientName: string;
  serviceType: string;
  shiftType: string;
  serviceDate: string;
  startTime: string;
  address: string;
  notes?: string;
  fee: number;
  status: HomecareBookingStatus;
  caregiverName?: string;
  caregiverPhone?: string;
  createdAt?: string;
}

export interface HomecareProviderDto {
  id: string;
  name: string;
  role: "Nurse" | "Physiotherapist" | "Attendant" | "Elder Care" | "Post-Surgery Care" | "Medical Equipment";
  experienceYears: number;
  rating: number;
  verifiedHealthcareBadge: boolean;
  licenseNumber: string;
  dailyRate: number;
  hourlyRate: number;
  available: boolean;
  description: string;
}

export interface HealthEmergencyContactDto {
  id: string;
  name: string;
  type: "HOSPITAL" | "AMBULANCE" | "COMMUNITY_CLINIC" | "PHARMACY" | "BLOOD_BANK";
  phone: string;
  distanceKm: number;
  is24x7: boolean;
  address: string;
}

export type CampCategory = "DIABETES_CARDIAC" | "DENTAL_EYE" | "VACCINATION" | "KIDS_NUTRITION" | "SENIOR_SCREENING" | "GENERAL_HEALTH";

export interface HealthCampDto {
  id: string;
  title: string;
  campCategory: CampCategory;
  partnerProviderName: string;
  partnerLogo?: string;
  venue: string;
  date: string;
  startTime: string;
  endTime: string;
  availableSlots: number;
  totalSlots: number;
  isFree: boolean;
  feePerResident: number;
  servicesIncluded: string[];
  description: string;
  aggregateStats?: {
    totalRegistered: number;
    totalAttended: number;
    satisfactionRate: number;
  };
}

export interface HealthCampRegistrationDto {
  id: string;
  campId: string;
  campTitle: string;
  patientId: string;
  patientName: string;
  slotTime: string;
  attendanceStatus: "REGISTERED" | "CHECKED_IN" | "COMPLETED" | "NO_SHOW";
  notes?: string;
}

export interface HealthBenefitWalletDto {
  communityAllowance: number;
  usedAllowance: number;
  remainingAllowance: number;
  coveredServices: string[];
  reimbursementActive: boolean;
  recentClaims: {
    id: string;
    serviceName: string;
    amount: number;
    status: "APPROVED" | "PENDING" | "REIMBURSED";
    date: string;
  }[];
}

// ─────────────────────────────────────────────────────────────
// PROVIDER OPERATIONS TYPES (MOBILE)
// ─────────────────────────────────────────────────────────────

export type ProviderStaffRole = "CHIEF_DOCTOR" | "CONSULTANT" | "CLINIC_ADMIN" | "RECEPTIONIST" | "LAB_TECHNICIAN" | "PHLEBOTOMIST";

export interface ProviderStaffMemberDto {
  id: string;
  name: string;
  role: ProviderStaffRole;
  phone: string;
  permissions: string[];
  active: boolean;
}

export interface ProviderServiceItemDto {
  id: string;
  name: string;
  category: "CONSULTATION" | "PROCEDURE" | "DIAGNOSTIC_TEST" | "HOME_SAMPLE" | "VACCINATION";
  price: number;
  originalPrice?: number;
  communityDiscountPercent: number;
  turnaroundTime?: string;
  enabled: boolean;
}

export interface PatientQueryDto {
  id: string;
  patientName: string;
  patientPhone: string;
  subject: string;
  message: string;
  receivedAt: string;
  status: "OPEN" | "RESPONDED";
  replyMessage?: string;
}

export interface ProviderFulfillmentOrderDto {
  id: string;
  orderNumber: string;
  patientName: string;
  patientFlatNo: string;
  serviceName: string;
  type: string;
  scheduledTime: string;
  status: "SCHEDULED" | "PHLEBOTOMIST_ASSIGNED" | "SAMPLE_COLLECTED" | "REPORT_DISPATCHED";
  assignedStaffName?: string;
}

export interface ProviderProfileDto {
  id: string;
  name: string;
  specialty: string;
  registrationNumber: string;
  clinicAddress: string;
  acceptingNewPatients: boolean;
  emergencySlotAvailable: boolean;
}

export interface BiomarkerReferenceRangeDto {
  rangeTier: string;
  sex: string;
  lowValue?: number | null;
  highValue?: number | null;
  unit: string;
  sourceName: string;
  clinicalContext?: string | null;
}

export interface BiomarkerCatalogItemDto {
  code: string;
  name: string;
  category: string;
  defaultUnit: string;
  fhirLoincCode?: string | null;
  educationalSummary?: string | null;
  referenceRanges: BiomarkerReferenceRangeDto[];
}

export interface ExtractedMeasurementDto {
  biomarkerCode: string;
  biomarkerName: string;
  category: string;
  numericValue: number;
  unit: string;
  labReferenceLow?: number | null;
  labReferenceHigh?: number | null;
  labReferenceText?: string | null;
  statusFlag: string;
  confidence: string;
  needsVerification: boolean;
  rawLine?: string | null;
}

export interface ReportExtractionDto {
  extractionUuid: string;
  patientId: string;
  medicalRecordId?: number | null;
  sourceFilename?: string | null;
  sourceMimeType?: string | null;
  labName?: string | null;
  reportDate?: string | null;
  status: string;
  extractedMeasurements: ExtractedMeasurementDto[];
  warnings: string[];
  createdAt?: string | null;
  verifiedAt?: string | null;
}

export interface BiomarkerObservationDto {
  id: number;
  observationUuid: string;
  patientId: string;
  medicalRecordId?: number | null;
  biomarkerCode: string;
  biomarkerName: string;
  category: string;
  numericValue: number;
  unit: string;
  labReferenceLow?: number | null;
  labReferenceHigh?: number | null;
  labReferenceText?: string | null;
  referenceSource?: string | null;
  statusFlag: string;
  labName?: string | null;
  observedDate: string;
  verifiedByResident: boolean;
  notes?: string | null;
}

export interface BiomarkerTrendDto {
  patientId: string;
  definition: BiomarkerCatalogItemDto;
  points: BiomarkerObservationDto[];
  latest?: BiomarkerObservationDto | null;
  previous?: BiomarkerObservationDto | null;
  deltaFromPrevious?: number | null;
  percentChange?: number | null;
  trendDirection: string;
  trendExplanation: string;
}

export interface ReportComparisonRowDto {
  biomarkerCode: string;
  biomarkerName: string;
  category: string;
  unit: string;
  baselineValue?: number | null;
  baselineStatus?: string | null;
  comparisonValue?: number | null;
  comparisonStatus?: string | null;
  delta?: number | null;
  percentChange?: number | null;
  direction: string;
}

export interface CompareReportsResponseDto {
  patientId: string;
  baselineDate: string;
  comparisonDate: string;
  rows: ReportComparisonRowDto[];
  missingInBaseline: string[];
  missingInComparison: string[];
}

export interface MedicationSupplementDto {
  id: number;
  itemUuid: string;
  patientId: string;
  itemType: "MEDICATION" | "SUPPLEMENT" | string;
  name: string;
  dosage?: string | null;
  frequency?: string | null;
  scheduleTime?: string | null;
  startDate: string;
  endDate?: string | null;
  prescribedBy?: string | null;
  linkedRecordId?: number | null;
  reminderEnabled: boolean;
  isActive: boolean;
  notes?: string | null;
}

export interface HealthConsentGrantDto {
  grantUuid: string;
  patientId: string;
  ownerUserId: number;
  granteeUserId?: number | null;
  granteeName: string;
  granteeRole: string;
  allowedScopes: string[];
  purpose: string;
  validFrom: string;
  validUntil?: string | null;
  revoked: boolean;
  revokedAt?: string | null;
}

export interface ServerMedicalRecordItemDto {
  id: number;
  patientId: string;
  doctorId?: number | null;
  recordType: RecordType;
  title: string;
  recordDate: string;
  clinicalNotes?: string | null;
  documentFileUrl?: string | null;
}

export interface HealthOverviewDto {
  patientId: string;
  patientName: string;
  recordsCount: number;
  upcomingAppointmentsCount: number;
  activeCareJourneysCount: number;
  biomarkersTrackedCount: number;
  activeMedicationsCount: number;
  activeConsentsCount: number;
  latestRecord?: ServerMedicalRecordItemDto | null;
  recentMeasurements: BiomarkerObservationDto[];
  nextSteps: { id: string; title: string; description: string; actionType: string }[];
}

export interface HealthAiSessionDto {
  sessionUuid: string;
  patientId: string;
  title?: string | null;
  aiConsentAcked: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HealthAiMessageDto {
  id: number;
  role: string;
  content: string;
  sources: { sourceType: string; title: string; date?: string | null; detail?: string | null }[];
  missingDataNotes?: string | null;
  safetyNotice?: string | null;
  createdAt: string;
}

export interface HealthExportBundleDto {
  exportedAt: string;
  patientId: string;
  patientName: string;
  medicalRecords: ServerMedicalRecordItemDto[];
  biomarkerObservations: BiomarkerObservationDto[];
  medicationsAndSupplements: MedicationSupplementDto[];
  consentGrants: HealthConsentGrantDto[];
  accessLogs: { id: number; accessorId: number; accessorType: string; recordType: string; recordId: string; accessPurpose?: string | null; accessedAt?: string | null }[];
}

export interface SharedPatientRecordsDto {
  grantUuid: string;
  patientId: string;
  patientName: string;
  grantedScopes: string[];
  purpose: string;
  validUntil?: string | null;
  biomarkers: BiomarkerObservationDto[];
  medications: MedicationSupplementDto[];
  medicalRecords: ServerMedicalRecordItemDto[];
}