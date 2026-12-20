import api from "./apiClient";
import {
  DoctorDto,
  DoctorReview,
  FamilyMemberDto,
  HealthAppointmentDto,
  MedicalRecordDto,
  LabPackageDto,
  HomecareProviderDto,
  HealthEmergencyContactDto,
  AiTriageResponse,
  HealthAuditEntry,
  ConsultationMode,
  HealthCampDto,
  HealthCampRegistrationDto,
  HealthBenefitWalletDto,
  CareJourneyDto,
} from "../types/health";

export const healthService = {
  async getDoctors(): Promise<DoctorDto[]> {
    const res = await api.get<DoctorDto[]>("/health/doctors");
    return Array.isArray(res.data) ? res.data : [];
  },

  async getDoctorById(id: string): Promise<DoctorDto | undefined> {
    const docs = await this.getDoctors();
    return docs.find(d => d.id === id);
  },

  async getFamilyMembers(): Promise<FamilyMemberDto[]> {
    const res = await api.get<FamilyMemberDto[]>("/health/family");
    return Array.isArray(res.data) ? res.data : [];
  },

  async addFamilyMember(member: Omit<FamilyMemberDto, "id" | "residentUserId">): Promise<FamilyMemberDto> {
    const res = await api.post<FamilyMemberDto>("/health/family", member);
    return res.data;
  },

  async getAppointments(): Promise<HealthAppointmentDto[]> {
    const res = await api.get<HealthAppointmentDto[]>("/health/appointments");
    return Array.isArray(res.data) ? res.data : [];
  },

  async bookAppointment(data: {
    doctorId: string;
    patientId: string;
    slotTime: string;
    mode: ConsultationMode;
    syncToPersonalFinance?: boolean;
  }): Promise<HealthAppointmentDto> {
    const res = await api.post<HealthAppointmentDto>("/health/appointments", data);
    return res.data;
  },

  async cancelAppointment(apptId: string, reason?: string): Promise<HealthAppointmentDto> {
    const res = await api.post<HealthAppointmentDto>(`/health/appointments/${apptId}/cancel`, { reason });
    return res.data;
  },

  async submitDoctorReview(apptId: string, doctorId: string, review: Omit<DoctorReview, "authorName" | "date">): Promise<void> {
    await api.post(`/health/appointments/${apptId}/review`, { doctorId, ...review });
  },

  async getMedicalRecords(): Promise<MedicalRecordDto[]> {
    const res = await api.get<MedicalRecordDto[]>("/health/records");
    return Array.isArray(res.data) ? res.data : [];
  },

  async auditAccessRecord(recordId: string, action: string, accessorName?: string, accessorRole?: string): Promise<HealthAuditEntry> {
    const res = await api.post<HealthAuditEntry>(`/health/records/${recordId}/audit`, {
      action,
      accessorName,
      accessorRole,
    });
    return res.data;
  },

  async getAuditLogs(): Promise<HealthAuditEntry[]> {
    const res = await api.get<HealthAuditEntry[]>("/health/audit-logs");
    return Array.isArray(res.data) ? res.data : [];
  },

  async getLabPackages(): Promise<LabPackageDto[]> {
    const res = await api.get<LabPackageDto[]>("/health/lab-packages");
    return Array.isArray(res.data) ? res.data : [];
  },

  async getHomecareProviders(): Promise<HomecareProviderDto[]> {
    const res = await api.get<HomecareProviderDto[]>("/health/homecare-providers");
    return Array.isArray(res.data) ? res.data : [];
  },

  async getEmergencyContacts(): Promise<HealthEmergencyContactDto[]> {
    const res = await api.get<HealthEmergencyContactDto[]>("/health/emergency-contacts");
    return Array.isArray(res.data) ? res.data : [];
  },

  async triageSymptom(query: string): Promise<AiTriageResponse> {
    const q = (query || "").toLowerCase();
    if (q.includes("chest pain") || q.includes("heart attack") || q.includes("severe breathless") || q.includes("unconscious")) {
      return {
        isEmergency: true,
        recommendedSpecialty: "Emergency Medicine / Cardiology",
        guidanceText: "WARNING: High-risk symptoms detected. Immediate emergency medical intervention or ambulance dispatch is recommended.",
        redFlags: ["Acute chest pain / pressure", "Severe respiratory distress", "Radiation to left arm or jaw"],
        suggestedQuestions: ["Call ambulance immediately via 🚨 Medical SOS", "Do not drive yourself"],
      };
    }
    if (q.includes("cough") || q.includes("cold") || q.includes("fever") || q.includes("throat")) {
      return {
        isEmergency: false,
        recommendedSpecialty: "General Physician / Pulmonologist",
        guidanceText: "Symptoms suggest an upper respiratory viral illness or acute bronchitis. A consultation with a General Physician is recommended.",
        redFlags: ["High fever > 102°F for > 3 days", "Shortness of breath on walking"],
        suggestedQuestions: ["How many days has the fever persisted?", "Is there sputum or throat irritation?", "Any history of asthma?"],
      };
    }
    if (q.includes("skin") || q.includes("rash") || q.includes("itching") || q.includes("acne")) {
      return {
        isEmergency: false,
        recommendedSpecialty: "Dermatologist",
        guidanceText: "Dermatological rash or allergic skin reaction detected. Schedule a video or clinic visit with a Dermatologist.",
        redFlags: ["Sudden spreading rash accompanied by facial swelling"],
        suggestedQuestions: ["When did the rash appear?", "Any new food, medication or topical product?"],
      };
    }
    if (q.includes("knee") || q.includes("joint") || q.includes("back pain") || q.includes("bone")) {
      return {
        isEmergency: false,
        recommendedSpecialty: "Orthopedic Surgeon / Physiotherapist",
        guidanceText: "Musculoskeletal discomfort reported. Consult an Orthopedic specialist or home physiotherapist.",
        redFlags: ["Inability to bear weight", "Sudden swelling after trauma"],
        suggestedQuestions: ["Is there joint stiffness in the morning?", "Did any specific movement trigger the pain?"],
      };
    }
    return {
      isEmergency: false,
      recommendedSpecialty: "General Physician",
      guidanceText: "Consult a General Physician for primary clinical examination and appropriate diagnostic test prescription.",
      redFlags: ["Unexplained sudden weight loss", "Severe unremitting pain"],
      suggestedQuestions: ["Tell your doctor about your daily symptoms and ongoing medications."],
    };
  },

  async getHealthCamps(): Promise<HealthCampDto[]> {
    const res = await api.get<HealthCampDto[]>("/health/camps");
    return Array.isArray(res.data) ? res.data : [];
  },

  async registerForCamp(campId: string, patientId: string, slotTime: string): Promise<HealthCampRegistrationDto> {
    const res = await api.post<HealthCampRegistrationDto>(`/health/camps/${campId}/register`, {
      patientId,
      slotTime,
    });
    return res.data;
  },

  async getBenefitWallet(): Promise<HealthBenefitWalletDto> {
    const res = await api.get<HealthBenefitWalletDto>("/health/benefit-wallet");
    return res.data;
  },

  async getCareJourneys(): Promise<CareJourneyDto[]> {
    const res = await api.get<CareJourneyDto[]>("/health/care-journeys");
    return Array.isArray(res.data) ? res.data : [];
  },
};
