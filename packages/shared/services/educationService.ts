import api from '@/services/apiClient';

export type EducationRecord = Record<string, any>;

export const educationService = {
  // Institution & Academic Administration
  async institutions(): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>('/education/institutions');
    return Array.isArray(data) ? data : [];
  },
  async institution(id: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${id}`);
    return data;
  },
  async onboard(payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>('/education/institutions', payload);
    return data;
  },
  async list(institutionId: number, resource: string): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/${resource}`);
    return Array.isArray(data) ? data : [];
  },
  async create(institutionId: number, resource: string, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/${resource}`, payload);
    return data;
  },
  async addBranch(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/branches`, payload);
    return data;
  },
  async addMember(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/members`, payload);
    return data;
  },
  async submitVerification(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/verification`, payload);
    return data;
  },
  async reviewVerification(institutionId: number, verificationId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/verification/${verificationId}/review`, payload);
    return data;
  },
  async verificationEvidence(institutionId: number, verificationId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/verification/${verificationId}/evidence`);
    return Array.isArray(data) ? data : [];
  },
  async activateYear(institutionId: number, yearId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/academic-years/${yearId}/activate`, {});
    return data;
  },
  async changeStatus(institutionId: number, resource: string, recordId: number, status: string): Promise<EducationRecord> {
    const { data } = await api.patch<EducationRecord>(`/education/institutions/${institutionId}/${resource}/${recordId}/status`, { status });
    return data;
  },
  async admit(institutionId: number, studentId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/admit`, payload);
    return data;
  },
  async transfer(institutionId: number, studentId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/transfer`, payload);
    return data;
  },
  async addSyllabusUnit(institutionId: number, curriculumId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/curricula/${curriculumId}/syllabus-units`, payload);
    return data;
  },
  async syllabus(institutionId: number, curriculumId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/curricula/${curriculumId}/syllabus-units`);
    return Array.isArray(data) ? data : [];
  },

  // Student, Guardian, ID Cards, Documents, Attendance, History & Parent Messaging
  async studentProfile(institutionId: number, studentId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}`);
    return data;
  },
  async updateStudentProfile(institutionId: number, studentId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.patch<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}`, payload);
    return data;
  },
  async addGuardian(institutionId: number, studentId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/guardians`, payload);
    return data;
  },
  async guardians(institutionId: number, studentId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/students/${studentId}/guardians`);
    return Array.isArray(data) ? data : [];
  },
  async guardianConsent(institutionId: number, studentId: number, guardianId: number, decision: 'ACCEPT' | 'DECLINE' | 'REVOKE'): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/guardians/${guardianId}/consent`, { decision });
    return data;
  },
  async children(): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>('/education/parents/me/children');
    return Array.isArray(data) ? data : [];
  },
  async issueIdCard(institutionId: number, studentId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/id-cards`, payload);
    return data;
  },
  async idCard(institutionId: number, studentId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/id-cards`);
    return data;
  },
  studentIdCardPdfUrl(institutionId: number, studentId: number): string {
    return `${api.defaults.baseURL ?? ''}/education/institutions/${institutionId}/students/${studentId}/id-cards/pdf`;
  },
  async revokeIdCard(institutionId: number, studentId: number): Promise<EducationRecord> {
    const { data } = await api.delete<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/id-cards`);
    return data;
  },
  async verifyIdCard(token: string): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/id-cards/verify/${encodeURIComponent(token)}`);
    return data;
  },
  async attachDocument(institutionId: number, studentId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/documents`, payload);
    return data;
  },
  async documents(institutionId: number, studentId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/students/${studentId}/documents`);
    return Array.isArray(data) ? data : [];
  },
  async reviewDocument(institutionId: number, documentId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/documents/${documentId}/review`, payload);
    return data;
  },
  async markAttendance(
    institutionId: number,
    studentId: number,
    status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED',
    enrollmentId?: number,
    correctionReason?: string,
  ): Promise<EducationRecord> {
    const payload: EducationRecord = {
      attendanceDate: new Date().toISOString().slice(0, 10),
      status,
      source: 'STAFF_APP',
    };
    if (enrollmentId !== undefined) payload.enrollmentId = enrollmentId;
    if (correctionReason?.trim()) payload.correctionReason = correctionReason.trim();
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/attendance`, payload);
    return data;
  },
  async attendance(institutionId: number, studentId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/students/${studentId}/attendance`);
    return Array.isArray(data) ? data : [];
  },
  async attendanceAudit(institutionId: number, studentId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/students/${studentId}/attendance/audit`);
    return Array.isArray(data) ? data : [];
  },
  async addAcademicRecord(institutionId: number, studentId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/academic-records`, payload);
    return data;
  },
  async academicHistory(institutionId: number, studentId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/students/${studentId}/academic-records`);
    return Array.isArray(data) ? data : [];
  },
  async sendParentMessage(institutionId: number, studentId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/parent-messages`, payload);
    return data;
  },
  async parentInbox(): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>('/education/parents/me/inbox');
    return Array.isArray(data) ? data : [];
  },
  async sendParentReply(payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>('/education/parents/me/messages', payload);
    return data;
  },
  async staffInbox(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/parent-messages/inbox`);
    return Array.isArray(data) ? data : [];
  },
  async markMessageRead(messageId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/parent-messages/${messageId}/read`, {});
    return data;
  },
  async transferHistory(institutionId: number, studentId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/students/${studentId}/transfer-history`);
    return Array.isArray(data) ? data : [];
  },

  // Academic Operations & Mana Buddy
  async createTimetable(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/timetable-entries`, payload);
    return data;
  },
  async timetable(institutionId: number, sectionId: number, academicYearId?: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/sections/${sectionId}/timetable`, academicYearId ? { params: { academicYearId } } : undefined);
    return Array.isArray(data) ? data : [];
  },
  async teacherTimetable(institutionId: number, teacherUserId: number, academicYearId?: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/teachers/${teacherUserId}/timetable`, academicYearId ? { params: { academicYearId } } : undefined);
    return data ?? {};
  },
  async deactivateTimetable(institutionId: number, entryId: number): Promise<EducationRecord> {
    const { data } = await api.delete<EducationRecord>(`/education/institutions/${institutionId}/timetable-entries/${entryId}`);
    return data;
  },
  async recordClassAttendance(institutionId: number, entryId: number, payload: EducationRecord): Promise<EducationRecord[]> {
    const { data } = await api.post<EducationRecord[]>(`/education/institutions/${institutionId}/timetable-entries/${entryId}/attendance`, payload);
    return Array.isArray(data) ? data : [];
  },
  async classAttendance(institutionId: number, entryId: number, date: string): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/timetable-entries/${entryId}/attendance`, { params: { date } });
    return Array.isArray(data) ? data : [];
  },
  async createHomework(institutionId: number, sectionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/sections/${sectionId}/homework`, payload);
    return data;
  },
  async homework(institutionId: number, sectionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/sections/${sectionId}/homework`);
    return Array.isArray(data) ? data : [];
  },
  async createAssignment(institutionId: number, sectionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/sections/${sectionId}/assignments`, payload);
    return data;
  },
  async assignments(institutionId: number, sectionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/sections/${sectionId}/assignments`);
    return Array.isArray(data) ? data : [];
  },
  async submitLearningTask(institutionId: number, taskId: number, studentId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/learning-tasks/${taskId}/students/${studentId}/submissions`, payload);
    return data;
  },
  async submissions(institutionId: number, taskId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/learning-tasks/${taskId}/submissions`);
    return Array.isArray(data) ? data : [];
  },
  async gradeSubmission(institutionId: number, submissionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/submissions/${submissionId}/grade`, payload);
    return data;
  },
  async createExamination(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/examinations`, payload);
    return data;
  },
  async examinations(institutionId: number, sectionId: number, academicYearId?: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/sections/${sectionId}/examinations`, academicYearId ? { params: { academicYearId } } : undefined);
    return Array.isArray(data) ? data : [];
  },
  async examinationStatus(institutionId: number, examId: number, status: string): Promise<EducationRecord> {
    const { data } = await api.patch<EducationRecord>(`/education/institutions/${institutionId}/examinations/${examId}/status`, { status });
    return data;
  },
  async recordExamMark(institutionId: number, examId: number, studentId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.put<EducationRecord>(`/education/institutions/${institutionId}/examinations/${examId}/students/${studentId}/marks`, payload);
    return data;
  },
  async examMarks(institutionId: number, examId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/examinations/${examId}/marks`);
    return Array.isArray(data) ? data : [];
  },
  async createGradingScale(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/grading-scales`, payload);
    return data;
  },
  async generateReportCard(institutionId: number, studentId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/report-cards/generate`, payload);
    return data;
  },
  async reportCards(institutionId: number, studentId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/students/${studentId}/report-cards`);
    return Array.isArray(data) ? data : [];
  },
  async publishReportCard(institutionId: number, reportId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/report-cards/${reportId}/publish`, {});
    return data;
  },
  async issueCertificate(institutionId: number, studentId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/certificates`, payload);
    return data;
  },
  async certificates(institutionId: number, studentId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/students/${studentId}/certificates`);
    return Array.isArray(data) ? data : [];
  },
  async revokeCertificate(institutionId: number, certificateId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/certificates/${certificateId}/revoke`, {});
    return data;
  },
  async verifyCertificate(token: string): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/certificates/verify/${encodeURIComponent(token)}`);
    return data;
  },
  async createVirtualClass(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/virtual-classrooms`, payload);
    return data;
  },
  async virtualClasses(institutionId: number, sectionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/sections/${sectionId}/virtual-classrooms`);
    return Array.isArray(data) ? data : [];
  },
  async createQuestion(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/question-bank`, payload);
    return data;
  },
  async questionBank(institutionId: number, courseId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/courses/${courseId}/question-bank`);
    return Array.isArray(data) ? data : [];
  },
  async createLessonPlan(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/lesson-plans`, payload);
    return data;
  },
  async lessonPlans(institutionId: number, sectionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/sections/${sectionId}/lesson-plans`);
    return Array.isArray(data) ? data : [];
  },
  async lessonPlanStatus(institutionId: number, planId: number, status: string): Promise<EducationRecord> {
    const { data } = await api.patch<EducationRecord>(`/education/institutions/${institutionId}/lesson-plans/${planId}/status`, { status });
    return data;
  },
  async askBuddy(institutionId: number, studentId: number, question: string): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/buddy`, { question });
    return data;
  },

  // Finance & Accounting
  async createFeeStructure(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/finance/fee-structures`, payload);
    return data;
  },
  async addFeeLine(institutionId: number, structureId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/finance/fee-structures/${structureId}/lines`, payload);
    return data;
  },
  async setInstallments(institutionId: number, structureId: number, items: EducationRecord[]): Promise<EducationRecord> {
    const { data } = await api.put<EducationRecord>(`/education/institutions/${institutionId}/finance/fee-structures/${structureId}/installments`, items);
    return data;
  },
  async activateFeeStructure(institutionId: number, structureId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/finance/fee-structures/${structureId}/activate`, {});
    return data;
  },
  async requestFeeAward(institutionId: number, studentId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/finance/students/${studentId}/fee-awards`, payload);
    return data;
  },
  async reviewFeeAward(institutionId: number, awardId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/finance/fee-awards/${awardId}/review`, payload);
    return data;
  },
  async issueInvoice(institutionId: number, studentId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/finance/students/${studentId}/invoices`, payload);
    return data;
  },
  async recordFeePayment(institutionId: number, feeInvoiceId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/finance/invoices/${feeInvoiceId}/payments`, payload);
    return data;
  },
  async verifyFeePayment(institutionId: number, paymentId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/finance/payments/${paymentId}/review`, payload);
    return data;
  },
  async requestRefund(institutionId: number, feeInvoiceId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/finance/invoices/${feeInvoiceId}/refunds`, payload);
    return data;
  },
  async reviewRefund(institutionId: number, refundId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/finance/refunds/${refundId}/review`, payload);
    return data;
  },
  async refreshGatewayRefund(institutionId: number, refundId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/finance/refunds/${refundId}/refresh-gateway-status`, {});
    return data;
  },
  async recordExpense(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/finance/expenses`, payload);
    return data;
  },
  async financeSummary(institutionId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/finance/reports/summary`);
    return data;
  },
  async dues(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/finance/dues`);
    return Array.isArray(data) ? data : [];
  },
  async ledgerEntries(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/finance/ledger`);
    return Array.isArray(data) ? data : [];
  },
  async expenses(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/finance/expenses`);
    return Array.isArray(data) ? data : [];
  },

  // Campus Operations
  async addBook(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/campus/library/books`, payload);
    return data;
  },
  async books(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/campus/library/books`);
    return Array.isArray(data) ? data : [];
  },
  async issueBook(institutionId: number, bookId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/campus/library/books/${bookId}/loans`, payload);
    return data;
  },
  async returnBook(institutionId: number, loanId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/campus/library/loans/${loanId}/return`, {});
    return data;
  },
  async createRoom(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/campus/hostel/rooms`, payload);
    return data;
  },
  async allocateBed(institutionId: number, roomId: number, studentId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/campus/hostel/rooms/${roomId}/allocations`, { studentId });
    return data;
  },
  async releaseBed(institutionId: number, allocationId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/campus/hostel/allocations/${allocationId}/release`, {});
    return data;
  },
  async hostelRooms(institutionId: number, branchId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/campus/hostel/branches/${branchId}/rooms`);
    return Array.isArray(data) ? data : [];
  },
  async hostelAllocations(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/campus/hostel/allocations`);
    return Array.isArray(data) ? data : [];
  },
  async createHostelLeave(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/campus/hostel/leaves`, payload);
    return data;
  },
  async hostelLeaves(institutionId: number, params?: { studentId?: number; status?: string }): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/campus/hostel/leaves`, params ? { params } : undefined);
    return Array.isArray(data) ? data : [];
  },
  async hostelLeaveAction(institutionId: number, leaveId: number, action: 'review' | 'checkout' | 'checkin', payload?: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/campus/hostel/leaves/${leaveId}/${action}`, payload ?? {});
    return data;
  },
  async createRoute(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/campus/transport/routes`, payload);
    return data;
  },
  async createVehicle(institutionId: number, routeId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/campus/transport/routes/${routeId}/vehicles`, payload);
    return data;
  },
  async assignTransport(institutionId: number, routeId: number, studentId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/campus/transport/routes/${routeId}/students/${studentId}`, payload);
    return data;
  },
  async routes(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/campus/transport/routes`);
    return Array.isArray(data) ? data : [];
  },
  async studentTransport(institutionId: number, studentId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/campus/students/${studentId}/transport`);
    return Array.isArray(data) ? data : [];
  },
  async updateVehicleLocation(institutionId: number, vehicleId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/campus/transport/vehicles/${vehicleId}/locations`, payload);
    return data;
  },
  async latestVehicleLocation(institutionId: number, vehicleId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/campus/transport/vehicles/${vehicleId}/location`);
    return data;
  },
  async issueVisitor(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/campus/visitors`, payload);
    return data;
  },
  async checkInVisitor(institutionId: number, visitorId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/campus/visitors/${visitorId}/check-in`, {});
    return data;
  },
  async checkOutVisitor(institutionId: number, visitorId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/campus/visitors/${visitorId}/check-out`, {});
    return data;
  },
  async createInventoryItem(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/campus/inventory/items`, payload);
    return data;
  },
  async recordInventoryMovement(institutionId: number, itemId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/campus/inventory/items/${itemId}/movements`, payload);
    return data;
  },
  async inventoryItems(institutionId: number, branchId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/campus/inventory/branches/${branchId}/items`);
    return Array.isArray(data) ? data : [];
  },
  async createCanteenItem(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/campus/canteen/items`, payload);
    return data;
  },
  async canteenItems(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/campus/canteen/items`);
    return Array.isArray(data) ? data : [];
  },
  async placeCanteenOrder(institutionId: number, studentId: number, items: EducationRecord[]): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/campus/students/${studentId}/canteen-orders`, items);
    return data;
  },
  async updateCanteenOrderStatus(institutionId: number, orderId: number, status: string): Promise<EducationRecord> {
    const { data } = await api.patch<EducationRecord>(`/education/institutions/${institutionId}/campus/canteen-orders/${orderId}`, { status });
    return data;
  },
  async canteenOrders(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/campus/canteen-orders`);
    return Array.isArray(data) ? data : [];
  },
  async registerDevice(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/campus/devices`, payload);
    return data;
  },
  async registerDeviceCredential(institutionId: number, studentId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/campus/students/${studentId}/device-credentials`, payload);
    return data;
  },
  async setStaffCompensation(institutionId: number, userId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.put<EducationRecord>(`/education/institutions/${institutionId}/campus/staff/${userId}/compensation`, payload);
    return data;
  },
  async createPayrollRun(institutionId: number, periodMonth: string): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/campus/payroll-runs`, { periodMonth });
    return data;
  },
  async payrollAction(institutionId: number, runId: number, action: 'APPROVE' | 'PAY', payload?: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/campus/payroll-runs/${runId}/${action}`, payload ?? {});
    return data;
  },
  async payrollRuns(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/campus/payroll-runs`);
    return Array.isArray(data) ? data : [];
  },
  async payrollLines(institutionId: number, runId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/campus/payroll-runs/${runId}/lines`);
    return Array.isArray(data) ? data : [];
  },
  payslipPdfUrl(institutionId: number, runId: number, lineId: number): string {
    return `${api.defaults.baseURL ?? ''}/education/institutions/${institutionId}/campus/payroll-runs/${runId}/lines/${lineId}/pdf`;
  },

  // Dashboards, Notifications & Parent Groups
  async dashboard(kind: 'parents' | 'students'): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/${kind}/me/dashboard`);
    return data;
  },
  async notifications(): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>('/education/notifications/me', { params: { limit: 50 } });
    return Array.isArray(data) ? data : [];
  },
  async markNotificationRead(id: number): Promise<void> {
    await api.post(`/education/notifications/${id}/read`);
  },
  async createParentGroup(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/parent-groups`, payload);
    return data;
  },
  async parentGroups(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/parent-groups`);
    return Array.isArray(data) ? data : [];
  },
  async joinParentGroup(groupId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/parent-groups/${groupId}/join`, {});
    return data;
  },
  async postParentGroup(groupId: number, body: string): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/parent-groups/${groupId}/posts`, { body });
    return data;
  },
  async parentGroupPosts(groupId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/parent-groups/${groupId}/posts`);
    return Array.isArray(data) ? data : [];
  },

  // Sports Leagues & Marketplace
  async createSportsLeague(payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>('/education/sports/leagues', payload);
    return data;
  },
  async sportsLeagues(division?: string): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>('/education/sports/leagues', division ? { params: { division } } : undefined);
    return Array.isArray(data) ? data : [];
  },
  async inviteSportsInstitution(leagueId: number, institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/sports/leagues/${leagueId}/institutions/${institutionId}`, payload);
    return data;
  },
  async respondSportsLeague(participantId: number, status: 'ACCEPTED' | 'WITHDRAWN'): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/sports/participants/${participantId}/status`, { status });
    return data;
  },
  async createSportsMatch(leagueId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/sports/leagues/${leagueId}/matches`, payload);
    return data;
  },
  async sportsMatches(leagueId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/sports/leagues/${leagueId}/matches`);
    return Array.isArray(data) ? data : [];
  },
  async scoreSportsMatch(matchId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/sports/matches/${matchId}/score`, payload);
    return data;
  },
  async createMarketplaceListing(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/marketplace/listings`, payload);
    return data;
  },
  async marketplaceListings(category?: string): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>('/education/marketplace/listings', category ? { params: { category } } : undefined);
    return Array.isArray(data) ? data : [];
  },
  async orderMarketplaceListing(listingId: number, quantity = 1): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/marketplace/listings/${listingId}/orders`, { quantity });
    return data;
  },
  async updateMarketplaceOrder(orderId: number, status: string, paymentReference?: string): Promise<EducationRecord> {
    const { data } = await api.patch<EducationRecord>(`/education/marketplace/orders/${orderId}`, { status, ...(paymentReference ? { paymentReference } : {}) });
    return data;
  },

  // Career, Alumni & Institution Reporting
  async linkStudentAccount(institutionId: number, studentId: number, userId: number): Promise<EducationRecord> {
    const { data } = await api.put<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/account`, { userId });
    return data;
  },
  async addAlumnus(institutionId: number, studentId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/alumni`, payload);
    return data;
  },
  async alumni(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/alumni`);
    return Array.isArray(data) ? data : [];
  },
  async updateAlumniProfile(profileId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.patch<EducationRecord>(`/education/alumni/${profileId}`, payload);
    return data;
  },
  async alumniNetwork(): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>('/education/alumni/network');
    return Array.isArray(data) ? data : [];
  },
  async connectAlumni(profileId: number, message?: string): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/alumni/${profileId}/connections`, { message });
    return data;
  },
  async reviewAlumniConnection(connectionId: number, status: 'ACCEPTED' | 'DECLINED'): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/alumni/connections/${connectionId}/review`, { status });
    return data;
  },
  async createEmployer(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/placement/employers`, payload);
    return data;
  },
  async createJob(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/placement/jobs`, payload);
    return data;
  },
  async updateJobStatus(institutionId: number, jobId: number, status: string): Promise<EducationRecord> {
    const { data } = await api.patch<EducationRecord>(`/education/institutions/${institutionId}/placement/jobs/${jobId}/status`, { status });
    return data;
  },
  async jobs(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/placement/jobs`);
    return Array.isArray(data) ? data : [];
  },
  async applyJob(institutionId: number, jobId: number, studentId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/placement/jobs/${jobId}/students/${studentId}/applications`, payload);
    return data;
  },
  async myPlacementApplications(institutionId: number, studentId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/students/${studentId}/placement-applications`);
    return Array.isArray(data) ? data : [];
  },
  async jobApplications(institutionId: number, jobId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/placement/jobs/${jobId}/applications`);
    return Array.isArray(data) ? data : [];
  },
  async updatePlacementApplicationStatus(institutionId: number, applicationId: number, status: string, note?: string): Promise<EducationRecord> {
    const { data } = await api.patch<EducationRecord>(`/education/institutions/${institutionId}/placement/applications/${applicationId}/status`, { status, ...(note ? { note } : {}) });
    return data;
  },
  async reportsOverview(institutionId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/reports/overview`);
    return data;
  },
  async reportsAnalytics(institutionId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/reports/analytics`);
    return data;
  },
  async createLearningMaterial(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/learning-materials`, payload);
    return data;
  },
  async learningMaterials(institutionId: number, sectionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/sections/${sectionId}/learning-materials`);
    return Array.isArray(data) ? data : [];
  },
  async createQuiz(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/quizzes`, payload);
    return data;
  },
  async quizzes(institutionId: number, sectionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/sections/${sectionId}/quizzes`);
    return Array.isArray(data) ? data : [];
  },
  async addQuizQuestion(institutionId: number, quizId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/quizzes/${quizId}/questions`, payload);
    return data;
  },
  async quizQuestions(institutionId: number, quizId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/quizzes/${quizId}/questions`);
    return Array.isArray(data) ? data : [];
  },
  async submitQuizAttempt(institutionId: number, quizId: number, studentId: number, answers: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/quizzes/${quizId}/students/${studentId}/attempts`, { answers });
    return data;
  },
  async quizAttempts(institutionId: number, quizId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/quizzes/${quizId}/attempts`);
    return Array.isArray(data) ? data : [];
  },
  async feeStructures(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/finance/fee-structures`);
    return Array.isArray(data) ? data : [];
  },
  async feeLines(institutionId: number, structureId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/finance/fee-structures/${structureId}/lines`);
    return Array.isArray(data) ? data : [];
  },
  async feeInstallments(institutionId: number, structureId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/finance/fee-structures/${structureId}/installments`);
    return Array.isArray(data) ? data : [];
  },
  async feeAwards(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/finance/fee-awards`);
    return Array.isArray(data) ? data : [];
  },
  async invoicePayments(institutionId: number, feeInvoiceId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/finance/invoices/${feeInvoiceId}/payments`);
    return Array.isArray(data) ? data : [];
  },
  async createScholarshipProgram(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/finance/scholarships/programs`, payload);
    return data;
  },
  async institutionScholarshipPrograms(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/finance/scholarships/programs`);
    return Array.isArray(data) ? data : [];
  },
  async scholarshipApplications(institutionId: number, programId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/finance/scholarships/programs/${programId}/applications`);
    return Array.isArray(data) ? data : [];
  },
  async reviewScholarshipApplication(institutionId: number, applicationId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/finance/scholarships/applications/${applicationId}/review`, payload);
    return data;
  },
  async studentScholarshipApplications(institutionId: number, studentId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/finance/students/${studentId}/scholarship-applications`);
    return Array.isArray(data) ? data : [];
  },
  async networkScholarshipPrograms(): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>('/education/scholarships/programs');
    return Array.isArray(data) ? data : [];
  },
  async applyScholarship(programId: number, studentId: number, statement?: string): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/scholarships/programs/${programId}/students/${studentId}/apply`, { statement });
    return data;
  },
  async sportsParticipants(leagueId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/sports/leagues/${leagueId}/participants`);
    return Array.isArray(data) ? data : [];
  },
  async sportsStandings(leagueId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/sports/leagues/${leagueId}/standings`);
    return Array.isArray(data) ? data : [];
  },
  async createNetworkPost(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/network/posts`, payload);
    return data;
  },
  async networkPosts(postType?: string): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>('/education/network/posts', postType ? { params: { postType } } : undefined);
    return Array.isArray(data) ? data : [];
  },
  async addNetworkComment(postId: number, body: string): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/network/posts/${postId}/comments`, { body });
    return data;
  },
  async networkComments(postId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/network/posts/${postId}/comments`);
    return Array.isArray(data) ? data : [];
  },
  async subscriptionPlans(): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>('/education/subscription-plans');
    return Array.isArray(data) ? data : [];
  },
  async subscription(institutionId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/subscription`);
    return data;
  },
  async updateSubscription(institutionId: number, planCode: string, billingCycle: 'MONTHLY' | 'ANNUAL' = 'MONTHLY'): Promise<EducationRecord> {
    const { data } = await api.put<EducationRecord>(`/education/institutions/${institutionId}/subscription`, { planCode, billingCycle });
    return data;
  },
  async subscriptionInvoices(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/subscription/invoices`);
    return Array.isArray(data) ? data : [];
  },
  async checkSubscriptionRenewals(institutionId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/subscription/check-renewals`, {});
    return data;
  },
  async createEnquiry(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/enquiries`, payload);
    return data;
  },
  async enquiries(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/enquiries`);
    return Array.isArray(data) ? data : [];
  },
  async updateEnquiryStatus(institutionId: number, enquiryId: number, status: string): Promise<EducationRecord> {
    const { data } = await api.patch<EducationRecord>(`/education/institutions/${institutionId}/enquiries/${enquiryId}/status`, { status });
    return data;
  },
  async createMeritList(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/merit-lists`, payload);
    return data;
  },
  async meritLists(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/merit-lists`);
    return Array.isArray(data) ? data : [];
  },
  async addMeritEntry(institutionId: number, listId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/merit-lists/${listId}/entries`, payload);
    return data;
  },
  async meritEntries(institutionId: number, listId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/merit-lists/${listId}/entries`);
    return Array.isArray(data) ? data : [];
  },
  async createLeave(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/leaves`, payload);
    return data;
  },
  async leaves(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/leaves`);
    return Array.isArray(data) ? data : [];
  },
  async reviewLeave(institutionId: number, leaveId: number, status: 'APPROVED' | 'REJECTED'): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/leaves/${leaveId}/review`, { status });
    return data;
  },
  async recordStaffAttendance(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/staff-attendance`, payload);
    return data;
  },
  async staffAttendance(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/staff-attendance`);
    return Array.isArray(data) ? data : [];
  },
  async createTicket(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/tickets`, payload);
    return data;
  },
  async tickets(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/tickets`);
    return Array.isArray(data) ? data : [];
  },
  async updateTicketStatus(institutionId: number, ticketId: number, status: string, resolutionNote?: string): Promise<EducationRecord> {
    const { data } = await api.patch<EducationRecord>(`/education/institutions/${institutionId}/tickets/${ticketId}/status`, { status, ...(resolutionNote ? { resolutionNote } : {}) });
    return data;
  },
  async bulkImportStudents(institutionId: number, rows: EducationRecord[]): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/students/bulk-import`, rows);
    return data;
  },
  async upsertMedical(institutionId: number, studentId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.put<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/medical`, payload);
    return data;
  },
  async medical(institutionId: number, studentId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/medical`);
    return data;
  },
  async logPreschool(institutionId: number, studentId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/preschool-logs`, payload);
    return data;
  },
  async preschoolLogs(institutionId: number, studentId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/students/${studentId}/preschool-logs`);
    return Array.isArray(data) ? data : [];
  },
  async issuePickupOtp(institutionId: number, studentId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/pickup-otp`, {});
    return data;
  },
  async verifyPickupOtp(institutionId: number, studentId: number, otp: string): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/pickup-otp/verify`, { otp });
    return data;
  },
  async createCourseOutcome(institutionId: number, courseId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/courses/${courseId}/outcomes`, payload);
    return data;
  },
  async courseOutcomes(institutionId: number, courseId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/courses/${courseId}/outcomes`);
    return Array.isArray(data) ? data : [];
  },
  async createProgramOutcome(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/program-outcomes`, payload);
    return data;
  },
  async programOutcomes(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/program-outcomes`);
    return Array.isArray(data) ? data : [];
  },
  async mapCoPo(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/co-po-mappings`, payload);
    return data;
  },
  async coPoMappings(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/co-po-mappings`);
    return Array.isArray(data) ? data : [];
  },
  async issueHallTicket(institutionId: number, examId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/examinations/${examId}/hall-tickets`, payload);
    return data;
  },
  async hallTickets(institutionId: number, examId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/examinations/${examId}/hall-tickets`);
    return Array.isArray(data) ? data : [];
  },
  async requestReevaluation(institutionId: number, examId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/examinations/${examId}/reevaluations`, payload);
    return data;
  },
  async reevaluations(institutionId: number, examId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/examinations/${examId}/reevaluations`);
    return Array.isArray(data) ? data : [];
  },
  async reviewReevaluation(institutionId: number, revId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/reevaluations/${revId}/review`, payload);
    return data;
  },
  async exportReportCard(institutionId: number, studentId: number, reportId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/report-cards/${reportId}/export`);
    return data;
  },
  async exportCertificate(institutionId: number, certificateId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/certificates/${certificateId}/export`);
    return data;
  },
  async generateCampusDues(institutionId: number, dailyFine = 10): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/finance/generate-campus-dues`, { dailyFine });
    return data;
  },
  async invoiceReceipt(institutionId: number, feeInvoiceId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/finance/invoices/${feeInvoiceId}/receipt`);
    return data;
  },
  async addTransportStop(institutionId: number, routeId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/campus/transport/routes/${routeId}/stops`, payload);
    return data;
  },
  async transportStops(institutionId: number, routeId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/campus/transport/routes/${routeId}/stops`);
    return Array.isArray(data) ? data : [];
  },
  async createTutor(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/tutors`, payload);
    return data;
  },
  async tutors(subject?: string): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>('/education/tutors', subject ? { params: { subject } } : undefined);
    return Array.isArray(data) ? data : [];
  },
  async reviewMarketplaceListing(listingId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/marketplace/listings/${listingId}/reviews`, payload);
    return data;
  },
  async marketplaceListingReviews(listingId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/marketplace/listings/${listingId}/reviews`);
    return Array.isArray(data) ? data : [];
  },

  // V626 Future Enhancements
  async reportCardPdf(institutionId: number, studentId: number, reportId: number): Promise<ArrayBuffer> {
    const { data } = await api.get<ArrayBuffer>(`/education/institutions/${institutionId}/students/${studentId}/report-cards/${reportId}/pdf`, { responseType: 'arraybuffer' });
    return data;
  },
  async certificatePdf(institutionId: number, studentId: number, certificateId: number): Promise<ArrayBuffer> {
    const { data } = await api.get<ArrayBuffer>(`/education/institutions/${institutionId}/students/${studentId}/certificates/${certificateId}/pdf`, { responseType: 'arraybuffer' });
    return data;
  },
  async hallTicketPdf(institutionId: number, hallTicketId: number): Promise<ArrayBuffer> {
    const { data } = await api.get<ArrayBuffer>(`/education/institutions/${institutionId}/hall-tickets/${hallTicketId}/pdf`, { responseType: 'arraybuffer' });
    return data;
  },
  async invoiceReceiptPdf(institutionId: number, feeInvoiceId: number): Promise<ArrayBuffer> {
    const { data } = await api.get<ArrayBuffer>(`/education/institutions/${institutionId}/finance/invoices/${feeInvoiceId}/pdf`, { responseType: 'arraybuffer' });
    return data;
  },
  async syncAttendanceBatch(institutionId: number, records: EducationRecord[]): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/attendance/sync-batch`, { records });
    return data;
  },
  async upsertSafetyControls(institutionId: number, studentId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.put<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/safety-controls`, payload);
    return data;
  },
  async safetyControls(institutionId: number, studentId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/safety-controls`);
    return data;
  },
  async addPickupDelegate(institutionId: number, studentId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/pickup-delegates`, payload);
    return data;
  },
  async pickupDelegates(institutionId: number, studentId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/students/${studentId}/pickup-delegates`);
    return Array.isArray(data) ? data : [];
  },
  async revokePickupDelegate(institutionId: number, studentId: number, delegateId: number): Promise<EducationRecord> {
    const { data } = await api.delete<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/pickup-delegates/${delegateId}`);
    return data;
  },
  async substitutionCandidates(institutionId: number, params: { dayOfWeek: number; startsAt: string; endsAt: string; substitutionDate: string; excludeTeacherUserId?: number }): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/substitutions/candidates`, { params });
    return Array.isArray(data) ? data : [];
  },
  async assignSubstitution(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/substitutions`, payload);
    return data;
  },
  async substitutions(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/substitutions`);
    return Array.isArray(data) ? data : [];
  },
  async draftMcqs(institutionId: number, courseId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/courses/${courseId}/draft-mcqs`, payload);
    return data;
  },
  async draftLessonPlan(institutionId: number, courseId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/courses/${courseId}/draft-lesson-plan`, payload);
    return data;
  },
  async createRecurringPlan(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/finance/recurring-plans`, payload);
    return data;
  },
  async recurringPlans(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/finance/recurring-plans`);
    return Array.isArray(data) ? data : [];
  },
  async generateRecurringBilling(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/finance/recurring-billing/generate`, payload);
    return data;
  },
  async createDunningRule(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/finance/dunning-rules`, payload);
    return data;
  },
  async dunningRules(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/finance/dunning-rules`);
    return Array.isArray(data) ? data : [];
  },
  async runDunning(institutionId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/finance/dunning/run`, {});
    return data;
  },
  async requestMentorship(institutionId: number, alumniProfileId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/alumni/${alumniProfileId}/mentorships`, payload);
    return data;
  },
  async mentorships(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/mentorships`);
    return Array.isArray(data) ? data : [];
  },
  async updateMentorshipStatus(institutionId: number, mentorshipId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.patch<EducationRecord>(`/education/institutions/${institutionId}/mentorships/${mentorshipId}/status`, payload);
    return data;
  },
  async createEndowment(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/endowments`, payload);
    return data;
  },
  async endowments(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/endowments`);
    return Array.isArray(data) ? data : [];
  },
  async publicEndowments(): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>('/education/endowments');
    return Array.isArray(data) ? data : [];
  },
  async pledgeEndowment(campaignId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/endowments/${campaignId}/pledge`, payload);
    return data;
  },
  async endowmentPledges(institutionId: number, campaignId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/endowments/${campaignId}/pledges`);
    return Array.isArray(data) ? data : [];
  },

  // V628 Bridge to existing Mana Sports & Mana Events platforms
  async linkOrCreateSportsTournament(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/sports/tournaments`, payload);
    return data;
  },
  async bridgedSportsTournaments(institutionId: number, division?: string): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/sports/tournaments`, division ? { params: { division } } : undefined);
    return Array.isArray(data) ? data : [];
  },
  async unlinkSportsTournament(institutionId: number, linkId: number): Promise<EducationRecord> {
    const { data } = await api.delete<EducationRecord>(`/education/institutions/${institutionId}/sports/tournaments/${linkId}`);
    return data;
  },
  async linkOrCreateCommunityEvent(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/events`, payload);
    return data;
  },
  async bridgedCommunityEvents(institutionId: number, category?: string): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/events`, category ? { params: { category } } : undefined);
    return Array.isArray(data) ? data : [];
  },
  async unlinkCommunityEvent(institutionId: number, linkId: number): Promise<EducationRecord> {
    const { data } = await api.delete<EducationRecord>(`/education/institutions/${institutionId}/events/${linkId}`);
    return data;
  },

  // V630 P1 High-Value EduSys Parity
  async promoteStudents(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/promotions`, payload);
    return data;
  },
  async promotions(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/promotions`);
    return Array.isArray(data) ? data : [];
  },
  async bulkImportStudentsFile(institutionId: number, branchId: number, file: { uri: string; name: string; type: string }): Promise<EducationRecord> {
    const form = new FormData();
    form.append('file', { uri: file.uri, name: file.name, type: file.type } as any);
    const { data } = await api.post<EducationRecord>(
      `/education/institutions/${institutionId}/students/bulk-import-file?branchId=${branchId}`,
      form,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    return data;
  },
  async convertEnquiryToStudent(institutionId: number, enquiryId: number, payload?: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/enquiries/${enquiryId}/convert`, payload ?? {});
    return data;
  },
  async publicInstitution(code: string): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/public/institutions/${encodeURIComponent(code)}`);
    return data;
  },
  async submitPublicEnquiry(code: string, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/public/institutions/${encodeURIComponent(code)}/enquiries`, payload);
    return data;
  },
  async studentTransportQr(institutionId: number, studentId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/campus/students/${studentId}/transport-qr`);
    return data;
  },
  async recordBoardingEvent(institutionId: number, vehicleId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/campus/transport/vehicles/${vehicleId}/boarding`, payload);
    return data;
  },
  async boardingLogs(institutionId: number, params?: { vehicleId?: number; studentId?: number }): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/campus/transport/boarding-logs`, params ? { params } : undefined);
    return Array.isArray(data) ? data : [];
  },
  async courseObeAttainment(institutionId: number, courseId: number, params?: { academicYearId?: number; targetPercent?: number }): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/courses/${courseId}/obe-attainment`, params ? { params } : undefined);
    return data;
  },
  async assignInvigilator(institutionId: number, examId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/examinations/${examId}/invigilators`, payload);
    return data;
  },
  async invigilators(institutionId: number, examId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/examinations/${examId}/invigilators`);
    return Array.isArray(data) ? data : [];
  },
  async removeInvigilator(institutionId: number, examId: number, invigilatorId: number): Promise<EducationRecord> {
    const { data } = await api.delete<EducationRecord>(`/education/institutions/${institutionId}/examinations/${examId}/invigilators/${invigilatorId}`);
    return data;
  },
  questionPaperPdfUrl(institutionId: number, examId: number): string {
    return `${api.defaults.baseURL ?? ''}/education/institutions/${institutionId}/examinations/${examId}/question-paper/pdf`;
  },
  consolidatedMarksPdfUrl(institutionId: number, sectionId: number, academicYearId?: number): string {
    return `${api.defaults.baseURL ?? ''}/education/institutions/${institutionId}/sections/${sectionId}/consolidated-marks/pdf${academicYearId ? `?academicYearId=${academicYearId}` : ''}`;
  },
  async checkoutOptions(institutionId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/finance/checkout-options`);
    return data;
  },

  // V631 P2 Ecosystem Consolidation: Public Microsite, SaaS Module Gating, Digital Diary, Horizontal Ticketing & Gallery
  async publicInstitutionMicrosite(code: string): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/public/institutions/${encodeURIComponent(code)}/microsite`);
    return data;
  },
  async institutionModules(institutionId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/modules`);
    return data;
  },
  async updateModuleOverrides(institutionId: number, overrides: Record<string, boolean>): Promise<EducationRecord> {
    const { data } = await api.put<EducationRecord>(`/education/institutions/${institutionId}/modules/overrides`, { overrides });
    return data;
  },
  async createDiaryEntry(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/diary`, payload);
    return data;
  },
  async diaryEntries(institutionId: number, params?: { sectionId?: number; studentId?: number }): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/diary`, params ? { params } : undefined);
    return Array.isArray(data) ? data : [];
  },
  async acknowledgeDiaryEntry(institutionId: number, entryId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/diary/${entryId}/acknowledge`, payload);
    return data;
  },
  async addEventTicketCategory(institutionId: number, eventId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/events/${eventId}/ticket-categories`, payload);
    return data;
  },
  async eventTicketCategories(institutionId: number, eventId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/events/${eventId}/ticket-categories`);
    return Array.isArray(data) ? data : [];
  },
  async addEventGalleryItem(institutionId: number, eventId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/events/${eventId}/gallery`, payload);
    return data;
  },
  async eventGallery(institutionId: number, eventId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/events/${eventId}/gallery`);
    return Array.isArray(data) ? data : [];
  },

  // V632 Post-P2 Enhancements
  async autoAssignSeating(institutionId: number, examId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/examinations/${examId}/seating/auto-assign`, payload);
    return data;
  },
  async seatingAllocations(institutionId: number, examId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/examinations/${examId}/seating`);
    return Array.isArray(data) ? data : [];
  },
  seatingChartPdfUrl(institutionId: number, examId: number): string {
    return `${api.defaults.baseURL ?? ''}/education/institutions/${institutionId}/examinations/${examId}/seating/pdf`;
  },
  async evaluateOmrBatch(institutionId: number, examId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/examinations/${examId}/omr-evaluate`, payload);
    return data;
  },
  async explainReportCard(institutionId: number, studentId: number, reportId: number, payload?: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/report-cards/${reportId}/explain`, payload ?? {});
    return data;
  },
  async reportsTrends(institutionId: number, days = 30): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/reports/trends`, { params: { days } });
    return data;
  },
  async linkTransportToSchoolBus(institutionId: number, routeId: number, schoolbusRouteId: number): Promise<EducationRecord> {
    const { data } = await api.patch<EducationRecord>(`/education/institutions/${institutionId}/campus/transport/routes/${routeId}/schoolbus-link`, { schoolbusRouteId });
    return data;
  },
  async exportInstitutionBundle(institutionId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/export-bundle`);
    return data;
  },
  async linkListingToCommerce(institutionId: number, listingId: number, commerceProductId: number): Promise<EducationRecord> {
    const { data } = await api.patch<EducationRecord>(`/education/institutions/${institutionId}/marketplace/listings/${listingId}/commerce-link`, { commerceProductId });
    return data;
  },
  async createModerationReport(payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>('/education/moderation/reports', payload);
    return data;
  },
  async moderationReports(institutionId: number, status?: string): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/moderation/reports`, status ? { params: { status } } : undefined);
    return Array.isArray(data) ? data : [];
  },
  async reviewModerationReport(institutionId: number, reportId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/moderation/reports/${reportId}/review`, payload);
    return data;
  },

  // V636 EDU-015: External EduSys Integration Proof of Concept
  async edusysConnector(institutionId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/edusys/connector`);
    return data;
  },
  async saveEdusysConnector(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.put<EducationRecord>(`/education/institutions/${institutionId}/edusys/connector`, payload);
    return data;
  },
  async testEdusysConnection(institutionId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/edusys/test-connection`, {});
    return data;
  },
  async runEdusysSync(institutionId: number, payload?: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/edusys/sync`, payload ?? {});
    return data;
  },
  async edusysSyncRuns(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/edusys/runs`);
    return Array.isArray(data) ? data : [];
  },
  async edusysDeadLetters(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/edusys/dead-letters`);
    return Array.isArray(data) ? data : [];
  },
  async resolveEdusysDeadLetter(institutionId: number, deadLetterId: number, payload?: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/edusys/dead-letters/${deadLetterId}/resolve`, payload ?? {});
    return data;
  },
  async retryEdusysSyncRun(institutionId: number, runId: number, payload?: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/edusys/runs/${runId}/retry`, payload ?? {});
    return data;
  },
  async pauseEdusysConnector(institutionId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/edusys/pause`, {});
    return data;
  },
  async resumeEdusysConnector(institutionId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/edusys/resume`, {});
    return data;
  },
  async documentVersions(institutionId: number, studentId: number, documentId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/students/${studentId}/documents/${documentId}/versions`);
    return Array.isArray(data) ? data : [];
  },
  async documentAudit(institutionId: number, studentId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/students/${studentId}/documents/audit`);
    return Array.isArray(data) ? data : [];
  },
  async recordDocumentDownload(institutionId: number, documentId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/documents/${documentId}/download`, {});
    return data;
  },
  async studentLifecycle(institutionId: number, studentId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/lifecycle`);
    return data;
  },
  async simulateEdusysWebhook(institutionId: number, payload?: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/edusys/webhooks/simulate`, payload ?? {});
    return data;
  },
  edusysWebhookEndpoint(institutionId: number): string {
    return `${api.defaults.baseURL ?? ''}/education/edusys/webhooks/${institutionId}`;
  },

  // V777 Enterprise ERP extensions: White-label branding, Surveys, Holistic Progress, Recovery & CCTV
  async getBranding(institutionId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/branding`);
    return data ?? {};
  },
  async saveBranding(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.put<EducationRecord>(`/education/institutions/${institutionId}/branding`, payload);
    return data;
  },
  async listSurveys(institutionId: number, audience?: string): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/surveys`, { params: audience ? { audience } : undefined });
    return Array.isArray(data) ? data : [];
  },
  async createSurvey(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/surveys`, payload);
    return data;
  },
  async submitSurveyResponse(institutionId: number, surveyId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/surveys/${surveyId}/responses`, payload);
    return data;
  },
  async listHolisticRubrics(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/holistic/rubrics`);
    return Array.isArray(data) ? data : [];
  },
  async createHolisticRubric(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/holistic/rubrics`, payload);
    return data;
  },
  async listStudentHolisticAssessments(institutionId: number, studentId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/students/${studentId}/holistic-assessments`);
    return Array.isArray(data) ? data : [];
  },
  async recordHolisticAssessment(institutionId: number, studentId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/holistic-assessments`, payload);
    return data;
  },
  async listRecoveryBin(institutionId: number, status = 'ARCHIVED'): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/recovery-bin`, { params: { status } });
    return Array.isArray(data) ? data : [];
  },
  async restoreRecoveryItem(institutionId: number, itemId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/recovery-bin/${itemId}/restore`, {});
    return data;
  },
  async listCctvLinks(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/campus/cctv-links`);
    return Array.isArray(data) ? data : [];
  },
  async createCctvLink(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/campus/cctv-links`, payload);
    return data;
  },

  // Ported from mana-community-mobile (864b2f6): P0-P3 education backend endpoints
  async myAccess(institutionId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/access/me`);
    return data;
  },
  async documentTemplates(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/documents/templates`);
    return Array.isArray(data) ? data : [];
  },
  async saveDocumentTemplate(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.put<EducationRecord>(`/education/institutions/${institutionId}/documents/templates`, payload);
    return data;
  },

  // P0 gaps: discipline & behaviour register
  async disciplineIncidents(institutionId: number, filters: { studentId?: number; status?: string; severity?: string } = {}): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/discipline/incidents`, { params: filters });
    return Array.isArray(data) ? data : [];
  },
  async createDisciplineIncident(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/discipline/incidents`, payload);
    return data;
  },
  async updateDisciplineIncident(institutionId: number, incidentId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.patch<EducationRecord>(`/education/institutions/${institutionId}/discipline/incidents/${incidentId}`, payload);
    return data;
  },
  async disciplineFollowups(institutionId: number, incidentId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/discipline/incidents/${incidentId}/followups`);
    return Array.isArray(data) ? data : [];
  },
  async addDisciplineFollowup(institutionId: number, incidentId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/discipline/incidents/${incidentId}/followups`, payload);
    return data;
  },
  async completeDisciplineFollowup(institutionId: number, followupId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/discipline/followups/${followupId}/complete`, {});
    return data;
  },
  async disciplineSummary(institutionId: number, studentId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/students/${studentId}/discipline/summary`);
    return data;
  },

  // P0 gaps: parent-teacher meetings
  async ptmSlots(institutionId: number, filters: { from?: string; teacherUserId?: number } = {}): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/ptm/slots`, { params: filters });
    return Array.isArray(data) ? data : [];
  },
  async createPtmSlots(institutionId: number, payload: EducationRecord): Promise<EducationRecord[]> {
    const { data } = await api.post<EducationRecord[]>(`/education/institutions/${institutionId}/ptm/slots`, payload);
    return Array.isArray(data) ? data : [];
  },
  async cancelPtmSlot(institutionId: number, slotId: number): Promise<EducationRecord> {
    const { data } = await api.delete<EducationRecord>(`/education/institutions/${institutionId}/ptm/slots/${slotId}`);
    return data;
  },
  async bookPtmSlot(institutionId: number, slotId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/ptm/slots/${slotId}/book`, payload);
    return data;
  },
  async ptmBookings(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/ptm/bookings`);
    return Array.isArray(data) ? data : [];
  },
  async cancelPtmBooking(institutionId: number, bookingId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/ptm/bookings/${bookingId}/cancel`, {});
    return data;
  },
  async completePtmBooking(institutionId: number, bookingId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/ptm/bookings/${bookingId}/complete`, payload);
    return data;
  },

  // P0 gaps: complaint workflow
  async complaints(institutionId: number, filters: { status?: string; mine?: boolean } = {}): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/complaints`, { params: filters });
    return Array.isArray(data) ? data : [];
  },
  async createComplaint(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/complaints`, payload);
    return data;
  },
  async assignComplaint(institutionId: number, ticketId: number, assigneeUserId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/complaints/${ticketId}/assign`, { assigneeUserId });
    return data;
  },
  async complaintComments(institutionId: number, ticketId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/complaints/${ticketId}/comments`);
    return Array.isArray(data) ? data : [];
  },
  async addComplaintComment(institutionId: number, ticketId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/complaints/${ticketId}/comments`, payload);
    return data;
  },

  // P0 gaps: report centre
  async reportCatalog(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/report-center/catalog`);
    return Array.isArray(data) ? data : [];
  },
  async reportPreview(institutionId: number, code: string, filters: Record<string, string> = {}): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/report-center/${code}`, { params: filters });
    return data;
  },
  reportExportUrl(institutionId: number, code: string, format: 'xlsx' | 'pdf' = 'pdf'): string {
    return `${api.defaults.baseURL ?? ''}/education/institutions/${institutionId}/report-center/${code}/export?format=${format}`;
  },

  // P0 gaps: attendance correction approvals
  async requestAttendanceCorrection(institutionId: number, entryId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/timetable-entries/${entryId}/attendance-corrections`, payload);
    return data;
  },
  async attendanceCorrections(institutionId: number, status?: string): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/attendance-corrections`, { params: { status } });
    return Array.isArray(data) ? data : [];
  },
  async decideAttendanceCorrection(institutionId: number, requestId: number, decision: 'APPROVED' | 'REJECTED', note?: string): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/attendance-corrections/${requestId}/decision`, { decision, ...(note ? { note } : {}) });
    return data;
  },
  async cancelAttendanceCorrection(institutionId: number, requestId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/attendance-corrections/${requestId}/cancel`, {});
    return data;
  },

  // P1 gaps: library reservations and fines
  async librarySettings(institutionId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/library/settings`);
    return data;
  },
  async updateLibrarySettings(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.put<EducationRecord>(`/education/institutions/${institutionId}/library/settings`, payload);
    return data;
  },
  async reserveBook(institutionId: number, bookId: number, studentId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/library/books/${bookId}/reservations`, { studentId });
    return data;
  },
  async libraryReservations(institutionId: number, filters: { studentId?: number; status?: string } = {}): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/library/reservations`, { params: filters });
    return Array.isArray(data) ? data : [];
  },
  async cancelReservation(institutionId: number, reservationId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/library/reservations/${reservationId}/cancel`, {});
    return data;
  },
  async libraryFines(institutionId: number, filters: { studentId?: number; status?: string } = {}): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/library/fines`, { params: filters });
    return Array.isArray(data) ? data : [];
  },
  async settleLibraryFine(institutionId: number, fineId: number, status: 'PAID' | 'WAIVED', note?: string): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/library/fines/${fineId}/settle`, { status, ...(note ? { note } : {}) });
    return data;
  },
  async libraryOverdue(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/library/overdue`);
    return Array.isArray(data) ? data : [];
  },

  // P1 gaps: hostel roll call and mess menu
  async rollCallSheet(institutionId: number, date: string, session: string): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/hostel/roll-call`, { params: { date, session } });
    return Array.isArray(data) ? data : [];
  },
  async markRollCall(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/hostel/roll-call`, payload);
    return data;
  },
  async rollCallHistory(institutionId: number, studentId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/students/${studentId}/hostel/roll-calls`);
    return Array.isArray(data) ? data : [];
  },
  async setMessMenu(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.put<EducationRecord>(`/education/institutions/${institutionId}/hostel/mess-menu`, payload);
    return data;
  },
  async messMenu(institutionId: number, from?: string, to?: string): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/hostel/mess-menu`, { params: { from, to } });
    return Array.isArray(data) ? data : [];
  },

  // P1 gaps: transport maintenance, fuel and route overview
  async transportVehicles(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/transport/vehicles`);
    return Array.isArray(data) ? data : [];
  },
  async addVehicleMaintenance(institutionId: number, vehicleId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/transport/vehicles/${vehicleId}/maintenance`, payload);
    return data;
  },
  async vehicleMaintenance(institutionId: number, vehicleId?: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/transport/maintenance`, { params: { vehicleId } });
    return Array.isArray(data) ? data : [];
  },
  async vehicleMaintenanceDue(institutionId: number, withinDays = 30): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/transport/maintenance/due`, { params: { withinDays } });
    return Array.isArray(data) ? data : [];
  },
  async addFuelLog(institutionId: number, vehicleId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/transport/vehicles/${vehicleId}/fuel`, payload);
    return data;
  },
  async fuelLogs(institutionId: number, vehicleId?: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/transport/fuel`, { params: { vehicleId } });
    return Array.isArray(data) ? data : [];
  },
  async fuelSummary(institutionId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/transport/fuel/summary`);
    return data;
  },
  async routeOverview(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/transport/route-overview`);
    return Array.isArray(data) ? data : [];
  },

  // P1 gaps: health room
  async recordNurseVisit(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/health/nurse-visits`, payload);
    return data;
  },
  async nurseVisits(institutionId: number, filters: { studentId?: number; injuriesOnly?: boolean } = {}): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/health/nurse-visits`, { params: filters });
    return Array.isArray(data) ? data : [];
  },
  async recordCheckup(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/health/checkups`, payload);
    return data;
  },
  async healthCheckups(institutionId: number, studentId?: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/health/checkups`, { params: { studentId } });
    return Array.isArray(data) ? data : [];
  },
  async healthCheckupsDue(institutionId: number, withinDays = 30): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/health/checkups/due`, { params: { withinDays } });
    return Array.isArray(data) ? data : [];
  },

  // P1 gaps: admissions pipeline
  async admissionsPipeline(institutionId: number, onlyFlagged = false): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/admissions/pipeline`, { params: { onlyFlagged } });
    return Array.isArray(data) ? data : [];
  },
  async scheduleAdmissionTest(institutionId: number, enquiryId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/enquiries/${enquiryId}/tests`, payload);
    return data;
  },
  async admissionTests(institutionId: number, filters: { enquiryId?: number; status?: string } = {}): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/admission-tests`, { params: filters });
    return Array.isArray(data) ? data : [];
  },
  async admissionTestOutcome(institutionId: number, testId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/admission-tests/${testId}/outcome`, payload);
    return data;
  },
  async setAdmissionDocument(institutionId: number, enquiryId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.put<EducationRecord>(`/education/institutions/${institutionId}/enquiries/${enquiryId}/documents`, payload);
    return data;
  },
  async admissionDocuments(institutionId: number, enquiryId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/enquiries/${enquiryId}/documents`);
    return Array.isArray(data) ? data : [];
  },
  async addAdmissionFollowup(institutionId: number, enquiryId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/enquiries/${enquiryId}/followups`, payload);
    return data;
  },
  async admissionFollowups(institutionId: number, enquiryId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/enquiries/${enquiryId}/followups`);
    return Array.isArray(data) ? data : [];
  },
  async completeAdmissionFollowup(institutionId: number, followupId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/admission-followups/${followupId}/complete`, {});
    return data;
  },

  // P1 gaps: vendors, purchase requests, assets
  async vendors(institutionId: number, activeOnly = false): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/vendors`, { params: { activeOnly } });
    return Array.isArray(data) ? data : [];
  },
  async createVendor(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/vendors`, payload);
    return data;
  },
  async setVendorActive(institutionId: number, vendorId: number, active: boolean): Promise<EducationRecord> {
    const { data } = await api.patch<EducationRecord>(`/education/institutions/${institutionId}/vendors/${vendorId}/active`, { active });
    return data;
  },
  async purchaseRequests(institutionId: number, status?: string): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/purchase-requests`, { params: { status } });
    return Array.isArray(data) ? data : [];
  },
  async purchaseRequest(institutionId: number, requestId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/purchase-requests/${requestId}`);
    return data;
  },
  async createPurchaseRequest(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/purchase-requests`, payload);
    return data;
  },
  async submitPurchaseRequest(institutionId: number, requestId: number, payload: EducationRecord = {}): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/purchase-requests/${requestId}/submit`, payload);
    return data;
  },
  async decidePurchaseRequest(institutionId: number, requestId: number, payload: EducationRecord = {}): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/purchase-requests/${requestId}/decision`, payload);
    return data;
  },
  async orderPurchaseRequest(institutionId: number, requestId: number, payload: EducationRecord = {}): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/purchase-requests/${requestId}/order`, payload);
    return data;
  },
  async receivePurchaseRequest(institutionId: number, requestId: number, payload: EducationRecord = {}): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/purchase-requests/${requestId}/receive`, payload);
    return data;
  },
  async cancelPurchaseRequest(institutionId: number, requestId: number, payload: EducationRecord = {}): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/purchase-requests/${requestId}/cancel`, payload);
    return data;
  },
  async assets(institutionId: number, status?: string): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/assets`, { params: { status } });
    return Array.isArray(data) ? data : [];
  },
  async createAsset(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/assets`, payload);
    return data;
  },
  async updateAsset(institutionId: number, assetId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.patch<EducationRecord>(`/education/institutions/${institutionId}/assets/${assetId}`, payload);
    return data;
  },
  async scheduleAssetMaintenance(institutionId: number, assetId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/assets/${assetId}/maintenance`, payload);
    return data;
  },
  async completeAssetMaintenance(institutionId: number, maintenanceId: number, payload: EducationRecord = {}): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/asset-maintenance/${maintenanceId}/complete`, payload);
    return data;
  },
  async assetMaintenance(institutionId: number, filters: { assetId?: number; dueOnly?: boolean } = {}): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/asset-maintenance`, { params: filters });
    return Array.isArray(data) ? data : [];
  },

  // P2 gaps: houses and points
  async houses(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/houses`);
    return Array.isArray(data) ? data : [];
  },
  async houseMembers(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/houses/members`);
    return Array.isArray(data) ? data : [];
  },
  async createHouse(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/houses`, payload);
    return data;
  },
  async updateHouse(institutionId: number, houseId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.patch<EducationRecord>(`/education/institutions/${institutionId}/houses/${houseId}`, payload);
    return data;
  },
  async assignHouseMembers(institutionId: number, houseId: number, studentIds: number[]): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/houses/${houseId}/members`, { studentIds });
    return data;
  },
  async autoAssignHouses(institutionId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/houses/auto-assign`, {});
    return data;
  },
  async houseCategories(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/houses/categories`);
    return Array.isArray(data) ? data : [];
  },
  async createHouseCategory(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/houses/categories`, payload);
    return data;
  },
  async awardHousePoints(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/houses/points`, payload);
    return data;
  },
  async reverseHousePoints(institutionId: number, pointId: number, reason: string): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/houses/points/${pointId}/reverse`, { reason });
    return data;
  },
  async housePointsLedger(institutionId: number, filters: { houseId?: number; studentId?: number } = {}): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/houses/points`, { params: filters });
    return Array.isArray(data) ? data : [];
  },
  async houseLeaderboard(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/houses/leaderboard`);
    return Array.isArray(data) ? data : [];
  },
  async houseStudent(institutionId: number, studentId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/houses/students/${studentId}`);
    return data;
  },

  // P2 gaps: document preview, generation, signatures and expiry
  async previewDocument(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/documents/preview`, payload);
    return data;
  },
  async generateDocument(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/documents`, payload);
    return data;
  },
  async generatedDocuments(institutionId: number, filters: { studentId?: number; status?: string } = {}): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/documents`, { params: filters });
    return Array.isArray(data) ? data : [];
  },
  async signDocument(institutionId: number, documentId: number): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/documents/${documentId}/sign`, {});
    return data;
  },
  async revokeDocument(institutionId: number, documentId: number, reason: string): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/documents/${documentId}/revoke`, { reason });
    return data;
  },
  async documentIntegrity(institutionId: number, documentId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/documents/${documentId}/integrity`);
    return data;
  },
  documentPdfUrl(institutionId: number, documentId: number): string {
    return `${api.defaults.baseURL ?? ''}/education/institutions/${institutionId}/documents/${documentId}/pdf`;
  },
  async expiringDocuments(institutionId: number, withinDays = 30): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/documents/expiring`, { params: { withinDays } });
    return Array.isArray(data) ? data : [];
  },
  async setStudentDocumentExpiry(institutionId: number, documentId: number, expiresOn: string | null): Promise<EducationRecord> {
    const { data } = await api.put<EducationRecord>(`/education/institutions/${institutionId}/student-documents/${documentId}/expiry`, { expiresOn });
    return data;
  },
  async verifyDocument(token: string): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/public/documents/verify/${encodeURIComponent(token)}`);
    return data;
  },

  // P2 gaps: HR bridge
  async hrStatus(institutionId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/hr`);
    return data;
  },
  async hrLink(institutionId: number, hrOrganizationId: number): Promise<EducationRecord> {
    const { data } = await api.put<EducationRecord>(`/education/institutions/${institutionId}/hr/link`, { hrOrganizationId });
    return data;
  },
  async hrUnlink(institutionId: number): Promise<EducationRecord> {
    const { data } = await api.delete<EducationRecord>(`/education/institutions/${institutionId}/hr/link`);
    return data;
  },
  async hrProvision(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/hr/provision`, payload);
    return data;
  },
  async hrOffboard(institutionId: number, payload: EducationRecord): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/hr/offboard`, payload);
    return data;
  },
  async hrDirectory(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/hr/directory`);
    return Array.isArray(data) ? data : [];
  },
  async hrVacancies(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/hr/vacancies`);
    return Array.isArray(data) ? data : [];
  },
  async hrAppraisals(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/hr/appraisals`);
    return Array.isArray(data) ? data : [];
  },
  async hrOffboarding(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/hr/offboarding`);
    return Array.isArray(data) ? data : [];
  },
  async publicVacancies(code: string): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/public/institutions/${encodeURIComponent(code)}/vacancies`);
    return Array.isArray(data) ? data : [];
  },

  // P3 gaps: roles, permission matrix, campus scope and the campus dashboard
  async accessCatalogue(institutionId: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/access/catalogue`);
    return data;
  },
  async setRolePermissions(institutionId: number, roleCode: string, permissions: string[]): Promise<EducationRecord> {
    const { data } = await api.put<EducationRecord>(`/education/institutions/${institutionId}/access/roles/${roleCode}/permissions`, { permissions });
    return data;
  },
  async resetRolePermissions(institutionId: number, roleCode: string): Promise<EducationRecord> {
    const { data } = await api.post<EducationRecord>(`/education/institutions/${institutionId}/access/roles/${roleCode}/reset`, {});
    return data;
  },
  async accessMembers(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/access/members`);
    return Array.isArray(data) ? data : [];
  },
  async assignMemberRoles(institutionId: number, userId: number, roles: string[]): Promise<EducationRecord> {
    const { data } = await api.put<EducationRecord>(`/education/institutions/${institutionId}/access/members/${userId}/roles`, { roles });
    return data;
  },
  async setMemberCampuses(institutionId: number, userId: number, branchIds: number[]): Promise<EducationRecord> {
    const { data } = await api.put<EducationRecord>(`/education/institutions/${institutionId}/access/members/${userId}/campuses`, { branchIds });
    return data;
  },
  async setClassTeacher(institutionId: number, sectionId: number, userId: number | null): Promise<EducationRecord> {
    const { data } = await api.put<EducationRecord>(`/education/institutions/${institutionId}/access/sections/${sectionId}/class-teacher`, { userId });
    return data;
  },
  async accessAudit(institutionId: number): Promise<EducationRecord[]> {
    const { data } = await api.get<EducationRecord[]>(`/education/institutions/${institutionId}/access/audit`);
    return Array.isArray(data) ? data : [];
  },
  async campusDashboard(institutionId: number, branchId?: number): Promise<EducationRecord> {
    const { data } = await api.get<EducationRecord>(`/education/institutions/${institutionId}/dashboard`, { params: { branchId } });
    return data;
  },
};
