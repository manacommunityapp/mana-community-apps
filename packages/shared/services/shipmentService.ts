import { apiClient } from './apiClient';
import { durableStorageAdapter } from './storageAdapter';
import type {
  CarrierConfig,
  DispatchBatchDto,
  FieldDeliveryProofRequest,
  FieldFailedAttemptRequest,
  FieldLoadScanItem,
  PairingState,
  PrintPaperFormat,
  QueuedShipmentAction,
  ScannerInputMode,
  ShipmentDocumentKind,
  ShipmentDto,
  ShipmentScanEvent,
  ShipmentStatus,
} from '@/types/shipment';

const OFFLINE_QUEUE_KEY = '@mana/shipment_offline_queue_v1';

export const DEFAULT_CARRIER_CONFIGS: Record<string, CarrierConfig> = {
  MANA_INTERNAL: {
    carrierCode: 'MANA_INTERNAL',
    carrierName: 'Mana Community Route',
    supportedFormats: ['THERMAL_4X6', 'A4'],
    requiresPaperHandoverCopy: false,
    requiresAwbBeforePackageScan: true,
  },
  DELHIVERY: {
    carrierCode: 'DELHIVERY',
    carrierName: 'Delhivery Surface',
    supportedFormats: ['THERMAL_4X6', 'A4'],
    requiresPaperHandoverCopy: true,
    requiresAwbBeforePackageScan: true,
  },
  BLUEDART: {
    carrierCode: 'BLUEDART',
    carrierName: 'Blue Dart Express',
    supportedFormats: ['THERMAL_4X6', 'A4'],
    requiresPaperHandoverCopy: true,
    requiresAwbBeforePackageScan: true,
  },
  EKART: {
    carrierCode: 'EKART',
    carrierName: 'Ekart Logistics',
    supportedFormats: ['THERMAL_4X6'],
    requiresPaperHandoverCopy: false,
    requiresAwbBeforePackageScan: true,
  },
};

export interface DualScanValidationResult {
  ok: boolean;
  nextStep: 'SCAN_AWB' | 'SCAN_PACKAGE_QR' | 'PAIR_CONFIRMED';
  pairingState: PairingState;
  codeCategory?: 'AWB_OR_SHIPMENT' | 'PACKAGE_QR';
  errorCode?:
    | 'MALFORMED_CODE'
    | 'WRONG_ORDER_OR_AWB'
    | 'ALREADY_PAIRED'
    | 'WRONG_VENDOR_OR_ROUTE'
    | 'MISSING_AWB_FIRST'
    | 'DUPLICATE_SCAN';
  message: string;
}

/**
 * Validates step-by-step Dual Scan (`Scan AWB / Mana Shipment ID` -> `Scan Package QR`)
 * so two codes are never conflated into one ambiguous scan.
 */
