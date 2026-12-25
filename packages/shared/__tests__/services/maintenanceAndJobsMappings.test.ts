jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));
jest.mock('@/security', () => ({
  secureLog: { warn: jest.fn(), info: jest.fn(), security: jest.fn(), debug: jest.fn(), error: jest.fn() },
}));

import api from '@/services/apiClient';
import { toPage, jobService } from '@/services/jobService';
import { generatorMaintenanceService, toAsset, liveRun } from '@/services/generatorMaintenanceService';
import { toServerTreatment, fromServerTreatment, waterMaintenanceService } from '@/services/waterMaintenanceService';

describe('jobs, generators and water talk to the real server', () => {
  beforeEach(() => jest.restoreAllMocks());

  it('job lists come back as plain arrays and are paged for the screens', async () => {
    expect(toPage([{ id: 1 }, { id: 2 }])).toMatchObject({ totalElements: 2, totalPages: 1, page: 0 });
    expect(toPage({ content: [], totalPages: 3 })).toMatchObject({ totalPages: 3 });
    const get = jest.spyOn(api, 'get').mockResolvedValue({ data: [{ id: 7 }] } as never);
    const page = await jobService.getJobs(undefined, undefined, undefined, 'driver');
    expect(get).toHaveBeenCalledWith('/jobs', expect.objectContaining({ params: expect.objectContaining({ q: 'driver' }) }));
    expect(page.content).toHaveLength(1);
  });

  it('generator fields and live runs map from the server', async () => {
    const raw = { id: 3, name: 'DG-1', capacityKva: 125, fuelTankCapacityLiters: 500, currentFuelLiters: 400, totalRunHours: 260, lastServiceHours: 20, serviceIntervalHours: 250, coolantTempCelsius: 70, status: 'RUNNING', runStartedAt: '2026-12-23T10:00:00', runStartFuelLiters: 410 };
    const asset = toAsset(raw);
    expect(asset).toMatchObject({ kvaRating: 125, fuelCapacityLiters: 500, coolantTempC: 70, hoursSinceLastService: 240, serviceDueHours: 10 });
    expect(liveRun(asset, raw)).toMatchObject({ id: -3, status: 'IN_PROGRESS', startFuelLiters: 410 });

    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: { id: 9, generator: { id: 3 }, durationHours: 1.5, unitsGeneratedKwh: 120, startTime: 'x' } } as never);
    const log = await generatorMaintenanceService.stopRunLog(-3, { endFuelLiters: 360, kwhGenerated: 120 });
    expect(post).toHaveBeenCalledWith('/v1/generator-maintenance/generators/3/runs/stop', { endFuelLiters: 360, unitsGeneratedKwh: 120, notes: undefined });
    expect(log).toMatchObject({ durationMinutes: 90, kwhGenerated: 120, status: 'COMPLETED' });
  });

  it('water treatment uses the server plant types and operation codes', async () => {
    expect(toServerTreatment({ treatmentUnit: 'WTP_CARBON_FILTER', operationType: 'BACKWASH', quantity: 2, unit: 'kg', performedBy: 'Ravi' }))
      .toMatchObject({ plantType: 'WTP', operationType: 'ACF_BACKWASH', quantityUsedKg: 2, operatorName: 'Ravi' });
    expect(fromServerTreatment({ plantType: 'WTP', operationType: 'SOFTENER_SALT_RECHARGE', operatorName: 'Ravi' }))
      .toMatchObject({ treatmentUnit: 'WTP_SOFTENER', operationType: 'SALT_RECHARGE', performedBy: 'Ravi' });
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: {} } as never);
    await waterMaintenanceService.togglePumpDutyStandby(4);
    expect(post).toHaveBeenCalledWith('/v1/water-maintenance/pumps/4/toggle-duty', {});
  });
});
