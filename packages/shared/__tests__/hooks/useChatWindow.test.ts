/* The project has no React renderer for tests, so this runs the hook on a few lines of React's own rules. */
type Cell = { v?: any; deps?: any[]; stop?: () => void };
const mockRt = { cells: [] as Cell[], i: 0, dirty: false, effects: [] as (() => void)[] };
const mockCell = () => (mockRt.cells[mockRt.i++] ??= {});
const mockSame = (a?: any[], b?: any[]) => !!a && !!b && a.length === b.length && a.every((x, i) => Object.is(x, b[i]));
jest.mock('react', () => ({
  useState: (init: any) => {
    const c = mockCell();
    if (!('v' in c)) c.v = typeof init === 'function' ? init() : init;
    return [c.v, (n: any) => { c.v = typeof n === 'function' ? n(c.v) : n; mockRt.dirty = true; }];
  },
  useRef: (init: any) => { const c = mockCell(); if (!('v' in c)) c.v = { current: init }; return c.v; },
  useCallback: (fn: any, deps: any[]) => { const c = mockCell(); if (!mockSame(c.deps, deps)) { c.v = fn; c.deps = deps; } return c.v; },
  useEffect: (fn: any, deps: any[]) => {
    const c = mockCell();
    if (!mockSame(c.deps, deps)) { c.deps = deps; mockRt.effects.push(() => { c.stop?.(); c.stop = fn() || undefined; }); }
  },
}));
const mockSubs = new Map<string, (raw: unknown) => void>();
jest.mock('@/services/websocketManager', () => ({
  websocketManager: {
    isConnected: true, publish: jest.fn(), onStateChange: () => () => {}, onConnect: () => () => {},
    subscribe: (topic: string, cb: any) => { mockSubs.set(topic, cb); return () => mockSubs.delete(topic); },
  },
}));
jest.mock('@/security', () => ({ secureLog: { error: jest.fn() } }));
jest.mock('@/services/apiClient', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() } }));
jest.mock('@/services/chatService', () => ({
  chatService: { getMessages: jest.fn(), sendMessage: jest.fn(), sendWithAttachments: jest.fn(), markRead: jest.fn(async () => {}), getPresence: jest.fn(async () => null) },
}));

import { useChatWindow as chatWindow } from '@/hooks/useChatWindow';
import { chatService } from '@/services/chatService';
import { commService, enqueueOfflineMessage, getOfflineOutbox, removeOfflineMessage } from '@/services/commService';

const CHAT = '01940000-0000-7000-8000-000000000001';
const OTHER_CHAT = '01940000-0000-7000-8000-000000000002';
const ME = 7;
let seq = 0;
const message = (conversationId: string, content: string) => ({
  id: `m-${++seq}`, seqNo: seq, conversationId, content, senderId: 9, senderName: 'Asha', messageType: 'TEXT',
  attachments: [], reactions: [], readCount: 0, createdAt: '2026-12-25T10:00:00Z',
});
const arrives = (conversationId: string, content: string) =>
  mockSubs.get(`/topic/comm/user/${ME}`)!({ eventType: 'MESSAGE_NEW', conversationId, payload: message(conversationId, content) });

async function open(id: string | number) {
  let hook: ReturnType<typeof chatWindow>;
  const settle = async () => {
    for (let n = 0; n < 12; n++) {
      mockRt.dirty = false; mockRt.i = 0;
      hook = chatWindow(id, ME);
      mockRt.effects.splice(0).forEach((run) => run());
      await new Promise<void>((r) => setImmediate(() => r()));
    }
  };
  await settle();
  return { get: () => hook, settle, texts: () => hook.messages.map((m) => m.content) };
}

