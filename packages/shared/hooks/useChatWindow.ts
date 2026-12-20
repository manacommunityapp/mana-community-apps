import { useState, useEffect, useCallback, useRef } from 'react';
import { chatService, type PickedFile } from '@/services/chatService';
import { websocketManager } from '@/services/websocketManager';
import { secureLog } from '@/security';
import type { ChatMessageDto, ChatPresenceDto, PageResponse } from '@/types/api';

export type LocalMessage = ChatMessageDto & { _optimisticId?: string; _failed?: boolean };

let _seqCounter = 0;
function optimisticId(): string {
  return `opt_${Date.now()}_${++_seqCounter}`;
}

interface TypingEvent {
  userId: number;
  name: string;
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
  sendMessage: (text: string) => Promise<void>;
  sendWithAttachments: (files: PickedFile[], text?: string) => Promise<void>;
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

export function useChatWindow(
  conversationId: number,
  currentUserId: number,
  otherUserId?: number,
): UseChatWindowReturn {
  const [messages, setMessages]       = useState<LocalMessage[]>([]);
  const [isLoading, setIsLoading]     = useState(true);
  const [isSending, setIsSending]     = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore]         = useState(false);
  const [page, setPage]               = useState(0);
  const [connected, setConnected]     = useState(() => websocketManager.isConnected);
  const [typingUsers, setTypingUsers] = useState<Map<number, string>>(new Map());
  const [otherPresence, setOtherPresence] = useState<ChatPresenceDto | null>(null);

