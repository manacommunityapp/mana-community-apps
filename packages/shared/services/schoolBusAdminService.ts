import api from './apiClient';

/** The society office's school buses. The driver's and attendant's phones are how Mana Field recognises the crew. */
const BASE = '/school-bus/admin/buses';

export interface AdminBus {
  id: number;
  busNumber: string;
  schoolName: string;
  routeName?: string;
  routeNumber?: string;
  capacity?: number;
  driverName: string;
  driverPhone: string;
  attendantName?: string;
  attendantPhone?: string;
  morningPickupTime?: string;
  afternoonDropTime?: string;
  status?: string;
  /** Children registered on this bus. */
  children: number;
}

export interface BusInput {
  busNumber: string;
  schoolName: string;
  routeName?: string;
  driverName: string;
  driverPhone: string;
  attendantName?: string;
  attendantPhone?: string;
  morningPickupTime?: string;
  afternoonDropTime?: string;
}

const errorOf = (err: unknown, fallback: string) =>
  new Error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback);

/** Empty optional fields go as absent, not as empty text. */
const clean = (input: BusInput) =>
  Object.fromEntries(Object.entries(input).map(([k, v]) => [k, typeof v === 'string' && !v.trim() ? undefined : v]));

export const schoolBusAdminService = {
  async list(): Promise<AdminBus[]> {
    const res = await api.get<AdminBus[]>(BASE);
    return Array.isArray(res.data) ? res.data : [];
  },
  async add(input: BusInput): Promise<AdminBus> {
    try {
      return (await api.post<AdminBus>(BASE, clean(input))).data;
    } catch (e) {
      throw errorOf(e, 'Could not add the bus.');
    }
  },
  async update(id: number, input: BusInput): Promise<AdminBus> {
    try {
      return (await api.put<AdminBus>(`${BASE}/${id}`, clean(input))).data;
    } catch (e) {
      throw errorOf(e, 'Could not save the bus.');
    }
  },
  async remove(id: number): Promise<void> {
    try {
      await api.delete(`${BASE}/${id}`);
    } catch (e) {
      throw errorOf(e, 'Could not remove the bus.');
    }
  },
};
