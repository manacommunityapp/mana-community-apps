jest.mock('expo-secure-store', () => ({}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => undefined),
}));
jest.mock('expo-file-system', () => ({
  Paths: { cache: '/tmp/cache' },
  File: jest.fn().mockImplementation((_dir: string, name: string) => ({
    uri: `/tmp/cache/${name}`,
    exists: false,
    delete: jest.fn(),
    create: jest.fn(),
    write: jest.fn(async () => undefined),
  })),
}));
jest.mock('@/services/apiClient', () => {
  const client = {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  };
  return { __esModule: true, default: client, apiClient: client, isServerUnreachable: jest.fn(() => false) };
});
jest.mock('@/services/storageAdapter', () => {
  const store = new Map<string, string>();
  return {
    durableStorageAdapter: {
      getItem: jest.fn(async (k: string) => store.get(k) ?? null),
      setItem: jest.fn(async (k: string, v: string) => {
        store.set(k, v);
      }),
      removeItem: jest.fn(async (k: string) => {
        store.delete(k);
      }),
    },
  };
});

import {
  computeBatchCounts,
  filterResidentTimelineEvents,
  shipmentService,
  validateDualScanStep,
  validateFieldLoadScan,
} from '@/services/shipmentService';
import {
  buildDispatchManifestHtml,
  buildShipmentDocumentHtml,
  exportOrPrintDocument,
} from '@/utils/shipmentPrint';
import type { DispatchBatchDto, FieldLoadScanItem, ShipmentDto } from '@/types/shipment';

function makeShipment(overrides: Partial<ShipmentDto> = {}): ShipmentDto {
  return {
    shipmentId: 'MN-SHP-101',
    orderId: '101',
    orderNumber: 'ORD-101',
    vendorId: 7,
    vendorName: 'Fresh Basket',
    identityMode: 'CARRIER_AWB',
    carrierCode: 'DELHIVERY',
    carrierName: 'Delhivery Surface',
    awbNumber: 'DLV998877',
    packageQrToken: 'MANA:PKG:ORD-101:101',
    packageShortCode: 'PKG-101',
    pairingState: 'UNPAIRED',
    status: 'LABEL_READY',
    orderStatus: 'PACKED',
    slaDeadlineIso: '2026-12-31T15:00:00Z',
    destinationType: 'COMMUNITY_GATE',
    recipientName: 'Ananya',
    recipientFlat: 'B-402',
    paymentMode: 'PREPAID',
    codAmount: 0,
    isPerishable: false,
    items: [
      {
        id: 'i1',
        sku: 'SKU-1',
        name: 'Organic Apples',
        quantity: 2,
        pickedQuantity: 2,
        unitPrice: 120,
        packed: true,
      },
    ],
    documents: [],
    events: [],
    attemptCount: 0,
    ...overrides,
  };
}

