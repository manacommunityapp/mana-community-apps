jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

jest.mock('@/security', () => ({
  secureLog: { warn: jest.fn(), info: jest.fn(), security: jest.fn(), debug: jest.fn(), error: jest.fn() },
}));

import api from '@/services/apiClient';
import { packageRoomService } from '@/services/packageRoomService';

const gateParcel = {
  id: 9, communityId: 1, flatNo: 'A-101', courierName: 'AMAZON', trackingNumber: 'T1',
  status: 'AWAITING_PICKUP', createdAt: '2026-12-22T10:00:00',
};

describe('packageRoomService', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it('sends the field names the gate parcel API reads', async () => {
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: gateParcel } as never);
    const saved = await packageRoomService.addPackage({ flatNumber: 'A-101', courierPartner: 'AMAZON', trackingNumber: 'T1' });
    expect(post).toHaveBeenCalledWith('/parcels', { flatNo: 'A-101', courierName: 'AMAZON', trackingNumber: 'T1' });
    expect(saved.flatNumber).toBe('A-101');
  });

  it('shows gate parcels as waiting, with flat, courier and time', async () => {
    jest.spyOn(api, 'get').mockResolvedValue({ data: [gateParcel] } as never);
    const [p] = await packageRoomService.getAllPackages();
    expect(p).toMatchObject({ flatNumber: 'A-101', courierPartner: 'AMAZON', receivedAt: '2026-12-22T10:00:00', status: 'RECEIVED', packageCount: 1 });
  });

  it("reads the resident's parcels from the gate list the guards write to", async () => {
    const get = jest.spyOn(api, 'get').mockResolvedValue({ data: [{ ...gateParcel, status: 'COLLECTED' }] } as never);
    const mine = await packageRoomService.getMyPackages();
    expect(get).toHaveBeenCalledWith('/parcels');
    expect(mine[0].status).toBe('COLLECTED');
  });
});