export function validateDualScanStep(params: {
  shipment: ShipmentDto;
  step: 'SCAN_AWB' | 'SCAN_PACKAGE_QR';
  scannedCode: string;
  allShipments?: ShipmentDto[];
}): DualScanValidationResult {
  const raw = params.scannedCode.trim();
  if (!raw || raw.length < 4) {
    return {
      ok: false,
      nextStep: params.step,
      pairingState: params.shipment.pairingState,
      errorCode: 'MALFORMED_CODE',
      message: 'Malformed or unreadable code. Re-scan or enter the full code manually.',
    };
  }

  const normalized = raw.toUpperCase();
  const expectedPrimary = (
    params.shipment.identityMode === 'CARRIER_AWB'
      ? params.shipment.awbNumber || params.shipment.shipmentId
      : params.shipment.shipmentId
  ).toUpperCase();
  const expectedPackageQr = params.shipment.packageQrToken.toUpperCase();

  if (params.shipment.pairingState === 'PAIRED') {
    return {
      ok: false,
      nextStep: 'PAIR_CONFIRMED',
      pairingState: 'DUPLICATE',
      errorCode: 'ALREADY_PAIRED',
      message: `Shipment ${params.shipment.shipmentId} is already paired. Move to the next parcel.`,
    };
  }

  if (params.step === 'SCAN_AWB') {
    if (normalized === expectedPackageQr) {
      return {
        ok: false,
        nextStep: 'SCAN_AWB',
        pairingState: 'MISMATCH',
        errorCode: 'MISSING_AWB_FIRST',
        message: 'Scan the shipping label AWB or Mana Shipment ID first, then scan the package QR.',
      };
    }

    if (params.allShipments) {
      const other = params.allShipments.find(
        (s) =>
          s.shipmentId !== params.shipment.shipmentId &&
          ((s.awbNumber && s.awbNumber.toUpperCase() === normalized) ||
            s.shipmentId.toUpperCase() === normalized),
      );
      if (other) {
        return {
          ok: false,
          nextStep: 'SCAN_AWB',
          pairingState: 'MISMATCH',
          errorCode: 'WRONG_VENDOR_OR_ROUTE',
          message: `Code belongs to order ${other.orderNumber} (${other.vendorName}), not ${params.shipment.orderNumber}.`,
        };
      }
    }

    if (normalized !== expectedPrimary) {
      return {
        ok: false,
        nextStep: 'SCAN_AWB',
        pairingState: 'MISMATCH',
        errorCode: 'WRONG_ORDER_OR_AWB',
        message: `Expected ${expectedPrimary}, but scanned ${normalized}. Check the label on the parcel.`,
      };
    }

    return {
      ok: true,
      nextStep: 'SCAN_PACKAGE_QR',
      pairingState: 'AWB_SCANNED',
      codeCategory: 'AWB_OR_SHIPMENT',
      message: `Primary ID ${expectedPrimary} verified. Now scan the unique Package QR.`,
    };
  }

  // Step 2: SCAN_PACKAGE_QR
  if (normalized === expectedPrimary) {
    return {
      ok: false,
      nextStep: 'SCAN_PACKAGE_QR',
      pairingState: 'DUPLICATE',
      errorCode: 'DUPLICATE_SCAN',
      message: 'You scanned the shipping label AWB again. Now scan the unique Package QR on the pouch.',
    };
  }

  if (params.allShipments) {
    const usedElsewhere = params.allShipments.find(
      (s) =>
        s.shipmentId !== params.shipment.shipmentId &&
        s.packageQrToken.toUpperCase() === normalized,
    );
    if (usedElsewhere) {
      return {
        ok: false,
        nextStep: 'SCAN_PACKAGE_QR',
        pairingState: 'DUPLICATE',
        errorCode: 'ALREADY_PAIRED',
        message: `Package QR ${normalized} is already assigned to ${usedElsewhere.orderNumber}.`,
      };
    }
  }

  if (normalized !== expectedPackageQr) {
    return {
      ok: false,
      nextStep: 'SCAN_PACKAGE_QR',
      pairingState: 'MISMATCH',
      errorCode: 'WRONG_ORDER_OR_AWB',
      message: `Package QR mismatch. Expected ${expectedPackageQr}, got ${normalized}.`,
    };
  }

  return {
    ok: true,
    nextStep: 'PAIR_CONFIRMED',
    pairingState: 'PAIRED',
    codeCategory: 'PACKAGE_QR',
    message: `Pair confirmed: ${expectedPrimary} ↔ ${expectedPackageQr}`,
  };
}

export interface LoadScanReconcileResult {
  matchedShipmentId?: string;
  outcome: 'SCANNED' | 'DUPLICATE' | 'EXTRA' | 'MALFORMED';
  message: string;
}

export function validateFieldLoadScan(
  items: FieldLoadScanItem[],
  scannedCode: string,
): LoadScanReconcileResult {
  const code = scannedCode.trim().toUpperCase();
  if (!code || code.length < 4) {
    return { outcome: 'MALFORMED', message: 'Invalid or empty barcode/QR.' };
  }

  const found = items.find(
    (item) =>
      item.shipmentId.toUpperCase() === code ||
      item.primaryCode.toUpperCase() === code ||
      item.packageQrToken.toUpperCase() === code ||
      item.orderNumber.toUpperCase() === code,
  );

  if (!found) {
    return {
      outcome: 'EXTRA',
      message: `Code ${code} is not on your assigned route. Flagged as Extra — do not load without dispatch check.`,
    };
  }

  if (found.loadState === 'SCANNED') {
    return {
      matchedShipmentId: found.shipmentId,
      outcome: 'DUPLICATE',
      message: `${found.orderNumber} (${found.recipientFlat}) is already scanned into this run.`,
    };
  }

  return {
    matchedShipmentId: found.shipmentId,
    outcome: 'SCANNED',
    message: `Loaded ${found.orderNumber} · ${found.recipientFlat}`,
  };
}

export function computeBatchCounts(shipments: ShipmentDto[]): {
  requiredCount: number;
  scannedCount: number;
  exceptionCount: number;
  readyForPickup: boolean;
} {
  const requiredCount = shipments.length;
  const scannedCount = shipments.filter((s) => s.pairingState === 'PAIRED').length;
  const exceptionCount = shipments.filter(
    (s) =>
      s.pairingState === 'MISMATCH' ||
      s.pairingState === 'DUPLICATE' ||
      s.status === 'ON_HOLD' ||
      s.status === 'DISPUTED',
  ).length;
  return {
    requiredCount,
    scannedCount,
    exceptionCount,
    readyForPickup: requiredCount > 0 && scannedCount === requiredCount && exceptionCount === 0,
  };
}

