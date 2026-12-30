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
import { movieService } from '@/services/movieService';
import { auctionService } from '@/services/auctionService';

describe('Mobile sandbox & error propagation hardening', () => {
  beforeEach(() => jest.restoreAllMocks());

  it('bookTickets allows Dev sandbox response with null UPI links and rejects server failures', async () => {
    jest.spyOn(api, 'post').mockResolvedValueOnce({
      data: {
        booking_id: 'BMS-MANA-1',
        upi_intent_url: null,
        phone_pe_url: null,
        transaction_ref: 'MANA-MOVIE-1',
        amount: 200,
        seats: ['A1'],
        qr_data: 'BMS-MANA-1|A1|200',
      },
    } as never);

    const ok = await movieService.bookTickets({
      showtime_id: 'st-1',
      movie_id: 'm1',
      seats: ['A1'],
      seat_type: 'CLASSIC',
      amount: 200,
    });
    expect(ok.booking_id).toBe('BMS-MANA-1');
    expect(ok.upi_intent_url).toBeNull();

    jest.spyOn(api, 'post').mockRejectedValueOnce(new Error('503 Service Unavailable'));
    await expect(
      movieService.bookTickets({
        showtime_id: 'st-1',
        movie_id: 'm1',
        seats: ['A1'],
        seat_type: 'CLASSIC',
        amount: 200,
      })
    ).rejects.toThrow('503 Service Unavailable');
  });

  it('auctionService surfaces 501 unavailability instead of returning an empty page', async () => {
    jest.spyOn(api, 'get').mockRejectedValueOnce(new Error('Request failed with status code 501'));
    await expect(auctionService.getAuctions('LIVE', 0)).rejects.toThrow('501');

    jest.spyOn(api, 'get').mockRejectedValueOnce(new Error('Request failed with status code 501'));
    await expect(auctionService.getBids(1, 0)).rejects.toThrow('501');
  });
});
