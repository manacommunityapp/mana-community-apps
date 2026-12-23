jest.mock('@/services/apiClient', () => ({
  __esModule: true,
  apiClient: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));

import { apiClient } from '@/services/apiClient';
import { freshVendorService } from '@/services/freshVendorService';

const api = apiClient as unknown as Record<'get' | 'post', jest.Mock>;

beforeEach(() => jest.clearAllMocks());

describe('freshVendorService production & vendor identity', () => {
  it('loads production batches for the signed-in Fresh vendor without passing a hardcoded vendor id', async () => {
    const rows = [
      { id: 1, batchNumber: 'BATCH-1', productId: 'idli-batter', productName: 'Idli Batter', vendorId: '12', vmsVendorId: 12, productionDate: '2026-12-22', batchQuantity: 20, batchStatus: 'PLANNED' },
    ];
    api.get.mockResolvedValueOnce({ data: rows });
    expect(await freshVendorService.getMyProductionBatches()).toEqual(rows);
    expect(api.get).toHaveBeenCalledWith('/v1/vendor/batches');
  });

  it('passes an optional date when requesting production batches', async () => {
    api.get.mockResolvedValueOnce({ data: [] });
    await freshVendorService.getMyProductionBatches('2026-12-22');
    expect(api.get).toHaveBeenCalledWith('/v1/vendor/batches?date=2026-12-22');
  });

  it('requests production capacity without a hardcoded vendor id when omitted', async () => {
    api.get.mockResolvedValueOnce({ data: [] });
    await freshVendorService.getProductionCapacity();
    expect(api.get).toHaveBeenCalledWith('/v1/vendor/production-capacity');
  });

  it('posts production batches without a hardcoded vendor id', async () => {
    const payload = { productId: 'idli-batter', productName: 'Idli Batter', batchNumber: 'BATCH-2', batchQuantity: 15, storageTempCelsius: 3.1 };
    api.post.mockResolvedValueOnce({ data: { id: 2, ...payload, vendorId: '12', vmsVendorId: 12, batchStatus: 'PLANNED' } });
    const created = await freshVendorService.createProductionBatch(payload);
    expect(api.post).toHaveBeenCalledWith('/v1/vendor/batches', payload);
    expect(created.vmsVendorId).toBe(12);
  });
});
