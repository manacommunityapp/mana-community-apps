import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, FlatList, Modal, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { COLORS, RADIUS } from '@/constants/config';
import { gateOpsService, type AmenityEntry } from '@/services/gateOpsService';
import { clubhouseService } from '@/services/clubhouseService';
import CounterChargeSheet from '@/components/clubhouse/CounterChargeSheet';
import {
  communityDeviceService,
  deviceCode,
  deviceMode,
  type DeviceStatus,
  type LocalDeviceMode,
} from '@/services/communityDeviceService';

/** Long enough not to nag the server, short enough that a blocked counter stops soon. */
const STATUS_POLL_MS = 2 * 60_000;

type ScanTarget = 'booking' | 'pass' | null;
type PassResult = { granted: boolean; title: string; detail?: string };

const httpStatus = (e: unknown) => (e as { response?: { status?: number } })?.response?.status;

function errorText(e: unknown, fallback: string): string {
  const status = httpStatus(e);
  if (status === 404) return 'No booking with that code today.';
  if (status === 403) return "Your role can't do this at the counter.";
  const message = (e as { response?: { data?: { message?: string } } })?.response?.data?.message;
  return message || fallback;
}

/** The clubhouse front desk: today's bookings, check-in and check-out, and guest-pass scans. */
export default function ClubhouseCounterScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const societyId = useAuth((s) => Number(s.user?.communityId) || 0);
  const communityName = useAuth((s) => s.user?.communityName);
  const [mode, setMode] = useState<LocalDeviceMode | null | undefined>(deviceMode.peek());
  const [status, setStatus] = useState<DeviceStatus | 'UNKNOWN' | null>(null);
  const [code, setCode] = useState('');
  const [entry, setEntry] = useState<AmenityEntry | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [scan, setScan] = useState<ScanTarget>(null);
  const [pass, setPass] = useState<PassResult | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [charging, setCharging] = useState(false);

  const checkStatus = useCallback(async () => {
    const current = await deviceMode.get();
    setMode(current);
    if (!current || current.kind !== 'CLUBHOUSE_COUNTER') {
      router.replace('/device-mode' as never);
      return;
    }
    try {
      setStatus((await communityDeviceService.status()).status);
    } catch (e) {
      // Offline: keep the last known status. A 403 means the server no longer knows this secret.
      if (httpStatus(e) === 403) setStatus('UNKNOWN');
    }
  }, [router]);

  useFocusEffect(useCallback(() => {
    void checkStatus();
    const timer = setInterval(() => void checkStatus(), STATUS_POLL_MS);
    return () => clearInterval(timer);
  }, [checkStatus]));

  const active = status === 'ACTIVE';
  const today = useQuery({
    queryKey: ['counter-bookings-today'],
    queryFn: gateOpsService.amenityToday,
    enabled: active,
    refetchInterval: 60_000,
  });

  useEffect(() => { if (!active) setEntry(null); }, [active]);

  const lookup = async (raw: string) => {
    const value = raw.trim();
    if (!value) return;
    setWorking(true);
    setMessage(null);
    try {
      setEntry(await gateOpsService.amenityLookup(value));
      setCode(value);
    } catch (e) {
      setEntry(null);
      setMessage(errorText(e, 'Could not find that booking.'));
    } finally {
      setWorking(false);
    }
  };

  const act = async (booking: AmenityEntry, action: 'in' | 'out') => {
    setWorking(true);
    setMessage(null);
    try {
      const updated = action === 'in'
        ? await gateOpsService.amenityCheckIn(booking.bookingNumber)
        : await gateOpsService.amenityCheckOut(booking.bookingNumber);
      setEntry(updated);
      setMessage(action === 'in' ? `${updated.bookedBy ?? 'Resident'} checked in.` : 'Checked out.');
      void queryClient.invalidateQueries({ queryKey: ['counter-bookings-today'] });
    } catch (e) {
      setMessage(errorText(e, action === 'in' ? 'Could not check in.' : 'Could not check out.'));
    } finally {
      setWorking(false);
    }
  };

  const validatePass = async (token: string) => {
    setWorking(true);
    try {
      const res = await clubhouseService.validateTurnstileQr(societyId, token);
      setPass({
        granted: !!res.accessGranted,
        title: res.accessGranted ? `Let in${res.guestName ? `: ${res.guestName}` : ''}` : 'Do not let in',
        detail: [res.message, res.unitCode ? `Flat ${res.unitCode}` : null].filter(Boolean).join(' · ') || undefined,
      });
    } catch (e) {
      setPass({ granted: false, title: 'Could not check this pass', detail: errorText(e, 'Try again or check the pass by hand.') });
    } finally {
      setWorking(false);
    }
  };

  const openScanner = async (target: Exclude<ScanTarget, null>) => {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        setMessage('Allow the camera to scan codes.');
        return;
      }
    }
    setPass(null);
    setScan(target);
  };

  const onScanned = (data: string) => {
    const target = scan;
    setScan(null);
    if (target === 'booking') void lookup(data);
    if (target === 'pass') void validatePass(data);
  };

  if (!mode || status === null) {
    return (
      <SafeAreaView style={s.center}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </SafeAreaView>
    );
  }

  if (!active) {
    const blocked = status === 'BLOCKED';
    const unknown = status === 'UNKNOWN';
    return (
      <SafeAreaView style={s.center}>
        <Ionicons name={blocked ? 'lock-closed-outline' : 'hourglass-outline'} size={44} color={blocked ? COLORS.error : COLORS.primary} />
        <Text style={s.bigTitle}>
          {blocked ? 'This counter is blocked' : unknown ? 'Set this counter up again' : 'Waiting for approval'}
        </Text>
        <Text style={s.centerText}>
          {blocked
            ? 'An admin blocked this tablet. Ask them to unblock it in Community or Manage.'
            : unknown
              ? 'The server no longer recognises this tablet.'
              : 'An admin approves it in Community or Manage: Security, then Clubhouse and lobby tablets. Check the code matches.'}
        </Text>
        {!blocked && !unknown && <Text style={s.code}>{deviceCode(mode.deviceId)}</Text>}
        <View style={s.row}>
          {!blocked && !unknown && (
            <TouchableOpacity accessibilityRole="button" style={s.secondary} onPress={() => void checkStatus()}>
              <Text style={s.secondaryText}>Check again</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity accessibilityRole="button" style={s.secondary} onPress={() => router.replace('/device-mode' as never)}>
            <Text style={s.secondaryText}>{unknown ? 'Set up again' : 'Change mode'}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const header = (
    <View style={s.headerBlock}>
      <View style={s.row}>
        <View style={s.grow}>
          <Text style={s.title}>{mode.label}</Text>
          <Text style={s.muted}>{communityName ?? 'Clubhouse counter'}</Text>
        </View>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Change tablet mode" style={s.iconBtn} onPress={() => router.push('/device-mode' as never)}>
          <Ionicons name="settings-outline" size={22} color={COLORS.text} />
        </TouchableOpacity>
      </View>

      <View style={s.row}>
        <TouchableOpacity accessibilityRole="button" style={[s.scanBtn, s.grow]} onPress={() => void openScanner('booking')}>
          <Ionicons name="qr-code-outline" size={22} color={COLORS.white} />
          <Text style={s.scanText}>Scan booking</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" style={[s.scanBtn, s.passBtn, s.grow]} onPress={() => void openScanner('pass')}>
          <Ionicons name="ticket-outline" size={22} color={COLORS.white} />
          <Text style={s.scanText}>Scan guest pass</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity accessibilityRole="button" style={[s.scanBtn, s.chargeBtn]} onPress={() => setCharging(true)}>
        <Ionicons name="cafe-outline" size={22} color={COLORS.white} />
        <Text style={s.scanText}>Charge a flat&apos;s tab</Text>
      </TouchableOpacity>

      <View style={s.row}>
        <TextInput
          accessibilityLabel="Booking code"
          style={[s.input, s.grow]}
          value={code}
          onChangeText={setCode}
          placeholder="Booking code"
          placeholderTextColor={COLORS.textMuted}
          autoCapitalize="characters"
          returnKeyType="search"
          onSubmitEditing={() => void lookup(code)}
        />
        <TouchableOpacity accessibilityRole="button" style={[s.secondary, (!code.trim() || working) && s.disabled]} disabled={!code.trim() || working} onPress={() => void lookup(code)}>
          <Text style={s.secondaryText}>Find</Text>
        </TouchableOpacity>
      </View>

      {working && <ActivityIndicator color={COLORS.primary} />}
      {message && <Text style={s.message}>{message}</Text>}

      {pass && (
        <View style={[s.passCard, pass.granted ? s.passOk : s.passNo]}>
          <Ionicons name={pass.granted ? 'checkmark-circle' : 'close-circle'} size={28} color={pass.granted ? COLORS.success : COLORS.error} />
          <View style={s.grow}>
            <Text style={s.cardTitle}>{pass.title}</Text>
            {pass.detail && <Text style={s.muted}>{pass.detail}</Text>}
          </View>
        </View>
      )}

      {entry && <BookingCard booking={entry} working={working} onAct={act} highlighted />}

      <Text style={s.section}>Today at the clubhouse</Text>
      {today.isError && <Text style={s.message}>{errorText(today.error, "Could not load today's bookings.")}</Text>}
    </View>
  );

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <FlatList
        data={today.data ?? []}
        keyExtractor={(b) => String(b.id)}
        ListHeaderComponent={header}
        renderItem={({ item }) => <BookingCard booking={item} working={working} onAct={act} />}
        contentContainerStyle={s.list}
        keyboardShouldPersistTaps="handled"
        refreshing={today.isRefetching}
        onRefresh={() => void today.refetch()}
        ListEmptyComponent={today.isLoading ? <ActivityIndicator color={COLORS.primary} /> : <Text style={s.muted}>No bookings today.</Text>}
      />

      <CounterChargeSheet
        visible={charging}
        onClose={() => setCharging(false)}
        societyId={societyId}
        terminalId={mode.deviceId}
        outletName={mode.label}
      />

      <Modal visible={scan !== null} animationType="slide" onRequestClose={() => setScan(null)}>
        <SafeAreaView style={s.scanner}>
          <Text style={s.scannerTitle}>{scan === 'pass' ? 'Scan the guest pass' : 'Scan the booking QR'}</Text>
          {scan !== null && (
            <CameraView
              style={s.camera}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={({ data }) => onScanned(data)}
            />
          )}
          <TouchableOpacity accessibilityRole="button" style={s.secondary} onPress={() => setScan(null)}>
            <Text style={s.secondaryText}>Cancel</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

function BookingCard({ booking, working, onAct, highlighted }: {
  booking: AmenityEntry;
  working: boolean;
  onAct: (b: AmenityEntry, action: 'in' | 'out') => void;
  highlighted?: boolean;
}) {
  const status = booking.status?.toUpperCase();
  const checkedIn = status === 'CHECKED_IN';
  const done = ['COMPLETED', 'CHECKED_OUT', 'CANCELLED', 'NO_SHOW', 'REJECTED'].includes(status ?? '');
  return (
    <View style={[s.card, highlighted && s.cardHighlighted]}>
      <View style={s.row}>
        <View style={s.grow}>
          <Text style={s.cardTitle}>{booking.resourceName ?? 'Booking'} · {booking.startTime}–{booking.endTime}</Text>
          <Text style={s.muted}>
            {[booking.bookedBy, booking.flatNumber ? `Flat ${booking.flatNumber}` : null, booking.guests ? `${booking.guests} guests` : null]
              .filter(Boolean).join(' · ')}
          </Text>
          <Text style={s.muted}>{booking.bookingNumber} · {booking.status}</Text>
          {!booking.mayEnter && !checkedIn && !done && booking.holdReason && <Text style={s.hold}>{booking.holdReason}</Text>}
        </View>
        {!done && (
          checkedIn ? (
            <TouchableOpacity accessibilityRole="button" style={[s.secondary, working && s.disabled]} disabled={working} onPress={() => onAct(booking, 'out')}>
              <Text style={s.secondaryText}>Check out</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              accessibilityRole="button"
              style={[s.primary, (working || !booking.mayEnter) && s.disabled]}
              disabled={working || !booking.mayEnter}
              onPress={() => onAct(booking, 'in')}
            >
              <Text style={s.primaryText}>Check in</Text>
            </TouchableOpacity>
          )
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 14, backgroundColor: COLORS.background },
  list: { padding: 20, gap: 10 },
  headerBlock: { gap: 14, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1 },
  title: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  bigTitle: { fontSize: 24, fontWeight: '800', color: COLORS.text, textAlign: 'center' },
  centerText: { fontSize: 15, color: COLORS.textSecondary, textAlign: 'center', maxWidth: 520, lineHeight: 22 },
  code: { fontSize: 44, fontWeight: '800', letterSpacing: 6, color: COLORS.text },
  muted: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  scanBtn: { minHeight: 64, borderRadius: RADIUS.lg, backgroundColor: COLORS.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  passBtn: { backgroundColor: COLORS.primaryDark },
  chargeBtn: { backgroundColor: COLORS.success },
  scanText: { color: COLORS.white, fontWeight: '800', fontSize: 16 },
  input: { minHeight: 48, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, paddingHorizontal: 12, fontSize: 16, color: COLORS.text, backgroundColor: COLORS.surface },
  message: { fontSize: 14, color: COLORS.textSecondary },
  section: { fontSize: 15, fontWeight: '800', color: COLORS.text, marginTop: 8 },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border, padding: 14 },
  cardHighlighted: { borderColor: COLORS.primary, borderWidth: 2 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  hold: { fontSize: 13, color: COLORS.warning, marginTop: 4 },
  passCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: RADIUS.lg, borderWidth: 1 },
  passOk: { backgroundColor: '#E8F5E9', borderColor: COLORS.success },
  passNo: { backgroundColor: '#FFEBEE', borderColor: COLORS.error },
  primary: { minHeight: 44, borderRadius: RADIUS.md, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  primaryText: { color: COLORS.white, fontWeight: '700' },
  secondary: { minHeight: 44, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  secondaryText: { color: COLORS.primary, fontWeight: '700' },
  disabled: { opacity: 0.5 },
  scanner: { flex: 1, backgroundColor: '#000', padding: 20, gap: 16 },
  scannerTitle: { color: '#fff', fontSize: 18, fontWeight: '700', textAlign: 'center' },
  camera: { flex: 1, borderRadius: RADIUS.lg, overflow: 'hidden' },
});
