import api from './apiClient';

export interface LostFoundItem {
  id: string;
  type: 'LOST' | 'FOUND';
  title: string;
  location: string;
  date: string;
  description: string;
  reportedBy: string;
  contact: string;
  status: 'OPEN' | 'RESOLVED';
}

export interface CreateLostFoundRequest {
  type: 'LOST' | 'FOUND';
  title: string;
  location: string;
  description?: string;
  contact?: string;
}

function normalizeLostFoundItem(raw: any): LostFoundItem {
  return {
    id: String(raw.id),
    type: raw.type === 'FOUND' ? 'FOUND' : 'LOST',
    title: raw.title || 'Untitled',
    location: raw.location || 'Community Premises',
    date: raw.date || raw.dateOccurred || (raw.createdAt ? new Date(raw.createdAt).toLocaleDateString() : 'Recently'),
    description: raw.description || '',
    reportedBy: raw.reportedBy || raw.reporterName || 'Resident',
    contact: raw.contact || 'Via in-app chat',
    status: (raw.status === 'RESOLVED' || raw.status === 'CLAIMED') ? 'RESOLVED' : 'OPEN',
  };
}

const PATHS = ['/lost-found/items', '/marketplace/lost-and-found'];

/** Tries each path in turn; if none answers, the last failure is passed on. */
async function firstAnswer<T>(call: (path: string) => Promise<T>): Promise<T> {
  let failure: unknown;
  for (const path of PATHS) {
    try {
      return await call(path);
    } catch (err) {
      failure = err;
    }
  }
  throw failure;
}

export const lostFoundService = {
  async getItems(): Promise<LostFoundItem[]> {
    return firstAnswer(async path => {
      const res = await api.get<any>(path);
      const list = Array.isArray(res.data) ? res.data : (res.data?.content ?? []);
      return list.map(normalizeLostFoundItem);
    });
  },

  async createItem(data: CreateLostFoundRequest): Promise<LostFoundItem> {
    const payload = {
      title: data.title,
      type: data.type,
      location: data.location,
      description: data.description,
      contact: data.contact,
    };
    return firstAnswer(async path => normalizeLostFoundItem((await api.post<any>(path, payload)).data));
  },

  async claimItem(itemId: string): Promise<void> {
    await firstAnswer(path => api.post(`${path}/${itemId}/claim`));
  },
};
