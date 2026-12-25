export type IncidentSeverity =
  | 'LEVEL_1_NOTICE'
  | 'LEVEL_2_ATTENTION'
  | 'LEVEL_3_POSSIBLE_EMERGENCY'
  | 'LEVEL_4_CONFIRMED';

export type IncidentStatus = 'ACTIVE' | 'ACKNOWLEDGED' | 'RESOLVED' | 'CANCELLED' | 'ESCALATED';
export type AlertTriggerType = 'MANUAL_SOS' | 'SYMPTOM_REPORT' | 'HEART_RATE_ALERT' | 'FALL_DETECTION' | 'INACTIVITY_ALERT';
export type NotificationChannel = 'PUSH' | 'SMS' | 'IN_APP' | 'PHONE_CALL';
export type NotificationStatus = 'PENDING' | 'SENT' | 'DELIVERED' | 'ACKNOWLEDGED' | 'FAILED';
export type BloodGroup = 'A_POSITIVE' | 'A_NEGATIVE' | 'B_POSITIVE' | 'B_NEGATIVE' | 'O_POSITIVE' | 'O_NEGATIVE' | 'AB_POSITIVE' | 'AB_NEGATIVE' | 'UNKNOWN';
export type ContactRelationship = 'SPOUSE' | 'PARENT' | 'CHILD' | 'SIBLING' | 'FRIEND' | 'NEIGHBOR' | 'DOCTOR' | 'CAREGIVER' | 'OTHER';

export interface HealthProfileDto {
  id?: number;
  userId?: number;
  bloodGroup?: BloodGroup;
  allergies?: string;
  medicalConditions?: string;
  emergencyNotes?: string;
  heightCm?: number;
  weightKg?: number;
  dateOfBirth?: string;
  organDonorConsent?: boolean;
  medicalIdNumber?: string;
  physicianName?: string;
  physicianPhone?: string;
}

export interface EmergencyContactDto {
  id?: number;
  userId?: number;
  name: string;
  phone: string;
  email?: string;
  relationship?: ContactRelationship;
  priority?: number;
  notifyOnSos?: boolean;
  notifyOnAlert?: boolean;
  consentGiven?: boolean;
  isActive?: boolean;
}

export interface EmergencyNotificationDto {
  id?: number;
  incidentId?: number;
  recipientUserId?: number;
  recipientPhone?: string;
  recipientName?: string;
  channel?: NotificationChannel;
  status?: NotificationStatus;
  message?: string;
  sentAt?: string;
  acknowledgedAt?: string;
}

export interface EmergencyIncidentDto {
  id?: number;
  incidentUuid?: string;
  userId?: number;
  severity?: IncidentSeverity;
  status?: IncidentStatus;
  latitude?: number;
  longitude?: number;
  locationAddress?: string;
  description?: string;
  triggerType?: AlertTriggerType;
  triggeredAt?: string;
  acknowledgedAt?: string;
  resolvedAt?: string;
  notes?: string;
  /** Emergency contacts this SOS is sent to. */
  alertsSent?: number;
  /** Guards and admins this SOS is sent to. */
  staffAlerted?: number;
  notifications?: EmergencyNotificationDto[];
}

export interface TriggerSosRequest {
  description?: string;
  triggerType?: AlertTriggerType;
  latitude?: number;
  longitude?: number;
  locationAddress?: string;
  severity?: IncidentSeverity;
}

export type WearableType =
  | 'APPLE_WATCH' | 'FITBIT' | 'GARMIN' | 'SAMSUNG_GALAXY_WATCH'
  | 'GENERIC_BLUETOOTH' | 'MANUAL';

export type WearableEventType =
  | 'FALL_DETECTED' | 'HIGH_HEART_RATE' | 'LOW_HEART_RATE' | 'IRREGULAR_HEART_RATE'
  | 'LOW_SPO2' | 'INACTIVITY_ALERT' | 'LOW_BATTERY' | 'DEVICE_DISCONNECTED' | 'MANUAL_CHECK_IN';

export interface WearableDeviceDto {
  id?: number;
  userId?: number;
  deviceType?: WearableType;
  deviceIdentifier: string;
  deviceName?: string;
  firmwareVersion?: string;
  isActive?: boolean;
  lastSyncAt?: string;
  registeredAt?: string;
}

export interface WearableHealthEventDto {
  id?: number;
  userId?: number;
  deviceId?: number;
  eventType: WearableEventType;
  heartRateBpm?: number;
  spo2Percent?: number;
  latitude?: number;
  longitude?: number;
  rawData?: string;
  sosTriggered?: boolean;
  linkedIncidentId?: number;
  eventAt?: string;
  createdAt?: string;
}

export type HealthProvider =
  | 'APPLE_HEALTH'
  | 'HEALTH_CONNECT'
  | 'FITBIT'
  | 'GOOGLE_FIT'
  | 'SAMSUNG_HEALTH';

export type HealthDataScope = 'STEPS' | 'WORKOUTS' | 'HEART_RATE' | 'SPO2' | 'SLEEP';

export type HealthObservationType = 'STEPS' | 'WORKOUT' | 'HEART_RATE' | 'SPO2' | 'SLEEP_MINUTES';

export interface HealthProviderStatusDto {
  provider: HealthProvider;
  displayName: string;
  connectionMode: 'DEVICE_BRIDGE' | 'CLOUD_OAUTH';
  configured: boolean;
  status: 'CONNECTED' | 'STALE' | 'SYNCING' | 'ERROR' | 'DISCONNECTED' | 'UNCONFIGURED';
  externalUserId?: string;
  grantedScopes: HealthDataScope[];
  supportedScopes: HealthDataScope[];
  lastSyncedAt?: string;
  lastSyncStatus?: string;
  lastSyncError?: string;
  stale: boolean;
  recordsSyncedTotal: number;
  note?: string;
}

export interface HealthDataConsentDto {
  provider: HealthProvider;
  scope: HealthDataScope;
  consentVersion: string;
  grantedAt: string;
  revokedAt?: string;
}

export interface HealthObservationDto {
  id: number;
  provider: HealthProvider;
  sourceRecordId: string;
  sourceApp?: string;
  type: HealthObservationType;
  numericValue?: number;
  unit?: string;
  startedAt: string;
  endedAt: string;
  lastReceivedAt?: string;
}

export interface HealthObservationInput {
  sourceRecordId: string;
  type: HealthObservationType;
  sourceApp?: string;
  numericValue?: number;
  unit?: string;
  startedAt: string;
  endedAt: string;
}

export interface HealthObservationBatchRequest {
  provider: HealthProvider;
  observations: HealthObservationInput[];
}

export interface ProviderConnectUrlResponse {
  provider: HealthProvider;
  authorizationUrl: string;
  state: string;
}

export interface ProviderSyncResponse {
  provider: HealthProvider;
  status: string;
  recordsIngested: number;
  syncedAt?: string;
  error?: string;
}
