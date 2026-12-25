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

const n = (v: unknown, d = 0) => (v == null || v === '' ? d : Number(v));

/** Server field names differ from the screen's; translate in one place. */
export function toAsset(g: any): GeneratorAsset {
  const total = n(g.totalRunHours);
  const since = total - n(g.lastServiceHours);
  return {
    id: g.id,
    communityId: g.communityId,
    name: g.name,
    makeModel: g.makeModel ?? '',
    kvaRating: n(g.capacityKva),
    location: g.location ?? '',
    fuelCapacityLiters: n(g.fuelTankCapacityLiters),
    currentFuelLiters: n(g.currentFuelLiters),
    totalRunHours: total,
    hoursSinceLastService: Math.max(0, Math.round(since * 10) / 10),
    batteryVoltage: n(g.batteryVoltage),
    coolantTempC: n(g.coolantTempCelsius),
    status: (g.status ?? 'STANDBY') as GeneratorAsset['status'],
    lastStartedAt: g.runStartedAt ?? undefined,
    serviceDueHours: Math.max(0, n(g.serviceIntervalHours, 250) - since),
  };
}

export function toRunLog(r: any): GeneratorRunLog {
  return {
    id: r.id,
    generatorId: r.generator?.id ?? r.generatorId,
    generatorName: r.generator?.name,
    startTime: r.startTime,
    endTime: r.endTime,
    durationMinutes: r.durationHours == null ? undefined : Math.round(n(r.durationHours) * 60),
    startFuelLiters: n(r.startFuelLiters),
    endFuelLiters: r.endFuelLiters == null ? undefined : n(r.endFuelLiters),
    fuelConsumedLiters: r.dieselConsumedLiters == null ? undefined : n(r.dieselConsumedLiters),
    kwhGenerated: r.unitsGeneratedKwh == null ? undefined : n(r.unitsGeneratedKwh),
    gridOutageReason: r.reason,
    operatorName: r.operatorName ?? '',
    status: 'COMPLETED',
  };
}

/** A run that is on load right now lives on the generator itself until it is stopped. */
export function liveRun(g: GeneratorAsset, raw: any): GeneratorRunLog | null {
  if (!raw?.runStartedAt) return null;
  return {
    id: -g.id,
    generatorId: g.id,
    generatorName: g.name,
    startTime: raw.runStartedAt,
    startFuelLiters: n(raw.runStartFuelLiters),
    gridOutageReason: raw.runReason,
    operatorName: raw.runOperator ?? '',
    status: 'IN_PROGRESS',
  };
}

export function toRefill(r: any): FuelRefillLog {
  const qty = n(r.quantityLiters), price = n(r.pricePerLiter);
  return {
    id: r.id,
    generatorId: r.generator?.id ?? r.generatorId,
    refillDate: r.refillDate,
    quantityLiters: qty,
    pricePerLiter: price,
    totalCost: r.totalCost == null ? Math.round(qty * price * 100) / 100 : n(r.totalCost),
    vendorName: r.supplierName ?? '',
    invoiceNumber: r.billNumber ?? '',
    receivedBy: r.enteredBy ?? '',
  };
}

const BASE = '/v1/generator-maintenance';

export const generatorMaintenanceService = {
  async getGenerators(): Promise<GeneratorAsset[]> {
    const res = await api.get<any[]>(`${BASE}/generators`);
    return Array.isArray(res.data) ? res.data.map(toAsset) : [];
  },

  /** Completed runs, with any run on load now listed first. */
  async getRunLogs(generatorId?: number): Promise<GeneratorRunLog[]> {
    const [runs, gens] = await Promise.all([
      api.get<any[]>(`${BASE}/runs`, { params: { generatorId } }),
      api.get<any[]>(`${BASE}/generators`),
    ]);
    const live = (Array.isArray(gens.data) ? gens.data : [])
      .filter((g) => generatorId == null || g.id === generatorId)
      .map((g) => liveRun(toAsset(g), g))
      .filter((r): r is GeneratorRunLog => !!r);
    return [...live, ...(Array.isArray(runs.data) ? runs.data.map(toRunLog) : [])];
  },

  async startRunLog(generatorId: number, data: { gridOutageReason?: string; operatorName: string }): Promise<GeneratorAsset> {
    const res = await api.post<any>(`${BASE}/generators/${generatorId}/runs/start`, { reason: data.gridOutageReason, operatorName: data.operatorName });
    return toAsset(res.data);
  },

  /** logId of a live run is minus the generator id (see liveRun). */
  async stopRunLog(logId: number, data: { endFuelLiters: number; kwhGenerated: number; notes?: string }): Promise<GeneratorRunLog> {
    const generatorId = Math.abs(logId);
    const res = await api.post<any>(`${BASE}/generators/${generatorId}/runs/stop`, {
      endFuelLiters: data.endFuelLiters, unitsGeneratedKwh: data.kwhGenerated, notes: data.notes,
    });
    return toRunLog(res.data);
  },

  async logFuelRefill(
    generatorId: number,
    data: { quantityLiters: number; pricePerLiter: number; vendorName: string; invoiceNumber: string; receivedBy: string },
  ): Promise<FuelRefillLog> {
    const today = new Date();
    const refillDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const res = await api.post<any>(`${BASE}/refills`, {
      generatorId, refillDate, quantityLiters: data.quantityLiters, pricePerLiter: data.pricePerLiter,
      supplierName: data.vendorName, billNumber: data.invoiceNumber, enteredBy: data.receivedBy,
    });
    return toRefill(res.data);
  },

  async getFuelRefillLogs(generatorId?: number): Promise<FuelRefillLog[]> {
    const res = await api.get<any[]>(`${BASE}/refills`, { params: { generatorId } });
    return Array.isArray(res.data) ? res.data.map(toRefill) : [];
  },

  async updateGeneratorTelemetry(
    generatorId: number,
    data: { currentFuelLiters?: number; status?: 'RUNNING' | 'STANDBY' | 'MAINTENANCE' | 'FAULT'; batteryVoltage?: number; coolantTempC?: number },
  ): Promise<GeneratorAsset> {
    const res = await api.put<any>(`${BASE}/generators/${generatorId}/telemetry`, {
      currentFuelLiters: data.currentFuelLiters,
      // Going on load is done by starting a run, not by editing the status.
      status: data.status === 'RUNNING' ? undefined : data.status,
      batteryVoltage: data.batteryVoltage,
      coolantTempC: data.coolantTempC == null ? undefined : Math.round(data.coolantTempC),
    });
    return toAsset(res.data);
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
