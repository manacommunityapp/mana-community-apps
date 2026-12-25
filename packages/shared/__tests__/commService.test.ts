jest.mock('@/services/apiClient', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));
jest.mock('@/utils/expoCrypto', () => ({}));

import api from '@/services/apiClient';
import {
  enqueueOfflineMessage,
  getOfflineOutbox,
  removeOfflineMessage,
  commService,
} from '@/services/commService';

describe('Mobile commService & MMKV offline outbox', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    for (const item of getOfflineOutbox()) {
      removeOfflineMessage(item.clientMessageId);
    }
  });

  it('queues messages offline with idempotent clientMessageId and deduplicates', () => {
    const queued = enqueueOfflineMessage({
      clientMessageId: 'cid-123',
      conversationId: '01940000-0000-7000-8000-000000000001',
      messageType: 'TEXT',
      content: 'Offline test',
    });
    expect(queued.clientMessageId).toBe('cid-123');

    enqueueOfflineMessage({
      clientMessageId: 'cid-123',
      conversationId: '01940000-0000-7000-8000-000000000001',
      messageType: 'TEXT',
      content: 'Offline test',
    });
    expect(getOfflineOutbox().length).toBe(1);
  });

  it('flushes queued messages over /comm/conversations/:id/messages on reconnect', async () => {
    (api.post as jest.Mock).mockResolvedValue({
      data: {
        data: {
          id: 'msg-1',
          conversationId: 'conv-uuid',
          seqNo: 5,
          senderId: 10,
          senderName: 'Alice',
          messageType: 'TEXT',
          content: 'Synced!',
          createdAt: new Date().toISOString(),
        },
      },
    });

    enqueueOfflineMessage({
      clientMessageId: 'cid-sync-1',
      conversationId: 'conv-uuid',
      messageType: 'TEXT',
      content: 'Synced!',
    });

    const sent = await commService.flushOfflineQueue();
    expect(sent).toBe(1);
    expect(api.post).toHaveBeenCalledWith(
      '/comm/conversations/conv-uuid/messages',
      expect.objectContaining({ clientMessageId: 'cid-sync-1', content: 'Synced!' }),
    );
    expect(getOfflineOutbox().length).toBe(0);
  });
});
