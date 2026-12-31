export type ShipmentStatus =
  | 'CONFIRMED'
  | 'PICKING'
  | 'PACKED'
  | 'LABEL_READY'
  | 'SCAN_REQUIRED'
  | 'READY_FOR_PICKUP'
  | 'PICKED_UP'
  | 'IN_TRANSIT'
  | 'AT_GATE'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'ON_HOLD'
  | 'FAILED_ATTEMPT'
  | 'RETURN_INITIATED'
  | 'RETURN_IN_TRANSIT'
  | 'RETURN_RECEIVED'
  | 'DISPUTED'
  | 'CANCELLED';

export type ShipmentIdentityMode = 'CARRIER_AWB' | 'MANA_INTERNAL';

export type PairingState =
  | 'UNPAIRED'
  | 'AWB_SCANNED'
  | 'PAIRED'
  | 'MISMATCH'
  | 'DUPLICATE';

export type ShipmentDocumentKind =
  | 'CARRIER_LABEL'
  | 'MANA_PACKAGE_LABEL'
  | 'INVOICE_PACKING_SLIP'
  | 'DISPATCH_MANIFEST'
  | 'HANDOVER_RECEIPT';

export type PrintPaperFormat = 'THERMAL_4X6' | 'A4';

export type ScannerInputMode = 'CAMERA' | 'KEYBOARD_WEDGE' | 'MANUAL_OVERRIDE';

export interface CarrierConfig {
  carrierCode: string;
  carrierName: string;
  supportedFormats: PrintPaperFormat[];
  requiresPaperHandoverCopy: boolean;
  requiresAwbBeforePackageScan: boolean;
  awbPattern?: string;
}

export interface ShipmentLineItem {
  id: string;
  sku: string;
  name: string;
  variant?: string;
  quantity: number;
  pickedQuantity: number;
  unitPrice: number;
  batchNumber?: string;
  expiryDate?: string;
  requiresColdChain?: boolean;
  packed: boolean;
}

export interface ShipmentDocumentRecord {
  kind: ShipmentDocumentKind;
  format: PrintPaperFormat;
  version: number;
  documentUrl?: string;
  generatedAt: string;
  printCount: number;
  lastPrintedAt?: string;
  lastReprintReason?: string;
}

export interface ShipmentScanEvent {
  id: string;
  shipmentId: string;
  status: ShipmentStatus;
  label: string;
  actorRole: 'PARTNER' | 'FIELD' | 'GATE' | 'SYSTEM' | 'CARRIER';
  actorName?: string;
  scannerMode?: ScannerInputMode;
  locationLabel?: string;
  occurredAt: string;
  note?: string;
  /** Staff-only internal audit notes must never be shown in resident Community views. */
  isStaffOnly?: boolean;
}

export interface ShipmentDto {
  shipmentId: string;
  orderId: string;
  orderNumber: string;
  suborderId?: string;
  vendorId: number;
  vendorName: string;
  communityId?: number;
  routeId?: string;
  batchId?: string;
  identityMode: ShipmentIdentityMode;
  carrierCode?: string;
  carrierName?: string;
  awbNumber?: string;
  packageQrToken: string;
  packageShortCode: string;
  pairingState: PairingState;
  status: ShipmentStatus;
  orderStatus: string;
  slaDeadlineIso: string;
  destinationType: 'COMMUNITY_GATE' | 'DOORSTEP' | 'CLUBHOUSE_HUB';
  recipientName: string;
  recipientFlat: string;
  recipientPhone?: string;
  deliveryWindow?: string;
  paymentMode: 'PREPAID' | 'COD';
  codAmount: number;
  isPerishable: boolean;
  shelfNumber?: string;
  gatePickupOtp?: string;
  gatePickupQrToken?: string;
  items: ShipmentLineItem[];
  documents: ShipmentDocumentRecord[];
  events: ShipmentScanEvent[];
  stockFlaggedReason?: string;
  failureReason?: string;
  attemptCount: number;
}

export interface DispatchBatchDto {
  batchId: string;
  manifestCode: string;
  vendorId: number;
  vendorName: string;
  routeLabel: string;
  carrierCode?: string;
  carrierName: string;
  shipmentIds: string[];
  requiredCount: number;
  scannedCount: number;
  exceptionCount: number;
  totalCodAmount: number;
  status: 'DRAFT' | 'READY_FOR_PICKUP' | 'HANDED_OVER' | 'AT_GATE' | 'RECONCILED';
  pickupAgentName?: string;
  pickupAgentDeviceId?: string;
  handedOverAt?: string;
  manifestDocumentUrl?: string;
  createdAt: string;
}

