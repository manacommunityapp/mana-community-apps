jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn(),
  requestBackgroundPermissionsAsync: jest.fn(),
  hasStartedLocationUpdatesAsync: jest.fn(),
  startLocationUpdatesAsync: jest.fn(),
  stopLocationUpdatesAsync: jest.fn(),
  Accuracy: { High: 4 },
  ActivityType: { AutomotiveNavigation: 2 },
}));
jest.mock('expo-task-manager', () => ({ defineTask: jest.fn() }));
jest.mock('@react-native-async-storage/async-storage', () => {
  const store: Record<string, string> = {};
  return {
    __esModule: true,
    default: {
      getItem: jest.fn(async (k: string) => store[k] ?? null),
      setItem: jest.fn(async (k: string, v: string) => { store[k] = v; }),
      removeItem: jest.fn(async (k: string) => { delete store[k]; }),
    },
  };
});
jest.mock('@/security', () => ({ secureLog: { warn: jest.fn(), info: jest.fn() } }));
jest.mock('@/services/busCrewService', () => ({ busCrewService: { shareLocation: jest.fn(async () => undefined) } }));

import * as TaskManager from 'expo-task-manager';
import { busCrewService } from '@/services/busCrewService';
import { BUS_LOCATION_TASK, startBusLocationSharing, stopBusLocationSharing } from '@/services/busLocationTask';

const Location = jest.requireMock('expo-location');
type TaskFn = (body: { data?: unknown; error?: { message: string } | null }) => Promise<void>;
const task = (TaskManager.defineTask as jest.Mock).mock.calls.find((c) => c[0] === BUS_LOCATION_TASK)![1] as TaskFn;

describe('bus location in the background', () => {
  beforeEach(async () => {
    (busCrewService.shareLocation as jest.Mock).mockClear();
    Location.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' });
    Location.requestBackgroundPermissionsAsync.mockResolvedValue({ status: 'granted' });
    Location.hasStartedLocationUpdatesAsync.mockResolvedValue(false);
    Location.startLocationUpdatesAsync.mockReset().mockResolvedValue(undefined);
    Location.stopLocationUpdatesAsync.mockReset().mockResolvedValue(undefined);
    await stopBusLocationSharing();
  });

  it('starts background updates for the bus when "always" location is allowed', async () => {
    expect(await startBusLocationSharing(5)).toBe(true);
    expect(Location.startLocationUpdatesAsync).toHaveBeenCalledWith(BUS_LOCATION_TASK, expect.objectContaining({
      foregroundService: expect.objectContaining({ notificationTitle: 'School bus trip running' }),
    }));
  });

  it('falls back to sharing only while the screen is open when background location is refused', async () => {
    Location.requestBackgroundPermissionsAsync.mockResolvedValueOnce({ status: 'denied' });
    expect(await startBusLocationSharing(5)).toBe(false);
    expect(Location.startLocationUpdatesAsync).not.toHaveBeenCalled();
  });

  it('sends the latest position for the running bus, and nothing after the trip ends', async () => {
    await startBusLocationSharing(5);
    await task({ data: { locations: [
      { coords: { latitude: 12.9, longitude: 77.5, speed: 5 } },
      { coords: { latitude: 12.95, longitude: 77.6, speed: 10 } },
    ] } });
    expect(busCrewService.shareLocation).toHaveBeenCalledWith(5, { lat: 12.95, lng: 77.6, speedKmph: 36 });

    Location.hasStartedLocationUpdatesAsync.mockResolvedValueOnce(true);
    await stopBusLocationSharing();
    expect(Location.stopLocationUpdatesAsync).toHaveBeenCalledWith(BUS_LOCATION_TASK);
    await task({ data: { locations: [{ coords: { latitude: 1, longitude: 1, speed: 0 } }] } });
    expect(busCrewService.shareLocation).toHaveBeenCalledTimes(1);
  });
});
