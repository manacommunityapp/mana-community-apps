import { Platform } from 'react-native';
import api from './apiClient';

export type CommConversationType =
  | 'DIRECT'
  | 'GROUP'
  | 'COMMUNITY'
  | 'SCHOOL_GROUP'
  | 'SPORTS_GROUP'
  | 'EVENT_GROUP'
  | 'VENDOR_CUSTOMER'
  | 'ADMIN_BROADCAST'
  | 'INTER_COMMUNITY'
  | 'CONTEXTUAL'
  | 'SAVED_NOTES';

export type CommMessageType =
  | 'TEXT'
  | 'IMAGE'
  | 'VIDEO'
  | 'DOCUMENT'
  | 'VOICE'
  | 'POLL'
  | 'LOCATION'
  | 'SYSTEM';

export type CommContextType =
  | 'COMMUNITY'
  | 'EVENT'
  | 'SPORTS'
  | 'SPORTS_BOOKING'
  | 'MANA_FRESH'
  | 'INTERIORS'
  | 'EDUCATION'
  | 'VENDOR'
  | 'HRM'
  | 'MANA_BUDDY';

export interface CommMemberView {
  userId: number;
  fullName: string;
  role: string;
  flatNo?: string | null;
  isOnline: boolean;
  lastSeenAt?: string | null;
  lastDeliveredSeq: number;
  lastReadSeq: number;
}

export interface CommConversationView {
  id: string;
  legacyId?: number | null;
  communityId?: number | null;
  scope: 'SINGLE_COMMUNITY' | 'INTER_COMMUNITY';
  type: CommConversationType;
  title?: string | null;
  description?: string | null;
  contextType?: string | null;
  contextId?: string | null;
  broadcastOnly: boolean;
  isEncrypted: boolean;
  isGroup: boolean;
  isMuted: boolean;
  isArchived: boolean;
  isPinned: boolean;
  myRole?: string | null;
  lastMessageSeq: number;
  lastMessagePreview?: string | null;
  lastMessageAt?: string | null;
  unreadCount: number;
  memberCount: number;
  directPeer?: CommMemberView | null;
  members: CommMemberView[];
  createdAt: string;
}

export interface CommMessageView {
  id: string;
  conversationId: string;
  seqNo: number;
  senderId: number;
  senderName: string;
  clientMessageId?: string | null;
  messageType: CommMessageType;
  content?: string | null;
  metadata?: Record<string, any> | null;
  replyToMessageId?: string | null;
  replyToPreview?: {
    id: string;
    senderId: number;
    senderName: string;
    messageType: CommMessageType;
    contentPreview?: string | null;
  } | null;
  forwardedFromMessageId?: string | null;
  isEdited: boolean;
  isDeleted: boolean;
  isPinned: boolean;
  isStarredByMe: boolean;
  attachments: Array<{
    id: string;
    storageKey?: string | null;
    url?: string | null;
    thumbnailUrl?: string | null;
    fileName?: string | null;
    mimeType: string;
    sizeBytes: number;
  }>;
  reactions: Array<{
    emoji: string;
    count: number;
    reactedByMe: boolean;
    userIds: number[];
  }>;
  deliveredCount: number;
  readCount: number;
  createdAt: string;
  editedAt?: string | null;
}

export interface OfflineQueuedMessage {
  clientMessageId: string;
  conversationId: string;
  messageType: CommMessageType;
  content?: string;
  metadata?: Record<string, any>;
  replyToMessageId?: string | null;
  /** Who wrote it. On a shared phone the queue outlives a sign-out, and only the writer may send it. */
  ownerUserId?: number;
  queuedAt: number;
}

// MMKV wrapper with safe in-memory fallback for Jest / non-native environments
const memoryFallback = new Map<string, string>();
let mmkvInstance: { getString: (k: string) => string | undefined; set: (k: string, v: string) => void } | null = null;

try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { createMMKV } = require('react-native-mmkv');
  if (typeof createMMKV === 'function') {
    mmkvInstance = createMMKV({ id: 'mana-comm-storage' });
  }
} catch {
  mmkvInstance = null;
}

const QUEUE_KEY = 'comm_offline_queue_v1';

