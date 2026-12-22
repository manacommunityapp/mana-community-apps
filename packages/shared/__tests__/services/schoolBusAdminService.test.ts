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
import { schoolBusAdminService } from '@/services/schoolBusAdminService';

describe('schoolBusAdminService', () => {
  beforeEach(() => jest.restoreAllMocks());

  it('adds a bus without sending empty optional fields', async () => {
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: { id: 5 } } as never);
    await schoolBusAdminService.add({ busNumber: 'B1', schoolName: 'DPS', driverName: 'R', driverPhone: '9848022338', attendantPhone: ' ' });
    expect(post).toHaveBeenCalledWith('/school-bus/admin/buses', expect.objectContaining({ busNumber: 'B1', attendantPhone: undefined }));
  });

  it("shows the server's reason when a bus cannot be removed", async () => {
    jest.spyOn(api, 'delete').mockRejectedValue({ response: { data: { message: 'Children are registered on this bus. Move them to another bus first.' } } } as never);
    await expect(schoolBusAdminService.remove(5)).rejects.toThrow('Children are registered on this bus');
  });
});
