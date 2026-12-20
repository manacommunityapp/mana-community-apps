import api from './apiClient';

export type EntryLogType = 'RESIDENT' | 'VISITOR' | 'VEHICLE' | 'STAFF' | 'DELIVERY';
export type EntryLogAction = 'ENTRY' | 'EXIT';

export interface EntryLogEntry {
  id: number;
  type: EntryLogType;
  action: EntryLogAction;
  personName: string;
  vehicleNumber?: string;
  flatNumber?: string;
  gate: string;
  timestamp: string;
  guardName?: string;
  passCode?: string;
  purpose?: string;
  photoUrl?: string;
  verificationMethod?: 'OTP' | 'FACE' | 'MANUAL' | 'QR' | 'VEHICLE';
}

export interface EntryLogFilter {
  type?: EntryLogType;
  action?: EntryLogAction;
  dateFrom?: string;
  dateTo?: string;
  gate?: string;
  page?: number;
  size?: number;
}

export interface EntryLogPage {
  content: EntryLogEntry[];
  totalElements: number;
  totalPages: number;
  page: number;
}

function passType(pass: any): EntryLogType {
  const raw = (pass.passType || 'VISITOR').toUpperCase();
  if (raw === 'DELIVERY') return 'DELIVERY';
  return raw === 'CAB' || pass.vehicleNumber ? 'VEHICLE' : 'VISITOR';
}

/** One line for each time someone actually came in or went out. A pass nobody has used yet is not an entry. */
function events(passes: any[]): EntryLogEntry[] {
  const lines: EntryLogEntry[] = [];
  for (const p of passes) {
    const base = {
      type: passType(p),
      personName: p.visitorName || 'Guest',
      vehicleNumber: p.vehicleNumber || undefined,
      flatNumber: p.flatNumber || undefined,
      passCode: p.passCode,
      purpose: p.purpose,
      photoUrl: p.visitorPhoto,
      verificationMethod: (p.passCode ? 'OTP' : 'MANUAL') as 'OTP' | 'MANUAL',
    };
    if (p.checkedInAt) {
      lines.push({ ...base, id: p.id * 2, action: 'ENTRY', timestamp: p.checkedInAt, gate: p.gateIn || '—', guardName: p.guardIn || undefined });
    }
    if (p.checkedOutAt) {
      lines.push({ ...base, id: p.id * 2 + 1, action: 'EXIT', timestamp: p.checkedOutAt, gate: p.gateOut || '—', guardName: p.guardOut || undefined });
    }
  }
  return lines.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

async function myPasses(): Promise<any[]> {
  const res = await api.get<any[]>('/visitors/mine');
  return Array.isArray(res.data) ? res.data : [];
}

export const entryLogService = {
  async getMyEntryLog(filter?: EntryLogFilter): Promise<EntryLogPage> {
    const content = events(await myPasses()).filter(
      l => (!filter?.type || l.type === filter.type) && (!filter?.action || l.action === filter.action),
    );
    return { content, totalElements: content.length, totalPages: 1, page: 0 };
  },

  /** Today's movements for this home's visitors, and who has come in and not yet left. */
  async getStats(): Promise<{ totalToday: number; currentlyInside: number; visitorEntriesToday: number }> {
    const passes = await myPasses();
    const today = new Date().toDateString();
    const todays = events(passes).filter(l => new Date(l.timestamp).toDateString() === today);
    return {
      totalToday: todays.length,
      currentlyInside: passes.filter(p => p.checkedInAt && !p.checkedOutAt).length,
      visitorEntriesToday: todays.filter(l => l.action === 'ENTRY' && l.type === 'VISITOR').length,
    };
  },
};