function readStore(key: string): string | undefined {
  if (mmkvInstance) return mmkvInstance.getString(key);
  return memoryFallback.get(key);
}

function writeStore(key: string, val: string): void {
  if (mmkvInstance) {
    mmkvInstance.set(key, val);
    return;
  }
  memoryFallback.set(key, val);
}

export function getOfflineOutbox(): OfflineQueuedMessage[] {
  try {
    const raw = readStore(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as OfflineQueuedMessage[]) : [];
  } catch {
    return [];
  }
}

export function enqueueOfflineMessage(msg: Omit<OfflineQueuedMessage, 'clientMessageId' | 'queuedAt'> & { clientMessageId?: string }): OfflineQueuedMessage {
  const entry: OfflineQueuedMessage = {
    ...msg,
    clientMessageId: msg.clientMessageId || safeUuid(),
    queuedAt: Date.now(),
  };
  const current = getOfflineOutbox().filter((q) => q.clientMessageId !== entry.clientMessageId);
  current.push(entry);
  writeStore(QUEUE_KEY, JSON.stringify(current.slice(-100)));
  return entry;
}

export function removeOfflineMessage(clientMessageId: string): void {
  const remaining = getOfflineOutbox().filter((q) => q.clientMessageId !== clientMessageId);
  writeStore(QUEUE_KEY, JSON.stringify(remaining));
}

