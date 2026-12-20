import { apiClient } from './apiClient';

export type TxnType = 'BILL' | 'RECHARGE' | 'TRANSFER_SENT' | 'TRANSFER_RECEIVED' | 'INVESTMENT' | 'ENTERTAINMENT' | 'LOAN_EMI';
export type TxnStatus = 'SUCCESS' | 'PENDING' | 'FAILED';

export interface UpiTransaction {
  id: string;
  type: TxnType;
  icon: string;
  merchant: string;
  description: string;
  upi_ref: string;
  amount: number;
  date: string;      // ISO date string
  time: string;      // HH:MM
  status: TxnStatus;
  category_color: string;
  category_bg: string;
}

const TYPE_META: Record<TxnType, { icon: string; color: string; bg: string }> = {
  BILL:               { icon: '⚡', color: '#D97706', bg: '#FFFBEB' },
  RECHARGE:           { icon: '📱', color: '#0284C7', bg: '#F0F9FF' },
  TRANSFER_SENT:      { icon: '↑',  color: '#DC2626', bg: '#FEF2F2' },
  TRANSFER_RECEIVED:  { icon: '↓',  color: '#16A34A', bg: '#F0FDF4' },
  INVESTMENT:         { icon: '📈', color: '#1D4ED8', bg: '#EFF6FF' },
  ENTERTAINMENT:      { icon: '🎬', color: '#7C3AED', bg: '#F5F3FF' },
  LOAN_EMI:           { icon: '💸', color: '#0F766E', bg: '#F0FDFA' },
};

interface PaymentRecord {
  intentId: string;
  domain: string;
  orderReferenceId?: string;
  amount: number;
  status: string;
  paymentRail?: string;
  gatewayOrderId?: string;
  receiptNumber?: string;
  createdAt: string;
}

const DOMAIN_TYPE: Record<string, TxnType> = {
  MAINTENANCE_BILL: 'BILL',
  COMMUNITY_BILLING: 'BILL',
  WALLET_TOPUP: 'RECHARGE',
  EVENTS: 'ENTERTAINMENT',
  SPORTS: 'ENTERTAINMENT',
  TRIP_BOOKING: 'ENTERTAINMENT',
};

const words = (code: string) => code.charAt(0) + code.slice(1).toLowerCase().replace(/_/g, ' ');

const DONE = ['CAPTURED', 'SETTLED', 'ESCROW_HELD', 'REFUNDED', 'PARTIALLY_REFUNDED'];

/** A refunded payment is shown as two lines, money out and money back, so the totals stay right. */
function toTransactions(r: PaymentRecord): UpiTransaction[] {
  const type = DOMAIN_TYPE[r.domain] ?? 'TRANSFER_SENT';
  const status: TxnStatus = DONE.includes(r.status) ? 'SUCCESS' : r.status === 'FAILED' || r.status === 'CANCELLED' ? 'FAILED' : 'PENDING';
  const at = new Date(r.createdAt);
  const payment: UpiTransaction = {
    id: r.intentId,
    type,
    icon: TYPE_META[type].icon,
    merchant: words(r.domain),
    description: [r.orderReferenceId, r.paymentRail && words(r.paymentRail), r.status === 'PARTIALLY_REFUNDED' && 'Partly refunded']
      .filter(Boolean)
      .join(' · '),
    upi_ref: r.receiptNumber || r.gatewayOrderId || r.intentId,
    amount: -Number(r.amount),
    date: r.createdAt.split('T')[0],
    time: `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`,
    status,
    category_color: TYPE_META[type].color,
    category_bg: TYPE_META[type].bg,
  };
  if (r.status !== 'REFUNDED') return [payment];
  const meta = TYPE_META.TRANSFER_RECEIVED;
  return [
    { ...payment, id: `${r.intentId}-refund`, type: 'TRANSFER_RECEIVED', icon: meta.icon, merchant: `Refund: ${payment.merchant}`, amount: Number(r.amount), category_color: meta.color, category_bg: meta.bg },
    payment,
  ];
}

export type TxnFilter = 'ALL' | TxnType;

export const upiHistoryService = {
  async getTransactions(): Promise<UpiTransaction[]> {
    const { data } = await apiClient.get<PaymentRecord[]>('/payments/my-transactions', { params: { size: 100 } });
    return (Array.isArray(data) ? data : []).flatMap(toTransactions);
  },

  filterByType(txns: UpiTransaction[], filter: TxnFilter): UpiTransaction[] {
    if (filter === 'ALL') return txns;
    return txns.filter(t => t.type === filter);
  },

  search(txns: UpiTransaction[], query: string): UpiTransaction[] {
    if (!query.trim()) return txns;
    const q = query.toLowerCase();
    return txns.filter(t =>
      t.merchant.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      String(Math.abs(t.amount)).includes(q)
    );
  },

  getTotals(txns: UpiTransaction[]) {
    const sent = txns.filter(t => t.amount < 0 && t.status === 'SUCCESS').reduce((s, t) => s + Math.abs(t.amount), 0);
    const received = txns.filter(t => t.amount > 0 && t.status === 'SUCCESS').reduce((s, t) => s + t.amount, 0);
    return { sent, received };
  },

  TYPE_META,
};
