import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { Ionicons } from '@expo/vector-icons';
import {
  communityDeviceService,
  deviceCode,
  deviceMode,
  type DisplayFeed,
  type DisplayNotice,
  type LocalDeviceMode,
} from '@/services/communityDeviceService';

const FEED_POLL_MS = 60_000;
const PAGE_MS = 12_000;
const NOTICES_PER_PAGE = 3;

const DARK = '#0B1B3F';
const CARD = '#13295C';
const TEXT = '#FFFFFF';
const MUTED = '#B4C5FF';
const URGENT = '#FFB4AB';

const httpStatus = (e: unknown) => (e as { response?: { status?: number } })?.response?.status;

function formatTime(d: Date) {
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatEventDate(date?: string | null, time?: string | null) {
  const parsed = date ? new Date(`${date}T00:00:00`) : null;
  const day = parsed && !Number.isNaN(parsed.getTime())
    ? parsed.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })
    : date ?? '';
  return [day, time ? time.slice(0, 5) : null].filter(Boolean).join(' · ');
}

/**
 * A lobby screen. Runs signed out: it proves itself with the secret it got when an admin set
 * it up, and shows only society-wide notices and upcoming events.
 */
export default function LobbyDisplayScreen() {
  useKeepAwake();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const [mode, setMode] = useState<LocalDeviceMode | null | undefined>(undefined);
  const [feed, setFeed] = useState<DisplayFeed | null>(null);
  const [offlineSince, setOfflineSince] = useState<Date | null>(null);
  const [unknown, setUnknown] = useState(false);
  const [now, setNow] = useState(new Date());
  const [page, setPage] = useState(0);
  const lastLoaded = useRef<Date | null>(null);

  const load = useCallback(async () => {
    const current = await deviceMode.get();
    setMode(current);
    if (!current || current.kind !== 'LOBBY_DISPLAY') return;
    try {
      const next = await communityDeviceService.displayFeed();
      setFeed(next);
      setUnknown(false);
      setOfflineSince(null);
      lastLoaded.current = new Date();
    } catch (e) {
      if (httpStatus(e) === 403) setUnknown(true);
      else setOfflineSince((prev) => prev ?? new Date());
    }
  }, []);

  useEffect(() => {
    void load();
    const poll = setInterval(() => void load(), FEED_POLL_MS);
    const clock = setInterval(() => setNow(new Date()), 15_000);
    const pager = setInterval(() => setPage((p) => p + 1), PAGE_MS);
    return () => { clearInterval(poll); clearInterval(clock); clearInterval(pager); };
  }, [load]);

  const stop = () => {
    Alert.alert('Stop the display?', 'This tablet goes back to the sign-in screen. Setting it up again needs a new approval.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Stop',
        style: 'destructive',
        onPress: () => void deviceMode.clear().then(() => router.replace('/auth/login' as never)),
      },
    ]);
  };

  if (mode === undefined) {
    return <View style={s.screen}><ActivityIndicator color={TEXT} size="large" /></View>;
  }

  if (!mode || mode.kind !== 'LOBBY_DISPLAY' || unknown) {
    return (
      <View style={[s.screen, s.center]}>
        <Ionicons name="tv-outline" size={56} color={MUTED} />
        <Text style={s.bigTitle}>{unknown ? 'Set this display up again' : 'This tablet is not a lobby display'}</Text>
        <Text style={s.centerText}>
          {unknown ? 'The server no longer recognises this display.' : 'Sign in as a society admin in Mana Gate and choose Lobby display.'}
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          style={s.button}
          onPress={() => void deviceMode.clear().then(() => router.replace('/auth/login' as never))}
        >
          <Text style={s.buttonText}>Go to sign-in</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const status = feed?.status ?? null;
  if (status !== 'ACTIVE') {
    const blocked = status === 'BLOCKED';
    return (
      <Pressable style={[s.screen, s.center]} onLongPress={stop} delayLongPress={3000}>
        {status === null && !offlineSince ? (
          <ActivityIndicator color={TEXT} size="large" />
        ) : (
          <>
            <Ionicons name={blocked ? 'lock-closed-outline' : 'hourglass-outline'} size={56} color={blocked ? URGENT : MUTED} />
            <Text style={s.bigTitle}>{blocked ? 'This display is blocked' : offlineSince && !status ? 'Connecting…' : 'Waiting for approval'}</Text>
            {!blocked && (
              <>
                <Text style={s.centerText}>
                  An admin approves it in Community or Manage: Security, then Clubhouse and lobby tablets.
                </Text>
                <Text style={s.code}>{deviceCode(mode.deviceId)}</Text>
                <Text style={s.small}>{mode.label}</Text>
              </>
            )}
          </>
        )}
      </Pressable>
    );
  }

  const notices = feed?.notices ?? [];
  const events = feed?.events ?? [];
  const pages = Math.max(1, Math.ceil(notices.length / NOTICES_PER_PAGE));
  const shown = notices.slice((page % pages) * NOTICES_PER_PAGE, (page % pages) * NOTICES_PER_PAGE + NOTICES_PER_PAGE);

  return (
    <View style={s.screen}>
      <Pressable onLongPress={stop} delayLongPress={3000} style={s.topBar} accessibilityHint="Hold for three seconds to stop the display">
        <View style={s.grow}>
          <Text style={s.society} numberOfLines={1}>{feed?.communityName ?? 'Your society'}</Text>
          <Text style={s.small}>{now.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
        </View>
        <Text style={s.clock}>{formatTime(now)}</Text>
      </Pressable>

      {offlineSince && (
        <Text style={s.offline}>
          Offline. Last updated {lastLoaded.current ? formatTime(lastLoaded.current) : 'earlier'}.
        </Text>
      )}

      <View style={[s.columns, !wide && s.stacked]}>
        <View style={[s.column, wide && s.noticesColumn]}>
          <Text style={s.heading}>Notices{pages > 1 ? `  ${(page % pages) + 1}/${pages}` : ''}</Text>
          {shown.length === 0 ? (
            <Text style={s.empty}>No notices right now.</Text>
          ) : (
            shown.map((n) => <NoticeCard key={n.id} notice={n} />)
          )}
        </View>
        <View style={s.column}>
          <Text style={s.heading}>Coming up</Text>
          {events.length === 0 ? (
            <Text style={s.empty}>No upcoming events.</Text>
          ) : (
            events.slice(0, wide ? 6 : 3).map((e) => (
              <View key={e.id} style={s.card}>
                <Text style={s.eventDate}>{formatEventDate(e.startDate, e.startTime)}</Text>
                <Text style={s.cardTitle} numberOfLines={2}>{e.title}</Text>
                {e.venue && <Text style={s.small} numberOfLines={1}>{e.venue}</Text>}
              </View>
            ))
          )}
        </View>
      </View>
    </View>
  );
}

function NoticeCard({ notice }: { notice: DisplayNotice }) {
  const urgent = notice.priority === 'URGENT' || notice.priority === 'HIGH';
  return (
    <View style={[s.card, urgent && s.urgentCard]}>
      <View style={s.noticeHead}>
        {notice.pinned && <Ionicons name="pin" size={18} color={MUTED} />}
        {urgent && <Text style={s.urgentTag}>Important</Text>}
        <Text style={[s.cardTitle, s.grow]} numberOfLines={2}>{notice.title}</Text>
      </View>
      {notice.body && <Text style={s.body} numberOfLines={5}>{notice.body}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: DARK, padding: 32 },
  center: { alignItems: 'center', justifyContent: 'center', gap: 18 },
  grow: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  society: { color: TEXT, fontSize: 30, fontWeight: '800' },
  clock: { color: TEXT, fontSize: 44, fontWeight: '800' },
  offline: { color: URGENT, fontSize: 16, marginBottom: 12 },
  columns: { flex: 1, flexDirection: 'row', gap: 24 },
  stacked: { flexDirection: 'column' },
  column: { flex: 1, gap: 14 },
  noticesColumn: { flex: 1.6 },
  heading: { color: MUTED, fontSize: 20, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 },
  card: { backgroundColor: CARD, borderRadius: 18, padding: 20, gap: 8 },
  urgentCard: { borderWidth: 2, borderColor: URGENT },
  noticeHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  urgentTag: { color: DARK, backgroundColor: URGENT, fontWeight: '800', fontSize: 13, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  cardTitle: { color: TEXT, fontSize: 24, fontWeight: '700' },
  body: { color: TEXT, fontSize: 18, lineHeight: 26, opacity: 0.9 },
  eventDate: { color: MUTED, fontSize: 16, fontWeight: '700' },
  small: { color: MUTED, fontSize: 16 },
  empty: { color: MUTED, fontSize: 18 },
  bigTitle: { color: TEXT, fontSize: 30, fontWeight: '800', textAlign: 'center' },
  centerText: { color: MUTED, fontSize: 18, textAlign: 'center', maxWidth: 620, lineHeight: 26 },
  code: { color: TEXT, fontSize: 64, fontWeight: '800', letterSpacing: 10 },
  button: { minHeight: 52, borderRadius: 12, backgroundColor: TEXT, paddingHorizontal: 24, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: DARK, fontWeight: '800', fontSize: 16 },
});
