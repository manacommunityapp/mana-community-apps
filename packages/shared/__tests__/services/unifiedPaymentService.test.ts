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
import { unifiedPaymentService } from '@/services/unifiedPaymentService';

describe('unifiedPaymentService', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it('returns the session the checkout opens with', async () => {
    jest.spyOn(api, 'post').mockResolvedValue({
      data: { id: 3, gateway: 'CASHFREE', gatewayOrderId: 'MANA-P3-1', paymentSessionId: 'session_abc' },
    } as never);
    const order = await unifiedPaymentService.createOrder({
      communityId: 1, gateway: 'CASHFREE', referenceType: 'FOOD_ORDER', referenceId: 7, amount: 500,
    });
    expect(order.paymentSessionId).toBe('session_abc');
    expect(order.gatewayOrderId).toBe('MANA-P3-1');
  });

  it('sends what the Razorpay checkout returned when verifying, and nothing for other gateways', async () => {
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: { id: 3, status: 'SUCCESS' } } as never);
    await unifiedPaymentService.verifyPayment(3, { razorpayPaymentId: 'pay_1', razorpaySignature: 'sig' });
    expect(post).toHaveBeenCalledWith('/payments/orders/3/verify', { razorpayPaymentId: 'pay_1', razorpaySignature: 'sig' });
    await unifiedPaymentService.verifyPayment(3);
    expect(post).toHaveBeenLastCalledWith('/payments/orders/3/verify', undefined);
  });
});
