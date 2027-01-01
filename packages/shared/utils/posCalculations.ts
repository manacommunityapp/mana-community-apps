export interface PosProductLike {
  id: number;
  name: string;
  emoji?: string;
  category?: string;
  barcode?: string;
  unit?: string;
  unitPrice: number;
  reorderLevel: number;
  unitsOrdered: number;
  unitsSold: number;
}

export interface PosOrderSummaryInput {
  id: number;
  code: string;
  partyName: string;
  status: string;
  paymentMethod?: string | null;
  paymentStatus?: string | null;
  items: ReadonlyArray<{ productName: string; qty: number; unitPrice: number }>;
  total: number;
}

export interface RetailBillSummary {
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  netPayable: number;
  changeAmount: number;
}

const r2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

export function availableStockOf(p: Pick<PosProductLike, 'unitsOrdered' | 'unitsSold'>): number {
  return Math.max(0, (p.unitsOrdered ?? 0) - (p.unitsSold ?? 0));
}

export function isLowStock(p: Pick<PosProductLike, 'unitsOrdered' | 'unitsSold' | 'reorderLevel'>): boolean {
  return availableStockOf(p) <= (p.reorderLevel ?? 10);
}

export function findProductByBarcode<T extends Pick<PosProductLike, 'barcode'>>(
  products: readonly T[],
  code: string,
): T | undefined {
  const needle = code.trim().toLowerCase();
  if (!needle) return undefined;
  return products.find((p) => (p.barcode ?? '').trim().toLowerCase() === needle);
}

export function computeRetailBill(params: {
  lines: ReadonlyArray<{ qty: number; unitPrice: number }>;
  discountPercent?: number;
  taxRatePercent?: number;
  tenderedAmount?: number | null;
}): RetailBillSummary {
  const subtotal = r2(params.lines.reduce((s, l) => s + Math.max(0, l.qty) * Math.max(0, l.unitPrice), 0));
  const discPct = Math.min(100, Math.max(0, params.discountPercent ?? 0));
  const taxPct = Math.min(100, Math.max(0, params.taxRatePercent ?? 0));
  const discountAmount = r2((subtotal * discPct) / 100);
  const taxableAmount = r2(Math.max(0, subtotal - discountAmount));
  const taxAmount = r2((taxableAmount * taxPct) / 100);
  const netPayable = r2(taxableAmount + taxAmount);
  const tendered = params.tenderedAmount ?? null;
  const changeAmount = tendered != null && tendered >= netPayable ? r2(tendered - netPayable) : 0;
  return { subtotal, discountAmount, taxableAmount, taxAmount, netPayable, changeAmount };
}

export function formatRetailReceiptText(order: PosOrderSummaryInput): string {
  const lines = order.items.map((i) => `${i.productName} x${i.qty} = ₹${(i.qty * i.unitPrice).toFixed(2)}`);
  return [
    `Mana Retail Receipt · ${order.code}`,
    `Customer: ${order.partyName || 'Walk-in Customer'}`,
    `Status: ${order.status} · Payment: ${order.paymentMethod || 'CASH'} (${order.paymentStatus || order.status})`,
    ...lines,
    `Total: ₹${Number(order.total ?? 0).toFixed(2)}`,
  ].join('\n');
}

export function buildWhatsAppReceiptUrl(phone: string | undefined | null, text: string): string {
  const digits = String(phone ?? '').replace(/\D/g, '');
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  const base = normalized ? `https://wa.me/${normalized}` : 'https://wa.me/';
  return `${base}?text=${encodeURIComponent(text)}`;
}

export function formatKotText(
  order: {
    id: number;
    orderNumber?: string;
    orderType?: string;
    tableNumber?: string;
    deliveryInstructions?: string;
    items?: ReadonlyArray<{ itemName: string; quantity: number }>;
  },
  restaurantName?: string,
): string {
  const items = (order.items ?? []).map((i) => `${i.quantity}x ${i.itemName}`);
  return [
    `KOT ${order.orderNumber || `#${order.id}`} · ${restaurantName || 'Restaurant'}`,
    `${order.orderType || 'DINE_IN'}${order.tableNumber ? ` · Table ${order.tableNumber}` : ''}`,
    ...items,
    order.deliveryInstructions ? `Note: ${order.deliveryInstructions}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}