export interface FieldLoadScanItem {
  shipmentId: string;
  orderNumber: string;
  primaryCode: string;
  packageQrToken: string;
  recipientName: string;
  recipientFlat: string;
  deliveryWindow?: string;
  codAmount: number;
  isPerishable: boolean;
  loadState: 'EXPECTED' | 'SCANNED' | 'MISSING' | 'EXTRA';
  scannedAt?: string;
}

export interface FieldDeliveryProofRequest {
  shipmentId: string;
  verificationMode: 'QR' | 'OTP';
  tokenOrOtp: string;
  recipientName: string;
  recipientRelation: 'RESIDENT' | 'FAMILY' | 'SECURITY_GATE' | 'NEIGHBOR';
  proofPhotoUri?: string;
  latitude?: number;
  longitude?: number;
  codCollectedAmount?: number;
  captureReason: string;
  idempotencyKey: string;
  occurredAt: string;
}

export interface FieldFailedAttemptRequest {
  shipmentId: string;
  reasonCode:
    | 'NO_ANSWER'
    | 'RECIPIENT_UNAVAILABLE'
    | 'ADDRESS_ISSUE'
    | 'REFUSED'
    | 'DAMAGED_TAMPERED'
    | 'OTHER';
  notes: string;
  callAttempts: number;
  nextAction: 'RETRY' | 'HOLD_AT_GATE' | 'RETURN_TO_VENDOR';
  idempotencyKey: string;
  occurredAt: string;
}

export interface QueuedShipmentAction {
  id: string;
  idempotencyKey: string;
  actionType: 'LOAD_SCAN' | 'DELIVERY_PROOF' | 'FAILED_ATTEMPT' | 'GATE_BATCH_EXIT';
  shipmentId: string;
  payload: Record<string, unknown>;
  syncState: 'PENDING_SYNC' | 'SYNCING' | 'SYNCED' | 'CONFLICT';
  createdAt: string;
  lastError?: string;
}

export const SHIPMENT_STATUS_META: Record<
  ShipmentStatus,
  { label: string; color: string; bg: string; icon: string }
> = {
  CONFIRMED: { label: 'Confirmed', color: '#004AC6', bg: '#DBE1FF', icon: 'checkmark-circle-outline' },
  PICKING: { label: 'Picking', color: '#6D28D9', bg: '#EDE9FE', icon: 'basket-outline' },
  PACKED: { label: 'Packed', color: '#0284C7', bg: '#E0F2FE', icon: 'cube-outline' },
  LABEL_READY: { label: 'Label Ready', color: '#0891B2', bg: '#CFFAFE', icon: 'pricetag-outline' },
  SCAN_REQUIRED: { label: 'Scan Required', color: '#855300', bg: '#FEF3C7', icon: 'qr-code-outline' },
  READY_FOR_PICKUP: { label: 'Ready for Pickup', color: '#006247', bg: '#D1FAE5', icon: 'layers-outline' },
  PICKED_UP: { label: 'Picked Up', color: '#006247', bg: '#D1FAE5', icon: 'hand-left-outline' },
  IN_TRANSIT: { label: 'In Transit', color: '#004AC6', bg: '#DBE1FF', icon: 'swap-horizontal-outline' },
  AT_GATE: { label: 'At Gate', color: '#0891B2', bg: '#CFFAFE', icon: 'shield-checkmark-outline' },
  OUT_FOR_DELIVERY: { label: 'Out for Delivery', color: '#0284C7', bg: '#E0F2FE', icon: 'bicycle-outline' },
  DELIVERED: { label: 'Delivered', color: '#006247', bg: '#D1FAE5', icon: 'home-outline' },
  ON_HOLD: { label: 'On Hold', color: '#855300', bg: '#FEF3C7', icon: 'pause-circle-outline' },
  FAILED_ATTEMPT: { label: 'Failed Attempt', color: '#BA1A1A', bg: '#FFDAD6', icon: 'alert-circle-outline' },
  RETURN_INITIATED: { label: 'Return Initiated', color: '#855300', bg: '#FEF3C7', icon: 'return-up-back-outline' },
  RETURN_IN_TRANSIT: { label: 'Return In Transit', color: '#6D28D9', bg: '#EDE9FE', icon: 'trail-sign-outline' },
  RETURN_RECEIVED: { label: 'Return Received', color: '#006247', bg: '#D1FAE5', icon: 'archive-outline' },
  DISPUTED: { label: 'Disputed', color: '#BA1A1A', bg: '#FFDAD6', icon: 'warning-outline' },
  CANCELLED: { label: 'Cancelled', color: '#BA1A1A', bg: '#FFDAD6', icon: 'close-circle-outline' },
};
