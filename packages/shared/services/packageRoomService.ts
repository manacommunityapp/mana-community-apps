import api from './apiClient';

export type PackageStatus = 'RECEIVED' | 'NOTIFIED' | 'COLLECTED' | 'RETURNED' | 'DISPUTED';
export type CourierPartner = 'AMAZON' | 'FLIPKART' | 'BLUEDART' | 'DTDC' | 'EKART' | 'DELHIVERY' | 'FEDEX' | 'OTHER';

export interface PackageEntry {
  id: number;
  trackingNumber?: string;
  senderName?: string;
  courierPartner: CourierPartner | string;
  flatNumber: string;
  residentName?: string;
  status: PackageStatus;
  receivedAt: string;
  notifiedAt?: string;
  collectedAt?: string;
  collectedByName?: string;
  collectionOtp?: string;
  /** Staff see only that a pickup code exists; the code itself goes to the resident. */
  otpIssued?: boolean;
  otpExpiresAt?: string;
  description?: string;
  packageCount: number;
  photoUrl?: string;
  shelfNumber?: string;
}

export interface CollectPackageRequest {
  packageId: number;
  otp: string;
}

export interface PackageStats {
  pendingCount: number;
  collectedTodayCount: number;
  totalThisMonth: number;
}

/**
 * The gate's parcel API (`/parcels`) returns `flatNo`, `courierName`, `createdAt` and the status
 * `AWAITING_PICKUP`; the screens use the Package Room names. Map once here so the guard and resident
 * screens show the flat, courier and time, and pending parcels land in the right tab.
 */
const SERVER_STATUS: Record<string, PackageStatus> = { AWAITING_PICKUP: 'RECEIVED' };

export function toPackageEntry(raw: any): PackageEntry {
  const status = String(raw?.status ?? 'RECEIVED');
  return {
    ...raw,
    flatNumber: raw?.flatNumber ?? raw?.flatNo ?? '',
    courierPartner: raw?.courierPartner ?? raw?.courierName ?? 'OTHER',
    receivedAt: raw?.receivedAt ?? raw?.createdAt ?? '',
    // A parcel whose pickup code has been issued waits under "Notified".
    status: status === 'AWAITING_PICKUP' && (raw?.otpIssued || raw?.collectionOtp) ? 'NOTIFIED' : SERVER_STATUS[status] ?? (status as PackageStatus),
    packageCount: raw?.packageCount ?? 1,
  };
}

const toList = (data: unknown): PackageEntry[] => (Array.isArray(data) ? data.map(toPackageEntry) : []);

export const packageRoomService = {
  /** The resident's parcels at the gate. The server returns only their own parcels for non-staff. */
  async getMyPackages(): Promise<PackageEntry[]> {
    try {
      const res = await api.get<unknown>('/parcels');
      return toList(res.data);
    } catch {
      return [];
    }
  },

  async getAllPackages(status?: PackageStatus): Promise<PackageEntry[]> {
    try {
      const res = await api.get<unknown>('/parcels', { params: { status } });
      return toList(res.data);
    } catch {
      return [];
    }
  },

  async getStats(): Promise<PackageStats> {
    try {
      const res = await api.get<PackageStats>('/parcels/stats');
      return res.data;
    } catch {
      return { pendingCount: 0, collectedTodayCount: 0, totalThisMonth: 0 };
    }
  },

  async generateCollectionOtp(packageId: number): Promise<{ otp: string; expiresAt: string }> {
    try {
      const res = await api.post<any>(`/parcels/${packageId}/generate-otp`);
      // The server returns the parcel; only the resident's copy carries the code.
      return { otp: res.data?.otp ?? res.data?.collectionOtp ?? '', expiresAt: res.data?.expiresAt ?? res.data?.otpExpiresAt ?? '' };
    } catch (err: any) {
      throw new Error(err?.response?.data?.message || 'Failed to generate pickup OTP');
    }
  },

  async collectPackage(req: CollectPackageRequest): Promise<{ success: boolean; message: string }> {
    try {
      const res = await api.post<any>(`/parcels/${req.packageId}/collect`, { otp: req.otp });
      // The server answers with the collected parcel, or an error for a wrong or expired code.
      if (res.data?.success === false) return { success: false, message: res.data?.message ?? 'Incorrect OTP' };
      return { success: true, message: 'Parcel collected' };
    } catch (err: any) {
      throw new Error(err?.response?.data?.message || 'Failed to collect parcel');
    }
  },

  async addPackage(data: Partial<PackageEntry>): Promise<PackageEntry> {
    try {
      const res = await api.post<unknown>('/parcels', {
        flatNo: data.flatNumber,
        courierName: data.courierPartner,
        trackingNumber: data.trackingNumber,
      });
      return toPackageEntry(res.data);
    } catch (err: any) {
      throw new Error(err?.response?.data?.message || 'Failed to register parcel');
    }
  },
};
