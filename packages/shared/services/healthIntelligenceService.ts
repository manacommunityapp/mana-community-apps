import api from "./apiClient";
import { withServerMessage } from "./homeServicesService";
import type {
  BiomarkerCatalogItemDto,
  BiomarkerObservationDto,
  BiomarkerTrendDto,
  CompareReportsResponseDto,
  ExtractedMeasurementDto,
  HealthAiMessageDto,
  HealthAiSessionDto,
  HealthConsentGrantDto,
  HealthExportBundleDto,
  HealthOverviewDto,
  MedicationSupplementDto,
  ReportExtractionDto,
  SharedPatientRecordsDto,
} from "../types/health";

export const healthIntelligenceService = {
  async getOverview(patientId?: string): Promise<HealthOverviewDto> {
    const { data } = await api.get<HealthOverviewDto>("/health/intelligence/overview", {
      params: patientId ? { patientId } : undefined,
    });
    return data;
  },

  async getBiomarkerCatalog(category?: string): Promise<BiomarkerCatalogItemDto[]> {
    const { data } = await api.get<BiomarkerCatalogItemDto[]>("/health/intelligence/biomarkers/catalog", {
      params: category ? { category } : undefined,
    });
    return Array.isArray(data) ? data : [];
  },

  async extractReportText(input: {
    patientId: string;
    labName?: string;
    reportDate?: string;
    sourceFilename?: string;
    rawText: string;
  }): Promise<ReportExtractionDto> {
    const { data } = await withServerMessage(
      api.post<ReportExtractionDto>("/health/intelligence/reports/extract", input),
    );
    return data;
  },

  async uploadAndExtractReport(input: {
    patientId: string;
    uri: string;
    name: string;
    mimeType?: string;
    labName?: string;
    reportDate?: string;
  }): Promise<ReportExtractionDto> {
    const form = new FormData();
    form.append("file", {
      uri: input.uri,
      name: input.name,
      type: input.mimeType || "application/pdf",
    } as any);
    const { data } = await withServerMessage(
      api.post<ReportExtractionDto>("/health/intelligence/reports/upload-extract", form, {
        params: {
          patientId: input.patientId,
          ...(input.labName ? { labName: input.labName } : {}),
          ...(input.reportDate ? { reportDate: input.reportDate } : {}),
        },
        headers: { "Content-Type": "multipart/form-data" },
      }),
    );
    return data;
  },

  async verifyExtraction(
    extractionUuid: string,
    input: {
      labName?: string;
      reportDate?: string;
      createMedicalRecordIfAbsent?: boolean;
      recordTitle?: string;
      measurements: ExtractedMeasurementDto[];
    },
  ): Promise<BiomarkerObservationDto[]> {
    const { data } = await withServerMessage(
      api.post<BiomarkerObservationDto[]>(
        `/health/intelligence/extractions/${encodeURIComponent(extractionUuid)}/verify`,
        input,
      ),
    );
    return Array.isArray(data) ? data : [];
  },

  async listExtractions(patientId: string): Promise<ReportExtractionDto[]> {
    const { data } = await api.get<ReportExtractionDto[]>(
      `/health/intelligence/extractions/${encodeURIComponent(patientId)}`,
    );
    return Array.isArray(data) ? data : [];
  },

  async getObservations(patientId: string, category?: string): Promise<BiomarkerObservationDto[]> {
    const { data } = await api.get<BiomarkerObservationDto[]>(
      `/health/intelligence/observations/${encodeURIComponent(patientId)}`,
      { params: category ? { category } : undefined },
    );
    return Array.isArray(data) ? data : [];
  },

  async addObservation(input: {
    patientId: string;
    biomarkerCode: string;
    biomarkerName?: string;
    category?: string;
    numericValue: number;
    unit: string;
    labReferenceLow?: number;
    labReferenceHigh?: number;
    labName?: string;
    observedDate?: string;
    notes?: string;
  }): Promise<BiomarkerObservationDto> {
    const { data } = await withServerMessage(
      api.post<BiomarkerObservationDto>("/health/intelligence/observations", input),
    );
    return data;
  },

  async getBiomarkerTrend(patientId: string, code: string): Promise<BiomarkerTrendDto> {
    const { data } = await api.get<BiomarkerTrendDto>(
      `/health/intelligence/observations/${encodeURIComponent(patientId)}/${encodeURIComponent(code)}/trend`,
    );
    return data;
  },

  async compareReports(
    patientId: string,
    baselineDate: string,
    comparisonDate: string,
  ): Promise<CompareReportsResponseDto> {
    const { data } = await api.get<CompareReportsResponseDto>("/health/intelligence/reports/compare", {
      params: { patientId, baselineDate, comparisonDate },
    });
    return data;
  },

  async exportSummary(patientId: string): Promise<HealthExportBundleDto> {
    const { data } = await api.get<HealthExportBundleDto>(
      `/health/intelligence/export/${encodeURIComponent(patientId)}`,
    );
    return data;
  },

  async listMedications(patientId: string): Promise<MedicationSupplementDto[]> {
    const { data } = await api.get<MedicationSupplementDto[]>(
      `/health/intelligence/medications/${encodeURIComponent(patientId)}`,
    );
    return Array.isArray(data) ? data : [];
  },

  async addMedication(input: {
    patientId: string;
    itemType: "MEDICATION" | "SUPPLEMENT";
    name: string;
    dosage?: string;
    frequency?: string;
    prescribedBy?: string;
    notes?: string;
  }): Promise<MedicationSupplementDto> {
    const { data } = await withServerMessage(
      api.post<MedicationSupplementDto>("/health/intelligence/medications", input),
    );
    return data;
  },

  async setMedicationActive(itemUuid: string, active: boolean): Promise<MedicationSupplementDto> {
    const { data } = await withServerMessage(
      api.patch<MedicationSupplementDto>(
        `/health/intelligence/medications/${encodeURIComponent(itemUuid)}/active`,
        undefined,
        { params: { active } },
      ),
    );
    return data;
  },

  async listConsents(patientId?: string): Promise<HealthConsentGrantDto[]> {
    const { data } = await api.get<HealthConsentGrantDto[]>("/health/intelligence/consents", {
      params: patientId ? { patientId } : undefined,
    });
    return Array.isArray(data) ? data : [];
  },

  async grantConsent(input: {
    patientId: string;
    granteeUserId?: number;
    granteeName: string;
    granteeRole: string;
    allowedScopes: string[];
    purpose: string;
    durationDays?: number;
  }): Promise<HealthConsentGrantDto> {
    const { data } = await withServerMessage(
      api.post<HealthConsentGrantDto>("/health/intelligence/consents", input),
    );
    return data;
  },

  async revokeConsent(grantUuid: string): Promise<HealthConsentGrantDto> {
    const { data } = await withServerMessage(
      api.delete<HealthConsentGrantDto>(`/health/intelligence/consents/${encodeURIComponent(grantUuid)}`),
    );
    return data;
  },

  async listSharedWithMe(): Promise<SharedPatientRecordsDto[]> {
    const { data } = await api.get<SharedPatientRecordsDto[]>("/health/intelligence/consents/shared-with-me");
    return Array.isArray(data) ? data : [];
  },

  async listAiSessions(): Promise<HealthAiSessionDto[]> {
    const { data } = await api.get<HealthAiSessionDto[]>("/health/intelligence/ai/sessions");
    return Array.isArray(data) ? data : [];
  },

  async createAiSession(input: {
    patientId: string;
    title?: string;
    aiConsentAcked: boolean;
  }): Promise<HealthAiSessionDto> {
    const { data } = await withServerMessage(
      api.post<HealthAiSessionDto>("/health/intelligence/ai/sessions", input),
    );
    return data;
  },

  async getAiMessages(sessionUuid: string): Promise<HealthAiMessageDto[]> {
    const { data } = await api.get<HealthAiMessageDto[]>(
      `/health/intelligence/ai/sessions/${encodeURIComponent(sessionUuid)}/messages`,
    );
    return Array.isArray(data) ? data : [];
  },

  async askAiAssistant(sessionUuid: string, message: string): Promise<HealthAiMessageDto> {
    const { data } = await withServerMessage(
      api.post<HealthAiMessageDto>(
        `/health/intelligence/ai/sessions/${encodeURIComponent(sessionUuid)}/messages`,
        { message },
      ),
    );
    return data;
  },
};
