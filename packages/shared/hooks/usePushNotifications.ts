import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import * as Device from 'expo-device';
import { useRouter } from 'expo-router';
import { profileService } from '@/services/profileService';
import { commService } from '@/services/commService';
import { chatDeviceId } from '@/utils/chatDevice';
import { tokenStore } from '@/services/apiClient';
import { accessNoticeRoute } from '@/services/accessRequestService';
import Constants from 'expo-constants';
import { secureLog } from '@/security';
import { currentAppOwns } from '@/platform/currentApp';

let Notifications: typeof import('expo-notifications') | null = null;

function isAndroidExpoGo(): boolean {
  return Platform.OS === 'android' && (
    Constants.appOwnership === 'expo' || Constants.expoGoConfig != null
  );
}

try {
  if (Platform.OS !== 'web') {
    Notifications = require('expo-notifications');
  }

  if (Notifications && Platform.OS !== 'web') {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });

    if (Platform.OS === 'android' && !isAndroidExpoGo()) {
      void configureAndroidNotificationChannels();
    }
  }
} catch {
  if (!__DEV__) {
    secureLog.warn('[Push] expo-notifications not available');
  }
}

async function configureAndroidNotificationChannels(): Promise<void> {
  const notifs = Notifications;
  if (!notifs || Platform.OS !== 'android') return;

  const channels: Array<[string, Parameters<typeof notifs.setNotificationChannelAsync>[1]]> = [
    ['default', {
      name: 'Community Notices & Updates',
      importance: notifs.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#4F46E5',
      sound: 'default',
    }],
    ['chat', {
      name: 'Chat & Direct Messages',
      importance: notifs.AndroidImportance.HIGH,
      vibrationPattern: [0, 150],
      lightColor: '#4F46E5',
      sound: 'default',
    }],
    ['security', {
      name: 'Gate Approvals & Visitors',
      importance: notifs.AndroidImportance.MAX,
      vibrationPattern: [0, 300, 150, 300],
      lightColor: '#059669',
      sound: 'default',
    }],
    ['emergency', {
      name: 'Emergency & SOS Alerts',
      importance: notifs.AndroidImportance.MAX,
      vibrationPattern: [0, 500, 200, 500],
      lightColor: '#DC2626',
      sound: 'default',
    }],
    ['events', {
      name: 'Events & Calendar',
      importance: notifs.AndroidImportance.DEFAULT,
      sound: 'default',
    }],
    ['sports', {
      name: 'Sports & Tournaments',
      importance: notifs.AndroidImportance.HIGH,
      sound: 'default',
    }],
    ['auctions', {
      name: 'Auctions & Live Bidding',
      importance: notifs.AndroidImportance.HIGH,
      sound: 'default',
    }],
    ['finance', {
      name: 'Maintenance Dues & Invoices',
      importance: notifs.AndroidImportance.HIGH,
      sound: 'default',
    }],
  ];

  for (const [channelId, configuration] of channels) {
    try {
      await notifs.setNotificationChannelAsync(channelId, configuration);
    } catch (err) {
      // Channel setup is optional in runtimes with incomplete native notification support.
      secureLog.warn('[Push] Notification channel unavailable', {
        channelId,
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }
}

/**
 * Sync the OS home screen app icon badge count
 */
export async function syncAppBadge(count: number): Promise<void> {
  if (Notifications && typeof Notifications.setBadgeCountAsync === 'function') {
    try {
      await Notifications.setBadgeCountAsync(Math.max(0, count));
    } catch {
      // Ignored if badge unsupported on specific device/launcher
    }
  }
}

/**
 * Clear the OS home screen app icon badge
 */
export async function clearAppBadge(): Promise<void> {
  await syncAppBadge(0);
}

export function resolveRoute(data: Record<string, unknown>): string | null {
  const accessRoute = accessNoticeRoute(data?.actionUrl);
  if (accessRoute) return accessRoute;
  const type = data?.type as string | undefined;
  switch (type) {
    // Chat
    case 'NEW_MESSAGE':
    case 'CHAT_MESSAGE':
      return data.conversationId ? `/chat/${data.conversationId}` : '/tabs/chat';

    // Feed
    case 'NEW_POST':
    case 'POST_LIKE':
    case 'POST_COMMENT':
      return '/tabs/feed';

    // Events
    case 'NEW_EVENT':
    case 'EVENT_REMINDER':
    case 'REPORT_EXPORT_READY':
      return '/tabs/events';

    // Sports
    case 'SPORTS_MATCH':
    case 'SPORTS_RESULT':
    case 'SPORTS_TOURNAMENT':
    case 'SPORTS_CHALLENGE':
      if (data.matchId) return `/sports/match/${data.matchId}`;
      if (data.tournamentId) return `/sports/tournament/${data.tournamentId}`;
      if (data.challengeId) return '/sports/challenge';
      return '/sports';

    // Marketplace & Auction
    case 'AUCTION_BID':
    case 'AUCTION_START':
    case 'AUCTION_ENDED':
    case 'AUCTION_SOLD':
    case 'AUCTION_ITEM_WON':
    case 'AUCTION_ITEM_OUTBID':
      return data.auctionId ? `/auction/${data.auctionId}` : '/auction';
    case 'AUCTION_OUTBID':
    case 'AUCTION_PLAYER_SOLD':
      return data.auctionId ? `/sports/auction/${data.auctionId}` : '/sports';
    case 'MARKETPLACE_LISTING':
    case 'MARKETPLACE_OFFER':
      return data.listingId ? `/marketplace/${data.listingId}` : '/marketplace';

    // IoT & Smart Meters
    case 'IOT_ANOMALY':
      return '/iot';

    // Visitors & Parking
    case 'VISITOR_ARRIVAL':
    case 'VISITOR_APPROVAL':
      return '/visitors';
    case 'PARKING_VIOLATION':
    case 'PARKING_ASSIGNED':
      return '/parking';

    // Safety & Emergency
    case 'SOS':
      return ['/guard/tabs/sos', '/safety'].find((path) => currentAppOwns(path)) ?? null;
    case 'SOS_ALERT':
    case 'INCIDENT_REPORT':
      return '/healthguard';
    case 'EMERGENCY':
    case 'FIRE_ALERT':
      return '/safety';

    // Finance
    case 'PAYMENT_DUE':
    case 'PAYMENT_RECEIVED':
    case 'INVOICE':
      return '/finance';

    // Home services and health appointments
    case 'HOME_SERVICE_JOB':
      return '/home-services/provider-deck';
    case 'HOME_SERVICE_BOOKING':
      return data.bookingId ? `/home-services/tracking/${data.bookingId}` : '/home-services/bookings';
    case 'HEALTH_APPOINTMENT_REQUEST':
      return '/health/provider';
    case 'HEALTH_APPOINTMENT':
      return data.appointmentId ? `/health/appointments/${data.appointmentId}` : '/health';

    // HR (Workforce and Field apps). Each type opens a fixed HR screen; the server sends no route.
    case 'HR_LEAVE_REQUEST':
      return '/hrm/approvals';
    case 'HR_LEAVE_DECISION':
      return '/hrm/leaves';
    case 'HR_SHIFT_ASSIGNED':
    case 'HR_SWAP_REQUEST':
    case 'HR_SWAP_DECISION':
      return '/hrm/shifts';
    case 'HR_SWAP_APPROVAL':
    case 'HR_EXPENSE_SUBMITTED':
      return '/hrm';
    case 'HR_PAYSLIP':
      return '/hrm/payslips';
    case 'HR_EXPENSE_DECISION':
    case 'HR_TRAVEL_DECISION':
      return '/hrm/expenses';
    case 'HR_MISSED_CHECK_IN':
      return '/hrm/punch';
    case 'HR_SUPERVISOR_PUNCH':
      return '/hrm/attendance';
    case 'HR_DOCUMENT_EXPIRY':
      return '/hrm/profile';
    case 'HR_DOCUMENT_EXPIRY_REVIEW':
      return '/hrm/compliance-alerts';

    // Mana Fresh: unpaid or skipped deliveries
    case 'DAILY_BASKET_UNPAID':
    case 'DAILY_BASKET_CANCELLED_UNPAID':
    case 'DAILY_BASKET_LOW_BALANCE':
    case 'DAILY_BASKET_REMINDER':
      return '/daily-basket';
    case 'FRESH_SUBSCRIPTION_SKIPPED':
      return '/fresh';

    // Helpdesk
    case 'TICKET_UPDATE':
    case 'TICKET_ASSIGNED':
    case 'HELPDESK':
      return '/helpdesk';

    // Facilities
    case 'FACILITY_BOOKING':
    case 'FACILITY_CANCELLED':
      return '/facilities';

    // Services
    case 'SERVICE_BOOKING':
    case 'STAFF_ATTENDANCE':
      return '/services';

    // Notices & Governance
    case 'NEW_NOTICE':
    case 'NOTICE':
      return '/notices';
    case 'POLL':
    case 'POLL_RESULT':
      return '/polls';
    case 'GOVERNANCE':
      return '/governance';

    // Inventory & CPOS
    case 'INVENTORY_ALERT':
    case 'ASSET_UPDATE':
      return '/inventory';
    case 'CPOS_UPDATE':
    case 'TENANT_KYC':
      return '/cpos';

    // Food & Commute
    case 'FOOD_ORDER':
    case 'FOOD_READY':
      return '/food';
    case 'COMMUTE_UPDATE':
    case 'SHUTTLE':
      return '/commute';
    case 'MOBILITY_TRIP_OFFER':
      return '/mobility/driver';

    // Shared journeys
    case 'MOBILITY_GROUP_MATCH':
      return '/mobility/journeys/proposals';
    case 'MOBILITY_GROUP_JOIN':
    case 'MOBILITY_GROUP_LEAVE':
    case 'MOBILITY_WAITLISTED':
    case 'MOBILITY_WAITLIST_PROMOTED':
    case 'MOBILITY_GROUP_CANCELLED':
    case 'MOBILITY_REQUEST_EXPIRED':
      return '/mobility/journeys/bookings';

    // Pets & Academy
    case 'PET_ALERT':
      return '/pets';
    case 'ACADEMY':
      return '/academy';

    // Group buying & Offers
    case 'GROUP_BUY':
    case 'GROUP_ORDER_STATUS':
      return '/group-buying';
    case 'OFFER':
    case 'DEAL':
      return '/offers';

    // Notifications screen as fallback for generic
    case 'NOTIFICATION':
      return '/notifications';

    default:
      return null;
  }
}

export function usePushNotifications(isAuthenticated: boolean) {
  const router = useRouter();
  const foregroundSub = useRef<any>(null);
  const responseSub = useRef<any>(null);
  const tokenRegistered = useRef(false);
  const coldStartHandled = useRef(false);

  useEffect(() => {
    const notifs = Notifications;
    if (Platform.OS === 'web' || !notifs || !isAuthenticated) {
      tokenRegistered.current = false;
      return;
    }

    if (tokenRegistered.current) return;

    (async () => {
      if (!Device.isDevice) {
        secureLog.debug('[Push] Skipping — not a physical device');
        return;
      }

      if (isAndroidExpoGo()) {
        secureLog.debug('[Push] Remote push registration requires an Android development build');
        return;
      }

      const { status: existing } = await notifs.getPermissionsAsync();
      let finalStatus = existing;

      if (existing !== 'granted') {
        const { status } = await notifs.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== 'granted') {
        secureLog.debug('[Push] Permission denied');
        return;
      }

      try {
        const projectId =
          Constants?.expoConfig?.extra?.eas?.projectId ??
          (Constants as any)?.easConfig?.projectId ??
          undefined;

        const tokenData = await notifs.getExpoPushTokenAsync(
          projectId ? { projectId } : undefined
        );

        const token = tokenData.data;
        const platform = Platform.OS as 'ios' | 'android';

        await profileService.registerPushToken(token, platform);
        // Only an app with the chat screen can open these.
        if (currentAppOwns('/chat')) commService.registerDeviceSession(chatDeviceId(token), token, platform).catch(() => {});
        await tokenStore.setPushToken(token);
        tokenRegistered.current = true;
        secureLog.debug('[Push] Token registered');
      } catch (err) {
        secureLog.warn('[Push] Token registration failed', err);
      }
    })();

    foregroundSub.current = notifs.addNotificationReceivedListener(
      () => {
        secureLog.debug('[Push] Foreground notification received');
      },
    );

    responseSub.current = notifs.addNotificationResponseReceivedListener(
      (response) => {
        const data = response.notification.request.content.data as Record<string, unknown>;
        const route = resolveRoute(data);
        if (route) {
          setTimeout(() => router.push(route as any), 300);
        }
      },
    );

    // Tapping a notification while the app was terminated does not fire the
    // live listener above; the response must be collected explicitly.
    if (!coldStartHandled.current) {
      coldStartHandled.current = true;
      notifs.getLastNotificationResponseAsync()
        .then((response) => {
          if (!response) return;
          const data = response.notification.request.content.data as Record<string, unknown>;
          const route = resolveRoute(data);
          if (route) {
            setTimeout(() => router.push(route as any), 300);
          }
        })
        .catch((err) => secureLog.warn('[Push] Failed to read cold-start response', err));
    }

    return () => {
      foregroundSub.current?.remove();
      responseSub.current?.remove();
    };
  }, [isAuthenticated, router]);
}
