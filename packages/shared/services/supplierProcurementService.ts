import api from './apiClient';

/**
 * The supplier's side of society procurement, used from Mana Partner. The server links the
 * signed-in account to the supplier record with the same mobile number and only ever returns
 * that supplier's requests for quotes, quotes and purchase orders.
 */
const BASE = '/procurement-hub/supplier';

export interface SupplierAccount {
  id: number;
  businessName: string;
  city?: string;
  verificationStatus?: string;
  communityId?: number;
}

export interface SupplierRfqItem {
  id: number;
  productName: string;
  description?: string;
  category?: string;
  unit: string;
  quantity: number;
  specifications?: string;
}

export interface SupplierQuote {
  id: number;
  rfqId: number;
  rfqNumber: string;
  rfqTitle: string;
  status: 'SUBMITTED' | 'SHORTLISTED' | 'AWARDED' | 'REJECTED' | 'WITHDRAWN' | string;
  subTotal: number;
  gstAmount: number;
  deliveryCharge: number;
  grandTotal: number;
  validUntil: string;
  deliveryDate: string;
  paymentTerms?: string;
  notes?: string;
  createdAt: string;
}

export interface SupplierRfq {
  id: number;
  rfqNumber: string;
  title: string;
  description?: string;
  status: string;
  items: SupplierRfqItem[];
  deliveryLocation?: string;
  deliveryDeadline?: string;
  quotationDeadline?: string;
  myQuote: SupplierQuote | null;
}

export interface SupplierPoLine {
  productName: string;
  unit: string;
  quantity: number;
  pricePerUnit: number;
  gstPercent: number;
  totalPrice: number;
}

export interface SupplierPurchaseOrder {
  id: number;
  poNumber: string;
  rfqNumber?: string;
  status: 'SENT' | 'ACKNOWLEDGED' | 'FULFILLED' | 'PARTIAL' | 'CANCELLED' | string;
  items: SupplierPoLine[];
  subTotal: number;
  gstAmount: number;
  deliveryCharge: number;
  grandTotal: number;
  deliveryDeadline?: string;
  deliveryAddress?: string;
  paymentTerms?: string;
  notes?: string;
  createdAt: string;
}

export interface SupplierAuction {
  rfq: SupplierRfq;
  auctionDeadline?: string | null;
  bidCount: number;
  /** The lowest bid so far; other suppliers' names are never shown. */
  lowestBid: number | null;
  myBid: number | null;
  myRank: number | null;
  won: boolean;
}

export interface QuoteLineInput {
  rfqItemId: number;
  pricePerUnit: number;
  gstPercent?: number;
  leadTimeDays?: number;
}

export interface QuoteInput {
  items: QuoteLineInput[];
  deliveryCharge?: number;
  validUntil: string;
  deliveryDate: string;
  paymentTerms?: string;
  notes?: string;
}

export interface QuoteLineState { price: string; gst: string; leadDays: string }

/** Totals the way the server prices a quote: price × quantity, plus GST per line, plus delivery. */
export function quoteTotals(
  items: { id: number; quantity: number }[],
  lines: Record<number, QuoteLineState>,
  delivery: string,
) {
  let subTotal = 0;
  let gst = 0;
  for (const item of items) {
    const line = lines[item.id];
    const price = Number(line?.price);
    if (!line?.price || !Number.isFinite(price)) continue;
    const lineTotal = price * item.quantity;
    subTotal += lineTotal;
    gst += Math.round(lineTotal * (Number(line.gst || 18) / 100) * 100) / 100;
  }
  const deliveryCharge = Number(delivery) > 0 ? Number(delivery) : 0;
  return { subTotal, gst, deliveryCharge, grandTotal: subTotal + gst + deliveryCharge };
}


/** The server's own message ("The quotation deadline has passed."), falling back to a plain one. */
export function supplierError(err: unknown, fallback: string): string {
  const data = (err as { response?: { data?: { message?: string } } })?.response?.data;
  return data?.message || fallback;
}

export const supplierProcurementService = {
  async me(): Promise<SupplierAccount[]> {
    const res = await api.get<SupplierAccount[]>(`${BASE}/me`);
    return Array.isArray(res.data) ? res.data : [];
  },

  async openRfqs(): Promise<SupplierRfq[]> {
    const res = await api.get<SupplierRfq[]>(`${BASE}/rfqs`);
    return Array.isArray(res.data) ? res.data : [];
  },

  async rfq(id: number): Promise<SupplierRfq> {
    const res = await api.get<SupplierRfq>(`${BASE}/rfqs/${id}`);
    return res.data;
  },

  async submitQuote(rfqId: number, input: QuoteInput): Promise<SupplierQuote> {
    const res = await api.post<SupplierQuote>(`${BASE}/rfqs/${rfqId}/quotes`, input);
    return res.data;
  },

  async withdrawQuote(quoteId: number): Promise<SupplierQuote> {
    const res = await api.post<SupplierQuote>(`${BASE}/quotes/${quoteId}/withdraw`);
    return res.data;
  },

  async myQuotes(): Promise<SupplierQuote[]> {
    const res = await api.get<SupplierQuote[]>(`${BASE}/quotes`);
    return Array.isArray(res.data) ? res.data : [];
  },

  async auctions(): Promise<SupplierAuction[]> {
    const res = await api.get<SupplierAuction[]>(`${BASE}/auctions`);
    return Array.isArray(res.data) ? res.data : [];
  },

  async bid(rfqId: number, bidAmount: number, deliveryDays?: number): Promise<SupplierAuction> {
    const res = await api.post<SupplierAuction>(`${BASE}/auctions/${rfqId}/bids`, { bidAmount, deliveryDays });
    return res.data;
  },

  async withdrawBid(rfqId: number): Promise<SupplierAuction> {
    const res = await api.delete<SupplierAuction>(`${BASE}/auctions/${rfqId}/bids`);
    return res.data;
  },

  async purchaseOrders(): Promise<SupplierPurchaseOrder[]> {
    const res = await api.get<SupplierPurchaseOrder[]>(`${BASE}/purchase-orders`);
    return Array.isArray(res.data) ? res.data : [];
  },

  async acknowledge(poId: number): Promise<SupplierPurchaseOrder> {
    const res = await api.post<SupplierPurchaseOrder>(`${BASE}/purchase-orders/${poId}/acknowledge`);
    return res.data;
  },
};
