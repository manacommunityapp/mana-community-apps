import api from './apiClient';

export interface WaterStorageTank {
  id: number;
  name: string;
  tankType: 'UG_RAW' | 'UG_TREATED' | 'UG_SOFT' | 'UG_FIRE_RESERVE' | 'OHT_TOWER_A' | 'OHT_TOWER_B' | 'RAINWATER_HARVEST';
  capacityLiters: number;
  currentLevelLiters: number;
  percentageFull: number;
  lowLevelThresholdLiters: number;
  isLowLevel: boolean;
  sensorStatus: 'ONLINE' | 'OFFLINE' | 'WARNING';
  lastTelemetryAt: string;
}

export interface WaterTankerDelivery {
  id: number;
  deliveryDate: string;
  vendorName: string;
  tankerRegNumber: string;
  volumeLiters: number;
  cost: number;
  invoiceNumber: string;
  driverPhone: string;
  gateGuardName: string;
  targetTankId: number;
  targetTankName: string;
  waterSource: 'PRIVATE_BOREWELL' | 'MUNICIPAL' | 'LAKE_TREATED';
  tdsPpm?: number;
  status: 'RECEIVED' | 'PENDING_VERIFICATION' | 'REJECTED';
}

export interface WaterPump {
  id: number;
  name: string;
  pumpType: 'HYPN_DOMESTIC' | 'HYPN_FLUSHING' | 'TRANSFER_SUMP_OHT' | 'BOREWELL' | 'STP_BLOWER' | 'FIRE_JOCKEY';
  ratingKw: number;
  location: string;
  status: 'RUNNING' | 'STANDBY' | 'MAINTENANCE' | 'FAULT';
  isDuty: boolean;
  runHoursTotal: number;
  lastStartedAt?: string;
  dryRunTripped: boolean;
}

export interface WaterTreatmentLog {
  id: number;
  logDate: string;
  treatmentUnit: 'WTP_CARBON_FILTER' | 'WTP_SAND_FILTER' | 'WTP_SOFTENER' | 'STP_AERATION' | 'CHLORINATION_PLANT';
  operationType: 'BACKWASH' | 'SALT_RECHARGE' | 'CHLORINE_DOSING' | 'SLUDGE_DISPOSAL';
  quantity?: number;
  unit?: string;
  performedBy: string;
  remarks: string;
}

export interface WaterQualityTest {
  id: number;
  testDate: string;
  sampleLocation: string;
  ph: number;
  tdsPpm: number;
  totalHardnessPpm: number;
  freeChlorinePpm: number;
  turbidityNtu: number;
  isCompliantIS10500: boolean;
  testedBy: string;
  notes: string;
}

export interface TankCleaningSchedule {
  id: number;
  tankId: number;
  tankName: string;
  lastCleanedDate: string;
  nextDueDate: string;
  vendorName: string;
  status: 'COMPLETED' | 'SCHEDULED' | 'OVERDUE';
  daysRemaining: number;
}

export interface WaterOverviewSummary {
  totalStorageCapacityLiters: number;
  currentStorageLiters: number;
  storagePercentage: number;
  hoursReserveRemaining: number;
  monthlyTankersCount: number;
  monthlyTankerLiters: number;
  monthlyTankerSpend: number;
  activePumpsCount: number;
  isQualitySafe: boolean;
  latestTds: number;
}

const OPERATION_TO_SERVER: Record<string, string> = {
  SALT_RECHARGE: 'SOFTENER_SALT_RECHARGE', CHLORINE_DOSING: 'CHLORINE_DOSING', SLUDGE_DISPOSAL: 'SLUDGE_DISPOSAL',
};

/** The server's treatment log uses plant type (WTP/STP) and its own operation codes. */
export function toServerTreatment(d: { treatmentUnit: WaterTreatmentLog['treatmentUnit']; operationType: WaterTreatmentLog['operationType']; quantity?: number; unit?: string; performedBy: string; remarks?: string }) {
  const stp = d.treatmentUnit.startsWith('STP');
  let op = OPERATION_TO_SERVER[d.operationType] ?? d.operationType;
  if (d.operationType === 'BACKWASH') op = d.treatmentUnit === 'WTP_CARBON_FILTER' ? 'ACF_BACKWASH' : 'MGF_BACKWASH';
  if (d.treatmentUnit === 'STP_AERATION') op = 'STP_AERATION_CHECK';
  const qtyNote = d.quantity != null && d.unit && d.unit.toLowerCase() !== 'kg' ? `${d.quantity} ${d.unit}. ` : '';
  return {
    plantType: stp ? 'STP' : 'WTP',
    operationType: op,
    quantityUsedKg: d.unit && d.unit.toLowerCase() !== 'kg' ? 0 : d.quantity ?? 0,
    operatorName: d.performedBy,
    notes: `${qtyNote}${d.remarks ?? ''}`.trim() || undefined,
  };
}

