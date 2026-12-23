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
import { wellnessService, toDailySummary, toWaterLog, localDate } from '@/services/wellnessService';
import { eventSponsorService } from '@/services/eventSponsorService';
import { hrmService } from '@/services/hrmService';

describe('wellness, attendance and event calls match the server', () => {
  beforeEach(() => jest.restoreAllMocks());

  it('daily summary reads /wellness/summary and takes macro targets from goals', async () => {
    const get = jest.spyOn(api, 'get').mockImplementation(async (url: string) => {
      if (url === '/wellness/goals') return { data: { calorieTarget: 1800, proteinTarget: 90, carbsTarget: 200, fatTarget: 50, waterTarget: 3000 } } as never;
      return { data: { date: '2026-12-23', totalCalories: 900, calorieTarget: 1800, totalProtein: 40.5, totalWaterMl: null, waterTargetMl: 3000, mealCount: 2 } } as never;
    });
    const sum = await wellnessService.getDailySummary('2026-12-23');
    expect(get).toHaveBeenCalledWith('/wellness/summary', { params: { date: '2026-12-23' } });
    expect(sum).toMatchObject({ totalCalories: 900, totalProtein: 40.5, waterIntakeMl: 0, mealsLogged: 2, proteinTarget: 90, waterTarget: 3000 });
  });

  it('summary still works when goals cannot be read', () => {
    expect(toDailySummary({}, undefined)).toMatchObject({ calorieTarget: 2000, waterTarget: 2500, proteinTarget: 60, totalCalories: 0 });
  });

  it('water uses /wellness/water with the phone\'s date', async () => {
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: { id: 7, userId: 3, logDate: '2026-12-23', logTime: '08:15:00.123', amountMl: 250 } } as never);
    const get = jest.spyOn(api, 'get').mockResolvedValue({ data: [] } as never);
    const log = await wellnessService.logWater(250);
    await wellnessService.getWaterLogs();
    expect(post).toHaveBeenCalledWith('/wellness/water', { amountMl: 250, logDate: localDate() });
    expect(get).toHaveBeenCalledWith('/wellness/water', { params: { date: localDate() } });
    expect(log).toEqual({ id: '7', memberId: '3', amountMl: 250, loggedAt: '2026-12-23T08:15:00' });
    expect(toWaterLog({}).amountMl).toBe(0);
    expect(localDate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('stall visits send the share choice; organisers read codes and leads', async () => {
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: { sponsorName: 'Sri Ganesh Sweets', sharedContact: false } } as never);
    const get = jest.spyOn(api, 'get').mockResolvedValue({ data: [] } as never);
    await eventSponsorService.visitStall('mana-stall:ABC', false);
    await eventSponsorService.leads(5);
    await eventSponsorService.stallCode(5);
    expect(post).toHaveBeenCalledWith('/events/sponsor-leads', { code: 'mana-stall:ABC', shareContact: false });
    expect(get).toHaveBeenCalledWith('/events/sponsors/5/leads');
    expect(get).toHaveBeenCalledWith('/events/sponsors/5/stall-code');
  });

  it('attendance reads the face-check status and saves the work zone', async () => {
    const get = jest.spyOn(api, 'get').mockResolvedValue({ data: { faceCheckOn: true, faceRegistered: false, workZoneSet: true } } as never);
    const put = jest.spyOn(api, 'put').mockResolvedValue({ data: {} } as never);
    await hrmService.getFaceCheckStatus();
    await hrmService.setWorkZone({ latitude: 17.4, longitude: 78.4, radiusMeters: 100 });
    expect(get).toHaveBeenCalledWith('/v1/hr/attendance/face-check');
    expect(put).toHaveBeenCalledWith('/v1/hr/attendance/zone', { latitude: 17.4, longitude: 78.4, radiusMeters: 100 });
  });
});

describe('split bill', () => {
  it('equal shares add up to the total exactly', () => {
    const { equalShares } = require('@/services/splitBillService');
    const shares: number[] = equalShares(100, 3);
    expect(shares).toEqual([33.34, 33.33, 33.33]);
    expect(Math.round(shares.reduce((a, b) => a + b, 0) * 100)).toBe(10000);
  });
});

describe('lease manager', () => {
  it('reads /cpos/leases and renews by months', async () => {
    const { cposService, toLease } = require('@/services/cposService');
    const get = jest.spyOn(api, 'get').mockResolvedValue({ data: [{ id: 4, unitNumber: 'A-101', tenantName: 'Ravi', monthlyRent: null, daysToExpiry: 12, renewalStatus: 'RENEWAL_DUE' }] } as never);
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: { id: 4 } } as never);
    const [lease] = await cposService.getLeaseAgreements();
    await cposService.renewLease(4, 11);
    expect(get).toHaveBeenCalledWith('/cpos/leases');
    expect(post).toHaveBeenCalledWith('/cpos/leases/4/renew', { months: 11, monthlyRent: undefined });
    expect(lease).toMatchObject({ monthlyRent: 0, daysToExpiry: 12, renewalStatus: 'RENEWAL_DUE' });
    expect(toLease({}).daysToExpiry).toBe(Number.POSITIVE_INFINITY);
  });
});

describe('order tracking', () => {
  it('reads the fulfillment timeline and treats "no delivery person yet" as none', async () => {
    const { fulfillmentService } = require('@/services/fulfillmentService');
    const get = jest.spyOn(api, 'get').mockImplementation(async (url: string) =>
      (url.endsWith('/delivery') ? { data: '' } : { data: [{ id: 1, eventType: 'PLACED' }] }) as never);
    const events = await fulfillmentService.getTimeline('CO-1');
    const delivery = await fulfillmentService.getDeliveryAssignment('CO-1');
    expect(get).toHaveBeenCalledWith('/fulfillment/CO-1/timeline');
    expect(get).toHaveBeenCalledWith('/fulfillment/CO-1/delivery');
    expect(events).toHaveLength(1);
    expect(delivery).toBeNull();
  });
});
