import api from './apiClient';

/**
 * The society's built-in rules. Each is a real job on the server; the society admin switches it on or off
 * and tunes its timing. There is no free-form rule builder.
 */
export interface SocietyRule {
  id: 'DUES_REMINDER' | 'VISITOR_OVERSTAY' | 'HELPDESK_SLA_ESCALATION';
  name: string;
  description: string;
  enabled: boolean;
  editable: boolean;
  settings: { daysAfterDue?: number; repeatEveryDays?: number; hours?: number };
  lastRunAt: string | null;
  lastRunCount: number | null;
  lastRunLabel: string | null;
}

export interface SocietyRuleUpdate {
  enabled?: boolean;
  daysAfterDue?: number;
  repeatEveryDays?: number;
  hours?: number;
}

export const automationService = {
  async getRules(): Promise<SocietyRule[]> {
    const res = await api.get<SocietyRule[]>('/automation/rules');
    return Array.isArray(res.data) ? res.data : [];
  },

  async updateRule(id: SocietyRule['id'], change: SocietyRuleUpdate): Promise<SocietyRule[]> {
    try {
      const res = await api.put<SocietyRule[]>(`/automation/rules/${id}`, change);
      return Array.isArray(res.data) ? res.data : [];
    } catch (e: any) {
      throw new Error(e?.response?.data?.message || 'The rule was not changed.');
    }
  },
};
