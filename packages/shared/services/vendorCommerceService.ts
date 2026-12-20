import api from './apiClient';
import type { VendorProductDto, VendorCommerceStatsDto } from '@/types/vendorCommerce';

export const vendorCommerceService = {
  async getProducts(): Promise<VendorProductDto[]> {
    const res = await api.get<VendorProductDto[]>('/vendor/commerce/products');
    if (!Array.isArray(res.data)) {
      throw new Error('Unexpected response while loading vendor products.');
    }
    return res.data;
  },

  async getProductById(id: string): Promise<VendorProductDto> {
    const res = await api.get<VendorProductDto>(`/vendor/commerce/products/${id}`);
    if (!res.data) {
      throw new Error('The requested vendor product was not returned by the server.');
    }
    return res.data;
  },

  async createProduct(data: unknown): Promise<VendorProductDto> {
    const res = await api.post<VendorProductDto>('/vendor/commerce/products', data);
    if (!res.data) {
      throw new Error('Product creation failed: the server did not return the saved product.');
    }
    return res.data;
  },

  async getStats(): Promise<VendorCommerceStatsDto> {
    const res = await api.get<VendorCommerceStatsDto>('/vendor/commerce/stats');
    if (!res.data) {
      throw new Error('Unexpected response while loading vendor inventory statistics.');
    }
    return res.data;
  },
};
