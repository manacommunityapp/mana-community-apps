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

  it("reads the resident's pickup code from the parcel the server returns", async () => {
    jest.spyOn(api, 'post').mockResolvedValue({ data: { ...gateParcel, collectionOtp: '482913', otpExpiresAt: '2026-12-23T10:00:00' } } as never);
    expect(await packageRoomService.generateCollectionOtp(9)).toEqual({ otp: '482913', expiresAt: '2026-12-23T10:00:00' });
  });

  it('shows staff a parcel with an issued code as notified, without the code', async () => {
    jest.spyOn(api, 'get').mockResolvedValue({ data: [{ ...gateParcel, otpIssued: true, collectionOtp: null }] } as never);
    const [p] = await packageRoomService.getAllPackages();
    expect(p.status).toBe('NOTIFIED');
    expect(p.collectionOtp).toBeNull();
  });

  it('treats a collected parcel reply as success', async () => {
    jest.spyOn(api, 'post').mockResolvedValue({ data: { ...gateParcel, status: 'COLLECTED' } } as never);
    expect(await packageRoomService.collectPackage({ packageId: 9, otp: '482913' })).toEqual({ success: true, message: 'Parcel collected' });
  });
});
