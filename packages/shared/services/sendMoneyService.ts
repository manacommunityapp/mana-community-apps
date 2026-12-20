import { Linking } from 'react-native';

export interface RecentContact {
  id: string;
  name: string;
  initials: string;
  upi_id: string;
  avatar_color: string;
  last_amount?: number;
  last_date?: string;
}

const AVATAR_COLORS = ['#1D4ED8', '#7C3AED', '#DC2626', '#0F766E', '#D97706', '#0284C7', '#16A34A', '#DB2777'];

export interface SendPayload {
  upi_id: string;
  name: string;
  amount: number;
  note: string;
}

export const sendMoneyService = {
  buildUpiIntent(payload: SendPayload): string {
    const tr = `MANA-SEND-${Date.now()}`;
    const pn = encodeURIComponent('Mana Community Pay');
    const pa = encodeURIComponent(payload.upi_id);
    const tn = payload.note ? `&tn=${encodeURIComponent(payload.note)}` : '';
    return `upi://pay?pa=${pa}&pn=${pn}&am=${payload.amount.toFixed(2)}&cu=INR&tr=${tr}${tn}`;
  },

  buildPhonePeUrl(payload: SendPayload): string {
    const tr = `MANA-SEND-${Date.now()}`;
    const pn = encodeURIComponent('Mana Community Pay');
    const pa = encodeURIComponent(payload.upi_id);
    return `phonepe://pay?pa=${pa}&pn=${pn}&am=${payload.amount.toFixed(2)}&cu=INR&tr=${tr}`;
  },

  async pay(payload: SendPayload): Promise<void> {
    const apps = [
      sendMoneyService.buildPhonePeUrl(payload),
      `tez://upi/pay?pa=${encodeURIComponent(payload.upi_id)}&pn=${encodeURIComponent(payload.name)}&am=${payload.amount}&cu=INR`,
      `paytmmp://pay?pa=${encodeURIComponent(payload.upi_id)}&am=${payload.amount}`,
      sendMoneyService.buildUpiIntent(payload),
    ];
    for (const url of apps) {
      try {
        if (await Linking.canOpenURL(url)) {
          await Linking.openURL(url);
          return;
        }
      } catch { /* try next */ }
    }
    // Final fallback — generic UPI always works on Android
    await Linking.openURL(sendMoneyService.buildUpiIntent(payload));
  },

  extractInitials(name: string): string {
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    return name.substring(0, 2).toUpperCase();
  },

  avatarColor(name: string): string {
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
    return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
  },
};
