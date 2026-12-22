import api from '@/services/apiClient';
import { clubhouseService, rupeesToPaise } from '@/services/clubhouseService';

jest.mock('@/services/apiClient', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));

const mockApi = api as unknown as { get: jest.Mock; post: jest.Mock; put: jest.Mock };
const flat = { flatId: 43, towerBlock: 'A', flatNumber: '102', unitCode: 'A-102' };

describe('clubhouse counter', () => {
  beforeEach(() => jest.clearAllMocks());

  it('finds a flat by tower and number in the society', async () => {
    mockApi.get.mockResolvedValueOnce({ data: flat });
    await expect(clubhouseService.findCounterFlat(10, ' a ', '102 ')).resolves.toEqual(flat);
    expect(mockApi.get).toHaveBeenCalledWith('/clubhouse/pos/flat', { params: { societyId: 10, tower: 'a', flat: '102' } });
  });

  it('sends a charge to the resident without a PIN', async () => {
    mockApi.post.mockResolvedValueOnce({ data: { outcome: 'CHALLENGE_PENDING' } });
    await clubhouseService.chargeFlat({
      societyId: 10, flat, terminalId: 'gate-tablet-1', outletName: 'Front desk',
      itemsSummary: '2 coffees', amountPaise: 24000, authMethod: 'PUSH_CHALLENGE', pin: '5073', clientTxUuid: 'tx-1',
    });
    expect(mockApi.post).toHaveBeenCalledWith('/clubhouse/pos/authorize', expect.objectContaining({
      societyId: 10, flatId: 43, unitCode: 'A-102', subtotalPaise: 24000, gstPaise: 0,
      authMethod: 'PUSH_CHALLENGE', pin: undefined, clientTxUuid: 'tx-1', settlementMode: 'FLAT_TAB',
    }));
  });

  it('checks a pending charge and sets a tab PIN through their endpoints', async () => {
    mockApi.get.mockResolvedValueOnce({ data: { status: 'APPROVED' } });
    mockApi.put.mockResolvedValueOnce({ data: { pinSet: true } });
    await clubhouseService.getChallenge('abc');
    await clubhouseService.setTabPin(10, 42, '5073');
    expect(mockApi.get).toHaveBeenCalledWith('/clubhouse/pos/challenges/abc');
    expect(mockApi.put).toHaveBeenCalledWith('/clubhouse/pos/pin', { societyId: 10, flatId: 42, pin: '5073' });
  });

  it('reads rupee amounts as paise and refuses anything else', () => {
    expect(rupeesToPaise('120')).toBe(12000);
    expect(rupeesToPaise('₹ 1,200.50')).toBe(120050);
    expect(rupeesToPaise('0')).toBeNull();
    expect(rupeesToPaise('12.345')).toBeNull();
    expect(rupeesToPaise('abc')).toBeNull();
  });
});