  const typingTimer     = useRef<ReturnType<typeof setTimeout> | null>(null);
  const markReadTimer   = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingExpiry    = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  // ── Load initial messages from REST ───────────────────────────
  useEffect(() => {
    let cancelled = false;

    (async () => {
      setIsLoading(true);
      try {
        const res = await chatService.getMessages(conversationId, 0);
        if (cancelled) return;
        const parsed = extractMessagesPage(res);
        setMessages(parsed.items);
        setHasMore(parsed.hasMore);
        setPage(0);
        // Mark read
        chatService.markRead(conversationId).catch(() => {});
      } catch (err) {
        secureLog.error('[ChatWindow] Failed to load messages', err);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [conversationId]);

  // ── Shared STOMP WebSocket subscriptions (messages + typing) ───
  useEffect(() => {
    setConnected(websocketManager.isConnected);

    const handleIncomingMessage = (raw: unknown) => {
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
      if (markReadTimer.current) clearTimeout(markReadTimer.current);
      markReadTimer.current = setTimeout(() => {
        chatService.markRead(conversationId).catch(() => {});
      }, 2000);
    };

    const handleTypingEvent = (raw: unknown) => {
      const ev = raw as TypingEvent | null;
      if (!ev || ev.userId == null || ev.userId === currentUserId) return;
      setTypingUsers((prev) => {
        const next = new Map(prev);
        const existing = typingExpiry.current.get(ev.userId);
        if (existing) clearTimeout(existing);

        if (ev.typing) {
          next.set(ev.userId, ev.name || 'Someone');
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

    const unsubMessages = websocketManager.subscribe(
      `/topic/conversation/${conversationId}`,
      handleIncomingMessage,
    );
    const unsubTyping = websocketManager.subscribe(
      `/topic/conversation/${conversationId}/typing`,
      handleTypingEvent,
    );
    const unsubState = websocketManager.onStateChange((state) => {
      setConnected(state === 'CONNECTED' && websocketManager.isConnected);
    });

    const typingMap = typingExpiry.current;

    return () => {
      unsubMessages();
      unsubTyping();
      unsubState();
      if (markReadTimer.current) clearTimeout(markReadTimer.current);
      typingMap.forEach((t) => clearTimeout(t));
      typingMap.clear();
    };
  }, [conversationId, currentUserId]);

  // ── Per-chat Presence Pub-Sub (only while this 1:1 chat is open) ─
  useEffect(() => {
    if (!otherUserId || otherUserId === currentUserId) {
      setOtherPresence(null);
      return;
    }
    let cancelled = false;

    const fetchInitialPresence = () => {
      chatService.getPresence(otherUserId)
        .then((p) => {
          if (!cancelled) setOtherPresence(p);
        })
        .catch(() => {});
    };

    fetchInitialPresence();

    const unsubPresence = websocketManager.subscribe(
      `/topic/presence/${otherUserId}`,
      (raw: unknown) => {
        const p = raw as ChatPresenceDto | null;
        if (!p || p.userId == null || cancelled) return;
        setOtherPresence(p);
      },
    );
    const unsubReconnect = websocketManager.onConnect(fetchInitialPresence);

    return () => {
      cancelled = true;
      unsubReconnect();
      unsubPresence();
    };
  }, [otherUserId, currentUserId]);

  // ── Send message ───────────────────────────────────────────────
  const sendMessage = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isSending) return;

    const optId = optimisticId();
    const optimistic: LocalMessage = {
      id: -1,
      _optimisticId: optId,
      conversationId,
      senderId: currentUserId,
      senderName: 'You',
      content: trimmed,
      type: 'text',
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimistic]);
    setIsSending(true);

    try {
      const saved = await chatService.sendMessage(conversationId, trimmed);
      setMessages((prev) => {
        const alreadyHasSaved = prev.some((m) => m.id === saved.id && !m._optimisticId);
        if (alreadyHasSaved) {
          return prev.filter((m) => m._optimisticId !== optId);
        }
        return prev.map((m) => (m._optimisticId === optId ? saved : m));
      });
    } catch (err) {
      secureLog.error('[ChatWindow] Send failed', err);
      setMessages((prev) =>
        prev.map((m) => (m._optimisticId === optId ? { ...m, _failed: true } : m))
      );
    } finally {
      setIsSending(false);
    }
  }, [conversationId, currentUserId, isSending]);

  // ── Send message with file attachments (REST only) ─────────────
  const sendWithAttachments = useCallback(async (files: PickedFile[], text?: string) => {
    if (isSending || files.length === 0) return;

    const optId = optimisticId();
    const preview = text?.trim() || `📎 ${files[0].name}`;
    const optimistic: LocalMessage = {
      id: -1,
      _optimisticId: optId,
      conversationId,
      senderId: currentUserId,
      senderName: 'You',
      content: preview,
      type: 'file',
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimistic]);
    setIsSending(true);

    try {
      const saved = await chatService.sendWithAttachments(conversationId, files, text);
      setMessages((prev) => {
        const alreadyHasSaved = prev.some((m) => m.id === saved.id && !m._optimisticId);
        if (alreadyHasSaved) {
          return prev.filter((m) => m._optimisticId !== optId);
        }
        return prev.map((m) => (m._optimisticId === optId ? saved : m));
      });
    } catch (err) {
      secureLog.error('[ChatWindow] Attachment send failed', err);
      setMessages((prev) =>
        prev.map((m) => (m._optimisticId === optId ? { ...m, _failed: true } : m))
      );
    } finally {
      setIsSending(false);
    }
  }, [conversationId, currentUserId, isSending]);

  // ── Load older messages ────────────────────────────────────────
  const loadMore = useCallback(async () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    try {
      const nextPage = page + 1;
      const res = await chatService.getMessages(conversationId, nextPage);
      const parsed = extractMessagesPage(res);
      setMessages((prev) => [...parsed.items, ...prev]);
      setPage(nextPage);
      setHasMore(parsed.hasMore);
    } catch (err) {
      secureLog.error('[ChatWindow] loadMore failed', err);
    } finally {
      setIsLoadingMore(false);
    }
  }, [conversationId, page, hasMore, isLoadingMore]);

  // ── Typing indicator ───────────────────────────────────────────
  const publishTyping = useCallback((isTyping: boolean) => {
    if (!websocketManager.isConnected) return;

    if (typingTimer.current) clearTimeout(typingTimer.current);

    websocketManager.publish('/app/chat/typing', { conversationId, typing: isTyping });

    if (isTyping) {
      typingTimer.current = setTimeout(() => {
        websocketManager.publish('/app/chat/typing', { conversationId, typing: false });
      }, 2500);
    }
  }, [conversationId]);

  const typingNames = Array.from(typingUsers.values());

  return {
    messages,
    isLoading,
    isSending,
    isLoadingMore,
    hasMore,
    typingNames,
    otherPresence,
    sendMessage,
    sendWithAttachments,
    loadMore,
    publishTyping,
    connected,
  };
}
