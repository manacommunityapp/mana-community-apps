jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));
jest.mock('@/security', () => ({
  secureLog: { warn: jest.fn(), info: jest.fn(), security: jest.fn(), debug: jest.fn(), error: jest.fn() },
}));

import api from '@/services/apiClient';
import { vendorGstService, previewTotals, toInvoice } from '@/services/vendorGstService';

describe('vendor GST invoices', () => {
  beforeEach(() => jest.restoreAllMocks());

  it('preview matches the server split: CGST/SGST in state, IGST across, rounded total', () => {
    const lines = [
      { quantity: 2, rate: 899.5, gstRate: 5 },
      { quantity: 1, rate: 120, gstRate: 18 },
    ];
    expect(previewTotals(lines, true)).toEqual({ taxable: 1919, cgst: 55.78, sgst: 55.77, igst: 0, roundOff: 0.45, total: 2031 });
    expect(previewTotals(lines, false)).toMatchObject({ igst: 111.55, cgst: 0, total: 2031 });
  });

  it('calls /vendor/gst and turns server decimals into numbers', async () => {
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: { id: 1, grandTotal: '2031.00', lines: [{ quantity: '2.000', rate: '899.50', gstRate: '5.00' }] } } as never);
    const get = jest.spyOn(api, 'get').mockResolvedValue({ data: [] } as never);
    const inv = await vendorGstService.createInvoice({ buyerName: 'Asha', lines: [{ description: 'Kaju', quantity: 2, rate: 899.5, gstRate: 5 }] });
    await vendorGstService.listInvoices('2026-12');
    expect(post).toHaveBeenCalledWith('/vendor/gst/invoices', expect.objectContaining({ buyerName: 'Asha' }));
    expect(get).toHaveBeenCalledWith('/vendor/gst/invoices', { params: { month: '2026-12' } });
    expect(inv.grandTotal).toBe(2031);
    expect(inv.lines[0].quantity).toBe(2);
    expect(toInvoice({}).lines).toEqual([]);
  });
});
