import api from './apiClient';
import { secureLog } from '@/security';

export interface SmartMeterDto {
  id: number;
  societyId: number;
  unitId: number;
  unitNumber: string;
  meterNumber: string;
  meterType: 'ELECTRICITY' | 'WATER' | 'DG_BACKUP' | 'GAS';
  status: 'ACTIVE' | 'TAMPERED' | 'DISCONNECTED' | 'MAINTENANCE';
  currentReading: number;
  unitOfMeasure: 'kWh' | 'Liters' | 'm3';
  pulseMultiplier: number;
  lastReadingAt: string;
  burstLeakDetected?: boolean;
}

export interface UtilityConsumptionSummary {
  unitId: number;
  unitNumber: string;
  cycleMonth: string;
  electricityKWh: number;
  electricityAmount: number;
  waterLiters: number;
  waterAmount: number;
  dgBackupKWh: number;
  dgBackupAmount: number;
  totalUtilityAmount: number;
  cfbosSyncStatus: 'SYNCED' | 'PENDING' | 'OVERDUE';
}

export const smartMeterService = {
  async getUnitMeters(unitId: number | string): Promise<SmartMeterDto[]> {
    try {
      const res = await api.get<SmartMeterDto[]>(`/v1/iot/meters/unit/${encodeURIComponent(String(unitId))}`);
      return Array.isArray(res.data) ? res.data : [];
    } catch (err: any) {
      if (err?.response?.status === 404) {
        return [];
      }
      throw err;
    }
  },

  async getConsumptionSummary(unitId: number | string): Promise<UtilityConsumptionSummary | null> {
    try {
      const res = await api.get<UtilityConsumptionSummary>(`/v1/iot/meters/summary/${encodeURIComponent(String(unitId))}`);
      return res.data ?? null;
    } catch (err: any) {
      if (err?.response?.status === 404) {
        return null;
      }
      throw err;
    }
  },

  async simulatePulseIngestion(meterId: number, pulseCount: number): Promise<{ success: boolean; newReading: number }> {
    // Meter readings drive billing — only the server may produce one.
    const res = await api.post(`/v1/iot/meters/${meterId}/pulse`, { pulseCount });
    if (typeof res.data?.newReading !== 'number') {
      throw new Error('Pulse ingestion was not confirmed by the server.');
    }
    return res.data;
  },
};
