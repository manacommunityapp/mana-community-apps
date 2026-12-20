import { offlineGateEngine } from './offlineGateEngine';

/**
 * Identifies this tablet to the server, which decides the gate to record.
 * Empty on phones that have never opened the guard portal.
 */
export async function gateHeaders(): Promise<Record<string, string>> {
  const deviceId = await offlineGateEngine.getDeviceId().catch(() => null);
  return deviceId ? { 'X-Gate-Device': deviceId } : {};
}

export interface GateTablet {
  deviceId: string;
  /** Null until an admin assigns a gate. */
  gateName: string | null;
}

/** This tablet and its gate, as last confirmed by the server for this community. */
export async function getGateTablet(communityId: number | null | undefined): Promise<GateTablet> {
  const deviceId = await offlineGateEngine.getOrCreateDeviceId();
  const roster = await offlineGateEngine.getCachedRoster();
  const gateName = roster?.gateAssigned && roster.communityId === communityId ? roster.gateName : null;
  return { deviceId, gateName };
}
