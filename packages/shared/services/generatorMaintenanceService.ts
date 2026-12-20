import api from './apiClient';

export interface GeneratorAsset {
  id: number;
  communityId: number;
  name: string;
  makeModel: string;
  kvaRating: number;
  location: string;
  fuelCapacityLiters: number;
  currentFuelLiters: number;
  totalRunHours: number;
  hoursSinceLastService: number;
  batteryVoltage: number;
  coolantTempC: number;
  status: 'RUNNING' | 'STANDBY' | 'MAINTENANCE' | 'FAULT';
  lastStartedAt?: string;
  lastStoppedAt?: string;
  serviceDueHours: number;
}

export interface GeneratorRunLog {
  id: number;
  generatorId: number;
  generatorName?: string;
  startTime: string;
  endTime?: string;
  durationMinutes?: number;
  startFuelLiters: number;
  endFuelLiters?: number;
  fuelConsumedLiters?: number;
  kwhGenerated?: number;
  gridOutageReason?: string;
  operatorName: string;
  status: 'IN_PROGRESS' | 'COMPLETED';
}

export interface FuelRefillLog {
  id: number;
  generatorId: number;
  refillDate: string;
  quantityLiters: number;
  pricePerLiter: number;
  totalCost: number;
  vendorName: string;
  invoiceNumber: string;
  receivedBy: string;
}

export interface GeneratorMaintenanceRecord {
  id: number;
  generatorId: number;
  maintenanceDate: string;
  serviceType: 'A_CHECK' | 'B_CHECK' | 'C_CHECK' | 'BREAKDOWN' | 'GENERAL';
  runHoursAtService: number;
  technicianName: string;
  vendorName: string;
  engineOilReplaced: boolean;
  oilFilterReplaced: boolean;
  fuelFilterReplaced: boolean;
  airFilterReplaced: boolean;
  cost: number;
  notes: string;
}

export interface GeneratorOverviewSummary {
  totalGenerators: number;
  runningGenerators: number;
  standbyGenerators: number;
  faultGenerators: number;
  totalFuelLiters: number;
  totalFuelCapacity: number;
  fuelPercentage: number;
  totalRunHoursMonth: number;
  fuelConsumedMonthLiters: number;
  estimatedBackupHoursRemaining: number;
}

export const generatorMaintenanceService = {
  async getGenerators(): Promise<GeneratorAsset[]> {
    const res = await api.get<GeneratorAsset[]>('/v1/generator-maintenance/generators');
    return res.data ?? [];
  },

  async getRunLogs(generatorId?: number): Promise<GeneratorRunLog[]> {
    const url = generatorId
      ? `/v1/generator-maintenance/generators/${generatorId}/run-logs`
      : '/v1/generator-maintenance/run-logs';
    const res = await api.get<GeneratorRunLog[]>(url);
    return res.data ?? [];
  },

  async startRunLog(generatorId: number, data: { gridOutageReason?: string; operatorName: string }): Promise<GeneratorRunLog> {
    const res = await api.post<GeneratorRunLog>(`/v1/generator-maintenance/generators/${generatorId}/run-logs/start`, data);
    return res.data;
  },

  async stopRunLog(
    logId: number,
    data: { endFuelLiters?: number; kwhGenerated?: number; notes?: string }
  ): Promise<GeneratorRunLog> {
    const res = await api.post<GeneratorRunLog>(`/v1/generator-maintenance/run-logs/${logId}/stop`, data);
    return res.data;
  },

  async logFuelRefill(
    generatorId: number,
    data: {
      quantityLiters: number;
      pricePerLiter: number;
      vendorName: string;
      invoiceNumber: string;
      receivedBy: string;
    }
  ): Promise<FuelRefillLog> {
    const res = await api.post<FuelRefillLog>(`/v1/generator-maintenance/generators/${generatorId}/fuel-logs`, data);
    return res.data;
  },

  async getFuelRefillLogs(generatorId?: number): Promise<FuelRefillLog[]> {
    const url = generatorId
      ? `/v1/generator-maintenance/generators/${generatorId}/fuel-logs`
      : '/v1/generator-maintenance/fuel-logs';
    const res = await api.get<FuelRefillLog[]>(url);
    return res.data ?? [];
  },

  async updateGeneratorTelemetry(
    generatorId: number,
    data: {
      currentFuelLiters?: number;
      status?: 'RUNNING' | 'STANDBY' | 'MAINTENANCE' | 'FAULT';
      batteryVoltage?: number;
      coolantTempC?: number;
    }
  ): Promise<GeneratorAsset> {
    const res = await api.put<GeneratorAsset>(`/v1/generator-maintenance/generators/${generatorId}/telemetry`, data);
    return res.data;
  },

  async recordService(
    generatorId: number,
    data: {
      serviceType: GeneratorMaintenanceRecord['serviceType'];
      runHoursAtService: number;
      vendorName: string;
      technicianName: string;
      cost: number;
      notes: string;
      engineOilReplaced?: boolean;
      oilFilterReplaced?: boolean;
      fuelFilterReplaced?: boolean;
      airFilterReplaced?: boolean;
    }
  ): Promise<GeneratorMaintenanceRecord> {
    const res = await api.post<GeneratorMaintenanceRecord>('/v1/generator-maintenance/services', {
      generatorId,
      ...data,
    });
    return res.data;
  },

  async getOverview(): Promise<GeneratorOverviewSummary> {
    const res = await api.get<GeneratorOverviewSummary>('/v1/generator-maintenance/overview');
    return res.data;
  },
};
