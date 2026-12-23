import api from './apiClient';
import { withServerMessage } from './homeServicesService';

export const SERVICE_CATEGORIES = [
  'PLUMBING', 'ELECTRICAL', 'CLEANING', 'APPLIANCE', 'CARPENTRY', 'PAINTING', 'MAID', 'PEST_CONTROL',
] as const;

export interface Technician {
  id: string;
  displayName: string;
  phone: string;
  category: string | null;
  verificationStatus: string;
  active: boolean;
  /** Whose login gets this technician's jobs. Null until one is linked. */
  accountName: string | null;
}

/** Admin side of home services: who the technicians are and which login gets their jobs. */
export const technicianService = {
  async list(): Promise<Technician[]> {
    const { data } = await api.get<Technician[]>('/v1/home-services/admin/workers');
    return data;
  },

  async add(technician: { displayName: string; phone: string; categoryId: string }): Promise<void> {
    await withServerMessage(api.post('/v1/home-services/workers', {
      ...technician,
      displayName: technician.displayName.trim(),
      phone: technician.phone.replace(/[\s-]/g, ''),
    }));
  },

  async linkAccount(id: string, phone: string): Promise<void> {
    await withServerMessage(api.put(`/v1/home-services/admin/workers/${encodeURIComponent(id)}/account`, {
      phone: phone.replace(/[\s-]/g, ''),
    }));
  },

  /** Police verification is a separate check, so this never claims it. */
  async setVerified(id: string, verified: boolean): Promise<void> {
    await withServerMessage(api.patch(`/v1/home-services/admin/workers/${encodeURIComponent(id)}/verify`, null, {
      params: { status: verified ? 'VERIFIED' : 'PENDING', policeVerified: false, communityVerified: verified },
    }));
  },
};
