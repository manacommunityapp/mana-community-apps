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
import { busCrewService, tripProgress, type CrewBus } from '@/services/busCrewService';
import apps from '@/platform/apps.json';
import { ownsRoute } from '@/platform/routeRules';

const registry = apps as unknown as Record<string, { include: string[]; exclude: string[] }>;

describe('busCrewService', () => {
  beforeEach(() => jest.restoreAllMocks());

  it('calls the crew endpoints for trips, marks and location', async () => {
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: {} } as never);
    await busCrewService.startTrip(5, 'TO_SCHOOL');
    await busCrewService.mark(5, 9, 'board');
    await busCrewService.shareLocation(5, { lat: 12.9, lng: 77.6 });
    await busCrewService.endTrip(5);
    expect(post).toHaveBeenCalledWith('/school-bus/crew/buses/5/trip/start', { direction: 'TO_SCHOOL' });
    expect(post).toHaveBeenCalledWith('/school-bus/crew/buses/5/children/9/board');
    expect(post).toHaveBeenCalledWith('/school-bus/crew/buses/5/location', { lat: 12.9, lng: 77.6 });
    expect(post).toHaveBeenCalledWith('/school-bus/crew/buses/5/trip/end');
  });

  it('counts children by where they are on the trip', () => {
    const bus = {
      children: [
        { id: 1, name: 'A', status: 'ON_BOARD' },
        { id: 2, name: 'B', status: 'EXPECTED' },
        { id: 3, name: 'C', status: 'ABSENT' },
        { id: 4, name: 'D', status: 'DROPPED' },
      ],
    } as CrewBus;
    expect(tripProgress(bus)).toEqual({ total: 4, onBoard: 1, dropped: 1, absent: 1, waiting: 1 });
  });

  it('ships the bus screen in Field only', () => {
    expect(ownsRoute(registry.field, 'bus-crew')).toBe(true);
    expect(ownsRoute(registry.community, 'bus-crew')).toBe(false);
  });
});
