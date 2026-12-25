import api from './apiClient';
import type { NotificationDto } from '@/types/api';

export type NotificationPriority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type NotificationCategory =
  | 'SAFETY'
  | 'FINANCE'
  | 'COMMUNITY'
  | 'SPORTS'
  | 'FOOD'
  | 'VISITORS'
  | 'HELPDESK'
  | 'EVENTS'
  | 'OTHER';

export interface NotificationPreferences {
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  dailyDigestEnabled: boolean;
  dailyDigestTime: string;
  categorySettings: Record<NotificationCategory, { push: boolean; inApp: boolean }>;
}

export interface NotificationPage {
  content: NotificationDto[];
  totalElements: number;
  totalPages: number;
  number: number;
}


export function inferPriority(type: string): NotificationPriority {
  const t = type?.toUpperCase() ?? '';
  if (t.includes('SAFETY') || t.includes('EMERGENCY') || t.includes('SOS') || t.includes('FIRE') || t.includes('MEDICAL'))
    return 'CRITICAL';
  if (t.includes('PAYMENT') || t.includes('FINANCE') || t.includes('INVOICE') || t.includes('OVERDUE') || t.includes('SECURITY'))
    return 'HIGH';
  if (t.includes('BOOKING') || t.includes('VISITOR') || t.includes('HELPDESK') || t.includes('EVENT') || t.includes('SPORTS'))
    return 'MEDIUM';
  return 'LOW';
}

export function inferCategory(type: string): NotificationCategory {
  const t = type?.toUpperCase() ?? '';
  if (t.includes('SAFETY') || t.includes('EMERGENCY') || t.includes('SOS')) return 'SAFETY';
  if (t.includes('PAYMENT') || t.includes('FINANCE') || t.includes('INVOICE') || t.includes('BILLING')) return 'FINANCE';
  if (t.includes('SPORTS') || t.includes('TOURNAMENT') || t.includes('MATCH')) return 'SPORTS';
  if (t.includes('FOOD') || t.includes('ORDER') || t.includes('DELIVERY')) return 'FOOD';
  if (t.includes('VISITOR') || t.includes('GATE') || t.includes('ENTRY')) return 'VISITORS';
  if (t.includes('HELPDESK') || t.includes('TICKET') || t.includes('WORK_ORDER')) return 'HELPDESK';
  if (t.includes('EVENT') || t.includes('COMMUNITY') || t.includes('POST') || t.includes('MESSAGE')) return 'COMMUNITY';
  if (t.includes('AUCTION') || t.includes('MARKETPLACE') || t.includes('SERVICE')) return 'OTHER';
  return 'OTHER';
}

export const notificationService = {
  async getAll(page = 0): Promise<NotificationPage> {
    const res = await api.get<NotificationPage>('/notifications', { params: { page, size: 50 } });
    return res.data;
  },

  async getUnreadCount(): Promise<number> {
    const res = await api.get<{ count: number }>('/notifications/unread-count');
    return res.data?.count ?? 0;
  },

  async markRead(id: number): Promise<void> {
    await api.put(`/notifications/${id}/read`, {});
  },

  async markAllRead(): Promise<void> {
    await api.put('/notifications/read-all', {});
  },

};
