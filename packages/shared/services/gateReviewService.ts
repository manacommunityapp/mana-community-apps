import api from './apiClient';
import type { GateEntityType } from './offlineGateEngine';

/** An offline entry the server refused, or that clashed with what it already had. */
export interface GateReviewItem {
  id: number;
  deviceId: string;
  entityType: GateEntityType;
  subjectName?: string | null;
  guardName?: string | null;
  action?: 'CHECK_IN' | 'CHECK_OUT' | null;
  passCode?: string | null;
  gateName?: string | null;
  occurredAt: string;
  reconciledAt: string;
  syncStatus: 'REJECTED_REPLAY' | 'CONFLICT_ANOMALY_LOGGED' | 'CONFLICT_SERVER_WINS';
  conflictReason?: string | null;
}

/** The server sends at most this many, newest first. */
export const REVIEW_LIST_LIMIT = 200;

const REASONS: Record<string, string> = {
  INVALID_DEVICE_SIGNATURE: 'We could not confirm which tablet sent this.',
  DEVICE_REVOKED_OR_SUSPENDED: 'It came from a blocked tablet.',
  STALE_SEQUENCE_REPLAY: 'It looks like a repeat of an entry already recorded.',
  DUPLICATE_PASS_NONCE_REPLAY: 'It looks like a repeat of an entry already recorded.',
  CROSS_COMMUNITY_PASS_REJECTED: 'The pass belongs to another community.',
  VISITOR_PASS_NOT_FOUND: 'No such visitor pass was found.',
  DIGITAL_PASS_NOT_FOUND: 'No such digital pass was found.',
  ALREADY_CHECKED_OUT: 'The visitor was already recorded as having left.',
  ENTRY_OUT_OF_ORDER_EXIT_ALREADY_RECORDED: 'The entry arrived after the visitor was recorded as having left.',
  CONCURRENT_DUPLICATE_GATE_CHECKIN: 'The visitor was already inside. The pass may have been used at two gates.',
  SINGLE_USE_DIGITAL_PASS_ALREADY_USED: 'A single-use pass was used again.',
  MISSING_SCHOOL_BUS_CHILD_ID: 'The entry did not say which child it was for.',
  SCHOOL_BUS_CHILD_NOT_FOUND: 'The child is not registered for the school bus.',
  CHILD_DEACTIVATED_WHILE_OFFLINE: 'The child is no longer active on the school bus list.',
  DUPLICATE_MORNING_BUS_BOARDING: 'The child was already recorded as picked up that day.',
  DUPLICATE_RETURN_BUS_DROP: 'The child was already recorded as dropped off that day.',
};

/** What went wrong, in words an admin can act on. */
export function reviewReason(code: string | null | undefined): string {
  if (!code) return 'It did not match our records.';
  if (REASONS[code]) return REASONS[code];
  if (code.startsWith('CHECKOUT_CONFLICT_STATUS_')) return 'The visitor left but was not recorded as being inside.';
  const changed = /^(?:DIGITAL_)?PASS_([A-Z]+)_WHILE_OFFLINE$/.exec(code);
  if (changed) return `The visitor was let in offline, but the pass had been ${changed[1].toLowerCase()}.`;
  return `It did not match our records (${code}).`;
}

/**
 * What the office can record for a refused visitor entry, or null when it must stay refused
 * (a suspect tablet, a replay or another community's pass). Matches the server's rule.
 */
export function recordableAs(item: GateReviewItem): 'entry' | 'exit' | null {
  if (item.entityType !== 'VISITOR_PASS' || !item.conflictReason) return null;
  if (item.conflictReason.startsWith('CHECKOUT_CONFLICT_STATUS_')) return 'exit';
  if (/^PASS_[A-Z]+_WHILE_OFFLINE$/.test(item.conflictReason)) return 'entry';
  if (item.conflictReason === 'ENTRY_OUT_OF_ORDER_EXIT_ALREADY_RECORDED') return 'entry';
  return null;
}

/** Admin side: offline gate entries that need a person to look at them. */
export const gateReviewService = {
  async list(): Promise<GateReviewItem[]> {
    const { data } = await api.get<GateReviewItem[]>('/v1/sync/gate/anomalies');
    return data;
  },

  async markReviewed(id: number, note: string): Promise<void> {
    await api.post(`/v1/sync/gate/anomalies/${id}/resolve`, { note });
  },

  /** Records the entry or exit that really happened, then marks it reviewed. */
  async recordAndReview(id: number, note: string): Promise<void> {
    await api.post(`/v1/sync/gate/anomalies/${id}/record`, { note });
  },
};
