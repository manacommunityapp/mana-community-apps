jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

jest.mock('@/services/apiClient', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
  },
  tokenStore: {
    getAccess: jest.fn(async () => 'test-token'),
  },
}));

jest.mock('@/services/websocketManager', () => ({
  websocketManager: {
    isConnected: true,
    subscribe: jest.fn(() => jest.fn()),
    publish: jest.fn(),
    onConnect: jest.fn(() => jest.fn()),
    onStateChange: jest.fn(() => jest.fn()),
  },
}));

import api from '@/services/apiClient';
import { chatService } from '@/services/chatService';
import { extractMessagesPage } from '@/hooks/useChatWindow';

const mockedApi = api as unknown as {
  get: jest.Mock;
  post: jest.Mock;
};

describe('Mobile ChatService & Presence helpers', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('fetches peer presence from /chat/presence/{userId}', async () => {
    const payload = { userId: 20, isOnline: true, lastSeenAt: '2026-12-08T10:00:00Z' };
    mockedApi.get.mockResolvedValueOnce({ data: payload });

    const res = await chatService.getPresence(20);
    expect(mockedApi.get).toHaveBeenCalledWith('/chat/presence/20');
    expect(res).toEqual(payload);
  });

  it('sends REST presence heartbeat fallback to /chat/presence/heartbeat', async () => {
    const payload = { userId: 10, isOnline: true, lastSeenAt: '2026-12-08T10:00:00Z' };
    mockedApi.post.mockResolvedValueOnce({ data: payload });

    const res = await chatService.sendPresenceHeartbeat();
    expect(mockedApi.post).toHaveBeenCalledWith('/chat/presence/heartbeat');
    expect(res).toEqual(payload);
  });

  it('sends participantUserIds when creating a group chat', async () => {
    mockedApi.post.mockResolvedValueOnce({ data: { id: 99, type: 'GROUP', title: 'Wing A' } });

    await chatService.createGroup('Wing A', [2, 3]);
    expect(mockedApi.post).toHaveBeenCalledWith('/chat/conversations/group', {
      title: 'Wing A',
      participantUserIds: [2, 3],
    });
  });

  it('extractMessagesPage handles both backend List responses and PageResponse objects', () => {
    const listItems = [
      { id: 1, conversationId: 10, senderId: 2, senderName: 'A', content: 'hi', type: 'text' as const, createdAt: '2026-12-08T10:00:00Z' },
      { id: 2, conversationId: 10, senderId: 3, senderName: 'B', content: 'hey', type: 'text' as const, createdAt: '2026-12-08T10:01:00Z' },
    ];
    expect(extractMessagesPage(listItems)).toEqual({ items: listItems, hasMore: false });

    const pageItems = {
      content: [listItems[1], listItems[0]],
      totalElements: 4,
      totalPages: 2,
      page: 0,
      number: 0,
      size: 2,
    };
    expect(extractMessagesPage(pageItems)).toEqual({ items: listItems, hasMore: true });
  });
});
