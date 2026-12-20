import api from './apiClient';
import type {
  AcademyProgram, AcademyCategory, AcademyInstructor, UserEnrollment, DigitalCertificate,
  ClassAttendee, InstructorEarnings, HostWorkshopRequest, InstructorApplication,
  ProgramApprovalItem, AcademyAdminStats,
} from '@/types/academy';

function unwrapArray<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object' && Array.isArray((data as { content?: unknown[] }).content)) {
    return (data as { content: T[] }).content;
  }
  return [];
}

export const academyService = {
  // ── Catalog & Programs ─────────────────────────────────────────────
  async getCategories(): Promise<AcademyCategory[]> {
    const res = await api.get<AcademyCategory[]>('/academy/categories');
    return unwrapArray<AcademyCategory>(res.data);
  },

  async getPrograms(category?: string, query?: string): Promise<AcademyProgram[]> {
    const res = await api.get<AcademyProgram[]>('/academy/programs', {
      params: { category: category === 'ALL' ? undefined : category, q: query },
    });
    return unwrapArray<AcademyProgram>(res.data);
  },

  async getProgramById(id: string): Promise<AcademyProgram> {
    const res = await api.get<AcademyProgram>(`/academy/programs/${id}`);
    return res.data;
  },

  async getCheckoutOptions(): Promise<{
    primaryGateway: string;
    gatewayOptions: string[];
    manualPaymentEnabled: boolean;
  }> {
    const res = await api.get('/academy/checkout-options');
    return res.data;
  },

  async createProgramPaymentOrder(programId: string, gatewayProvider?: string): Promise<{
    programId: string;
    amount: number;
    provider: string;
    gatewayOrderId: string;
    paymentSessionId?: string | null;
    gatewayKeyId?: string | null;
  }> {
    const res = await api.post(`/academy/programs/${programId}/payment-order`, gatewayProvider ? { gatewayProvider } : {});
    return res.data;
  },

  async enrollProgram(
    programId: string,
    payload: {
      paymentRef?: string;
      gatewayProvider?: string;
      gatewayOrderId?: string;
      gatewayPaymentId?: string;
      gatewaySignature?: string;
    } = {},
  ): Promise<UserEnrollment> {
    const res = await api.post<UserEnrollment>(`/academy/programs/${programId}/enroll`, payload);
    return res.data;
  },

  async cancelEnrollment(programId: string): Promise<void> {
    await api.delete(`/academy/programs/${programId}/enroll`);
  },

  // ── My Learning, Attendance & Certificates ──────────────────────────
  async getMyEnrollments(): Promise<UserEnrollment[]> {
    const res = await api.get<UserEnrollment[]>('/academy/my-enrollments');
    return unwrapArray<UserEnrollment>(res.data);
  },

  async getCertificates(): Promise<DigitalCertificate[]> {
    const res = await api.get<DigitalCertificate[]>('/academy/certificates');
    return unwrapArray<DigitalCertificate>(res.data);
  },

  async getCertificateById(certId: string): Promise<DigitalCertificate> {
    const res = await api.get<DigitalCertificate>(`/academy/certificates/${certId}`);
    return res.data;
  },

  async getEnrollmentQrToken(enrollmentId: string, sessionId?: string): Promise<{ token: string; expiresAt: string; ttlSeconds: number }> {
    const qs = sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : '';
    const res = await api.get<{ token: string; expiresAt: string; ttlSeconds: number }>(`/academy/enrollments/${enrollmentId}/qr-token${qs}`);
    return res.data;
  },

  async checkInStudentSession(enrollmentId: string, token: string): Promise<{ success: boolean; message: string }> {
    const res = await api.post<{ success: boolean; message: string }>('/academy/attendance/check-in', { enrollmentId, token });
    return res.data;
  },

  async submitProgramReview(programId: string, overallRating: number, reviewComment?: string): Promise<unknown> {
    const res = await api.post(`/academy/programs/${programId}/reviews`, { overallRating, reviewComment });
    return res.data;
  },

  // ── Instructors Directory & Profile ────────────────────────────────
  async getInstructors(): Promise<AcademyInstructor[]> {
    const res = await api.get<AcademyInstructor[]>('/academy/instructors');
    return unwrapArray<AcademyInstructor>(res.data);
  },

  // ── Instructor Hub (/academy/teaching) ──────────────────────────────
  async getInstructorHubData(): Promise<{
    stats: InstructorEarnings;
    hostedPrograms: AcademyProgram[];
    attendees: ClassAttendee[];
  }> {
    const res = await api.get('/academy/teaching/dashboard');
    return res.data;
  },

  async getProgramRoster(programId: string, sessionId?: string): Promise<ClassAttendee[]> {
    const qs = sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : '';
    const res = await api.get<ClassAttendee[]>(`/academy/programs/${programId}/roster${qs}`);
    return unwrapArray<ClassAttendee>(res.data);
  },

  async hostWorkshop(req: HostWorkshopRequest): Promise<AcademyProgram> {
    try {
      const res = await api.post<AcademyProgram>('/academy/teaching/workshops', req);
      return res.data;
    } catch (err: any) {
      throw new Error(err?.response?.data?.message || 'Failed to host workshop. Please try again.');
    }
  },

  async toggleAttendeeAttendance(attendeeId: string, sessionId?: string): Promise<ClassAttendee> {
    const res = await api.post<ClassAttendee>(`/academy/teaching/attendees/${attendeeId}/toggle-attendance`, sessionId ? { sessionId } : {});
    return res.data;
  },

  async issueProgramCertificates(programId: string): Promise<DigitalCertificate[]> {
    const res = await api.post<DigitalCertificate[]>(`/academy/programs/${programId}/certificates/issue`);
    return unwrapArray<DigitalCertificate>(res.data);
  },

  async applyAsInstructor(data: Omit<InstructorApplication, 'id' | 'status' | 'appliedDate'>): Promise<InstructorApplication> {
    const res = await api.post<InstructorApplication>('/academy/instructors/apply', data);
    return res.data;
  },

  // ── Academy Admin (/academy/admin) ──────────────────────────────────
  async getAdminStats(): Promise<AcademyAdminStats> {
    const res = await api.get<AcademyAdminStats>('/academy/admin/stats');
    return res.data;
  },

  async getPendingInstructorApplications(): Promise<InstructorApplication[]> {
    const res = await api.get<InstructorApplication[]>('/academy/admin/instructors/pending');
    return unwrapArray<InstructorApplication>(res.data);
  },

  async approveInstructorApplication(id: string, approved: boolean): Promise<void> {
    await api.post(`/academy/admin/instructors/${id}/${approved ? 'approve' : 'reject'}`);
  },

  async getPendingProgramApprovals(): Promise<ProgramApprovalItem[]> {
    const res = await api.get<ProgramApprovalItem[]>('/academy/admin/programs/pending');
    return unwrapArray<ProgramApprovalItem>(res.data);
  },

  async approveProgramSubmission(id: string, approved: boolean): Promise<void> {
    await api.post(`/academy/admin/programs/${id}/${approved ? 'approve' : 'reject'}`);
  },
};
