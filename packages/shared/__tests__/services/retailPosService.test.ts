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
import {
  availableStockOf,
  buildWhatsAppReceiptUrl,
  computeRetailBill,
  findProductByBarcode,
  formatRetailReceiptText,
  isLowStock,
  retailPosService,
} from '@/services/retailPosService';
import { formatKotText, previewRestaurantOrder, restaurantPosService } from '@/services/restaurantPosService';

describe('mobile retail & restaurant POS services', () => {
  beforeEach(() => jest.restoreAllMocks());

  it('computes retail discount, GST, tender change and stock flags', () => {
    const bill = computeRetailBill({
      lines: [{ qty: 2, unitPrice: 120 }],
      discountPercent: 10,
      taxRatePercent: 5,
      tenderedAmount: 250,
    });
    expect(bill).toEqual({
      subtotal: 240,
      discountAmount: 24,
      taxableAmount: 216,
      taxAmount: 10.8,
      netPayable: 226.8,
      changeAmount: 23.2,
    });

    const p = { id: 1, name: 'Milk', barcode: '89011', unitPrice: 60, reorderLevel: 5, unitsOrdered: 10, unitsSold: 6 };
    expect(availableStockOf(p)).toBe(4);
    expect(isLowStock(p)).toBe(true);
    expect(findProductByBarcode([p], '89011')?.id).toBe(1);
    expect(buildWhatsAppReceiptUrl('9876543210', 'Hi')).toContain('https://wa.me/919876543210?text=');
  });

  it('formats receipt and KOT text and calls /retail/* and /food/* endpoints', async () => {
    const get = jest.spyOn(api, 'get').mockResolvedValue({ data: [] } as never);
    const post = jest.spyOn(api, 'post').mockResolvedValue({
      data: {
        id: 1,
        code: 'SO1',
        type: 'SALES',
        partyId: null,
        partyName: 'Walk-in Customer',
        orderDate: '2027-01-01',
        status: 'FULFILLED',
        items: [{ productId: 1, productName: 'Rice', qty: 1, unitPrice: 100 }],
        total: 100,
      },
    } as never);

    await retailPosService.getProducts();
    const created = await retailPosService.createOrder({ type: 'SALES', partyId: null, status: 'FULFILLED', items: [] });
    expect(get).toHaveBeenCalledWith('/retail/products');
    expect(post).toHaveBeenCalledWith('/retail/orders', expect.objectContaining({ type: 'SALES' }));
    expect(formatRetailReceiptText(created)).toContain('Walk-in Customer');

    const restPreview = previewRestaurantOrder({ lines: [{ qty: 2, unitPrice: 150 }], gstPercent: 5 });
    expect(restPreview.netPayable).toBe(315);
    expect(formatKotText({ id: 9, orderType: 'DINE_IN', tableNumber: 'T2', items: [{ itemName: 'Dosa', quantity: 2 }] }, 'Cafe')).toContain('Table T2');

    await restaurantPosService.settleOrder(9, 'UPI');
    expect(post).toHaveBeenCalledWith('/food/orders/9/settle', { paymentMethod: 'UPI' });
  });
});
