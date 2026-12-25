import { useState, useEffect, useCallback, useRef } from 'react';
import { Platform } from 'react-native';
import { chatService, type PickedFile } from '@/services/chatService';
import {
  commService,
  enqueueOfflineMessage,
  removeOfflineMessage,
  safeUuid,
  type CommMessageType,
  type CommMessageView,
} from '@/services/commService';
import { websocketManager } from '@/services/websocketManager';
import { secureLog } from '@/security';
import type { ChatMessageDto, ChatPresenceDto, PageResponse } from '@/types/api';

export type LocalMessage = ChatMessageDto & {
  _optimisticId?: string;
  _failed?: boolean;
  /** Set while the message waits in the offline queue; sending it again must reuse this id. */
  _clientMessageId?: string;
  _commId?: string;
  _commType?: CommMessageType;
  _seqNo?: number;
  _isEdited?: boolean;
  _isDeleted?: boolean;
  _isPinned?: boolean;
  _isStarred?: boolean;
  _reactions?: Array<{ emoji: string; count: number; reactedByMe: boolean; userIds: number[] }>;
  _metadata?: Record<string, any> | null;
  _replyToPreview?: CommMessageView['replyToPreview'];
};

let _seqCounter = 0;
function optimisticId(): string {
  return `opt_${Date.now()}_${++_seqCounter}`;
}

interface TypingEvent {
  userId: number;
  name?: string;
  fullName?: string;
  typing: boolean;
}

interface UseChatWindowReturn {
  messages: LocalMessage[];
  isLoading: boolean;
  isSending: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  typingNames: string[];
  otherPresence: ChatPresenceDto | null;
  sendMessage: (text: string, replyToCommId?: string | null, retryClientId?: string) => Promise<void>;
  sendWithAttachments: (files: PickedFile[], text?: string) => Promise<void>;
  sendLocation: (latitude: number, longitude: number, label?: string) => Promise<void>;
  reactToMessage: (msg: LocalMessage, emoji: string) => Promise<void>;
  editMessage: (msg: LocalMessage, content: string) => Promise<void>;
  deleteMessage: (msg: LocalMessage, scope?: 'EVERYONE' | 'FOR_ME') => Promise<void>;
  toggleStar: (msg: LocalMessage) => Promise<void>;
  togglePin: (msg: LocalMessage) => Promise<void>;
  votePoll: (msg: LocalMessage, optionId: string) => Promise<void>;
  reportMessage: (msg: LocalMessage, reasonCode: string, details?: string) => Promise<void>;
  loadMore: () => Promise<void>;
  publishTyping: (isTyping: boolean) => void;
  connected: boolean;
}

export function extractMessagesPage(res: PageResponse<ChatMessageDto> | ChatMessageDto[]): {
  items: ChatMessageDto[];
  hasMore: boolean;
} {
  if (Array.isArray(res)) {
    return { items: res, hasMore: false };
  }
  const items = [...(res.content ?? [])].reverse();
  const currentPage = res.page ?? res.number ?? 0;
  return { items, hasMore: currentPage + 1 < (res.totalPages ?? 0) };
}

function mapCommToLocal(m: CommMessageView, legacyConvId: number): LocalMessage {
  const mappedType: ChatMessageDto['type'] =
    m.messageType === 'IMAGE'
      ? 'image'
      : m.messageType === 'SYSTEM'
        ? 'system'
        : m.messageType === 'DOCUMENT' || m.messageType === 'VIDEO' || m.messageType === 'VOICE'
          ? 'file'
          : 'text';
  return {
    id: m.seqNo || Math.abs(hashString(m.id)),
    _commId: m.id,
    _commType: m.messageType,
    _seqNo: m.seqNo,
    conversationId: legacyConvId,
    senderId: m.senderId,
    senderName: m.senderName,
    content: m.content || (m.messageType === 'LOCATION' ? 'Shared location' : `[${m.messageType}]`),
    type: mappedType,
    createdAt: m.createdAt,
    readAt: m.readCount > 0 ? m.createdAt : undefined,
    attachments: m.attachments?.map((a, idx) => ({
      id: idx + 1,
      fileName: a.fileName || 'Attachment',
      fileUrl: a.url || a.thumbnailUrl || '',
      contentType: a.mimeType,
      sizeBytes: a.sizeBytes,
    })),
    _isEdited: m.isEdited,
    _isDeleted: m.isDeleted,
    _isPinned: m.isPinned,
    _isStarred: m.isStarredByMe,
    _reactions: m.reactions,
    _metadata: m.metadata,
    _replyToPreview: m.replyToPreview,
  };
}

