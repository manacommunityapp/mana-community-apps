import api from "./apiClient";
import { emergencyService } from "./emergencyService";
import { privacyService } from "./privacyService";
import { withServerMessage } from "./homeServicesService";
import { inferMimeType, verifyServerUploadResponse } from "@/security";
import {
  AppointmentStatus,
  DoctorDto,
  DoctorSlot,
  FamilyRelationship,
  FamilyMemberDto,
  HealthAppointmentDto,
  MedicalRecordDto,
  LabPackageDto,
  HomecareProviderDto,
  HealthEmergencyContactDto,
  HealthAuditEntry,
  ConsultationMode,
  HealthCampDto,
  HealthCampRegistrationDto,
  HealthBenefitWalletDto,
  LabHomeCollectionDto,
  HomecareBookingDto,
  CareJourneyDto,
  CareJourneyStage,
  CampCategory,
  RecordType,
  HealthProviderDto,
  IpdAdmissionDto,
  IpdAdmissionStatus,
  MedicineOrderDto,
  MedicineOrderStatus,
  ProviderCategory,
  WardType,
} from "../types/health";

const INDIA_OFFSET_MS = 5.5 * 60 * 60 * 1000;
/** The day in India, as YYYY-MM-DD, this many days from today. */
export const indianDate = (daysAhead: number) =>
  new Date(Date.now() + INDIA_OFFSET_MS + daysAhead * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

/** "Today", "Tomorrow" or "Thu 24 Dec" for a YYYY-MM-DD day. */
export function dayLabel(date: string): string {
  if (date === indianDate(0)) return "Today";
  if (date === indianDate(1)) return "Tomorrow";
  const day = new Date(`${date}T00:00:00Z`);
  const name = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][day.getUTCDay()];
  const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][day.getUTCMonth()];
  return `${name} ${day.getUTCDate()} ${month}`;
}

/** "10:30 AM" for HH:mm or HH:mm:ss. */
export function timeLabel(time: string): string {
  const [hour, minute] = time.split(":");
  const h = Number(hour);
  return `${h % 12 || 12}:${minute} ${h < 12 ? "AM" : "PM"}`;
}

const MODE_LABELS: Record<ConsultationMode, string> = {
  IN_PERSON: "Clinic visit", VIDEO: "Video call", PHONE: "Phone call", HOME_VISIT: "Home visit",
};
export const consultationModeLabel = (mode: ConsultationMode) => MODE_LABELS[mode] ?? mode;

const STATUS_LABELS: Record<AppointmentStatus, string> = {
  REQUESTED: "Waiting for the doctor", CONFIRMED: "Confirmed", IN_PROGRESS: "In progress", COMPLETED: "Completed",
  CANCELLED: "Cancelled", RESCHEDULED: "Rescheduled", NO_SHOW: "Missed",
};
export const appointmentStatusLabel = (status: AppointmentStatus) => STATUS_LABELS[status] ?? status;

// The first status only means the society's admins were told: no pharmacy or hospital has answered.
const MEDICINE_STATUS: Record<MedicineOrderStatus, string> = {
  PLACED: "Sent to society office", PROCESSING: "Being arranged", DISPATCHED: "On the way", DELIVERED: "Delivered", CANCELLED: "Cancelled",
};
export const medicineStatusLabel = (status: MedicineOrderStatus) => MEDICINE_STATUS[status] ?? status;

const ADMISSION_STATUS: Record<IpdAdmissionStatus, string> = {
  REQUESTED: "Sent to society office", CONFIRMED: "Confirmed", ADMITTED: "Admitted", DISCHARGED: "Discharged", CANCELLED: "Cancelled",
};
export const admissionStatusLabel = (status: IpdAdmissionStatus) => ADMISSION_STATUS[status] ?? status;

/** "2027-01-05" for "05/01/2027", or null when it is not a real date. */
export function isoFromIndianDate(text: string): string | null {
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(text.trim());
  if (!m) return null;
  const iso = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  const day = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === iso ? iso : null;
}

interface ServerDoctor {
  id: number;
  name: string;
  specialty: string | null;
  qualifications: string[];
  experienceYears: number | null;
  consultationFee: number;
  verifiedBadge: boolean;
  registrationNumber: string | null;
  medicalCouncil: string | null;
  phone: string | null;
  clinicName: string | null;
  clinicAddress: string | null;
  verifiedCommunityConsultations: number | null;
  consultationModes: ConsultationMode[];
  slots: DoctorSlot[];
}