export function fromServerTreatment(r: any): WaterTreatmentLog {
  const op = String(r?.operationType ?? '');
  const unit: WaterTreatmentLog['treatmentUnit'] = r?.plantType === 'STP' ? 'STP_AERATION'
    : op === 'ACF_BACKWASH' ? 'WTP_CARBON_FILTER' : op === 'SOFTENER_SALT_RECHARGE' ? 'WTP_SOFTENER'
    : op === 'CHLORINE_DOSING' ? 'CHLORINATION_PLANT' : 'WTP_SAND_FILTER';
  const operation: WaterTreatmentLog['operationType'] = op.endsWith('BACKWASH') ? 'BACKWASH'
    : op === 'SOFTENER_SALT_RECHARGE' ? 'SALT_RECHARGE' : op === 'SLUDGE_DISPOSAL' ? 'SLUDGE_DISPOSAL' : 'CHLORINE_DOSING';
  return {
    id: r?.id,
    logDate: r?.logDate ?? r?.createdAt ?? '',
    treatmentUnit: unit,
    operationType: operation,
    quantity: r?.quantityUsedKg == null ? undefined : Number(r.quantityUsedKg),
    unit: 'kg',
    performedBy: r?.operatorName ?? '',
    remarks: r?.notes ?? '',
  };
}

export const waterMaintenanceService = {
  async getTanks(): Promise<WaterStorageTank[]> {
    const res = await api.get<WaterStorageTank[]>('/v1/water-maintenance/tanks');
    return res.data ?? [];
  },

  async updateTankLevel(tankId: number, levelLiters: number): Promise<WaterStorageTank> {
    const res = await api.put<WaterStorageTank>(`/v1/water-maintenance/tanks/${tankId}/level`, null, {
      params: { levelLiters },
    });
    return res.data;
  },

  async recordCleaning(data: {
    tankId: number;
    lastCleanedDate: string;
    nextDueDate: string;
    vendorName: string;
    remarks?: string;
  }): Promise<TankCleaningSchedule> {
    const res = await api.post<TankCleaningSchedule>(`/v1/water-maintenance/tanks/${data.tankId}/cleaning`, data);
    return res.data;
  },

  async getTankers(): Promise<WaterTankerDelivery[]> {
    const res = await api.get<WaterTankerDelivery[]>('/v1/water-maintenance/tankers');
    return res.data ?? [];
  },

  async inwardTanker(data: {
    vendorName: string;
    tankerRegNumber: string;
    volumeLiters: number;
    cost: number;
    invoiceNumber: string;
    driverPhone?: string;
    gateGuardName: string;
    targetTankId?: number;
    waterSource?: 'PRIVATE_BOREWELL' | 'MUNICIPAL' | 'LAKE_TREATED';
    tdsPpm?: number;
  }): Promise<WaterTankerDelivery> {
    const res = await api.post<WaterTankerDelivery>('/v1/water-maintenance/tankers', data);
    return res.data;
  },

  async getPumps(): Promise<WaterPump[]> {
    const res = await api.get<WaterPump[]>('/v1/water-maintenance/pumps');
    return res.data ?? [];
  },

  async togglePumpDutyStandby(pumpId: number): Promise<WaterPump> {
    const res = await api.post<WaterPump>(`/v1/water-maintenance/pumps/${pumpId}/toggle-duty`, {});
    return res.data;
  },

  async getQualityTests(): Promise<WaterQualityTest[]> {
    const res = await api.get<WaterQualityTest[]>('/v1/water-maintenance/quality-tests');
    return res.data ?? [];
  },

  async recordQualityTest(data: {
    sampleLocation: string;
    ph: number;
    tdsPpm: number;
    totalHardnessPpm: number;
    freeChlorinePpm: number;
    turbidityNtu?: number;
    testedBy: string;
    notes?: string;
  }): Promise<WaterQualityTest> {
    const res = await api.post<WaterQualityTest>('/v1/water-maintenance/quality-tests', data);
    return res.data;
  },

  async getTreatmentLogs(): Promise<WaterTreatmentLog[]> {
    const res = await api.get<any[]>('/v1/water-maintenance/treatment');
    return Array.isArray(res.data) ? res.data.map(fromServerTreatment) : [];
  },

  async addTreatmentLog(data: {
    treatmentUnit: WaterTreatmentLog['treatmentUnit'];
    operationType: WaterTreatmentLog['operationType'];
    quantity?: number;
    unit?: string;
    performedBy: string;
    remarks?: string;
  }): Promise<WaterTreatmentLog> {
    const res = await api.post<any>('/v1/water-maintenance/treatment', toServerTreatment(data));
    return fromServerTreatment(res.data);
  },

  /** The server keeps cleaning records per tank; gather them for every tank. */
  async getCleaningSchedules(): Promise<TankCleaningSchedule[]> {
    const tanks = await api.get<any[]>('/v1/water-maintenance/tanks');
    const ids = (Array.isArray(tanks.data) ? tanks.data : []).map((t) => t.id).filter((id) => id != null);
    const lists = await Promise.all(ids.map((id) => api.get<TankCleaningSchedule[]>(`/v1/water-maintenance/tanks/${id}/cleaning`)));
    return lists.flatMap((r) => (Array.isArray(r.data) ? r.data : []));
  },

  async getOverview(): Promise<WaterOverviewSummary> {
    const res = await api.get<WaterOverviewSummary>('/v1/water-maintenance/overview');
    return res.data;
  },
};
