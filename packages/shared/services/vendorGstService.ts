import api from './apiClient';

export interface GstProfile {
  saved: boolean;
  legalName: string | null;
  gstin: string | null;
  stateCode: string | null;
  stateName: string | null;
  address: string | null;
  invoicePrefix: string;
  gstRegistered: boolean;
}

export interface GstLine {
  description: string;
  hsnSac?: string | null;
  quantity: number;
  unit?: string | null;
  rate: number;
  taxableValue?: number;
  gstRate: number;
  cgst?: number;
  sgst?: number;
  igst?: number;
}

export interface GstInvoice {
  id: number;
  invoiceNumber: string;
  invoiceDate: string;
  documentType: 'TAX_INVOICE' | 'BILL_OF_SUPPLY';
  buyerName: string;
  buyerGstin: string | null;
  buyerPhone: string | null;
  placeOfSupply: string;
  placeOfSupplyName: string;
  b2b: boolean;
  taxableTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  roundOff: number;
  grandTotal: number;
  amountInWords: string;
  status: 'ISSUED' | 'PAID' | 'CANCELLED';
  cancelReason: string | null;
  lines: GstLine[];
}

export interface GstSummary {
  month: string;
  invoices: number;
  cancelled: number;
  b2bTaxable: number;
  b2cTaxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  invoiceValue: number;
  byRate: { gstRate: number; taxable: number; cgst: number; sgst: number; igst: number }[];
}

export const GST_RATES = [0, 5, 12, 18, 28, 3, 0.25];

const num = (v: unknown) => (v == null ? 0 : Number(v));

export function toInvoice(raw: any): GstInvoice {
  return {
    ...raw,
    taxableTotal: num(raw?.taxableTotal),
    cgstTotal: num(raw?.cgstTotal),
    sgstTotal: num(raw?.sgstTotal),
    igstTotal: num(raw?.igstTotal),
    roundOff: num(raw?.roundOff),
    grandTotal: num(raw?.grandTotal),
    lines: Array.isArray(raw?.lines)
      ? raw.lines.map((l: any) => ({ ...l, quantity: num(l.quantity), rate: num(l.rate), taxableValue: num(l.taxableValue), gstRate: num(l.gstRate), cgst: num(l.cgst), sgst: num(l.sgst), igst: num(l.igst) }))
      : [],
  };
}

/**
 * The same arithmetic the server applies, for the live preview on the new-invoice screen.
 * The server's figures on the saved invoice are the ones that count.
 */
export function previewTotals(lines: { quantity: number; rate: number; gstRate: number }[], sameState: boolean) {
  const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
  let taxable = 0, cgst = 0, sgst = 0, igst = 0;
  for (const l of lines) {
    const value = r2((l.quantity || 0) * (l.rate || 0));
    const tax = r2((value * (l.gstRate || 0)) / 100);
    if (sameState) {
      const c = r2(tax / 2);
      cgst += c;
      sgst += r2(tax - c);
    } else {
      igst += tax;
    }
    taxable += value;
  }
  const exact = r2(taxable + cgst + sgst + igst);
  const total = Math.round(exact);
  return { taxable: r2(taxable), cgst: r2(cgst), sgst: r2(sgst), igst: r2(igst), roundOff: r2(total - exact), total };
}

export const vendorGstService = {
  async getProfile(): Promise<GstProfile> {
    const res = await api.get<GstProfile>('/vendor/gst/profile');
    return res.data;
  },
  async saveProfile(p: { legalName: string; gstin?: string; stateCode?: string; address?: string; invoicePrefix?: string }): Promise<GstProfile> {
    const res = await api.put<GstProfile>('/vendor/gst/profile', p);
    return res.data;
  },
  async getStates(): Promise<Record<string, string>> {
    const res = await api.get<Record<string, string>>('/vendor/gst/states');
    return res.data ?? {};
  },
  async listInvoices(month?: string): Promise<GstInvoice[]> {
    const res = await api.get<any[]>('/vendor/gst/invoices', { params: { month } });
    return Array.isArray(res.data) ? res.data.map(toInvoice) : [];
  },
  async createInvoice(body: {
    invoiceDate?: string;
    buyerName: string;
    buyerGstin?: string;
    buyerPhone?: string;
    buyerAddress?: string;
    placeOfSupply?: string;
    lines: GstLine[];
    notes?: string;
  }): Promise<GstInvoice> {
    const res = await api.post<any>('/vendor/gst/invoices', body);
    return toInvoice(res.data);
  },
  async pdf(id: number): Promise<ArrayBuffer> {
    const res = await api.get<ArrayBuffer>(`/vendor/gst/invoices/${id}/pdf`, { responseType: 'arraybuffer' });
    return res.data;
  },
  async markPaid(id: number): Promise<GstInvoice> {
    const res = await api.post<any>(`/vendor/gst/invoices/${id}/paid`);
    return toInvoice(res.data);
  },
  async cancel(id: number, reason: string): Promise<GstInvoice> {
    const res = await api.post<any>(`/vendor/gst/invoices/${id}/cancel`, { reason });
    return toInvoice(res.data);
  },
  async summary(month?: string): Promise<GstSummary> {
    const res = await api.get<GstSummary>('/vendor/gst/summary', { params: { month } });
    const d: any = res.data ?? {};
    return {
      ...d,
      b2bTaxable: num(d.b2bTaxable), b2cTaxable: num(d.b2cTaxable), cgst: num(d.cgst), sgst: num(d.sgst),
      igst: num(d.igst), invoiceValue: num(d.invoiceValue),
      byRate: Array.isArray(d.byRate) ? d.byRate.map((r: any) => ({ gstRate: num(r.gstRate), taxable: num(r.taxable), cgst: num(r.cgst), sgst: num(r.sgst), igst: num(r.igst) })) : [],
    };
  },
};
