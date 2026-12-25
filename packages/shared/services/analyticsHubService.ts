import api from '@/services/apiClient';

export interface MobileAnalyticsPage {
  key: string;
  label: string;
  description: string;
}

export interface MobileAnalyticsModule {
  key: string;
  label: string;
  group: string;
  description: string;
  scope: 'PLATFORM' | 'COMMUNITY' | 'WORKSPACE' | 'PERSONAL';
  pages: MobileAnalyticsPage[];
}

export interface MobileAnalyticsKpi {
  key: string;
  label: string;
  value: number | null;
  unit: string;
  previous: number | null;
  better: string;
  link: string | null;
}

export interface MobileAnalyticsAttention {
  key: string;
  label: string;
  count: number;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  link: string | null;
}

export interface MobileAnalyticsChart {
  key: string;
  title: string;
  type: string;
  unit: string;
  series: string[];
  points: { label: string; values: number[] }[];
}

export interface MobileAnalyticsReport {
  module: string;
  page: string;
  from: string;
  to: string;
  kpis: MobileAnalyticsKpi[];
  attention: MobileAnalyticsAttention[];
  charts: MobileAnalyticsChart[];
  notes: string[];
}

function unwrap<T>(payload: any): T {
  return payload && typeof payload === 'object' && 'data' in payload ? (payload.data as T) : (payload as T);
}

export const analyticsHubService = {
  async getModules(): Promise<MobileAnalyticsModule[]> {
    const { data } = await api.get('/analytics/hub');
    const list = unwrap<MobileAnalyticsModule[]>(data);
    return Array.isArray(list) ? list : [];
  },

  async getReport(moduleKey: string, pageKey: string, from: string, to: string): Promise<MobileAnalyticsReport> {
    const { data } = await api.get(`/analytics/hub/${encodeURIComponent(moduleKey)}/${encodeURIComponent(pageKey)}`, {
      params: { from, to },
    });
    return unwrap<MobileAnalyticsReport>(data);
  },
};