function hashString(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) - h + str.charCodeAt(i)) | 0;
  }
  return h;
}

function isUuid(val: string | number): boolean {
  return typeof val === 'string' && /^[0-9a-f-]{36}$/i.test(val.trim());
}

/** The server answered and refused, so the message was not saved. No answer means it may have been. */
function serverRefused(err: unknown): boolean {
  return Boolean((err as { response?: unknown } | null)?.response);
}

export function useChatWindow(
  conversationId: string | number,
  currentUserId: number,
  otherUserId?: number,
): UseChatWindowReturn {
  const convKey = String(conversationId);
  const numericId = typeof conversationId === 'number' && !Number.isNaN(conversationId)
    ? conversationId
    : Number(conversationId) || 0;
  const useCommUuid = isUuid(conversationId);

  // The server's id for this chat. A chat opened by its old number learns it from its messages.
  const [commConvId, setCommConvId] = useState<string | null>(useCommUuid ? convKey : null);
  const [messages, setMessages] = useState<LocalMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(0);
  const [beforeSeq, setBeforeSeq] = useState<number | undefined>(undefined);
  const [connected, setConnected] = useState(() => websocketManager.isConnected);
  const [typingUsers, setTypingUsers] = useState<Map<number, string>>(new Map());
  const [otherPresence, setOtherPresence] = useState<ChatPresenceDto | null>(null);

  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const markReadTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingExpiry = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  // ── Load initial messages ──────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setIsLoading(true);
      setCommConvId(useCommUuid ? convKey : null);
      try {
        if (useCommUuid) {
          const res = await commService.getMessages(convKey, undefined, 40);
          if (cancelled) return;
          setMessages(res.messages.map((m) => mapCommToLocal(m, numericId)));
          setHasMore(res.hasMore);
          setBeforeSeq(res.nextBeforeSeq);
          const last = res.messages[res.messages.length - 1];
          if (last) commService.markRead(convKey, last.seqNo, [last.id]).catch(() => {});
        } else {
          try {
            const commPage = await commService.getMessages(convKey, undefined, 40);
            if (!cancelled && commPage?.messages) {
              setMessages(commPage.messages.map((m) => mapCommToLocal(m, numericId)));
              setHasMore(commPage.hasMore);
              setBeforeSeq(commPage.nextBeforeSeq);
              const last = commPage.messages[commPage.messages.length - 1];
              if (last) setCommConvId(last.conversationId);
              if (last) commService.markRead(convKey, last.seqNo, [last.id]).catch(() => {});
              return;
            }
          } catch {
            // Fall back cleanly to legacy Stack A REST if unified thread isn't bridged yet
          }
          const res = await chatService.getMessages(numericId, 0);
          if (cancelled) return;
          const parsed = extractMessagesPage(res);
          setMessages(parsed.items);
          setHasMore(parsed.hasMore);
          setPage(0);
          chatService.markRead(numericId).catch(() => {});
        }
      } catch (err) {
        secureLog.error('[ChatWindow] Failed to load messages', err);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [convKey, numericId, useCommUuid]);

  // ── WebSocket Subscriptions (all 14 events + legacy topics + active-viewer heartbeat) ──
  useEffect(() => {
    setConnected(websocketManager.isConnected);

    const handleIncomingLegacy = (raw: unknown) => {
      const msg = raw as ChatMessageDto | null;
      if (!msg || msg.id == null) return;
      setMessages((prev) => {
        if (prev.some((m) => m.id === msg.id && !m._optimisticId)) return prev;
        if (msg.senderId === currentUserId) {
          const optIdx = prev.findIndex(
            (m) => m._optimisticId && (m.content.trim() === msg.content.trim() || m.id === -1),
          );
          if (optIdx !== -1) {
            const updated = [...prev];
            updated[optIdx] = msg;
            return updated;
          }
        }
        return [...prev, msg];
      });
    };

    let stopped = false;
    const handleIncomingComm = (raw: any) => {
      if (!raw || !raw.eventType) return;
      // The user topic carries every chat this person is in; only this one may appear here.
      const eventConvId = raw.conversationId ?? raw.payload?.conversationId;
      if (!commConvId) {
        if (raw.eventType !== 'MESSAGE_NEW') return;
        commService.getMessages(convKey, undefined, 40).then((res) => {
          const last = res?.messages?.[res.messages.length - 1];
          if (stopped || !last || last.conversationId !== eventConvId) return;
          setCommConvId(last.conversationId);
          setMessages(res.messages.map((m) => mapCommToLocal(m, numericId)));
        }).catch(() => {});
        return;
      }
      if (eventConvId !== commConvId) return;
      if (raw.eventType === 'MESSAGE_NEW' && raw.payload?.id) {
        const mapped = mapCommToLocal(raw.payload as CommMessageView, numericId);
        setMessages((prev) => {
          if (prev.some((m) => m._commId === mapped._commId)) return prev;
          const optIdx = prev.findIndex((m) => m._optimisticId && m.content.trim() === mapped.content.trim());
          if (optIdx !== -1) {
            const next = [...prev];
            next[optIdx] = mapped;
            return next;
          }
          return [...prev, mapped];
        });
        if (mapped.senderId !== currentUserId && mapped._commId) {
          commService.markRead(convKey, mapped._seqNo, [mapped._commId]).catch(() => {});
        }
      } else if (raw.eventType === 'MESSAGE_EDIT' && raw.payload?.id) {
        const mapped = mapCommToLocal(raw.payload as CommMessageView, numericId);
        setMessages((prev) => prev.map((m) => (m._commId === mapped._commId ? mapped : m)));
      } else if (raw.eventType === 'MESSAGE_DELETE' && raw.messageId) {
        setMessages((prev) =>
          prev.map((m) =>
            m._commId === raw.messageId
              ? { ...m, _isDeleted: true, content: 'This message was deleted', attachments: [] }
              : m,
          ),
        );
      } else if ((raw.eventType === 'TYPING_START' || raw.eventType === 'TYPING_STOP') && raw.actorUserId !== currentUserId) {
        handleTypingEvent({
          userId: raw.actorUserId,
          name: raw.payload?.fullName,
          typing: raw.eventType === 'TYPING_START',
        });
      }
    };

    const handleTypingEvent = (raw: unknown) => {
      const ev = raw as TypingEvent | null;
      if (!ev || ev.userId == null || ev.userId === currentUserId) return;
      setTypingUsers((prev) => {
        const next = new Map(prev);
        const existing = typingExpiry.current.get(ev.userId);
        if (existing) clearTimeout(existing);

        if (ev.typing) {
          next.set(ev.userId, ev.name || ev.fullName || 'Someone');
          typingExpiry.current.set(ev.userId, setTimeout(() => {
            typingExpiry.current.delete(ev.userId);
            setTypingUsers((p) => { const n = new Map(p); n.delete(ev.userId); return n; });
          }, 6000));
        } else {
          next.delete(ev.userId);
          typingExpiry.current.delete(ev.userId);
        }
        return next;
      });
    };

    const unsubs: Array<() => void> = [];
    if (!useCommUuid && numericId > 0) {
      unsubs.push(websocketManager.subscribe(`/topic/conversation/${numericId}`, handleIncomingLegacy));
      unsubs.push(websocketManager.subscribe(`/topic/conversation/${numericId}/typing`, handleTypingEvent));
    }
    if (commConvId) {
      unsubs.push(websocketManager.subscribe(`/topic/comm/conversation/${commConvId}`, handleIncomingComm));
    }
    if (currentUserId > 0) {
      unsubs.push(websocketManager.subscribe(`/topic/comm/user/${currentUserId}`, handleIncomingComm));
    }

    const sendViewingHeartbeat = () => {
      if (websocketManager.isConnected && useCommUuid) {
        websocketManager.publish('/app/comm/device/heartbeat', {
          deviceId: `${Platform.OS}_mobile`,
          viewingConversationId: convKey,
        });
      }
    };
    sendViewingHeartbeat();
    const hbTimer = setInterval(sendViewingHeartbeat, 10_000);

    const unsubState = websocketManager.onStateChange((state) => {
      const ok = state === 'CONNECTED' && websocketManager.isConnected;
      setConnected(ok);
      if (ok) void commService.flushOfflineQueue(currentUserId);
    });

    const typingMap = typingExpiry.current;
    return () => {
      stopped = true;
      clearInterval(hbTimer);
      if (websocketManager.isConnected && useCommUuid) {
        websocketManager.publish('/app/comm/device/heartbeat', {
          deviceId: `${Platform.OS}_mobile`,
          viewingConversationId: null,
        });
      }
      unsubs.forEach((u) => u());
      unsubState();
      if (markReadTimer.current) clearTimeout(markReadTimer.current);
      typingMap.forEach((t) => clearTimeout(t));
      typingMap.clear();
    };
  }, [convKey, numericId, currentUserId, useCommUuid, commConvId]);

  // ── Presence ───────────────────────────────────────────────────
  useEffect(() => {
    if (!otherUserId || otherUserId === currentUserId) {
      setOtherPresence(null);
      return;
    }
    let cancelled = false;
    const fetchInitialPresence = () => {
      chatService.getPresence(otherUserId)
        .then((p) => { if (!cancelled) setOtherPresence(p); })
        .catch(() => {});
    };
    fetchInitialPresence();
    const unsubPresence = websocketManager.subscribe(`/topic/presence/${otherUserId}`, (raw: unknown) => {
      const p = raw as ChatPresenceDto | null;
      if (!p || p.userId == null || cancelled) return;
      setOtherPresence(p);
    });
    const unsubReconnect = websocketManager.onConnect(fetchInitialPresence);
    return () => {
      cancelled = true;
      unsubReconnect();
      unsubPresence();
    };
  }, [otherUserId, currentUserId]);

  const sendMessage = useCallback(async (text: string, replyToCommId?: string | null, retryClientId?: string) => {
    const trimmed = text.trim();
    if (!trimmed || isSending) return;

    const optId = optimisticId();
    const clientMsgId = retryClientId ?? safeUuid();
    const optimistic: LocalMessage = {
      id: -1,
      _optimisticId: optId,
      conversationId: numericId,
      senderId: currentUserId,
      senderName: 'You',
      content: trimmed,
      type: 'text',
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev.filter((m) => !retryClientId || m._clientMessageId !== retryClientId), optimistic]);
    setIsSending(true);

    try {
      const savedComm = await commService.sendMessage(convKey, {
        clientMessageId: clientMsgId,
        messageType: 'TEXT',
        content: trimmed,
        replyToMessageId: replyToCommId ?? null,
      });
      removeOfflineMessage(clientMsgId);
      const mapped = mapCommToLocal(savedComm, numericId);
      setCommConvId(savedComm.conversationId);
      setMessages((prev) => (prev.some((m) => m._commId === mapped._commId)
        ? prev.filter((m) => m._optimisticId !== optId)
        : prev.map((m) => (m._optimisticId === optId ? mapped : m))));
    } catch (err) {
      if (!useCommUuid && numericId > 0 && serverRefused(err)) {
        try {
          const savedLegacy = await chatService.sendMessage(numericId, trimmed);
          removeOfflineMessage(clientMsgId);
          setMessages((prev) => prev.map((m) => (m._optimisticId === optId ? savedLegacy : m)));
          return;
        } catch {}
      }
      enqueueOfflineMessage({
        clientMessageId: clientMsgId,
        conversationId: convKey,
        messageType: 'TEXT',
        content: trimmed,
        replyToMessageId: replyToCommId ?? null,
        ownerUserId: currentUserId,
      });
      setMessages((prev) => prev.map((m) => (m._optimisticId === optId ? { ...m, _failed: true, _clientMessageId: clientMsgId } : m)));
    } finally {
      setIsSending(false);
    }
  }, [convKey, numericId, currentUserId, isSending, useCommUuid]);

  const sendWithAttachments = useCallback(async (files: PickedFile[], text?: string) => {
    if (isSending || files.length === 0) return;
    const optId = optimisticId();
    const preview = text?.trim() || `📎 ${files[0].name}`;
    setMessages((prev) => [
      ...prev,
      {
        id: -1,
        _optimisticId: optId,
        conversationId: numericId,
        senderId: currentUserId,
        senderName: 'You',
        content: preview,
        type: 'file',
        createdAt: new Date().toISOString(),
      },
    ]);
    setIsSending(true);
    try {
      const uploaded = await Promise.all(files.map((file) => commService.uploadAttachment(convKey, file)));
      const msgType = files[0].type.startsWith('image/')
        ? 'IMAGE'
        : files[0].type.startsWith('video/')
          ? 'VIDEO'
          : 'DOCUMENT';
      const saved = await commService.sendMessage(convKey, {
        messageType: msgType,
        content: text?.trim(),
        attachments: uploaded.map((up, i) => ({
          storageKey: up.url || up.id,
          thumbnailKey: up.thumbnailUrl,
          fileName: up.originalFileName || files[i].name,
          mimeType: up.mimeType || files[i].type,
          sizeBytes: up.fileSize,
        })),
      });
      const mapped = mapCommToLocal(saved, numericId);
      setMessages((prev) => prev.map((m) => (m._optimisticId === optId ? mapped : m)));
    } catch (err) {
      if (!useCommUuid && numericId > 0 && serverRefused(err)) {
        try {
          const savedLegacy = await chatService.sendWithAttachments(numericId, files, text);
          setMessages((prev) => prev.map((m) => (m._optimisticId === optId ? savedLegacy : m)));
          return;
        } catch {}
      }
      setMessages((prev) => prev.map((m) => (m._optimisticId === optId ? { ...m, _failed: true } : m)));
    } finally {
      setIsSending(false);
    }
  }, [convKey, numericId, currentUserId, isSending, useCommUuid]);

  const sendLocation = useCallback(async (latitude: number, longitude: number, label = 'Current Location') => {
    try {
      const saved = await commService.sendMessage(convKey, {
        messageType: 'LOCATION',
        content: `${label} (${latitude.toFixed(5)}, ${longitude.toFixed(5)})`,
        metadata: { lat: latitude, lng: longitude, label },
      });
      const mapped = mapCommToLocal(saved, numericId);
      setMessages((prev) => (prev.some((m) => m._commId === mapped._commId) ? prev : [...prev, mapped]));
    } catch (err) {
      secureLog.error('[ChatWindow] Location share failed', err);
    }
  }, [convKey, numericId]);

  const reactToMessage = useCallback(async (msg: LocalMessage, emoji: string) => {
    if (!msg._commId) return;
    const updated = await commService.react(convKey, msg._commId, emoji);
    const mapped = mapCommToLocal(updated, numericId);
    setMessages((prev) => prev.map((m) => (m._commId === mapped._commId ? mapped : m)));
  }, [convKey, numericId]);

  const editMessage = useCallback(async (msg: LocalMessage, content: string) => {
    if (!msg._commId) return;
    const updated = await commService.editMessage(convKey, msg._commId, content);
    const mapped = mapCommToLocal(updated, numericId);
    setMessages((prev) => prev.map((m) => (m._commId === mapped._commId ? mapped : m)));
  }, [convKey, numericId]);

  const deleteMessage = useCallback(async (msg: LocalMessage, scope: 'EVERYONE' | 'FOR_ME' = 'EVERYONE') => {
    if (!msg._commId) return;
    await commService.deleteMessage(convKey, msg._commId, scope);
    if (scope === 'EVERYONE') {
      setMessages((prev) =>
        prev.map((m) => (m._commId === msg._commId ? { ...m, _isDeleted: true, content: 'This message was deleted', attachments: [] } : m)),
      );
    } else {
      setMessages((prev) => prev.filter((m) => m._commId !== msg._commId));
    }
  }, [convKey]);

  const toggleStar = useCallback(async (msg: LocalMessage) => {
    if (!msg._commId) return;
    const res = await commService.toggleStar(msg._commId);
    setMessages((prev) => prev.map((m) => (m._commId === msg._commId ? { ...m, _isStarred: res.starred } : m)));
  }, []);

  const togglePin = useCallback(async (msg: LocalMessage) => {
    if (!msg._commId) return;
    const updated = await commService.togglePin(convKey, msg._commId);
    const mapped = mapCommToLocal(updated, numericId);
    setMessages((prev) => prev.map((m) => (m._commId === mapped._commId ? mapped : m)));
  }, [convKey, numericId]);

  const votePoll = useCallback(async (msg: LocalMessage, optionId: string) => {
    if (!msg._commId) return;
    const updated = await commService.votePoll(convKey, msg._commId, optionId);
    const mapped = mapCommToLocal(updated, numericId);
    setMessages((prev) => prev.map((m) => (m._commId === mapped._commId ? mapped : m)));
  }, [convKey, numericId]);

  const reportMessage = useCallback(async (msg: LocalMessage, reasonCode: string, details?: string) => {
    if (!msg._commId) return;
    await commService.reportMessage(msg._commId, reasonCode, details);
  }, []);

  const loadMore = useCallback(async () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    try {
      if (useCommUuid || beforeSeq != null) {
        const res = await commService.getMessages(convKey, beforeSeq, 40);
        setMessages((prev) => [...res.messages.map((m) => mapCommToLocal(m, numericId)), ...prev]);
        setBeforeSeq(res.nextBeforeSeq);
        setHasMore(res.hasMore);
      } else {
        const nextPage = page + 1;
        const res = await chatService.getMessages(numericId, nextPage);
        const parsed = extractMessagesPage(res);
        setMessages((prev) => [...parsed.items, ...prev]);
        setPage(nextPage);
        setHasMore(parsed.hasMore);
      }
    } catch (err) {
      secureLog.error('[ChatWindow] loadMore failed', err);
    } finally {
      setIsLoadingMore(false);
    }
  }, [convKey, numericId, page, beforeSeq, hasMore, isLoadingMore, useCommUuid]);

  const publishTyping = useCallback((isTyping: boolean) => {
    if (!websocketManager.isConnected) return;
    if (typingTimer.current) clearTimeout(typingTimer.current);

    if (useCommUuid) {
      websocketManager.publish('/app/comm/command', {
        eventType: isTyping ? 'TYPING_START' : 'TYPING_STOP',
        conversationId: convKey,
      });
    } else if (numericId > 0) {
      websocketManager.publish('/app/chat/typing', { conversationId: numericId, typing: isTyping });
    }
    if (isTyping) {
      typingTimer.current = setTimeout(() => {
        if (useCommUuid) {
          websocketManager.publish('/app/comm/command', {
            eventType: 'TYPING_STOP',
            conversationId: convKey,
          });
        } else if (numericId > 0) {
          websocketManager.publish('/app/chat/typing', { conversationId: numericId, typing: false });
        }
      }, 2500);
    }
  }, [convKey, numericId, useCommUuid]);

  return {
    messages,
    isLoading,
    isSending,
    isLoadingMore,
    hasMore,
    typingNames: Array.from(typingUsers.values()),
    otherPresence,
    sendMessage,
    sendWithAttachments,
    sendLocation,
    reactToMessage,
    editMessage,
    deleteMessage,
    toggleStar,
    togglePin,
    votePoll,
    reportMessage,
    loadMore,
    publishTyping,
    connected,
  };
}