describe('useChatWindow', () => {
  let load: jest.SpyInstance; let send: jest.SpyInstance; let read: jest.SpyInstance;
  beforeEach(() => {
    jest.clearAllMocks();
    getOfflineOutbox().forEach((q) => removeOfflineMessage(q.clientMessageId));
    load = jest.spyOn(commService, 'getMessages').mockResolvedValue({ messages: [message(CHAT, 'hello') as any], latestSeq: 1, hasMore: false });
    send = jest.spyOn(commService, 'sendMessage');
    read = jest.spyOn(commService, 'markRead').mockResolvedValue();
  });
  afterEach(() => { mockRt.cells.forEach((c) => c.stop?.()); mockRt.cells = []; mockSubs.clear(); jest.restoreAllMocks(); });

  it.each([['its id', CHAT], ['its old number', 42]])('shows only its own messages when opened by %s', async (_, id) => {
    const chat = await open(id as string | number);
    read.mockClear();
    arrives(OTHER_CHAT, 'private, from another chat');
    arrives(CHAT, 'for this chat');
    await chat.settle();
    expect(chat.texts()).toEqual(['hello', 'for this chat']);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('keeps other chats out of an empty chat, and shows its first message', async () => {
    load.mockResolvedValue({ messages: [], latestSeq: 0, hasMore: false });
    const chat = await open(42);
    arrives(OTHER_CHAT, 'private, from another chat');
    await chat.settle();
    expect(chat.texts()).toEqual([]);
    const first = message(CHAT, 'first');
    load.mockResolvedValue({ messages: [first], latestSeq: 1, hasMore: false });
    arrives(CHAT, 'first');
    await chat.settle();
    expect(chat.texts()).toEqual(['first']);
  });

  it('sends every picked file', async () => {
    jest.spyOn(commService, 'uploadAttachment').mockImplementation(async (_id, f) =>
      ({ id: f.name, mimeType: f.type, originalFileName: f.name, fileSize: 1 }));
    send.mockResolvedValue(message(CHAT, 'files'));
    const chat = await open(CHAT);
    await chat.get().sendWithAttachments([{ uri: 'a', name: 'a.jpg', type: 'image/jpeg' }, { uri: 'b', name: 'b.pdf', type: 'application/pdf' }]);
    expect(send.mock.calls[0][1].attachments.map((a: any) => a.fileName)).toEqual(['a.jpg', 'b.pdf']);
  });

  it('does not send twice when the server never answered, and retries under the same id', async () => {
    send.mockRejectedValueOnce(new Error('Network Error'));
    const chat = await open(42);
    await chat.get().sendMessage('hi');
    await chat.settle();
    expect(chatService.sendMessage).not.toHaveBeenCalled();
    const queued = getOfflineOutbox();
    expect(queued).toHaveLength(1);
    const failed = chat.get().messages.find((m) => m._failed)!;
    send.mockResolvedValueOnce(message(CHAT, 'hi'));
    await chat.get().sendMessage('hi', null, failed._clientMessageId);
    await chat.settle();
    expect(send.mock.calls[1][1].clientMessageId).toBe(queued[0].clientMessageId);
    expect(getOfflineOutbox()).toHaveLength(0);
    expect(chat.texts()).toEqual(['hello', 'hi']);
  });

  it('uses the old chat service when the server has no new thread yet', async () => {
    send.mockRejectedValueOnce({ response: { status: 404 } });
    (chatService.sendMessage as jest.Mock).mockResolvedValue({ id: 5, content: 'hi', senderId: ME, type: 'text' });
    const chat = await open(42);
    await chat.get().sendMessage('hi');
    expect(chatService.sendMessage).toHaveBeenCalledWith(42, 'hi');
    expect(getOfflineOutbox()).toHaveLength(0);
  });

  it('never sends what another person queued on this phone', async () => {
    enqueueOfflineMessage({ conversationId: CHAT, messageType: 'TEXT', content: 'mine', ownerUserId: ME });
    send.mockResolvedValue(message(CHAT, 'mine'));
    expect(await commService.flushOfflineQueue(8)).toBe(0);
    expect(send).not.toHaveBeenCalled();
    expect(await commService.flushOfflineQueue(ME)).toBe(1);
  });
});
