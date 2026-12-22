import api from './apiClient';

/**
 * School-bus driver and attendant actions, used from Mana Field. The server recognises the crew
 * by the bus's driver or attendant phone matching the signed-in account.
 */
const BASE = '/school-bus/crew';

export type BusTripDirection = 'TO_SCHOOL' | 'FROM_SCHOOL';
export type CrewMark = 'board' | 'drop' | 'absent';

export interface CrewBusSummary {
  id: number;
  busNumber: string;
  routeName?: string;
  schoolName?: string;
  status?: string;
}

export interface CrewChild {
  id: number;
  name: string;
  grade?: string;
  stopName?: string;
  photoUrl?: string;
  /** EXPECTED | ON_BOARD | DROPPED | ABSENT while a trip runs; null between trips. */
  status: string | null;
  pickedUpAt?: string | null;
  droppedOffAt?: string | null;
  parentName?: string | null;
  parentPhone?: string | null;
}

export interface CrewBus {
  id: number;
  busNumber: string;
  routeName?: string;
  schoolName?: string;
  status?: string;
  tripDirection: BusTripDirection | null;
  morningPickupTime?: string;
  afternoonDropTime?: string;
  lat?: number | null;
  lng?: number | null;
  locationUpdatedAt?: string | null;
  children: CrewChild[];
}

export interface CrewLocation {
  lat: number;
  lng: number;
  speedKmph?: number;
}

/** How many children are still to be picked up or dropped on the running trip. */
export function tripProgress(bus: CrewBus) {
  const kids = bus.children;
  return {
    total: kids.length,
    onBoard: kids.filter((c) => c.status === 'ON_BOARD').length,
    dropped: kids.filter((c) => c.status === 'DROPPED').length,
    absent: kids.filter((c) => c.status === 'ABSENT').length,
    waiting: kids.filter((c) => c.status === 'EXPECTED').length,
  };
}

export const busCrewService = {
  async myBuses(): Promise<CrewBusSummary[]> {
    const res = await api.get<CrewBusSummary[]>(`${BASE}/buses`);
    return Array.isArray(res.data) ? res.data : [];
  },

  async bus(busId: number): Promise<CrewBus> {
    const res = await api.get<CrewBus>(`${BASE}/buses/${busId}`);
    return res.data;
  },

  async startTrip(busId: number, direction: BusTripDirection): Promise<CrewBus> {
    const res = await api.post<CrewBus>(`${BASE}/buses/${busId}/trip/start`, { direction });
    return res.data;
  },

  async endTrip(busId: number): Promise<CrewBus> {
    const res = await api.post<CrewBus>(`${BASE}/buses/${busId}/trip/end`);
    return res.data;
  },

  async mark(busId: number, childId: number, mark: CrewMark): Promise<CrewBus> {
    const res = await api.post<CrewBus>(`${BASE}/buses/${busId}/children/${childId}/${mark}`);
    return res.data;
  },

  async shareLocation(busId: number, loc: CrewLocation): Promise<void> {
    await api.post(`${BASE}/buses/${busId}/location`, loc);
  },
};
