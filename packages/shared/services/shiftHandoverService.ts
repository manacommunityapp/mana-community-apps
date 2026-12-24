import api from './apiClient';

export type ShiftType = 'MORNING' | 'AFTERNOON' | 'NIGHT';
export type HandoverStatus = 'PENDING' | 'ACKNOWLEDGED';

/** The last three are the names the Operations portal uses for its items. */
export type HandoverCategory =
  | 'VISITOR' | 'VEHICLE' | 'INCIDENT' | 'MAINTENANCE' | 'OTHER'
  | 'OPEN_VISITOR' | 'UNCOLLECTED_PARCEL' | 'OFFLINE_HARDWARE';

export interface HandoverItem {
  id: number;
  category: HandoverCategory;
  description: string;
  resolvedBefore: boolean;
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
}

export interface ShiftHandover {
  id: number;
  shiftType: ShiftType;
  date: string;
  outgoingGuardName?: string;
  incomingGuardName?: string;
  handoverTime?: string;
  items: HandoverItem[];
  notes?: string;
  status: HandoverStatus;
  acknowledgedAt?: string;
}

export interface CreateHandoverRequest {
  shiftType: ShiftType;
  items: Omit<HandoverItem, 'id'>[];
  notes?: string;
}

/** Items the incoming guard has to take over: everything not already resolved. */
export function openHandoverItems(handover: Pick<ShiftHandover, 'items'>): HandoverItem[] {
  return (handover.items ?? []).filter((item) => !item.resolvedBefore);
}

export const shiftHandoverService = {
  async getTodayHandovers(): Promise<ShiftHandover[]> {
    const res = await api.get<ShiftHandover[]>('/guard/handovers/today');
    return res.data ?? [];
  },

  async getHandoverHistory(limit?: number): Promise<ShiftHandover[]> {
    const res = await api.get<ShiftHandover[]>('/guard/handovers', { params: { limit } });
    return res.data ?? [];
  },

  async createHandover(data: CreateHandoverRequest): Promise<ShiftHandover> {
    try {
      const res = await api.post<ShiftHandover>('/guard/handovers', data);
      return res.data;
    } catch (err: any) {
      throw new Error(err?.response?.data?.message || 'Failed to create handover log.');
    }
  },

  /**
   * Accept a handover. The server refuses it unless every open item is listed,
   * so pass only the items the guard actually ticked, never the whole list.
   */
  async acknowledgeHandover(id: number, acknowledgedOpenItemIds: number[]): Promise<ShiftHandover> {
    try {
      const res = await api.patch<ShiftHandover>(`/guard/handovers/${id}/acknowledge`, { acknowledgedOpenItemIds });
      return res.data;
    } catch (err: any) {
      throw new Error(err?.response?.data?.message || 'Failed to acknowledge handover.');
    }
  },
};
