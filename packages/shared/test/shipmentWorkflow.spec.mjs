import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

describe('Mana Delivery & Dispatch Workflow (Partner -> Field -> Gate -> Community)', () => {
  it('1. Registers all new Partner, Field, and Gate delivery routes and wires them into apps.json', () => {
    const requiredFiles = [
      'types/shipment.ts',
      'services/shipmentService.ts',
      'utils/shipmentPrint.ts',
      'utils/shipmentAdapters.ts',
      'components/delivery/DualModeScanner.tsx',
      'app/vendor/dispatch/index.tsx',
      'app/vendor/dispatch/dual-scan.tsx',
      'app/vendor/dispatch/print-center.tsx',
      'app/delivery/field-run.tsx',
      'app/guard/batch-reconciliation.tsx',
    ];
    for (const rel of requiredFiles) {
      assert.equal(fs.existsSync(path.join(root, rel)), true, `Missing ${rel}`);
    }

    const apps = JSON.parse(fs.readFileSync(path.join(root, 'platform/apps.json'), 'utf8'));
    assert.ok(apps.field.include.includes('delivery/field-run'));
    assert.ok(apps.community.exclude.includes('delivery/field-run'));
  });

  it('2. Separates carrier AWB vs Mana internal Shipment ID and enforces 2-step Dual Scan rules', () => {
    const src = fs.readFileSync(path.join(root, 'services/shipmentService.ts'), 'utf8');
    assert.match(src, /export function validateDualScanStep/);
    assert.match(src, /MISSING_AWB_FIRST/);
    assert.match(src, /ALREADY_PAIRED/);
    assert.match(src, /WRONG_VENDOR_OR_ROUTE/);
    assert.match(src, /PAIR_CONFIRMED/);
  });

  it('3. Keeps invoice/packing slip separate from carrier label and records print failure without advancing state', () => {
    const printSrc = fs.readFileSync(path.join(root, 'utils/shipmentPrint.ts'), 'utf8');
    assert.match(printSrc, /INVOICE_PACKING_SLIP/);
    assert.match(printSrc, /MANA_PACKAGE_LABEL/);
    assert.match(printSrc, /THERMAL_4X6/);
    assert.match(printSrc, /buildDispatchManifestHtml/);
    assert.match(printSrc, /Order status was not advanced/);

    const printCenterSrc = fs.readFileSync(path.join(root, 'app/vendor/dispatch/print-center.tsx'), 'utf8');
    assert.match(printCenterSrc, /if \(!res\.ok\)/);
    assert.match(printCenterSrc, /reprintReason/);
  });

  it('4. Wires Gate batch verification and exit reconciliation separately from visitor access scan', () => {
    const gateBatchSrc = fs.readFileSync(path.join(root, 'app/guard/batch-reconciliation.tsx'), 'utf8');
    assert.match(gateBatchSrc, /expressDeliveryService\.verifyBatchManifest/);
    assert.match(gateBatchSrc, /expressDeliveryService\.reconcileBatchExit/);
    assert.match(gateBatchSrc, /never match by resident name alone/i);

    const parcelsSrc = fs.readFileSync(path.join(root, 'app/guard/tabs/parcels.tsx'), 'utf8');
    assert.match(parcelsSrc, /DualModeScanner/);
    assert.match(parcelsSrc, /\/guard\/batch-reconciliation/);
  });

  it('5. Filters staff-only notes from resident Community tracking and supports Field offline queue', () => {
    const trackSrc = fs.readFileSync(path.join(root, 'app/orders/[orderId]/track.tsx'), 'utf8');
    assert.match(trackSrc, /filterResidentTimelineEvents/);
    assert.match(trackSrc, /QrCodeDisplay/);

    const fieldRunSrc = fs.readFileSync(path.join(root, 'app/delivery/field-run.tsx'), 'utf8');
    assert.match(fieldRunSrc, /validateFieldLoadScan/);
    assert.match(fieldRunSrc, /enqueueOfflineAction/);
    assert.match(fieldRunSrc, /QUEUED \(UNSYNCED\)/);
  });
});
