import type { VendorDelivery } from '@/services/freshVendorService';
import type { FulfillmentEvent } from '@/services/fulfillmentService';
import type {
  FieldLoadScanItem,
  ShipmentDto,
  ShipmentScanEvent,
  ShipmentStatus,
} from '@/types/shipment';

const FRESH_STATUS_TO_SHIPMENT: Record<VendorDelivery['status'], ShipmentStatus> = {
  CREATED: 'CONFIRMED',
  ASSIGNED: 'CONFIRMED',
  PICKED: 'PICKING',
  PACKED: 'PACKED',
  DISPATCHED: 'IN_TRANSIT',
  DELIVERED: 'DELIVERED',
};

/** Adapts legacy Fresh VendorDelivery rows into the unified ShipmentDto model when /v1/shipments is unavailable. */
export function mapVendorDeliveryToShipment(d: VendorDelivery): ShipmentDto {
  const shipmentId = `MN-SHP-${d.groupId}`;
  const packageQrToken = `MANA:PKG:${d.orderNumber}:${d.groupId}`;
  const status = FRESH_STATUS_TO_SHIPMENT[d.status] ?? 'CONFIRMED';
  const itemParts = (d.items || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    shipmentId,
    orderId: String(d.orderId),
    orderNumber: d.orderNumber,
    vendorId: 0,
    vendorName: d.vendorName || 'Mana Partner',
    identityMode: 'MANA_INTERNAL',
    carrierCode: 'MANA_INTERNAL',
    carrierName: 'Mana Community Route',
    packageQrToken,
    packageShortCode: `PKG-${d.groupId}`,
    pairingState: status === 'IN_TRANSIT' || status === 'DELIVERED' ? 'PAIRED' : 'UNPAIRED',
    status,
    orderStatus: d.status,
    slaDeadlineIso: new Date(Date.now() + 2 * 3600 * 1000).toISOString(),
    destinationType: 'DOORSTEP',
    recipientName: d.customerName || 'Resident',
    recipientFlat: d.address || 'Community Flat',
    deliveryWindow: d.slot || undefined,
    paymentMode: d.cashToCollect && d.cashToCollect > 0 ? 'COD' : 'PREPAID',
    codAmount: d.cashToCollect ?? 0,
    isPerishable: true,
    items: (itemParts.length > 0 ? itemParts : ['Order Pack']).map((name, idx) => ({
      id: `${d.groupId}-${idx}`,
      sku: `SKU-${d.groupId}-${idx + 1}`,
      name,
      quantity: 1,
      pickedQuantity: status === 'PACKED' || status === 'DELIVERED' ? 1 : 0,
      unitPrice: 0,
      packed: status === 'PACKED' || status === 'DELIVERED',
    })),
    documents: [],
    events: [],
    attemptCount: 0,
  };
}

export function mapShipmentToFieldLoadItem(s: ShipmentDto): FieldLoadScanItem {
  return {
    shipmentId: s.shipmentId,
    orderNumber: s.orderNumber,
    primaryCode: s.identityMode === 'CARRIER_AWB' ? s.awbNumber || s.shipmentId : s.shipmentId,
    packageQrToken: s.packageQrToken,
    recipientName: s.recipientName,
    recipientFlat: s.recipientFlat,
    deliveryWindow: s.deliveryWindow,
    codAmount: s.codAmount,
    isPerishable: s.isPerishable,
    loadState:
      s.status === 'OUT_FOR_DELIVERY' || s.status === 'PICKED_UP'
        ? 'SCANNED'
        : 'EXPECTED',
  };
}

const FULFILLMENT_TO_SHIPMENT: Record<string, ShipmentStatus> = {
  PLACED: 'CONFIRMED',
  CONFIRMED: 'CONFIRMED',
  PREPARING: 'PICKING',
  READY: 'LABEL_READY',
  PICKED_UP: 'PICKED_UP',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
};

export function mapFulfillmentEventsToShipmentEvents(
  orderId: string,
  events: FulfillmentEvent[],
): ShipmentScanEvent[] {
  return events.map((ev) => ({
    id: String(ev.id),
    shipmentId: `MN-ORD-${orderId}`,
    status: FULFILLMENT_TO_SHIPMENT[ev.eventType] ?? 'CONFIRMED',
    label: ev.eventType.replace(/_/g, ' '),
    actorRole: ev.actorRole === 'DELIVERY' ? 'FIELD' : 'PARTNER',
    occurredAt: ev.occurredAt,
    note: ev.note,
    isStaffOnly: false,
  }));
}
