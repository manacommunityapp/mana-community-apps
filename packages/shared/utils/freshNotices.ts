/**
 * What a resident is told when a Mana Fresh delivery cannot go out because it was not paid.
 * The server records the facts (subscription lastSkippedOn / lastSkipReason, the daily-basket
 * order's status and paymentStatus); these helpers turn them into what the screens show.
 */

/** Why a subscription delivery was skipped. reason: LOW_BALANCE or OUT_OF_STOCK. */
export function subscriptionSkipText(skippedOn: string, reason?: string | null): string {
  const [y, m, d] = skippedOn.split('-').map(Number);
  const day = new Date(y, (m || 1) - 1, d || 1).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  return reason === 'LOW_BALANCE'
    ? `Skipped on ${day}: your Mana Pay wallet balance was too low. Add money to the wallet, or pause the subscription.`
    : `Skipped on ${day}: items were out of stock. You were not charged.`;
}

export type BasketPaymentState = 'PAID_OR_NA' | 'AWAITING_PAYMENT' | 'CANCELLED_UNPAID';

/** A daily-basket order the wallet did not cover waits for payment, and is cancelled at 6 AM if still unpaid. */
export function basketPaymentState(pass?: { status?: string; paymentStatus?: string } | null): BasketPaymentState {
  if (!pass || pass.paymentStatus !== 'PENDING_PAYMENT') return 'PAID_OR_NA';
  if (pass.status === 'PENDING') return 'AWAITING_PAYMENT';
  if (pass.status === 'CANCELLED') return 'CANCELLED_UNPAID';
  return 'PAID_OR_NA';
}
