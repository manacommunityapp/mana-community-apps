import api from './apiClient';
import {
  availableStockOf,
  buildWhatsAppReceiptUrl,
  computeRetailBill,
  findProductByBarcode,
  formatRetailReceiptText,
  isLowStock,
  type RetailBillSummary,
} from '@/utils/posCalculations';

export {
  availableStockOf,
  buildWhatsAppReceiptUrl,
  computeRetailBill,
  findProductByBarcode,
  formatRetailReceiptText,
  isLowStock,
  type RetailBillSummary,
};

export interface RetailProductDto {
  id: number;
  name: string;
  emoji?: string;
  category?: string;
  barcode?: string;
  unit?: string;
  unitPrice: number;
  reorderLevel: number;
  unitsOrdered: number;
  unitsSold: number;
}

export interface RetailCustomerDto {
  id: number;
  name: string;
  phone?: string;
  email?: string;
}

export interface RetailSupplierDto {
  id: number;
  name: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
}

export interface RetailOrderLineDto {
  productId: number;
  productName: string;
  qty: number;
  unitPrice: number;
}

export interface RetailOrderDto {
  id: number;
  code: string;
  type: 'PURCHASE' | 'SALES';
  partyId: number | null;
  partyName: string;
  orderDate: string;
  status: 'OPEN' | 'PENDING' | 'FULFILLED';
  paymentMethod?: string | null;
  paymentStatus?: string | null;
  discountPercent?: number | null;
  taxRatePercent?: number | null;
  subtotal?: number | null;
  discountAmount?: number | null;
  taxAmount?: number | null;
  tenderedAmount?: number | null;
  changeAmount?: number | null;
  notes?: string | null;
  items: RetailOrderLineDto[];
  total: number;
}

export const retailPosService = {
  async getProducts(): Promise<RetailProductDto[]> {
    const res = await api.get<RetailProductDto[]>('/retail/products');
    return Array.isArray(res.data) ? res.data : [];
  },
  async findByBarcode(code: string): Promise<RetailProductDto | null> {
    try {
      const res = await api.get<RetailProductDto>(`/retail/products/barcode/${encodeURIComponent(code.trim())}`);
      return res.data ?? null;
    } catch {
      return null;
    }
  },
  async createProduct(dto: Partial<RetailProductDto>): Promise<RetailProductDto> {
    const res = await api.post<RetailProductDto>('/retail/products', dto);
    return res.data;
  },
  async getCustomers(): Promise<RetailCustomerDto[]> {
    const res = await api.get<RetailCustomerDto[]>('/retail/customers');
    return Array.isArray(res.data) ? res.data : [];
  },
  async createCustomer(dto: Partial<RetailCustomerDto>): Promise<RetailCustomerDto> {
    const res = await api.post<RetailCustomerDto>('/retail/customers', dto);
    return res.data;
  },
  async getSuppliers(): Promise<RetailSupplierDto[]> {
    const res = await api.get<RetailSupplierDto[]>('/retail/suppliers');
    return Array.isArray(res.data) ? res.data : [];
  },
  async getOrders(type?: 'SALES' | 'PURCHASE'): Promise<RetailOrderDto[]> {
    const res = await api.get<RetailOrderDto[]>('/retail/orders', { params: type ? { type } : undefined });
    return Array.isArray(res.data) ? res.data : [];
  },
  async createOrder(payload: Partial<RetailOrderDto>): Promise<RetailOrderDto> {
    const res = await api.post<RetailOrderDto>('/retail/orders', payload);
    return res.data;
  },
  async updateOrder(id: number, payload: Partial<RetailOrderDto>): Promise<RetailOrderDto> {
    const res = await api.put<RetailOrderDto>(`/retail/orders/${id}`, payload);
    return res.data;
  },
};
