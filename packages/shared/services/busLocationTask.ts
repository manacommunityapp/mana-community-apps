import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { busCrewService } from '@/services/busCrewService';
import { secureLog } from '@/security';

/**
 * Shares the school bus's position with parents while a trip runs, also when the driver's phone
 * is locked or another app is open. Only Mana Field is built with background location; elsewhere
 * starting it fails (as on web) and the trip screen falls back to sharing while it is open.
 */
export const BUS_LOCATION_TASK = 'mana-bus-location';
const ACTIVE_BUS_KEY = 'mana_bus_trip_active_bus';

// Task definitions must be at module scope so a relaunch in the background finds them.
TaskManager.defineTask(BUS_LOCATION_TASK, async ({ data, error }) => {
  if (error) {
    secureLog.warn('[BusLocation] background update failed', error.message);
    return;
  }
  const locations = (data as { locations?: Location.LocationObject[] } | undefined)?.locations;
  const latest = locations?.[locations.length - 1];
  if (!latest) return;
  const busId = Number(await AsyncStorage.getItem(ACTIVE_BUS_KEY));
  if (!Number.isFinite(busId) || busId <= 0) return;
  const { latitude, longitude, speed } = latest.coords;
  await busCrewService
    .shareLocation(busId, {
      lat: latitude,
      lng: longitude,
      speedKmph: speed != null && speed >= 0 ? Math.round(speed * 3.6) : undefined,
    })
    .catch(() => undefined);
});

/** @return true when background sharing started; false means share only while the screen is open. */
export async function startBusLocationSharing(busId: number): Promise<boolean> {
  try {
    const fg = await Location.requestForegroundPermissionsAsync();
    if (fg.status !== 'granted') return false;
    const bg = await Location.requestBackgroundPermissionsAsync();
    if (bg.status !== 'granted') return false;
    await AsyncStorage.setItem(ACTIVE_BUS_KEY, String(busId));
    if (await Location.hasStartedLocationUpdatesAsync(BUS_LOCATION_TASK)) return true;
    await Location.startLocationUpdatesAsync(BUS_LOCATION_TASK, {
      accuracy: Location.Accuracy.High,
      timeInterval: 15_000,
      distanceInterval: 50,
      pausesUpdatesAutomatically: false,
      activityType: Location.ActivityType.AutomotiveNavigation,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: 'School bus trip running',
        notificationBody: 'Sharing the bus location with parents until you finish the trip.',
      },
    });
    return true;
  } catch (e) {
    secureLog.warn('[BusLocation] could not start background sharing', (e as Error)?.message);
    await AsyncStorage.removeItem(ACTIVE_BUS_KEY).catch(() => undefined);
    return false;
  }
}

export async function stopBusLocationSharing(): Promise<void> {
  await AsyncStorage.removeItem(ACTIVE_BUS_KEY).catch(() => undefined);
  try {
    if (await Location.hasStartedLocationUpdatesAsync(BUS_LOCATION_TASK)) {
      await Location.stopLocationUpdatesAsync(BUS_LOCATION_TASK);
    }
  } catch {
    // Already stopped.
  }
}
