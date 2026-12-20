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
import { childExitService } from '@/services/childExitService';

describe('childExitService', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it('lists the guardian exit requests and tolerates a bad body', async () => {
    const get = jest.spyOn(api, 'get').mockResolvedValue({ data: [{ requestId: 1 }] } as never);
    expect(await childExitService.myExits()).toHaveLength(1);
    expect(get).toHaveBeenCalledWith('/child-security/guardian/exits');
    get.mockResolvedValue({ data: null } as never);
    expect(await childExitService.myExits()).toEqual([]);
  });

  it('answers as the guardian the request was sent to', async () => {
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: {} } as never);
    await childExitService.respond({ requestId: 9, guardianId: 4 }, true);
    expect(post).toHaveBeenCalledWith('/child-security/exit/9/respond', null, { params: { guardianId: 4, approved: true } });
  });
});
