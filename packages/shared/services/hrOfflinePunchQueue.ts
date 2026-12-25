import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Offline check-in on the employee's phone. A punch that cannot reach the server is kept here with the
 * time it was made, the location and the selfie (a file the screen copied out of the camera cache), and
 * sent later. The server keeps the original time, refuses one more than a day old, and records a punch
 * once even if it is sent twice (offlinePunchId).
 */

export type PunchType = 'CLOCK_IN' | 'CLOCK_OUT';

export interface QueuedPunch {
  id: string;
  orgId: number;
  communityId: number;
  type: PunchType;
  /** Local wall-clock time on the phone, yyyy-MM-ddTHH:mm:ss (the server's zone). */
  capturedAt: string;
  latitude: number;
  longitude: number;
  photoUri: string;
  status: 'PENDING' | 'FAILED';
  error?: string;
}

export interface SyncDeps {
  /** Uploads the selfie and returns its media id. */
  upload: (p: QueuedPunch) => Promise<string>;
  readBase64: (uri: string) => Promise<string | undefined>;
  checkIn: (orgId: number, body: Record<string, unknown>) => Promise<unknown>;
  checkOut: (orgId: number, body: Record<string, unknown>) => Promise<unknown>;
  removePhoto: (uri: string) => Promise<void>;
}

export interface SyncOutcome {
  synced: number;
  failed: number;
  /** Still waiting for a connection. */
  waiting: number;
}

export const QUEUE_KEY = 'hrm_offline_punches';
export const LAST_ORG_KEY = 'hrm_last_punch_org';

/** An error with no server reply: the phone is offline or the server is unreachable. */
export function isNetworkError(err: any): boolean {
  if (!err) return false;
  if (err.response) return false;
  return err.code === 'ERR_NETWORK' || err.code === 'ECONNABORTED' || !!err.request
    || /network|timeout|offline/i.test(String(err.message ?? ''));
}

export function localDateTime(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

export function newPunchId(now = Date.now()): string {
  return `ofp-${now.toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function loadQueue(): Promise<QueuedPunch[]> {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    const list = raw ? (JSON.parse(raw) as QueuedPunch[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

async function saveQueue(list: QueuedPunch[]): Promise<void> {
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(list));
}

export async function enqueuePunch(p: Omit<QueuedPunch, 'status'>): Promise<QueuedPunch[]> {
  const list = await loadQueue();
  const next = [...list, { ...p, status: 'PENDING' as const }];
  await saveQueue(next);
  return next;
}

/** Drops a punch the server refused, after the employee has seen why. */
export async function dismissPunch(id: string, removePhoto?: (uri: string) => Promise<void>): Promise<QueuedPunch[]> {
  const list = await loadQueue();
  const gone = list.find((p) => p.id === id);
  if (gone && removePhoto) await removePhoto(gone.photoUri).catch(() => undefined);
  const next = list.filter((p) => p.id !== id);
  await saveQueue(next);
  return next;
}

let syncing: Promise<SyncOutcome> | null = null;

/**
 * Sends waiting punches, oldest first (a check-out after its check-in). Stops at the first network error
 * and keeps the rest; a punch the server refuses is kept as FAILED with the server's reason.
 */
export function syncQueue(deps: SyncDeps): Promise<SyncOutcome> {
  if (syncing) return syncing;
  syncing = (async () => {
    const list = [...(await loadQueue())].sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));
    const outcome: SyncOutcome = { synced: 0, failed: 0, waiting: 0 };
    const keep: QueuedPunch[] = [];
    let offline = false;
    for (const p of list) {
      if (p.status !== 'PENDING' || offline) {
        if (p.status === 'PENDING') outcome.waiting++;
        keep.push(p);
        continue;
      }
      try {
        const mediaId = await deps.upload(p);
        const body = {
          latitude: p.latitude,
          longitude: p.longitude,
          source: 'SELFIE',
          selfieMediaId: mediaId,
          selfieBase64: await deps.readBase64(p.photoUri),
          capturedAt: p.capturedAt,
          offlinePunchId: p.id,
        };
        if (p.type === 'CLOCK_IN') await deps.checkIn(p.orgId, body);
        else await deps.checkOut(p.orgId, body);
        outcome.synced++;
        await deps.removePhoto(p.photoUri).catch(() => undefined);
      } catch (err: any) {
        if (isNetworkError(err)) {
          offline = true;
          outcome.waiting++;
          keep.push(p);
        } else {
          outcome.failed++;
          keep.push({
            ...p,
            status: 'FAILED',
            error: err?.response?.data?.message || err?.message || 'The server refused this punch.',
          });
        }
      }
    }
    await saveQueue(keep);
    return outcome;
  })().finally(() => {
    syncing = null;
  });
  return syncing;
}
