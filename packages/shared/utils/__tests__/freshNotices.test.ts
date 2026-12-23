import { basketPaymentState, subscriptionSkipText } from '../freshNotices';

describe('subscriptionSkipText', () => {
  it('explains a low-balance skip and what to do', () => {
    const text = subscriptionSkipText('2026-12-24', 'LOW_BALANCE');
    expect(text).toContain('24');
    expect(text).toContain('Mana Pay wallet balance was too low');
    expect(text).toContain('pause the subscription');
  });

  it('says an out-of-stock skip was not charged', () => {
    expect(subscriptionSkipText('2026-12-24', 'OUT_OF_STOCK')).toContain('You were not charged');
  });
});

describe('basketPaymentState', () => {
  it('waits for payment while the order is pending and unpaid', () => {
    expect(basketPaymentState({ status: 'PENDING', paymentStatus: 'PENDING_PAYMENT' })).toBe('AWAITING_PAYMENT');
  });

  it('reports an unpaid basket cancelled at dispatch', () => {
    expect(basketPaymentState({ status: 'CANCELLED', paymentStatus: 'PENDING_PAYMENT' })).toBe('CANCELLED_UNPAID');
  });

  it('leaves paid and missing passes alone', () => {
    expect(basketPaymentState({ status: 'CONFIRMED', paymentStatus: 'PAID' })).toBe('PAID_OR_NA');
    expect(basketPaymentState({ status: 'CANCELLED', paymentStatus: 'PAID' })).toBe('PAID_OR_NA');
    expect(basketPaymentState(null)).toBe('PAID_OR_NA');
  });
});
