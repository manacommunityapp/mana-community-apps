import api from './apiClient';

export interface GateTabletDto {
  deviceId: string;
  gateName: string | null;
  /** PENDING: a new tablet waiting for approval; it gets no key or passes until approved. */
  status: 'ACTIVE' | 'BLOCKED' | 'PENDING';
  lastSeenAt?: string;
}

/** Admin side of gate tablets: which gate each one stands at, and blocking a lost one. */
export const gateTabletService = {
  async list(): Promise<GateTabletDto[]> {
    const { data } = await api.get<GateTabletDto[]>('/v1/sync/gate/tablets');
    return data;
  },

  async assignGate(deviceId: string, gateName: string): Promise<GateTabletDto> {
    const { data } = await api.put<GateTabletDto>(`/v1/sync/gate/tablets/${encodeURIComponent(deviceId)}/gate`, { gateName });
    return data;
  },

  async setBlocked(deviceId: string, blocked: boolean): Promise<GateTabletDto> {
    const { data } = await api.put<GateTabletDto>(`/v1/sync/gate/tablets/${encodeURIComponent(deviceId)}/blocked`, { blocked });
    return data;
  },
};
