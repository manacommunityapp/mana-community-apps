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
import { quoteTotals, supplierError, supplierProcurementService } from '@/services/supplierProcurementService';

describe('supplierProcurementService', () => {
  beforeEach(() => jest.restoreAllMocks());

  it('uses the supplier-only endpoints, never the society admin ones', async () => {
    const get = jest.spyOn(api, 'get').mockResolvedValue({ data: [] } as never);
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: {} } as never);
    await supplierProcurementService.openRfqs();
    await supplierProcurementService.purchaseOrders();
    await supplierProcurementService.submitQuote(3, { items: [{ rfqItemId: 11, pricePerUnit: 50 }], validUntil: '2027-01-10', deliveryDate: '2027-01-05' });
    await supplierProcurementService.acknowledge(4);
    expect(get).toHaveBeenCalledWith('/procurement-hub/supplier/rfqs');
    expect(get).toHaveBeenCalledWith('/procurement-hub/supplier/purchase-orders');
    expect(post).toHaveBeenCalledWith('/procurement-hub/supplier/rfqs/3/quotes', expect.objectContaining({ items: [{ rfqItemId: 11, pricePerUnit: 50 }] }));
    expect(post).toHaveBeenCalledWith('/procurement-hub/supplier/purchase-orders/4/acknowledge');
  });

  it('bids and withdraws through the supplier auction endpoints', async () => {
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: {} } as never);
    const del = jest.spyOn(api, 'delete').mockResolvedValue({ data: {} } as never);
    await supplierProcurementService.bid(3, 4500);
    await supplierProcurementService.withdrawBid(3);
    expect(post).toHaveBeenCalledWith('/procurement-hub/supplier/auctions/3/bids', { bidAmount: 4500, deliveryDays: undefined });
    expect(del).toHaveBeenCalledWith('/procurement-hub/supplier/auctions/3/bids');
  });

  it('totals a quote the way the server does', () => {
    const totals = quoteTotals(
      [{ id: 11, quantity: 20 }, { id: 12, quantity: 5 }],
      { 11: { price: '50', gst: '18', leadDays: '2' }, 12: { price: '', gst: '18', leadDays: '3' } },
      '100',
    );
    expect(totals).toEqual({ subTotal: 1000, gst: 180, deliveryCharge: 100, grandTotal: 1280 });
  });

  it("shows the server's own error message", () => {
    expect(supplierError({ response: { data: { message: 'The quotation deadline has passed.' } } }, 'x')).toBe('The quotation deadline has passed.');
    expect(supplierError(new Error('boom'), 'Please try again.')).toBe('Please try again.');
  });
});
