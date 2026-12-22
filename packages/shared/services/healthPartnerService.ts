import api from './apiClient';
import { withServerMessage } from './homeServicesService';
import type { HomecareBookingStatus, LabCollectionStatus, LabPackageDto } from '../types/health';

export type LocalHealthPartnerCategory = 'DIAGNOSTIC_CENTER' | 'HOME_CARE';

export type HomecareRoleOption =
  | 'Nurse'
  | 'Physiotherapist'
  | 'Attendant'
  | 'Elder Care'
  | 'Post-Surgery Care'
  | 'Medical Equipment';

export interface HealthPartnerAdminView {
  id: number;
  category: LocalHealthPartnerCategory;
  name: string;
  phone: string;
  email: string | null;
  address: string | null;
  bioSummary: string | null;
  serviceRole: HomecareRoleOption | null;
  hourlyRate: number | null;
  dailyRate: number | null;
  verified: boolean;
  accountName: string | null;
  packageCount: number;
}

export interface AddHealthPartnerDraft {
  category: LocalHealthPartnerCategory;
  name: string;
  phone: string;
  email: string;
  address: string;
  bioSummary: string;
  serviceRole: HomecareRoleOption;
  hourlyRate: string;
  dailyRate: string;
}

export const EMPTY_HEALTH_PARTNER: AddHealthPartnerDraft = {
  category: 'DIAGNOSTIC_CENTER',
  name: '',
  phone: '',
  email: '',
  address: '',
  bioSummary: '',
  serviceRole: 'Nurse',
  hourlyRate: '300',
  dailyRate: '1200',
};

export interface PartnerLabBooking {
  bookingUuid: string;
  providerId: number;
  packageName: string;
  collectionDate: string;
  collectionSlot: string;
  address: string;
  specialInstructions: string | null;
  price: number | null;
  status: LabCollectionStatus;
  phlebotomistName: string | null;
  phlebotomistPhone: string | null;
  reportUrl: string | null;
  bookedAt: string;
  residentName: string | null;
  residentPhone: string | null;
}

export interface PartnerHomecareBooking {
  bookingUuid: string;
  providerId: number;
  providerName: string | null;
  patientName: string;
  serviceType: string;
  shiftType: string;
  serviceDate: string;
  startTime: string;
  address: string;
  notes: string | null;
  fee: number;
  status: HomecareBookingStatus;
  caregiverName: string | null;
  caregiverPhone: string | null;
  residentName: string | null;
  residentPhone: string | null;
  createdAt: string;
}

export interface CreateLabPackageInput {
  providerId?: number;
  name: string;
  category?: string;
  price: number;
  originalPrice?: number;
  testsIncluded: string[];
  reportTurnaroundHours: number;
  fastingRequired: boolean;
  fastingHours?: number;
}

const cleanPhone = (phone: string): string => phone.replace(/[\s-]/g, '').trim();

const optionalWholeNumber = (text: string, what: string): number | null => {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (!/^\d+$/.test(trimmed)) throw new Error(`Enter ${what} as a whole number.`);
  return Number(trimmed);
};

export const healthPartnerAdminService = {
  async list(): Promise<HealthPartnerAdminView[]> {
    const { data } = await api.get<HealthPartnerAdminView[]>('/health/admin/partners');
    return Array.isArray(data) ? data : [];
  },

  async add(partner: AddHealthPartnerDraft): Promise<HealthPartnerAdminView> {
    const { data } = await withServerMessage(api.post<HealthPartnerAdminView>('/health/admin/partners', {
      category: partner.category,
      name: partner.name.trim(),
      phone: cleanPhone(partner.phone),
      email: partner.email.trim() || null,
      address: partner.address.trim() || null,
      bioSummary: partner.bioSummary.trim() || null,
      serviceRole: partner.category === 'HOME_CARE' ? partner.serviceRole : null,
      hourlyRate: partner.category === 'HOME_CARE' ? optionalWholeNumber(partner.hourlyRate, 'the hourly rate') : null,
      dailyRate: partner.category === 'HOME_CARE' ? optionalWholeNumber(partner.dailyRate, 'the daily rate') : null,
    }));
    return data;
  },

  async setVerified(id: number, verified: boolean): Promise<HealthPartnerAdminView> {
    const { data } = await withServerMessage(
      api.put<HealthPartnerAdminView>(`/health/admin/partners/${id}/verified`, null, { params: { verified } }),
    );
    return data;
  },

  async linkAccount(id: number, phone: string): Promise<HealthPartnerAdminView> {
    const { data } = await withServerMessage(
      api.put<HealthPartnerAdminView>(`/health/admin/partners/${id}/account`, { phone: cleanPhone(phone) }),
    );
    return data;
  },
};

