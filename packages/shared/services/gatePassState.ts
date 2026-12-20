import { durableStorageAdapter } from './storageAdapter';
import { requestQueue } from './requestQueue';
import type { VisitorDto } from './visitorService';

const STATE_KEY = '@mana/gate_pass_state_v1';
const MAX_REMEMBERED = 500;

interface PassState {
  status: 'CHECKED_IN' | 'CHECKED_OUT';
  at: number;
}

/** A visitor as this tablet should show them now. */
export interface GateVisitor extends VisitorDto {
  /** The last entry or exit is saved on this tablet but not sent yet. */
  waitingToSend?: boolean;
}

let writeChain: Promise<unknown> = Promise.resolve();

async function readStates(): Promise<Record<string, PassState>> {
  try {
    return JSON.parse((await durableStorageAdapter.getItem(STATE_KEY)) ?? '{}') as Record<string, PassState>;
  } catch {
    return {};
  }
}

async function unsentPassIds(): Promise<Set<number>> {
  const ids = new Set<number>();
  for (const { operation, status } of await requestQueue.getAll()) {
    if (operation.type === 'GATE_VISITOR_CHECK_IN' && operation.entityId != null && status !== 'CONFLICT') {
      ids.add(operation.entityId);
    }
  }
  return ids;
}

/**
 * What this tablet last did with each visitor pass, sent or not. Saved lists go
 * stale as soon as someone walks through, so they are corrected with this.
 */
export const gatePassState = {
  async record(passId: number, status: PassState['status'], at = Date.now()): Promise<void> {
    const write = writeChain.then(async () => {
      const states: Record<string, PassState> = { ...(await readStates()), [passId]: { status, at } };
      const newest = Object.entries(states).sort(([, a], [, b]) => b.at - a.at).slice(0, MAX_REMEMBERED);
      await durableStorageAdapter.setItem(STATE_KEY, JSON.stringify(Object.fromEntries(newest)));
    });
    writeChain = write.catch(() => undefined);
    return write;
  },

  async lastStatus(passId: number): Promise<PassState['status'] | undefined> {
    return (await readStates())[passId]?.status;
  },

  /** True while the server does not know this tablet's last action on the pass. */
  async isUnsent(passId: number): Promise<boolean> {
    return (await unsentPassIds()).has(passId);
  },

  /** Brings passes read at `asOf` up to date with what this tablet has done since. */
  async applyTo(visitors: VisitorDto[], asOf: number): Promise<GateVisitor[]> {
    const [states, unsent] = await Promise.all([readStates(), unsentPassIds()]);
    return visitors.map((visitor) => {
      const state = states[visitor.id];
      const waitingToSend = unsent.has(visitor.id);
      if (!state || (!waitingToSend && state.at <= asOf)) return visitor;
      const time = new Date(state.at).toISOString();
      return {
        ...visitor,
        status: state.status,
        waitingToSend,
        ...(state.status === 'CHECKED_IN' ? { checkedInAt: time } : { checkedOutAt: time }),
      };
    });
  },
};
