import { useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { websocketManager } from '@/services/websocketManager';
import { commService } from '@/services/commService';
import { useAuth } from '@/hooks/useAuth';
import { secureLog } from '@/security';
import type { ChatConversationEventDto, ConversationDto } from '@/types/api';

const PRESENCE_HEARTBEAT_INTERVAL_MS = 5_000;
const PRESENCE_HEARTBEAT_DEST = '/app/chat/presence/heartbeat';

export interface RealtimeEvent {
  module?: string;
  action?: string;
  entityId?: string | number;
  communityId?: number;
  payload?: unknown;
  timestamp?: string;
}

function parseEvent(raw: unknown): RealtimeEvent | null {
  if (raw && typeof raw === 'object') return raw as RealtimeEvent;
  if (typeof raw !== 'string') return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed as RealtimeEvent : null;
  } catch {
    return null;
  }
}

export function useRealtimeSync(enabled: boolean = true) {
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  const previousContextRef = useRef<string | null>(null);

  useEffect(() => {
    const userId = user?.id;
    const communityId = user?.communityId;
    if (!isAuthenticated || !enabled || !userId) {
      previousContextRef.current = null;
      return;
    }

    const contextKey = `${userId}:${communityId ?? 'none'}`;
    if (previousContextRef.current && previousContextRef.current !== contextKey) {
      // Community switches replace the tenant claims in the access token.
      // Reconnect so STOMP authorization and subscriptions use that context.
      websocketManager.forceReconnect();
    }
    previousContextRef.current = contextKey;

    const resyncFeed = () => {
      void queryClient.invalidateQueries({ queryKey: ['home-feed'] });
      void queryClient.invalidateQueries({ queryKey: ['community-feed-all'] });
    };

    const invalidateModule = (moduleName: string) => {
      switch (moduleName.trim().toUpperCase()) {
        case 'FEED':
        case 'POSTS':
          resyncFeed();
          void queryClient.invalidateQueries({ queryKey: ['comments'] });
          break;
        case 'COMMERCE':
        case 'ORDERS':
          void queryClient.invalidateQueries({ queryKey: ['commerce-orders'] });
          void queryClient.invalidateQueries({ queryKey: ['commerce-products'] });
          void queryClient.invalidateQueries({ queryKey: ['my-orders'] });
          break;
        case 'GROUP_BUYING':
        case 'GROUP_ORDERS':
        case 'DEALS':
          void queryClient.invalidateQueries({ queryKey: ['group-deals'] });
          void queryClient.invalidateQueries({ queryKey: ['almost-unlocked'] });
          void queryClient.invalidateQueries({ queryKey: ['community-savings'] });
          void queryClient.invalidateQueries({ queryKey: ['group-buying-deals'] });
          void queryClient.invalidateQueries({ queryKey: ['group-buying-orders'] });
          void queryClient.invalidateQueries({ queryKey: ['demand-pools'] });
          break;
        case 'IOT':
        case 'IOT_ALERTS':
          void queryClient.invalidateQueries({ queryKey: ['iot-sensors'] });
          void queryClient.invalidateQueries({ queryKey: ['iot-anomalies'] });
          break;
        case 'NOTIFICATIONS':
          void queryClient.invalidateQueries({ queryKey: ['notifications'] });
          void queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
          break;
        case 'VISITORS':
        case 'GATE':
          void queryClient.invalidateQueries({ queryKey: ['visitors'] });
          void queryClient.invalidateQueries({ queryKey: ['visitor-passes'] });
          void queryClient.invalidateQueries({ queryKey: ['guard-visitors'] });
          break;
        case 'EMERGENCY':
        case 'SOS':
          void queryClient.invalidateQueries({ queryKey: ['emergency-alerts'] });
          void queryClient.invalidateQueries({ queryKey: ['active-sos'] });
          break;
        case 'EVENTS':
        case 'CALENDAR':
          void queryClient.invalidateQueries({ queryKey: ['events'] });
          void queryClient.invalidateQueries({ queryKey: ['calendar-events'] });
          void queryClient.invalidateQueries({ queryKey: ['mana-calendar'] });
          break;
        case 'POLLS':
          void queryClient.invalidateQueries({ queryKey: ['polls'] });
          void queryClient.invalidateQueries({ queryKey: ['active-polls'] });
          break;
        case 'PARKING':
          void queryClient.invalidateQueries({ queryKey: ['parking-bays'] });
          void queryClient.invalidateQueries({ queryKey: ['parking-bookings'] });
          break;
        case 'FACILITIES':
          void queryClient.invalidateQueries({ queryKey: ['facilities'] });
          void queryClient.invalidateQueries({ queryKey: ['facility-bookings'] });
          break;
        case 'PERSONAL_FINANCE':
        case 'FINANCE':
          void queryClient.invalidateQueries({ queryKey: ['personal-finance-dashboard'] });
          void queryClient.invalidateQueries({ queryKey: ['personal-finance-accounts'] });
          void queryClient.invalidateQueries({ queryKey: ['personal-finance-transactions'] });
          void queryClient.invalidateQueries({ queryKey: ['personal-finance-bills'] });
          break;
        default:
          void queryClient.invalidateQueries({ queryKey: [moduleName.toLowerCase()] });
          break;
      }
    };

    const onLiveEvent = (topic: string, fallbackModule: string) => (raw: unknown) => {
      const event = parseEvent(raw);
      const moduleName = event?.module || fallbackModule;
      if (!moduleName) {
        secureLog.warn('[RealtimeSync] Ignoring event with no module on topic', topic);
        return;
      }
      secureLog.debug(`[RealtimeSync] Live event on ${topic}:`, event || raw);
      invalidateModule(moduleName);
    };

    const subscriptions: Array<[string, string]> = [];
    if (communityId != null) {
      subscriptions.push(
        [`/topic/community/${communityId}`, 'FEED'],
        [`/topic/community/${communityId}/feed`, 'FEED'],
        [`/topic/community/${communityId}/iot-feed`, 'IOT'],
        [`/topic/community/${communityId}/group-orders`, 'GROUP_ORDERS'],
        [`/topic/emergency/${communityId}`, 'EMERGENCY'],
        [`/topic/community/${communityId}/emergency`, 'EMERGENCY'],
        [`/topic/community/${communityId}/emergency/sos`, 'EMERGENCY'],
        [`/topic/community/${communityId}/sos/critical`, 'EMERGENCY'],
        [`/topic/community/${communityId}/gate/events`, 'VISITORS'],
        [`/topic/community/${communityId}/gate/alerts`, 'VISITORS'],
        // Gate staff and the office only; the server turns others away.
        [`/topic/community/${communityId}/visitors`, 'VISITORS'],
      );
    }

    // The user's own channels.
    subscriptions.push(
      [`/topic/user/${userId}/notifications`, 'NOTIFICATIONS'],
      [`/topic/notifications/${userId}`, 'NOTIFICATIONS'],
      ['/user/queue/notifications', 'NOTIFICATIONS'],
      ['/user/queue/commerce', 'COMMERCE'],
    );

    const unsubscribe = subscriptions.map(([topic, moduleName]) =>
      websocketManager.subscribe(topic, onLiveEvent(topic, moduleName))
    );

    // Real-time chat list updates (replaces 30s blind polling while connected).
    const unsubscribeChatUser = websocketManager.subscribe(
      `/topic/chat-user/${userId}`,
      (raw: unknown) => {
        const evt = raw as ChatConversationEventDto | null;
        if (!evt || evt.conversationId == null) return;
        const fromSelf = evt.senderId === userId;

        queryClient.setQueryData<ConversationDto[]>(['conversations'], (prev) => {
          if (!prev) {
            void queryClient.invalidateQueries({ queryKey: ['conversations'] });
            return prev;
          }
          const idx = prev.findIndex((c) => c.id === evt.conversationId);
          if (idx === -1) {
            void queryClient.invalidateQueries({ queryKey: ['conversations'] });
            return prev;
          }
          const existing = prev[idx];
          const updated: ConversationDto = {
            ...existing,
            lastMessage: evt.lastMessage ?? existing.lastMessage,
            lastMessageAt: evt.lastMessageAt ?? existing.lastMessageAt,
            unreadCount: fromSelf
              ? (existing.unreadCount ?? 0)
              : (existing.unreadCount ?? 0) + 1,
          };
          const next = [...prev];
          next.splice(idx, 1);
          next.unshift(updated);
          return next;
        });
      }
    );

    // WhatsApp-style 5-second presence heartbeat while app is active in foreground.
    const sendPresenceHeartbeat = () => {
      if (AppState.currentState === 'active' && websocketManager.isConnected) {
        websocketManager.publish(PRESENCE_HEARTBEAT_DEST, {});
      }
    };

    const heartbeatTimer = setInterval(sendPresenceHeartbeat, PRESENCE_HEARTBEAT_INTERVAL_MS);
    const appStateSub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        sendPresenceHeartbeat();
      }
    });

    const unsubscribeCommUser = websocketManager.subscribe(
      `/topic/comm/user/${userId}`,
      () => {
        void queryClient.invalidateQueries({ queryKey: ['conversations'] });
        void queryClient.invalidateQueries({ queryKey: ['comm-conversations'] });
      }
    );

    const unsubscribeConnect = websocketManager.onConnect(() => {
      resyncFeed();
      sendPresenceHeartbeat();
      void commService.flushOfflineQueue(userId).then((flushed) => {
        if (flushed > 0) {
          void queryClient.invalidateQueries({ queryKey: ['comm-conversations'] });
        }
      });
    });

    // Subscriptions can be installed after the shared socket is already open.
    if (websocketManager.isConnected) {
      resyncFeed();
      sendPresenceHeartbeat();
    }

    return () => {
      clearInterval(heartbeatTimer);
      appStateSub.remove();
      unsubscribeConnect();
      unsubscribeCommUser();
      unsubscribeChatUser();
      unsubscribe.forEach((stop) => stop());
    };
  }, [isAuthenticated, enabled, user?.id, user?.communityId, queryClient]);
}
