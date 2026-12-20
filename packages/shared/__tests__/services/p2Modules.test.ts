jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

jest.mock('@/security', () => ({
  secureLog: {
    warn: jest.fn(),
    info: jest.fn(),
    security: jest.fn(),
    debug: jest.fn(),
    error: jest.fn(),
  },
}));

import api from '@/services/apiClient';
import { sportsService } from '@/services/sportsService';
import { marketplaceService } from '@/services/marketplaceService';
import { freshProduceService } from '@/services/freshProduceService';
import { aiChatService } from '@/services/aiChatService';

describe('Phase 2 Sports, Marketplace, Fresh & AI Service Fixes', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it('routes sportsService.registerForEvent to /sports/register with resolved categoryId and propagates failures', async () => {
    const getSpy = jest.spyOn(api, 'get').mockResolvedValueOnce({
      data: { categories: [{ id: 88, name: 'Open Singles' }] },
    } as any);
    const postSpy = jest.spyOn(api, 'post').mockResolvedValueOnce({
      data: { id: 501, status: 'REGISTERED' },
    } as any);

    const res = await sportsService.registerForEvent(12, {
      eventId: 12,
      playerName: 'Aarav',
      flatNumber: 'A-302',
    });

    expect(getSpy).toHaveBeenCalledWith('/sports/events/12/registration-details');
    expect(postSpy).toHaveBeenCalledWith('/sports/register', {
      eventId: 12,
      categoryId: 88,
      playerName: 'Aarav',
      flatNumber: 'A-302',
    });
    expect(res).toEqual({ id: 501, status: 'REGISTERED' });

    jest.spyOn(api, 'post').mockRejectedValueOnce(new Error('Event closed'));
    await expect(
      sportsService.registerForEvent(12, { eventId: 12, categoryId: 88, playerName: 'Aarav' }),
    ).rejects.toThrow('Event closed');
  });

  it('propagates API errors from marketplaceService and freshProduceService instead of serving fake/empty fallbacks', async () => {
    jest.spyOn(api, 'get')
      .mockRejectedValueOnce(new Error('Marketplace unavailable'))
      .mockRejectedValueOnce(new Error('Listing missing'))
      .mockRejectedValueOnce(new Error('Fresh service unavailable'))
      .mockRejectedValueOnce(new Error('Orders service unavailable'));

    await expect(marketplaceService.getListings()).rejects.toThrow('Marketplace unavailable');
    await expect(marketplaceService.getListing(99)).rejects.toThrow('Listing missing');
    await expect(freshProduceService.getProducts()).rejects.toThrow('Fresh service unavailable');
    await expect(freshProduceService.getMyOrders()).rejects.toThrow('Orders service unavailable');
  });

  it('marks offline AI fallback replies explicitly with isOfflineFallback=true', async () => {
    jest.spyOn(api, 'post').mockRejectedValueOnce(new Error('Network offline'));

    const reply = await aiChatService.sendMessage('What are pool hours?');
    expect(reply.isOfflineFallback).toBe(true);
    expect(reply.reply).toContain('Offline Society FAQ');
    expect(reply.reply).not.toContain('66 backend tools');
  });
});