interface ServerAppointment {
  appointmentUuid: string;
  doctorId: number;
  doctorName: string | null;
  specialty: string | null;
  patientId: string;
  patientName: string | null;
  slotDate: string;
  slotStartTime: string;
  mode: ConsultationMode;
  status: AppointmentStatus;
  consultationFee: number;
  symptomsSummary: string | null;
  cancellationReason: string | null;
  paymentStatus: string | null;
}

interface ServerPatient {
  patientUuid: string;
  fullName: string;
  relationship: FamilyRelationship;
  dateOfBirth: string | null;
  gender: string | null;
  bloodGroup: string | null;
}

interface ServerRecord { id: number; patientId: string; recordType: RecordType; title: string; recordDate: string; clinicalNotes?: string | null; documentFileUrl?: string | null }
interface ServerCamp { id: number; title: string; category: CampCategory; partnerProviderName?: string | null; venue?: string | null; campDate: string; startTime: string; endTime: string; maxSlots?: number | null; registeredSlots?: number | null; isFree?: boolean | null; feeAmount?: number | null; description?: string | null }
interface ServerCampRegistration { id: number; campId: number; patientId?: string | null; tokenNumber?: string | null; slotTime?: string | null }
interface ServerBenefits { communityAllowance?: number | null; usedAllowance?: number | null; remainingAllowance?: number | null; cashlessActive?: boolean | null }
interface ServerJourney { careJourneyUuid: string; patientId?: string | null; appointmentUuid?: string | null; currentStage: CareJourneyStage; steps?: { stage: CareJourneyStage; completed: boolean }[] | null; startedAt?: string | null }

const toCamp = (c: ServerCamp): HealthCampDto => ({
  id: String(c.id),
  title: c.title,
  campCategory: c.category,
  partnerProviderName: c.partnerProviderName ?? "",
  venue: c.venue ?? "",
  date: c.campDate,
  startTime: c.startTime,
  endTime: c.endTime,
  totalSlots: c.maxSlots ?? 0,
  availableSlots: Math.max(0, (c.maxSlots ?? 0) - (c.registeredSlots ?? 0)),
  isFree: c.isFree ?? true,
  feePerResident: Number(c.feeAmount ?? 0),
  servicesIncluded: c.description ? [c.description] : [],
} as HealthCampDto);

const slotLabel = (date: string, time: string) => `${dayLabel(date)}, ${timeLabel(time)}`;

const toDoctor = (d: ServerDoctor): DoctorDto => {
  const labels = d.slots.map(s => slotLabel(s.date, s.startTime));
  return {
    id: String(d.id),
    name: d.name,
    specialty: d.specialty ?? "Doctor",
    category: "DOCTOR",
    qualifications: d.qualifications,
    experienceYears: d.experienceYears ?? 0,
    reviewCount: 0,
    consultationFee: d.consultationFee,
    consultationModes: d.consultationModes,
    slots: d.slots,
    availableSlots: labels,
    nextAvailableSlot: labels[0] ?? "No free times this week",
    verifiedBadge: d.verifiedBadge,
    registrationNumber: d.registrationNumber ?? "Not recorded",
    medicalCouncil: d.medicalCouncil ?? "Not recorded",
    languages: [],
    clinicName: d.clinicName ?? "",
    clinicAddress: d.clinicAddress ?? "",
    phone: d.phone ?? undefined,
    hospitalAffiliations: [],
    verifiedCommunityConsultations: d.verifiedCommunityConsultations ?? 0,
    reviews: [],
  };
};

const toAppointment = (a: ServerAppointment): HealthAppointmentDto => ({
  id: a.appointmentUuid,
  doctorId: String(a.doctorId),
  doctorName: a.doctorName ?? "Doctor",
  doctorSpecialty: a.specialty ?? "",
  patientId: a.patientId,
  patientName: a.patientName ?? "Patient",
  slotTime: slotLabel(a.slotDate, a.slotStartTime),
  startsAt: `${a.slotDate}T${a.slotStartTime.slice(0, 5)}:00+05:30`,
  mode: a.mode,
  status: a.status,
  fee: a.consultationFee,
  paid: a.paymentStatus === "PAID",
  note: a.symptomsSummary ?? undefined,
  cancellationReason: a.cancellationReason ?? undefined,
});