/** Filters internal staff-only notes and sensitive fields before rendering resident timelines. */
export function filterResidentTimelineEvents(events: ShipmentScanEvent[]): ShipmentScanEvent[] {
  return events
    .filter((ev) => !ev.isStaffOnly)
    .map((ev) => ({
      ...ev,
      note: ev.note && !/awb|override|staff|crate|shelf/i.test(ev.note) ? ev.note : undefined,
    }));
}

function makeIdempotencyKey(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export const shipmentService = {
  getCarrierConfig(carrierCode?: string): CarrierConfig {
    if (!carrierCode) return DEFAULT_CARRIER_CONFIGS.MANA_INTERNAL;
    return DEFAULT_CARRIER_CONFIGS[carrierCode.toUpperCase()] ?? {
      carrierCode: carrierCode.toUpperCase(),
      carrierName: carrierCode,
      supportedFormats: ['THERMAL_4X6', 'A4'],
      requiresPaperHandoverCopy: false,
      requiresAwbBeforePackageScan: true,
    };
  },

  async getVendorShipments(vendorId?: number): Promise<ShipmentDto[]> {
    const qs = vendorId ? `?vendorId=${vendorId}` : '';
    const res = await apiClient.get<ShipmentDto[]>(`/v1/shipments/vendor${qs}`);
    return Array.isArray(res.data) ? res.data : [];
  },

  async getShipmentByOrder(orderId: string): Promise<ShipmentDto | null> {
    try {
      const res = await apiClient.get<ShipmentDto>(`/v1/shipments/orders/${encodeURIComponent(orderId)}`);
      return res.data ?? null;
    } catch {
      return null;
    }
  },

  async confirmOrder(shipmentId: string): Promise<ShipmentDto> {
    const res = await apiClient.post<ShipmentDto>(`/v1/shipments/${encodeURIComponent(shipmentId)}/confirm`);
    return res.data;
  },

  async rejectOrFlagOrder(shipmentId: string, action: 'REJECT' | 'STOCK_ISSUE', reason: string): Promise<ShipmentDto> {
    const res = await apiClient.post<ShipmentDto>(`/v1/shipments/${encodeURIComponent(shipmentId)}/flag`, {
      action,
      reason,
    });
    return res.data;
  },

  async savePackChecklist(
    shipmentId: string,
    packedItemIds: string[],
    coldChainVerified: boolean,
  ): Promise<ShipmentDto> {
    const res = await apiClient.post<ShipmentDto>(`/v1/shipments/${encodeURIComponent(shipmentId)}/pack`, {
      packedItemIds,
      coldChainVerified,
    });
    return res.data;
  },

  async generatePaperwork(
    shipmentId: string,
    documentKind: ShipmentDocumentKind,
    format: PrintPaperFormat,
  ): Promise<ShipmentDto> {
    const res = await apiClient.post<ShipmentDto>(`/v1/shipments/${encodeURIComponent(shipmentId)}/documents`, {
      documentKind,
      format,
    });
    return res.data;
  },

  async recordPrintEvent(params: {
    shipmentId: string;
    documentKind: ShipmentDocumentKind;
    format: PrintPaperFormat;
    copies: number;
    reprintReason?: string;
  }): Promise<ShipmentDto> {
    const res = await apiClient.post<ShipmentDto>(
      `/v1/shipments/${encodeURIComponent(params.shipmentId)}/print-events`,
      {
        documentKind: params.documentKind,
        format: params.format,
        copies: params.copies,
        reprintReason: params.reprintReason,
      },
    );
    return res.data;
  },

  async pairDualScan(params: {
    shipmentId: string;
    awbOrShipmentCode: string;
    packageQrToken: string;
    scannerMode: ScannerInputMode;
    overrideReason?: string;
  }): Promise<ShipmentDto> {
    const res = await apiClient.post<ShipmentDto>(
      `/v1/shipments/${encodeURIComponent(params.shipmentId)}/pair-scan`,
      {
        awbOrShipmentCode: params.awbOrShipmentCode,
        packageQrToken: params.packageQrToken,
        scannerMode: params.scannerMode,
        overrideReason: params.overrideReason,
        idempotencyKey: makeIdempotencyKey('pair'),
      },
    );
    return res.data;
  },

  async createDispatchBatch(params: {
    shipmentIds: string[];
    carrierCode: string;
    routeLabel: string;
  }): Promise<DispatchBatchDto> {
    const res = await apiClient.post<DispatchBatchDto>('/v1/shipments/batches', {
      ...params,
      idempotencyKey: makeIdempotencyKey('batch'),
    });
    return res.data;
  },

  async confirmCourierHandover(params: {
    batchId: string;
    pickupAgentName: string;
    pickupAgentDeviceId?: string;
    notes?: string;
  }): Promise<DispatchBatchDto> {
    const res = await apiClient.post<DispatchBatchDto>(
      `/v1/shipments/batches/${encodeURIComponent(params.batchId)}/handover`,
      {
        pickupAgentName: params.pickupAgentName,
        pickupAgentDeviceId: params.pickupAgentDeviceId,
        notes: params.notes,
        idempotencyKey: makeIdempotencyKey('handover'),
      },
    );
    return res.data;
  },

  async intakeReturnRto(params: {
    shipmentId: string;
    condition: 'SEALED' | 'OPENED' | 'DAMAGED';
    notes: string;
  }): Promise<ShipmentDto> {
    const res = await apiClient.post<ShipmentDto>(
      `/v1/shipments/${encodeURIComponent(params.shipmentId)}/return-intake`,
      params,
    );
    return res.data;
  },

  async getFieldDeliveryRun(): Promise<FieldLoadScanItem[]> {
    const res = await apiClient.get<FieldLoadScanItem[]>('/v1/shipments/field/run');
    return Array.isArray(res.data) ? res.data : [];
  },

  async recordFieldLoadScan(
    shipmentId: string,
    scannedCode: string,
    scannerMode: ScannerInputMode,
  ): Promise<FieldLoadScanItem> {
    const res = await apiClient.post<FieldLoadScanItem>('/v1/shipments/field/load-scan', {
      shipmentId,
      scannedCode,
      scannerMode,
      idempotencyKey: makeIdempotencyKey('load'),
    });
    return res.data;
  },

  async submitFieldDeliveryProof(req: FieldDeliveryProofRequest): Promise<{ status: ShipmentStatus; synced: boolean }> {
    const res = await apiClient.post<{ status: ShipmentStatus }>('/v1/shipments/field/deliver', req);
    return { status: res.data?.status ?? 'DELIVERED', synced: true };
  },

  async submitFieldFailedAttempt(req: FieldFailedAttemptRequest): Promise<{ status: ShipmentStatus; synced: boolean }> {
    const res = await apiClient.post<{ status: ShipmentStatus }>('/v1/shipments/field/failed-attempt', req);
    return { status: res.data?.status ?? 'FAILED_ATTEMPT', synced: true };
  },

  async getOfflineQueue(): Promise<QueuedShipmentAction[]> {
    try {
      const raw = await durableStorageAdapter.getItem(OFFLINE_QUEUE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  async enqueueOfflineAction(
    actionType: QueuedShipmentAction['actionType'],
    shipmentId: string,
    payload: Record<string, unknown>,
  ): Promise<QueuedShipmentAction[]> {
    const current = await this.getOfflineQueue();
    const idempotencyKey =
      typeof payload.idempotencyKey === 'string'
        ? payload.idempotencyKey
        : makeIdempotencyKey(actionType.toLowerCase());
    if (current.some((q) => q.idempotencyKey === idempotencyKey)) {
      return current;
    }
    const next: QueuedShipmentAction[] = [
      ...current,
      {
        id: idempotencyKey,
        idempotencyKey,
        actionType,
        shipmentId,
        payload,
        syncState: 'PENDING_SYNC',
        createdAt: new Date().toISOString(),
      },
    ];
    await durableStorageAdapter.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(next));
    return next;
  },

  async syncOfflineQueue(): Promise<{ synced: number; failed: number; queue: QueuedShipmentAction[] }> {
    const queue = await this.getOfflineQueue();
    let synced = 0;
    let failed = 0;
    const updated: QueuedShipmentAction[] = [];

    for (const item of queue) {
      if (item.syncState === 'SYNCED') continue;
      try {
        if (item.actionType === 'DELIVERY_PROOF') {
          await this.submitFieldDeliveryProof(item.payload as unknown as FieldDeliveryProofRequest);
        } else if (item.actionType === 'FAILED_ATTEMPT') {
          await this.submitFieldFailedAttempt(item.payload as unknown as FieldFailedAttemptRequest);
        } else if (item.actionType === 'LOAD_SCAN') {
          await this.recordFieldLoadScan(
            item.shipmentId,
            String(item.payload.scannedCode ?? ''),
            (item.payload.scannerMode as ScannerInputMode) ?? 'CAMERA',
          );
        }
        synced += 1;
      } catch (err: any) {
        failed += 1;
        updated.push({
          ...item,
          syncState: 'CONFLICT',
          lastError: err?.response?.data?.message || err?.message || 'Sync deferred — tap retry when online.',
        });
      }
    }

    await durableStorageAdapter.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(updated));
    return { synced, failed, queue: updated };
  },
};
