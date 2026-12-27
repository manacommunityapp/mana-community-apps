import api from './apiClient';
import { roleLabel } from './roleHistoryService';

/** One round of deciding who keeps which role. */
export interface AccessReview {
  id: number;
  startedAt: string;
  /** Null when it started by itself, or the account is gone. */
  startedBy: string | null;
  /** The last day to decide. Nothing is taken away when it passes. */
  dueOn: string;
  finishedAt: string | null;
  finishedBy: string | null;
  kept: number;
  removed: number;
  /** Still to decide; in a finished review, those that nobody decided. */
  open: number;
}

export interface AccessReviewOverview {
  current: AccessReview | null;
  past: AccessReview[];
  /** How often one starts by itself; null when it does not. */
  everyMonths: number | null;
  nextOn: string | null;
}

export interface AccessReviewItem {
  id: number;
  personName: string | null;
  home: string | null;
  /** Null for the permissions given to the person individually. */
  role: string | null;
  permissions: string[];
  otherRoles: string[];
  accountOff: boolean;
  /** False when it was lost in another way since the review started. */
  held: boolean;
  /** About the person looking, so another administrator decides it. */
  mine: boolean;
  replacesOwnPermissions: boolean;
  decision: 'KEEP' | 'REMOVE' | 'GONE' | null;
}

export function reviewedLabel(item: Pick<AccessReviewItem, 'role'>): string {
  return item.role === null ? 'Individual permissions' : roleLabel(item.role);
}

export function reviewResult(review: Pick<AccessReview, 'kept' | 'removed' | 'open'>): string {
  return `${review.kept} kept, ${review.removed} removed${review.open ? `, ${review.open} not decided and left as they were` : ''}`;
}

/** Undecided and still held. */
export function toDecide(item: Pick<AccessReviewItem, 'decision' | 'held'>): boolean {
  return item.decision === null && item.held;
}

export const accessReviewService = {
  async getOverview(): Promise<AccessReviewOverview> {
    return (await api.get<AccessReviewOverview>('/access-reviews')).data;
  },
  async getItems(reviewId: number): Promise<AccessReviewItem[]> {
    return (await api.get<AccessReviewItem[]>(`/access-reviews/${reviewId}/items`)).data;
  },
  async start(dueOn: string): Promise<void> {
    await api.post('/access-reviews', { dueOn });
  },
  /** @param everyMonths 3, 6 or 12; null for no reviews by themselves */
  async schedule(everyMonths: number | null): Promise<void> {
    await api.put('/access-reviews/schedule', { everyMonths });
  },
  /** Keeps it, or takes it away at once. */
  async decide(reviewId: number, itemId: number, keep: boolean): Promise<void> {
    await api.post(`/access-reviews/${reviewId}/decisions`, { items: [itemId], keep });
  },
  /** What nobody decided stays as it is. */
  async finish(reviewId: number): Promise<void> {
    await api.post(`/access-reviews/${reviewId}/finish`, {});
  },
};