const toFamilyMember = (p: ServerPatient): FamilyMemberDto => ({
  id: p.patientUuid,
  fullName: p.fullName,
  relationship: p.relationship,
  dateOfBirth: p.dateOfBirth ?? undefined,
  gender: p.gender ?? undefined,
  bloodGroup: p.bloodGroup ?? undefined,
});

export const healthService = {
  async getDoctors(): Promise<DoctorDto[]> {
    const { data } = await api.get<ServerDoctor[]>("/health/doctors");
    return data.map(toDoctor);
  },

  async getDoctorById(id: string): Promise<DoctorDto | undefined> {
    const docs = await this.getDoctors();
    return docs.find(d => d.id === id);
  },

  async getFamilyMembers(): Promise<FamilyMemberDto[]> {
    const { data } = await api.get<ServerPatient[]>("/health/patients/family");
    return data.map(toFamilyMember);
  },

  async addFamilyMember(member: Omit<FamilyMemberDto, "id">): Promise<FamilyMemberDto> {
    const { data } = await withServerMessage(api.post<ServerPatient>("/health/patients/family", member));
    return toFamilyMember(data);
  },

  async getAppointments(): Promise<HealthAppointmentDto[]> {
    const { data } = await api.get<ServerAppointment[]>("/health/appointments/my");
    return data.map(toAppointment);
  },

  /** Asks for a slot. The doctor then confirms it. A null patient is the person booking. */
  async bookAppointment(request: {
    doctorId: string;
    patientId: string | null;
    slot: DoctorSlot;
    mode: ConsultationMode;
    note?: string;
  }): Promise<HealthAppointmentDto> {
    const { data } = await withServerMessage(api.post<ServerAppointment>("/health/appointments", {
      doctorId: Number(request.doctorId),
      patientId: request.patientId,
      slotDate: request.slot.date,
      slotStartTime: request.slot.startTime,
      mode: request.mode,
      symptomsSummary: request.note?.trim() || null,
    }));
    return toAppointment(data);
  },

  async cancelAppointment(id: string, reason: string): Promise<void> {
    await withServerMessage(api.put(`/health/appointments/${encodeURIComponent(id)}/cancel`, { reason }));
  },

  /** Appointments for the doctor this login is linked to. Empty for anyone else. */
  async getDoctorAppointments(): Promise<HealthAppointmentDto[]> {
    const { data } = await api.get<ServerAppointment[]>("/health/doctor/appointments");
    return data.map(toAppointment);
  },

  async setAppointmentStatus(id: string, status: "CONFIRMED" | "COMPLETED" | "NO_SHOW" | "CANCELLED"): Promise<void> {
    await withServerMessage(api.put(`/health/doctor/appointments/${encodeURIComponent(id)}/status`, { status }));
  },

  /** Records of everyone in the family; the server keeps them per patient. */
  async getMedicalRecords(): Promise<MedicalRecordDto[]> {
    const family = await api.get<ServerPatient[]>("/health/patients/family").then(r => r.data ?? []);
    const lists = await Promise.all(family.map(p =>
      api.get<ServerRecord[]>(`/health/records/${encodeURIComponent(p.patientUuid)}`)
        .then(r => (r.data ?? []).map((rec): MedicalRecordDto => ({
          id: String(rec.id),
          patientId: p.patientUuid,
          patientName: p.fullName,
          title: rec.title,
          type: rec.recordType,
          date: rec.recordDate,
          doctorOrLabName: "",
          fileUrl: rec.documentFileUrl ?? "",
          notes: rec.clinicalNotes ?? undefined,
          authorizedUserIds: [],
        })))));
    return lists.flat().sort((a, b) => b.date.localeCompare(a.date));
  },

  async uploadMedicalRecordFile(localUri: string): Promise<string> {
    const mimeType = inferMimeType(localUri, "image/jpeg");
    const ext = (mimeType.split("/")[1] || "jpg").split(";")[0];
    const form = new FormData();
    form.append("file", {
      uri: localUri,
      name: `health-record-${Date.now()}.${ext}`,
      type: mimeType,
    } as any);
    form.append("request", new Blob([JSON.stringify({
      module: "HEALTHCARE",
      moduleId: "health-vault",
      communityId: 0,
      mediaType: mimeType.startsWith("application/") ? "DOCUMENT" : "IMAGE",
      subContext: "medical-record",
    })], { type: "application/json" }) as any);
    const res = await withServerMessage(api.post<Record<string, unknown>>("/media/upload", form, {
      headers: { "Content-Type": "multipart/form-data" },
    }));
    return verifyServerUploadResponse(res.data);
  },

  async addMedicalRecord(input: {
    patientId: string;
    patientName?: string;
    recordType: RecordType;
    title: string;
    recordDate?: string;
    clinicalNotes?: string;
    documentFileUrl?: string;
  }): Promise<MedicalRecordDto> {
    const { data } = await withServerMessage(api.post<ServerRecord>("/health/records", {
      patientId: input.patientId,
      recordType: input.recordType,
      title: input.title.trim(),
      recordDate: input.recordDate?.trim() || undefined,
      clinicalNotes: input.clinicalNotes?.trim() || undefined,
      documentFileUrl: input.documentFileUrl?.trim() || undefined,
    }));
    return {
      id: String(data.id),
      patientId: data.patientId ?? input.patientId,
      patientName: input.patientName ?? "",
      title: data.title,
      type: data.recordType,
      date: data.recordDate,
      doctorOrLabName: "",
      fileUrl: data.documentFileUrl ?? "",
      notes: data.clinicalNotes ?? undefined,
      authorizedUserIds: [],
    };
  },

  /** Reads are logged by the server itself; nothing to send. */
  async auditAccessRecord(recordId: string, action: string): Promise<HealthAuditEntry | null> {
    void recordId; void action;
    return null;
  },

  /** Who has read your family's health records, from the server's access log. */
  async getAuditLogs(): Promise<HealthAuditEntry[]> {
    const log = await privacyService.getHealthAccessLog();
    return log.map(e => ({
      id: String(e.id),
      recordId: e.recordType,
      accessorName: e.byPatient ? 'You' : e.accessorName,
      accessorRole: e.byPatient ? 'PATIENT' : 'STAFF',
      action: 'VIEW',
      timestamp: e.accessedAt,
    }) as unknown as HealthAuditEntry);
  },

  async getLabPackages(): Promise<LabPackageDto[]> {
    const res = await api.get<LabPackageDto[]>("/health/labs/packages");
    return Array.isArray(res.data) ? res.data : [];
  },

  async bookLabHomeCollection(request: {
    packageId: string;
    patientId: string;
    collectionDate: string;
    collectionSlot: string;
    address: string;
    specialInstructions?: string;
  }): Promise<LabHomeCollectionDto> {
    const res = await withServerMessage(
      api.post<LabHomeCollectionDto>("/health/labs/home-collection/book", request),
    );
    return res.data;
  },

  async getMyLabCollections(): Promise<LabHomeCollectionDto[]> {
    const res = await api.get<LabHomeCollectionDto[]>("/health/labs/home-collection/my");
    return Array.isArray(res.data) ? res.data : [];
  },

  async getProviders(category: ProviderCategory): Promise<HealthProviderDto[]> {
    const res = await api.get<HealthProviderDto[]>("/health/providers", { params: { category } });
    return Array.isArray(res.data) ? res.data : [];
  },

  /** Asks the society's admins for medicines. The server refuses it when there is nobody to tell. */
  async requestMedicines(request: {
    items: { medicineName: string; quantity: number }[];
    deliverySlot: string;
    deliveryAddress: string;
  }): Promise<MedicineOrderDto> {
    return (await withServerMessage(api.post<MedicineOrderDto>("/health/pharmacy/orders", request))).data;
  },

  async getMyMedicineOrders(): Promise<MedicineOrderDto[]> {
    const res = await api.get<MedicineOrderDto[]>("/health/pharmacy/orders/my");
    return Array.isArray(res.data) ? res.data : [];
  },

  /** Asks the society's admins for help with a hospital admission. It does not reserve a bed. */
  async requestAdmission(request: {
    patientName: string;
    hospitalName: string;
    department: string;
    admissionReason?: string;
    wardPreference: WardType;
    expectedAdmissionDate?: string;
    attendingDoctorName?: string;
    contactPhone: string;
  }): Promise<IpdAdmissionDto> {
    return (await withServerMessage(api.post<IpdAdmissionDto>("/health/ipd/book", request))).data;
  },

  async getMyAdmissions(): Promise<IpdAdmissionDto[]> {
    const res = await api.get<IpdAdmissionDto[]>("/health/ipd/my");
    return Array.isArray(res.data) ? res.data : [];
  },

  async getHomecareProviders(): Promise<HomecareProviderDto[]> {
    const res = await api.get<HomecareProviderDto[]>("/health/homecare/providers");
    return Array.isArray(res.data) ? res.data : [];
  },

  async bookHomecare(request: {
    providerId: string;
    patientName: string;
    serviceType: string;
    shiftType: string;
    serviceDate: string;
    startTime: string;
    address: string;
    notes?: string;
  }): Promise<HomecareBookingDto> {
    const res = await withServerMessage(
      api.post<HomecareBookingDto>("/health/homecare/bookings", request),
    );
    return res.data;
  },

  async getMyHomecareBookings(): Promise<HomecareBookingDto[]> {
    const res = await api.get<HomecareBookingDto[]>("/health/homecare/bookings/my");
    return Array.isArray(res.data) ? res.data : [];
  },

  /** The society's emergency numbers (with national numbers as the fallback). */
  async getEmergencyContacts(): Promise<HealthEmergencyContactDto[]> {
    const contacts = await emergencyService.getContacts();
    return contacts.map(c => ({
      id: c.id,
      name: c.name || c.role,
      type: /ambulance|medical/i.test(c.role) ? "AMBULANCE" : /hospital/i.test(c.role) ? "HOSPITAL" : /clinic/i.test(c.role) ? "COMMUNITY_CLINIC" : /pharm/i.test(c.role) ? "PHARMACY" : "COMMUNITY_CLINIC",
      phone: c.phone,
      distanceKm: 0,
      is24x7: /24/.test(c.available),
      address: "",
    }));
  },

  async requestEmergencyCallback(req: { callerName: string; callerPhone: string; emergencyDescription: string; address: string }): Promise<void> {
    await withServerMessage(api.post("/health/emergency/callback", req));
  },

  async getHealthCamps(): Promise<HealthCampDto[]> {
    const res = await api.get<ServerCamp[]>("/health/camps/upcoming");
    return (Array.isArray(res.data) ? res.data : []).map(toCamp);
  },

  async registerForCamp(campId: string, patientId: string, slotTime: string): Promise<HealthCampRegistrationDto> {
    const res = await withServerMessage(api.post<ServerCampRegistration>(`/health/camps/${encodeURIComponent(campId)}/register`, patientId ? { patientId } : {}));
    const r = res.data;
    return {
      id: String(r.id),
      campId: String(r.campId),
      campTitle: "",
      patientId: r.patientId ?? patientId,
      patientName: "",
      slotTime: r.slotTime ?? slotTime,
      attendanceStatus: "REGISTERED",
      notes: r.tokenNumber ? `Token ${r.tokenNumber}` : undefined,
    };
  },

  async getBenefitWallet(): Promise<HealthBenefitWalletDto> {
    const { data } = await api.get<ServerBenefits>("/health/benefits/summary");
    return {
      communityAllowance: Number(data?.communityAllowance ?? 0),
      usedAllowance: Number(data?.usedAllowance ?? 0),
      remainingAllowance: Number(data?.remainingAllowance ?? 0),
      coveredServices: [],
      reimbursementActive: Boolean(data?.cashlessActive),
      recentClaims: [],
    };
  },

  /** Care journeys, with the doctor and patient taken from the appointment each one follows. */
  async getCareJourneys(): Promise<CareJourneyDto[]> {
    const [journeys, appointments] = await Promise.all([
      api.get<ServerJourney[]>("/health/care-journeys/my").then(r => r.data ?? []),
      this.getAppointments().catch(() => [] as HealthAppointmentDto[]),
    ]);
    return journeys.map((j) => {
      const appt = appointments.find(a => a.id === j.appointmentUuid);
      const done = (stage: CareJourneyStage) => (j.steps ?? []).some(s => s.stage === stage && s.completed);
      return {
        id: j.careJourneyUuid,
        patientId: j.patientId ?? appt?.patientId ?? "",
        patientName: appt?.patientName ?? "",
        patientRelationship: "SELF",
        doctorId: appt?.doctorId ?? "",
        doctorName: appt?.doctorName ?? "",
        doctorSpecialty: appt?.doctorSpecialty ?? "",
        currentStage: j.currentStage,
        appointmentId: j.appointmentUuid ?? "",
        appointmentTime: appt?.slotTime ?? j.startedAt ?? "",
        mode: appt?.mode ?? "IN_PERSON",
        sharedReportIds: [],
        resultsAvailable: done("RESULTS_READY"),
        resultReadyNotificationSent: false,
      } as CareJourneyDto;
    });
  },
};
