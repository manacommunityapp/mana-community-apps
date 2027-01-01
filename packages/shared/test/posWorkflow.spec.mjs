import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  availableStockOf,
  buildWhatsAppReceiptUrl,
  computeRetailBill,
  findProductByBarcode,
  formatKotText,
  formatRetailReceiptText,
  isLowStock,
} from '../utils/posCalculations.ts';

const mobileRoot = path.resolve(import.meta.dirname, '..', '..', '..');

describe('Mobile Retail & Restaurant POS Spec', () => {
  it('computes discount, GST, net payable, tender change, barcode match and low-stock state', () => {
    const bill = computeRetailBill({
      lines: [{ qty: 2, unitPrice: 120 }],
      discountPercent: 10,
      taxRatePercent: 5,
      tenderedAmount: 250,
    });
    assert.deepEqual(bill, {
      subtotal: 240,
      discountAmount: 24,
      taxableAmount: 216,
      taxAmount: 10.8,
      netPayable: 226.8,
      changeAmount: 23.2,
    });

    const p = { id: 1, name: 'Milk', barcode: '89011', unitPrice: 60, reorderLevel: 5, unitsOrdered: 10, unitsSold: 6 };
    assert.equal(availableStockOf(p), 4);
    assert.equal(isLowStock(p), true);
    assert.equal(findProductByBarcode([p], ' 89011 ')?.id, 1);
    assert.ok(buildWhatsAppReceiptUrl('9876543210', 'Bill').startsWith('https://wa.me/919876543210?text='));
  });

  it('formats retail receipt and restaurant KOT cleanly', () => {
    const receipt = formatRetailReceiptText({
      id: 1,
      code: 'SO-1',
      partyName: 'Walk-in Customer',
      status: 'FULFILLED',
      paymentMethod: 'UPI',
      paymentStatus: 'PAID',
      items: [{ productName: 'Rice', qty: 1, unitPrice: 100 }],
      total: 100,
    });
    assert.ok(receipt.includes('SO-1'));
    assert.ok(receipt.includes('Walk-in Customer'));

    const kot = formatKotText(
      { id: 9, orderType: 'DINE_IN', tableNumber: 'T3', deliveryInstructions: 'Less spicy', items: [{ itemName: 'Dosa', quantity: 2 }] },
      'Club Bistro',
    );
    assert.ok(kot.includes('Table T3'));
    assert.ok(kot.includes('Less spicy'));
  });

  it('generates POS routes in partner and manage apps, and excludes them from community app', () => {
    assert.ok(fs.existsSync(path.join(mobileRoot, 'apps/partner/app/pos/retail.tsx')));
    assert.ok(fs.existsSync(path.join(mobileRoot, 'apps/partner/app/pos/restaurant.tsx')));
    assert.ok(fs.existsSync(path.join(mobileRoot, 'apps/manage/app/pos/retail.tsx')));
    assert.ok(fs.existsSync(path.join(mobileRoot, 'apps/manage/app/pos/restaurant.tsx')));
    assert.equal(fs.existsSync(path.join(mobileRoot, 'apps/community/app/pos/retail.tsx')), false);
  });
});
