jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));
jest.mock('@/security', () => ({
  secureLog: { warn: jest.fn(), info: jest.fn(), security: jest.fn(), debug: jest.fn(), error: jest.fn() },
}));

import api, { apiClient } from '@/services/apiClient';
import { movieService } from '@/services/movieService';
import { auctionService } from '@/services/auctionService';
import { billerService } from '@/services/billerService';
import { goldService } from '@/services/goldService';
import { mutualFundService } from '@/services/mutualFundService';
import { fdService } from '@/services/fdService';
import { rechargeService } from '@/services/rechargeService';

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

  it('accepts upiIntentUrl: null in Dev sandbox mode for BBPS, Gold, MF, FD, and Recharge', async () => {
    jest.spyOn(api, 'post').mockResolvedValueOnce({
      data: { transactionRef: 'BBPS-SANDBOX-1', amount: 1200, upiIntentUrl: null, phonePeUrl: null },
    } as never);
    const billRes = await billerService.payBill('B1', 'BESCOM', 1200, 'UPI');
    expect(billRes.transactionRef).toBe('BBPS-SANDBOX-1');
    expect(billRes.upiIntentUrl).toBeNull();

    jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { transaction_ref: 'GOLD-SANDBOX-1', grams: 0.5, amount: 3725, upi_intent_url: null, phone_pe_url: null },
    } as never);
    const goldRes = await goldService.buy(3725, '24K');
    expect(goldRes.transaction_ref).toBe('GOLD-SANDBOX-1');
    expect(goldRes.upi_intent_url).toBeNull();

    jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { transaction_ref: 'MF-SANDBOX-1', units: 12.5, amount: 2000, upi_intent_url: null, phone_pe_url: null },
    } as never);
    const mfRes = await mutualFundService.invest('AXIS_BLUECHIP', 2000, 'LUMPSUM');
    expect(mfRes.transaction_ref).toBe('MF-SANDBOX-1');
    expect(mfRes.upi_intent_url).toBeNull();

    jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { fd_number: 'FD-SBI-1', transaction_ref: 'MANAFD-1', principal: 10000, maturity_amount: 10700, maturity_date: '2027-12-30', upi_intent_url: null, phone_pe_url: null },
    } as never);
    const fdRes = await fdService.book({ product_id: 'SBI_FD', principal: 10000, tenure_months: 12, rate: 6.8 });
    expect(fdRes.fd_number).toBe('FD-SBI-1');
    expect(fdRes.upi_intent_url).toBeNull();

    jest.spyOn(api, 'post').mockResolvedValueOnce({
      data: { transactionId: 'RCH-SANDBOX-1', status: 'PENDING', amount: 239, upiIntentUrl: null, phonePeUrl: null, mobileNumber: '9876543210', operatorId: 'JIO', planDescription: 'Jio 239' },
    } as never);
    const rchRes = await rechargeService.initiateRecharge({
      mobileNumber: '9876543210',
      operatorId: 'JIO',
      circle: 'Karnataka',
      planId: 'JIO-239',
      amount: 239,
      rechargeType: 'PREPAID',
    });
    expect(rchRes.transactionId).toBe('RCH-SANDBOX-1');
    expect(rchRes.upiIntentUrl).toBeNull();
  });

  it('rejects BBPS, Gold, MF, FD, and Recharge when server omits transaction reference or fails', async () => {
    jest.spyOn(api, 'post').mockResolvedValueOnce({ data: {} } as never);
    await expect(billerService.payBill('B1', 'BESCOM', 1200, 'UPI')).rejects.toThrow();

    jest.spyOn(apiClient, 'post').mockResolvedValueOnce({ data: {} } as never);
    await expect(goldService.buy(1000, '24K')).rejects.toThrow();

    jest.spyOn(apiClient, 'post').mockResolvedValueOnce({ data: {} } as never);
    await expect(mutualFundService.invest('AXIS_BLUECHIP', 1000, 'LUMPSUM')).rejects.toThrow();

    jest.spyOn(api, 'post').mockRejectedValueOnce(new Error('503'));
    await expect(
      rechargeService.initiateRecharge({
        mobileNumber: '9876543210',
        operatorId: 'JIO',
        circle: 'Karnataka',
        planId: 'JIO-239',
        amount: 239,
        rechargeType: 'PREPAID',
      })
    ).rejects.toThrow('503');
  });

  it('auctionService surfaces 501 unavailability instead of returning an empty page', async () => {
    jest.spyOn(api, 'get').mockRejectedValueOnce(new Error('Request failed with status code 501'));
    await expect(auctionService.getAuctions('LIVE', 0)).rejects.toThrow('501');

    jest.spyOn(api, 'get').mockRejectedValueOnce(new Error('Request failed with status code 501'));
    await expect(auctionService.getBids(1, 0)).rejects.toThrow('501');
  });
});
