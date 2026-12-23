import api from './apiClient';

// ─── Types ────────────────────────────────────────────────────────────────────

export type KhataType = 'VENDOR' | 'PERSONAL';
export type TransactionKind = 'GAVE' | 'GOT';

export interface KhataParty {
  id: string;
  name: string;
  phone: string;
  type: 'CUSTOMER' | 'SUPPLIER' | 'FRIEND' | 'FAMILY';
  avatarInitials: string;
  avatarColor: string;
  balance: number;
  lastActivity: string;
  totalGave: number;
  totalGot: number;
  notes?: string;
}

export interface KhataEntry {
  id: string;
  partyId: string;
  kind: TransactionKind;
  amount: number;
  note: string;
  date: string;
  hasReceipt: boolean;
  reminderSent?: boolean;
}

export interface KhataStats {
  totalReceivable: number;
  totalPayable: number;
  netBalance: number;
  partiesWithBalance: number;
  overduePastDays: number;
}

export interface CreatePartyDto {
  name: string;
  phone: string;
  type: KhataParty['type'];
  notes?: string;
}

export interface AddEntryDto {
  partyId: string;
  kind: TransactionKind;
  amount: number;
  note: string;
}

// ─── Service ─────────────────────────────────────────────────────────────────
// The server (/api/khata) keeps vendor and personal khatas; it returns the party type as
// `type` and no avatar, so initials and colour are worked out here.

const COLORS = ['#2563EB', '#059669', '#D97706', '#7C3AED', '#DB2777', '#0891B2', '#65A30D', '#DC2626'];

const initials = (name: string) =>
  (name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?';

const colorFor = (name: string) => {
  let h = 0;
  for (const c of name || '') h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return COLORS[h % COLORS.length];
};

export function toParty(raw: any): KhataParty {
  return {
    id: String(raw?.id ?? ''),
    name: raw?.name ?? '',
    phone: raw?.phone ?? '',
    type: (raw?.type ?? raw?.partyType ?? 'CUSTOMER') as KhataParty['type'],
    avatarInitials: initials(raw?.name ?? ''),
    avatarColor: colorFor(raw?.name ?? ''),
    balance: Number(raw?.balance ?? 0),
    lastActivity: raw?.lastActivity ?? '',
    totalGave: Number(raw?.totalGave ?? 0),
    totalGot: Number(raw?.totalGot ?? 0),
    notes: raw?.notes ?? undefined,
  };
}

export function toEntry(raw: any): KhataEntry {
  return {
    id: String(raw?.id ?? ''),
    partyId: String(raw?.partyId ?? ''),
    kind: raw?.kind as TransactionKind,
    amount: Number(raw?.amount ?? 0),
    note: raw?.note ?? '',
    date: raw?.date ?? '',
    hasReceipt: Boolean(raw?.hasReceipt),
    reminderSent: Boolean(raw?.reminderSent),
  };
}

const toStats = (raw: any): KhataStats => ({
  totalReceivable: Number(raw?.totalReceivable ?? 0),
  totalPayable: Number(raw?.totalPayable ?? 0),
  netBalance: Number(raw?.netBalance ?? 0),
  partiesWithBalance: Number(raw?.partiesWithBalance ?? 0),
  overduePastDays: Number(raw?.overduePastDays ?? 0),
});

const partyBody = (dto: CreatePartyDto) => ({ name: dto.name, phone: dto.phone, partyType: dto.type, notes: dto.notes });

export const khatabookService = {
  async getVendorParties(): Promise<KhataParty[]> {
    const res = await api.get<unknown[]>('/khata/vendor/parties');
    return Array.isArray(res.data) ? res.data.map(toParty) : [];
  },

  async getVendorStats(): Promise<KhataStats> {
    return toStats((await api.get('/khata/vendor/stats')).data);
  },

  async getPersonalParties(): Promise<KhataParty[]> {
    const res = await api.get<unknown[]>('/khata/personal/parties');
    return Array.isArray(res.data) ? res.data.map(toParty) : [];
  },

  async getPersonalStats(): Promise<KhataStats> {
    return toStats((await api.get('/khata/personal/stats')).data);
  },

  async getEntries(partyId: string): Promise<KhataEntry[]> {
    const res = await api.get<unknown[]>(`/khata/parties/${partyId}/entries`);
    return Array.isArray(res.data) ? res.data.map(toEntry) : [];
  },

  async getParty(partyId: string): Promise<KhataParty> {
    return toParty((await api.get(`/khata/parties/${partyId}`)).data);
  },

  async addEntry(dto: AddEntryDto): Promise<KhataEntry> {
    const res = await api.post(`/khata/parties/${dto.partyId}/entries`, { kind: dto.kind, amount: dto.amount, note: dto.note });
    return toEntry(res.data);
  },

  async addVendorParty(dto: CreatePartyDto): Promise<KhataParty> {
    return toParty((await api.post('/khata/vendor/parties', partyBody(dto))).data);
  },

  async addPersonalParty(dto: CreatePartyDto): Promise<KhataParty> {
    return toParty((await api.post('/khata/personal/parties', partyBody(dto))).data);
  },

  async sendReminder(partyId: string): Promise<void> {
    await api.post(`/khata/parties/${partyId}/remind`);
  },
};
