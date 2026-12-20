import AsyncStorage from '@react-native-async-storage/async-storage';
import { educationService } from './educationService';

const KEY = 'mana.education.offline.attendance.v1';

export interface OfflineAttendanceItem {
  clientQueueId: string;
  institutionId: number;
  studentId: number;
  enrollmentId?: number;
  attendanceDate: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
  note?: string;
  queuedAt: string;
}

const ATTENDANCE_STATUSES = new Set(['PRESENT', 'ABSENT', 'LATE', 'EXCUSED']);

function isOfflineAttendanceItem(value: unknown): value is OfflineAttendanceItem {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.clientQueueId === 'string' &&
    typeof item.institutionId === 'number' &&
    typeof item.studentId === 'number' &&
    typeof item.attendanceDate === 'string' &&
    typeof item.queuedAt === 'string' &&
    typeof item.status === 'string' &&
    ATTENDANCE_STATUSES.has(item.status)
  );
}

export async function listQueuedAttendance(institutionId?: number): Promise<OfflineAttendanceItem[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Never trust stored/offline data: malformed or cross-tenant rows are dropped.
    const valid = parsed.filter(isOfflineAttendanceItem);
    return institutionId ? valid.filter((x) => x.institutionId === institutionId) : valid;
  } catch {
    return [];
  }
}

export async function enqueueAttendance(item: Omit<OfflineAttendanceItem, 'clientQueueId' | 'queuedAt'>): Promise<OfflineAttendanceItem[]> {
  const all = await listQueuedAttendance();
  const entry: OfflineAttendanceItem = {
    ...item,
    clientQueueId: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    queuedAt: new Date().toISOString(),
  };
  const next = [
    ...all.filter((x) => !(x.institutionId === item.institutionId && x.studentId === item.studentId && x.attendanceDate === item.attendanceDate)),
    entry,
  ];
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
  return next.filter((x) => x.institutionId === item.institutionId);
}

export async function flushAttendanceQueue(institutionId: number): Promise<{ syncedCount: number; remaining: number }> {
  const all = await listQueuedAttendance();
  const mine = all.filter((x) => x.institutionId === institutionId);
  if (mine.length === 0) return { syncedCount: 0, remaining: 0 };
  const result = await educationService.syncAttendanceBatch(
    institutionId,
    mine.map(({ clientQueueId, studentId, enrollmentId, attendanceDate, status, note }) => ({
      clientQueueId,
      studentId,
      ...(enrollmentId ? { enrollmentId } : {}),
      attendanceDate,
      status,
      ...(note ? { note } : {}),
    })),
  );
  const syncedIds = new Set((result.synced ?? []).map((s: any) => String(s.clientQueueId)));
  const remainingAll = all.filter((x) => x.institutionId !== institutionId || !syncedIds.has(x.clientQueueId));
  await AsyncStorage.setItem(KEY, JSON.stringify(remainingAll));
  return {
    syncedCount: Number(result.syncedCount ?? syncedIds.size),
    remaining: remainingAll.filter((x) => x.institutionId === institutionId).length,
  };
}