export const healthPartnerFulfilmentService = {
  async getProfiles(): Promise<HealthPartnerAdminView[]> {
    const { data } = await api.get<HealthPartnerAdminView[]>('/health/partner/profile');
    return Array.isArray(data) ? data : [];
  },

  async getLabBookings(): Promise<PartnerLabBooking[]> {
    const { data } = await api.get<PartnerLabBooking[]>('/health/partner/lab-bookings');
    return Array.isArray(data) ? data : [];
  },

  async assignPhlebotomist(bookingUuid: string, collectorName: string, collectorPhone?: string): Promise<PartnerLabBooking> {
    const { data } = await withServerMessage(
      api.put<PartnerLabBooking>(`/health/partner/lab-bookings/${encodeURIComponent(bookingUuid)}/assign`, {
        collectorName: collectorName.trim(),
        collectorPhone: collectorPhone ? cleanPhone(collectorPhone) : null,
      }),
    );
    return data;
  },

  async updateLabBookingStatus(
    bookingUuid: string,
    status: Exclude<LabCollectionStatus, 'BOOKED' | 'PHLEBOTOMIST_ASSIGNED'>,
    reportUrl?: string,
  ): Promise<PartnerLabBooking> {
    const { data } = await withServerMessage(
      api.put<PartnerLabBooking>(`/health/partner/lab-bookings/${encodeURIComponent(bookingUuid)}/status`, {
        status,
        reportUrl: reportUrl?.trim() || null,
      }),
    );
    return data;
  },

  async getHomecareBookings(): Promise<PartnerHomecareBooking[]> {
    const { data } = await api.get<PartnerHomecareBooking[]>('/health/partner/homecare-bookings');
    return Array.isArray(data) ? data : [];
  },

  async assignCaregiver(bookingUuid: string, caregiverName: string, caregiverPhone?: string): Promise<PartnerHomecareBooking> {
    const { data } = await withServerMessage(
      api.put<PartnerHomecareBooking>(`/health/partner/homecare-bookings/${encodeURIComponent(bookingUuid)}/assign`, {
        caregiverName: caregiverName.trim(),
        caregiverPhone: caregiverPhone ? cleanPhone(caregiverPhone) : null,
      }),
    );
    return data;
  },

  async updateHomecareStatus(
    bookingUuid: string,
    status: Exclude<HomecareBookingStatus, 'BOOKED' | 'CAREGIVER_ASSIGNED'>,
  ): Promise<PartnerHomecareBooking> {
    const { data } = await withServerMessage(
      api.put<PartnerHomecareBooking>(`/health/partner/homecare-bookings/${encodeURIComponent(bookingUuid)}/status`, {
        status,
      }),
    );
    return data;
  },

  async getPackages(): Promise<LabPackageDto[]> {
    const { data } = await api.get<LabPackageDto[]>('/health/partner/packages');
    return Array.isArray(data) ? data : [];
  },

  async createPackage(input: CreateLabPackageInput): Promise<LabPackageDto> {
    const { data } = await withServerMessage(
      api.post<LabPackageDto>('/health/partner/packages', {
        ...input,
        name: input.name.trim(),
        category: input.category?.trim() || 'GENERAL',
      }),
    );
    return data;
  },

  async setPackageActive(packageId: string, active: boolean): Promise<LabPackageDto> {
    const { data } = await withServerMessage(
      api.put<LabPackageDto>(`/health/partner/packages/${encodeURIComponent(packageId)}/active`, null, {
        params: { active },
      }),
    );
    return data;
  },
};