describe('shipmentService workflow logic', () => {
  test('enforces step 1 AWB before step 2 Package QR and detects duplicates/mismatches', () => {
    const sh = makeShipment();
    const other = makeShipment({
      shipmentId: 'MN-SHP-102',
      orderNumber: 'ORD-102',
      awbNumber: 'DLV111222',
      packageQrToken: 'MANA:PKG:ORD-102:102',
    });

    // Scanning package QR first must fail
    const pkgFirst = validateDualScanStep({
      shipment: sh,
      step: 'SCAN_AWB',
      scannedCode: sh.packageQrToken,
      allShipments: [sh, other],
    });
    expect(pkgFirst.ok).toBe(false);
    expect(pkgFirst.errorCode).toBe('MISSING_AWB_FIRST');

    // Scanning another order's AWB must fail with WRONG_VENDOR_OR_ROUTE
    const wrongOrder = validateDualScanStep({
      shipment: sh,
      step: 'SCAN_AWB',
      scannedCode: other.awbNumber!,
      allShipments: [sh, other],
    });
    expect(wrongOrder.ok).toBe(false);
    expect(wrongOrder.errorCode).toBe('WRONG_VENDOR_OR_ROUTE');

    // Step 1 valid AWB
    const step1 = validateDualScanStep({
      shipment: sh,
      step: 'SCAN_AWB',
      scannedCode: sh.awbNumber!,
      allShipments: [sh, other],
    });
    expect(step1.ok).toBe(true);
    expect(step1.nextStep).toBe('SCAN_PACKAGE_QR');

    // Scanning AWB again during step 2 must reject duplicate
    const dupAwb = validateDualScanStep({
      shipment: sh,
      step: 'SCAN_PACKAGE_QR',
      scannedCode: sh.awbNumber!,
      allShipments: [sh, other],
    });
    expect(dupAwb.ok).toBe(false);
    expect(dupAwb.errorCode).toBe('DUPLICATE_SCAN');

    // Step 2 valid package QR confirms pair
    const step2 = validateDualScanStep({
      shipment: sh,
      step: 'SCAN_PACKAGE_QR',
      scannedCode: sh.packageQrToken,
      allShipments: [sh, other],
    });
    expect(step2.ok).toBe(true);
    expect(step2.pairingState).toBe('PAIRED');
    expect(step2.nextStep).toBe('PAIR_CONFIRMED');
  });

  test('validates Field load scans (EXPECTED -> SCANNED, DUPLICATE, EXTRA)', () => {
    const items: FieldLoadScanItem[] = [
      {
        shipmentId: 'MN-SHP-101',
        orderNumber: 'ORD-101',
        primaryCode: 'DLV998877',
        packageQrToken: 'MANA:PKG:ORD-101:101',
        recipientName: 'Ananya',
        recipientFlat: 'B-402',
        codAmount: 0,
        isPerishable: false,
        loadState: 'EXPECTED',
      },
    ];

    const ok = validateFieldLoadScan(items, 'DLV998877');
    expect(ok.outcome).toBe('SCANNED');
    expect(ok.matchedShipmentId).toBe('MN-SHP-101');

    const dup = validateFieldLoadScan([{ ...items[0], loadState: 'SCANNED' }], 'DLV998877');
    expect(dup.outcome).toBe('DUPLICATE');

    const extra = validateFieldLoadScan(items, 'UNKNOWN-999');
    expect(extra.outcome).toBe('EXTRA');
  });

  test('blocks batch dispatch when any parcel is unpaired or has exceptions', () => {
    const paired = makeShipment({ pairingState: 'PAIRED' });
    const unpaired = makeShipment({ shipmentId: 'MN-SHP-102', pairingState: 'UNPAIRED' });
    expect(computeBatchCounts([paired]).readyForPickup).toBe(true);
    expect(computeBatchCounts([paired, unpaired]).readyForPickup).toBe(false);
  });

  test('filters staff-only notes from resident timeline and generates separate label/invoice/manifest HTML', () => {
    const filtered = filterResidentTimelineEvents([
      {
        id: '1',
        shipmentId: 'MN-SHP-101',
        status: 'AT_GATE',
        label: 'Arrived at Main Gate',
        actorRole: 'GATE',
        occurredAt: '2026-12-31T08:00:00Z',
        note: 'Shelf S-4 override note',
        isStaffOnly: false,
      },
      {
        id: '2',
        shipmentId: 'MN-SHP-101',
        status: 'PACKED',
        label: 'Internal QA',
        actorRole: 'PARTNER',
        occurredAt: '2026-12-31T07:00:00Z',
        isStaffOnly: true,
      },
    ]);
    expect(filtered).toHaveLength(1);
    expect(filtered[0].note).toBeUndefined();

    const sh = makeShipment();
    const labelHtml = buildShipmentDocumentHtml(sh, 'CARRIER_LABEL', 'THERMAL_4X6');
    const slipHtml = buildShipmentDocumentHtml(sh, 'INVOICE_PACKING_SLIP', 'A4');
    expect(labelHtml).toContain('DLV998877');
    expect(slipHtml).toContain('Organic Apples');
    expect(slipHtml).toContain('Do not use it in place of the scannable shipping label');

    const batch: DispatchBatchDto = {
      batchId: 'B1',
      manifestCode: 'EXP-B-4410',
      vendorId: 7,
      vendorName: 'Fresh Basket',
      routeLabel: 'Morning Slot',
      carrierName: 'Delhivery Surface',
      shipmentIds: ['MN-SHP-101'],
      requiredCount: 1,
      scannedCount: 1,
      exceptionCount: 0,
      totalCodAmount: 0,
      status: 'READY_FOR_PICKUP',
      createdAt: '2026-12-31T07:30:00Z',
    };
    const manifestHtml = buildDispatchManifestHtml(batch, [sh]);
    expect(manifestHtml).toContain('EXP-B-4410');
  });

  test('deduplicates offline queued actions by idempotencyKey and opens local HTML share sheet on export', async () => {
    await shipmentService.enqueueOfflineAction('DELIVERY_PROOF', 'MN-SHP-101', {
      idempotencyKey: 'proof-101',
      tokenOrOtp: '1234',
    });
    const q = await shipmentService.enqueueOfflineAction('DELIVERY_PROOF', 'MN-SHP-101', {
      idempotencyKey: 'proof-101',
      tokenOrOtp: '1234',
    });
    expect(q).toHaveLength(1);
    expect(q[0].syncState).toBe('PENDING_SYNC');

    const res = await exportOrPrintDocument({
      fileName: 'MN-SHP-101-label.html',
      title: 'Label MN-SHP-101',
      htmlContent: '<html><body>Label</body></html>',
      textFallback: 'MN-SHP-101',
    });
    expect(res.ok).toBe(true);
    expect(res.channel).toBe('HTML_SHARE_PRINT');
  });
});
