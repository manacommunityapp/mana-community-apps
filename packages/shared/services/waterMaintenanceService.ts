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
    const res = await api.post<WaterPump>(`/v1/water-maintenance/pumps/${pumpId}/toggle-standby`, {});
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
    const res = await api.get<WaterTreatmentLog[]>('/v1/water-maintenance/treatment-logs');
    return res.data ?? [];
  },

  async addTreatmentLog(data: {
    treatmentUnit: WaterTreatmentLog['treatmentUnit'];
    operationType: WaterTreatmentLog['operationType'];
    quantity?: number;
    unit?: string;
    performedBy: string;
    remarks?: string;
  }): Promise<WaterTreatmentLog> {
    const res = await api.post<WaterTreatmentLog>('/v1/water-maintenance/treatment-logs', data);
    return res.data;
  },

  async getCleaningSchedules(): Promise<TankCleaningSchedule[]> {
    const res = await api.get<TankCleaningSchedule[]>('/v1/water-maintenance/cleaning-schedules');
    return res.data ?? [];
  },

  async getOverview(): Promise<WaterOverviewSummary> {
    const res = await api.get<WaterOverviewSummary>('/v1/water-maintenance/overview');
    return res.data;
  },
};