export function safeUuid(): string {
  try {
    if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
      return globalThis.crypto.randomUUID();
    }
  } catch {
    // fallback below
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

let flushing: Promise<number> | null = null;

function unwrap<T>(res: any): T {
  if (res && res.data && typeof res.data === 'object' && 'data' in res.data && res.data.data !== undefined) {
    return res.data.data as T;
  }
  return (res?.data ?? res) as T;
}

export const commService = {
  async listConversations(filter = 'ALL'): Promise<CommConversationView[]> {
    const res = await api.get('/comm/conversations', { params: { filter } });
    return unwrap<CommConversationView[]>(res);
  },

  async createConversation(payload: {
    type: CommConversationType;
    title?: string;
    description?: string;
    communityId?: number;
    broadcastOnly?: boolean;
    memberUserIds?: number[];
  }): Promise<CommConversationView> {
    const res = await api.post('/comm/conversations', payload);
    return unwrap<CommConversationView>(res);
  },

  async startDirect(targetUserId: number): Promise<CommConversationView> {
    const res = await api.post('/comm/conversations/direct', { targetUserId });
    return unwrap<CommConversationView>(res);
  },

  async getSavedNotes(): Promise<CommConversationView> {
    const res = await api.post('/comm/conversations/saved-notes');
    return unwrap<CommConversationView>(res);
  },

  async joinByInvite(inviteCode: string): Promise<CommConversationView> {
    const res = await api.post('/comm/invites/join', { inviteCode });
    return unwrap<CommConversationView>(res);
  },

  async openContextThread(
    contextType: CommContextType,
    contextId: string | number,
    title: string,
    participantUserIds: number[] = [],
    communityId?: number,
  ): Promise<CommConversationView> {
    const res = await api.post('/comm/context/open', {
      contextType,
      contextId: String(contextId),
      title,
      communityId,
      participantUserIds,
    });
    return unwrap<CommConversationView>(res);
  },

  async getMessages(id: string | number, beforeSeq?: number, limit = 40) {
    const res = await api.get(`/comm/conversations/${id}/messages`, {
      params: { beforeSeq, limit },
    });
    return unwrap<{ messages: CommMessageView[]; nextBeforeSeq?: number; latestSeq: number; hasMore: boolean }>(res);
  },

  async sendMessage(
    id: string | number,
    payload: {
      clientMessageId?: string;
      messageType: CommMessageType;
      content?: string;
      metadata?: Record<string, any>;
      replyToMessageId?: string | null;
      attachments?: any[];
    },
  ): Promise<CommMessageView> {
    const body = { ...payload, clientMessageId: payload.clientMessageId || safeUuid() };
    const res = await api.post(`/comm/conversations/${id}/messages`, body);
    return unwrap<CommMessageView>(res);
  },

  async editMessage(id: string | number, messageId: string, content: string): Promise<CommMessageView> {
    const res = await api.patch(`/comm/conversations/${id}/messages/${messageId}`, { content });
    return unwrap<CommMessageView>(res);
  },

  async deleteMessage(id: string | number, messageId: string, scope: 'EVERYONE' | 'FOR_ME' = 'EVERYONE'): Promise<void> {
    await api.delete(`/comm/conversations/${id}/messages/${messageId}`, { params: { scope } });
  },

  async react(id: string | number, messageId: string, emoji: string): Promise<CommMessageView> {
    const res = await api.post(`/comm/conversations/${id}/messages/${messageId}/reactions`, { emoji });
    return unwrap<CommMessageView>(res);
  },

  async votePoll(id: string | number, messageId: string, optionId: string): Promise<CommMessageView> {
    const res = await api.post(`/comm/conversations/${id}/messages/${messageId}/poll/vote`, { optionId });
    return unwrap<CommMessageView>(res);
  },

  async togglePin(id: string | number, messageId: string): Promise<CommMessageView> {
    const res = await api.post(`/comm/conversations/${id}/messages/${messageId}/pin`);
    return unwrap<CommMessageView>(res);
  },

  async toggleStar(messageId: string): Promise<{ starred: boolean }> {
    const res = await api.post(`/comm/messages/${messageId}/star`);
    return unwrap<{ starred: boolean }>(res);
  },

  async markRead(id: string | number, lastReadSeq?: number, messageIds?: string[]): Promise<void> {
    await api.post(`/comm/conversations/${id}/read`, { lastReadSeq, messageIds });
  },

  async searchMessages(q: string, conversationId?: string | number): Promise<CommMessageView[]> {
    const res = await api.get('/comm/messages/search', { params: { q, conversationId } });
    return unwrap<CommMessageView[]>(res);
  },

  async updateMemberSettings(id: string | number, settings: { isMuted?: boolean; isArchived?: boolean; isPinned?: boolean }): Promise<CommConversationView> {
    const res = await api.patch(`/comm/conversations/${id}/settings`, settings);
    return unwrap<CommConversationView>(res);
  },

  async uploadAttachment(id: string | number, file: { uri: string; name: string; type: string }) {
    const form = new FormData();
    form.append('file', {
      uri: Platform.OS === 'android' ? file.uri : file.uri.replace('file://', ''),
      name: file.name,
      type: file.type,
    } as any);
    const res = await api.post(`/comm/conversations/${id}/attachments/upload`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return unwrap<{ id: string; url?: string; thumbnailUrl?: string; mimeType: string; originalFileName: string; fileSize: number }>(res);
  },

  async blockUser(targetUserId: number, reason?: string): Promise<void> {
    await api.post('/comm/blocks', { targetUserId, reason });
  },

  async reportMessage(messageId: string, reasonCode: string, details?: string): Promise<void> {
    await api.post('/comm/reports', { messageId, reasonCode, details });
  },

  async registerDeviceSession(deviceId: string, pushToken: string, platform: 'ios' | 'android' | 'web'): Promise<void> {
    await api.post('/comm/devices/register', {
      deviceId,
      platform: platform.toUpperCase(),
      pushProvider: 'EXPO',
      pushToken,
    });
  },

  /** Sends what this user queued. A second call while one is running joins it, so nothing goes out twice. */
  flushOfflineQueue(userId?: number): Promise<number> {
    if (!flushing) flushing = this.sendQueued(userId).finally(() => { flushing = null; });
    return flushing;
  },

  async sendQueued(userId?: number): Promise<number> {
    const queued = getOfflineOutbox().filter((q) => q.ownerUserId === userId);
    if (queued.length === 0) return 0;
    let sent = 0;
    for (const item of queued) {
      try {
        await this.sendMessage(item.conversationId, {
          clientMessageId: item.clientMessageId,
          messageType: item.messageType,
          content: item.content,
          metadata: item.metadata,
          replyToMessageId: item.replyToMessageId,
        });
        removeOfflineMessage(item.clientMessageId);
        sent++;
      } catch {
        // leave queued for next reconnect
      }
    }
    return sent;
  },
};
