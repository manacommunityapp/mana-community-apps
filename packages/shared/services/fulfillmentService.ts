import api from './apiClient';

export type FulfillmentEventType =
  | 'PLACED'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'READY'
  | 'PICKED_UP'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export interface FulfillmentEvent {
  id: number;
  orderId: string;
  eventType: FulfillmentEventType;
  actorRole?: string;
  note?: string;
  occurredAt: string;
}

export interface DeliveryAssignment {
  deliveryPersonName?: string;
  deliveryPersonPhone?: string;
  estimatedArrival?: string;
  status: string;
}

export const fulfillmentService = {
  async getTimeline(orderId: string): Promise<FulfillmentEvent[]> {
    const res = await api.get<FulfillmentEvent[]>(`/fulfillment/${encodeURIComponent(orderId)}/timeline`);
    return Array.isArray(res.data) ? res.data : [];
  },

  async getCurrentStatus(orderId: string): Promise<FulfillmentEventType> {
    const res = await api.get<{ status: FulfillmentEventType }>(`/fulfillment/${encodeURIComponent(orderId)}/status`);
    return res.data?.status ?? 'PLACED';
  },

  async getDeliveryAssignment(orderId: string): Promise<DeliveryAssignment | null> {
    try {
      // 204 (no delivery person yet) comes back with an empty body.
      const res = await api.get<DeliveryAssignment>(`/fulfillment/${encodeURIComponent(orderId)}/delivery`);
      return res.data && (res.data as any).status ? res.data : null;
    } catch {
      return null;
    }
  },
};
