import { ANIMATED_USE_NATIVE_DRIVER } from '@/utils/animationConfig';
import { t } from '@/utils/i18n';
import { useState, useCallback, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  ScrollView, Modal, Vibration, ActivityIndicator, Animated,
  KeyboardAvoidingView, Platform, Alert, Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { COLORS, SHADOWS, RADIUS, SPACING } from '@/constants/config';
import { guardService } from '@/services/guardService';
import { safetyService, type SosIncidentResponse } from '@/services/safetyService';
import { useAuth } from '@/hooks/useAuth';

// ─────────────── Constants ───────────────

const COUNTDOWN_SECS = 5;
const DARK_BG  = '#0B1120';
const DARK_CARD = '#131C2E';
const DARK_BORDER = '#1E2D45';
const DARK_TEXT = '#F1F5F9';
const DARK_MUTED = '#64748B';
const DARK_SUB = '#94A3B8';

type Phase = 'idle' | 'countdown' | 'active';
type IoniconsName = keyof typeof Ionicons.glyphMap;

const PANIC_TYPES: { key: string; label: string; icon: IoniconsName; color: string }[] = [
  { key: 'FIRE',       label: 'guardSos.fire',            icon: 'flame-outline',        color: '#EF4444' },
  { key: 'FIGHT',      label: 'guardSos.fight',  icon: 'alert-circle-outline', color: '#D97706' },
  { key: 'MEDICAL',    label: 'guardSos.medical',         icon: 'medkit-outline',       color: '#3B82F6' },
  { key: 'INTRUSION',  label: 'guardSos.intrusion',       icon: 'shield-outline',       color: '#7C3AED' },
  { key: 'SUSPICIOUS', label: 'guardSos.suspicious',      icon: 'eye-outline',          color: '#059669' },
  { key: 'OTHER',      label: 'guardSos.other',           icon: 'megaphone-outline',    color: '#6B7280' },
];

const LOCATION_CHIPS = [
  'Main Gate', 'Back Gate', 'Parking', 'Tower A', 'Tower B',
  'Clubhouse', 'Pool Area', 'Lobby', 'Terrace', 'Basement',
];

// ─────────────── Pulse animation hook ───────────────

function usePulse(running: boolean) {
  const scale = useRef(new Animated.Value(1)).current;
  const anim  = useRef<Animated.CompositeAnimation | null>(null);
  useEffect(() => {
    if (running) {
      anim.current = Animated.loop(
        Animated.sequence([
          Animated.timing(scale, { toValue: 1.12, duration: 600, useNativeDriver: ANIMATED_USE_NATIVE_DRIVER }),
          Animated.timing(scale, { toValue: 1,    duration: 600, useNativeDriver: ANIMATED_USE_NATIVE_DRIVER }),
        ])
      );
      anim.current.start();
    } else {
      anim.current?.stop();
      scale.setValue(1);
    }
    return () => { anim.current?.stop(); };
  }, [running]);
  return scale;
}

// ─────────────── Countdown phase screen ───────────────

interface CountdownScreenProps {
  countdown: number;
  panicType: string;
  onCancel: () => void;
}

function CountdownScreen({ countdown, panicType, onCancel }: CountdownScreenProps) {
  const scale = usePulse(true);
  const type = PANIC_TYPES.find(p => p.key === panicType)!;

  return (
    <SafeAreaView style={cd.container}>
      <View style={cd.wrap}>
        <Text style={cd.title}>{t('guardSos.sendingIn')}</Text>
        <Animated.View style={[cd.ring, { transform: [{ scale }], borderColor: type.color }]}>
          <View style={[cd.innerCircle, { backgroundColor: type.color }]}>
            <Text style={cd.num}>{countdown}</Text>
          </View>
        </Animated.View>
        <View style={[cd.typeBadge, { borderColor: type.color }]}>
          <Ionicons name={type.icon} size={14} color={type.color} />
          <Text style={[cd.typeBadgeText, { color: type.color }]}>{t(type.label)}</Text>
        </View>
        <Text style={cd.hint}>{t('guardSos.tapCancel')}</Text>
        <TouchableOpacity style={cd.cancelBtn} onPress={onCancel}>
          <Text style={cd.cancelBtnText}>{t('guardSos.cancel')}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

// ─────────────── Active SOS phase screen ───────────────

interface ActiveSosScreenProps {
  incident: SosIncidentResponse | null;
  panicType: string;
  location: string;
  notes: string;
  resolving: boolean;
  sending: boolean;
  onResolve: () => void;
  onRetry: () => void;
}

function ActiveSosScreen({ incident, panicType, location, notes, resolving, sending, onResolve, onRetry }: ActiveSosScreenProps) {
  const scale = usePulse(true);
  const type = PANIC_TYPES.find(p => p.key === panicType)!;

  return (
    <SafeAreaView style={[ac.container, { backgroundColor: DARK_BG }]}>
      <View style={ac.wrap}>
        <Animated.View style={[ac.outerRing, { transform: [{ scale }] }]}>
          <View style={ac.innerRing}>
            <Ionicons name="alert-circle" size={52} color="#fff" />
          </View>
        </Animated.View>

        <Text style={ac.title}>{t(incident ? 'guardSos.active' : 'guardOffline.alertNotSentTitle')}</Text>
        {incident ? (
          <Text style={ac.sub}>{t('guardSos.notified')}</Text>
        ) : (
          <>
            <Text style={[ac.sub, { color: '#FCA5A5', fontWeight: '700' }]}>{t('guardOffline.alertNotSent')}</Text>
            <TouchableOpacity
              style={[ac.resolveBtn, { marginBottom: 16 }, sending && { opacity: 0.6 }]}
              onPress={onRetry}
              disabled={sending}
            >
              {sending ? <ActivityIndicator color="#fff" /> : <Text style={ac.resolveBtnText}>{t('guardSos.sendSos')}</Text>}
            </TouchableOpacity>
          </>
        )}

        <View style={[ac.typeBadge, { borderColor: type.color, backgroundColor: type.color + '22' }]}>
          <Ionicons name={type.icon} size={14} color={type.color} />
          <Text style={[ac.typeBadgeText, { color: type.color }]}>{t(type.label)}</Text>
        </View>

        {!!location && (
          <View style={ac.metaRow}>
            <Ionicons name="location-outline" size={13} color={DARK_MUTED} />
            <Text style={ac.metaText}>{location}</Text>
          </View>
        )}
        {!!notes && (
          <Text style={ac.notesText}>{notes}</Text>
        )}

        {incident && (
          <View style={ac.idBox}>
            <Text style={ac.idLabel}>{t('guardSos.incident')}</Text>
            <Text style={ac.idValue}>#{incident.id} · {incident.status}</Text>
          </View>
        )}

        <View style={ac.helpBox}>
          <Ionicons name="radio-outline" size={14} color={DARK_MUTED} />
          <Text style={ac.helpText}>{t('guardSos.stayCalm')}</Text>
        </View>

        <TouchableOpacity
          style={[ac.resolveBtn, resolving && { opacity: 0.6 }]}
          onPress={onResolve}
          disabled={resolving}
        >
          {resolving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Ionicons name="checkmark-circle-outline" size={18} color="#fff" />
              <Text style={ac.resolveBtnText}>{t('guardSos.markResolved')}</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

/** Where to go: the flat first, then whatever place the resident typed. */
const alertPlace = (a: SosIncidentResponse) =>
  [a.buildingBlock, a.flatNumber, a.locationDetails].filter(Boolean).join(', ') || 'Unknown';

// ─────────────── Main Screen ───────────────

export default function GuardSosScreen() {
  const { user } = useAuth();
  const [phase, setPhase] = useState<Phase>('idle');
  const [countdown, setCountdown] = useState(COUNTDOWN_SECS);
  const [panicType, setPanicType] = useState('OTHER');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [incident, setIncident] = useState<SosIncidentResponse | null>(null);
  const [activeAlerts, setActiveAlerts] = useState<SosIncidentResponse[]>([]);
  const [loadingAlerts, setLoadingAlerts] = useState(false);
  const [alertsFailed, setAlertsFailed] = useState(false);
  const [triggering, setTriggering] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [confirmResolveVisible, setConfirmResolveVisible] = useState(false);
  const [resolveSuccess, setResolveSuccess] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadAlerts = useCallback(async () => {
    setLoadingAlerts(true);
    try {
      setActiveAlerts(await safetyService.loadActiveAlerts());
      setAlertsFailed(false);
    } catch {
      setAlertsFailed(true);
    }
    setLoadingAlerts(false);
  }, []);

  useFocusEffect(useCallback(() => { loadAlerts(); }, [loadAlerts]));

  // Countdown tick
  useEffect(() => {
    if (phase !== 'countdown') return;
    timerRef.current = setInterval(() => {
      setCountdown(c => {
        if (c <= 1) {
          clearInterval(timerRef.current!);
          fireAlert();
          return COUNTDOWN_SECS;
        }
        Vibration.vibrate(80);
        return c - 1;
      });
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [phase]);

  const fireAlert = async () => {
    setTriggering(true);
    // So an earlier alert is never mistaken for this one.
    setIncident(null);
    Vibration.vibrate([200, 100, 200, 100, 200]);
    try {
      const result = await safetyService.triggerSOS({
        emergencyType: panicType === 'OTHER' ? 'GENERAL_PANIC' : (panicType as any),
        severity: 'CRITICAL',
        flatNumber: user?.flatNumber,
        buildingBlock: user?.tower,
        locationDetails: location.trim() || 'Guard mobile SOS',
        notes: notes.trim() || 'Guard requested immediate assistance',
      });
      setIncident(result);
    } catch {
      // Always show active screen — guard safety takes priority over API errors
    } finally {
      setTriggering(false);
      setPhase('active');
      loadAlerts();
    }
  };

  const startCountdown = () => {
    Vibration.vibrate([100, 50, 100]);
    setPhase('countdown');
    setCountdown(COUNTDOWN_SECS);
  };

  const cancelCountdown = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setPhase('idle');
    setCountdown(COUNTDOWN_SECS);
    Vibration.cancel();
  };

  const closeAlert = (alert: SosIncidentResponse) => {
    Alert.alert(t('guardSos.closeAlert'), t('guardSos.closeAlertConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('guardSos.closeAlert'),
        onPress: async () => {
          try {
            await safetyService.resolveAlert(alert.id, 'Closed by guard');
          } catch {
            Alert.alert(t('guardSos.closeAlertFailed'));
          }
          loadAlerts();
        },
      },
    ]);
  };

  const handleResolve = () => {
    setConfirmResolveVisible(true);
  };

  const doResolve = async () => {
    setConfirmResolveVisible(false);
    setResolving(true);
    try {
      if (incident?.id) {
        await safetyService.resolveAlert(incident.id, 'Resolved by guard on scene');
      }
    } catch {}
    setResolving(false);
    setPhase('idle');
    setCountdown(COUNTDOWN_SECS);
    setIncident(null);
    setResolveSuccess(true);
    setTimeout(() => setResolveSuccess(false), 3000);
    loadAlerts();
  };

  if (phase === 'countdown') {
    return <CountdownScreen countdown={countdown} panicType={panicType} onCancel={cancelCountdown} />;
  }

  if (phase === 'active') {
    return (
      <>
        <ActiveSosScreen
          incident={incident}
          panicType={panicType}
          location={location}
          notes={notes}
          resolving={resolving}
          sending={triggering}
          onResolve={handleResolve}
          onRetry={fireAlert}
        />
        <Modal visible={confirmResolveVisible} transparent animationType="slide" onRequestClose={() => setConfirmResolveVisible(false)}>
          <TouchableOpacity style={s.overlay} onPress={() => setConfirmResolveVisible(false)} activeOpacity={1} />
          <View style={s.confirmSheet}>
            <View style={s.sheetHandle} />
            <Text style={s.confirmTitle}>{t('guardSos.resolveQ')}</Text>
            <Text style={s.confirmMsg}>{t('guardSos.resolveWarn')}</Text>
            <TouchableOpacity style={s.confirmResolveBtn} onPress={doResolve}>
              <Text style={s.confirmResolveBtnText}>{t('guardSos.resolveAlert')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.confirmCancelBtn} onPress={() => setConfirmResolveVisible(false)}>
              <Text style={s.confirmCancelBtnText}>{t('guardSos.keepActive')}</Text>
            </TouchableOpacity>
          </View>
        </Modal>
      </>
    );
  }

  const selectedType = PANIC_TYPES.find(p => p.key === panicType)!;

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={s.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={s.headerRow}>
            <View>
              <Text style={s.title}>{t('guardSos.title')}</Text>
              <Text style={s.sub}>{t('guardSos.sub')}</Text>
            </View>
          </View>

          {/* Resolve success banner */}
          {resolveSuccess && (
            <View style={s.successBanner}>
              <Ionicons name="checkmark-circle" size={16} color="#059669" />
              <Text style={s.successBannerText}>{t('guardSos.resolvedBanner')}</Text>
            </View>
          )}

          {alertsFailed && (
            <TouchableOpacity style={s.alertsBanner} onPress={loadAlerts} accessibilityRole="alert">
              <Text style={s.alertsBannerTitle}>{t('common.loadFailed')}</Text>
              <Text style={s.alertNotes}>{t('common.retry')}</Text>
            </TouchableOpacity>
          )}

          {/* Active alerts banner */}
          {activeAlerts.length > 0 && (
            <View style={s.alertsBanner}>
              <View style={s.alertsBannerHeader}>
                <Ionicons name="alert-circle" size={14} color="#EF4444" />
                <Text style={s.alertsBannerTitle}>Active Alerts ({activeAlerts.length})</Text>
              </View>
              {activeAlerts.map(a => (
                <View key={a.id} style={s.alertItem}>
                  <View style={s.alertRow}>
                    <View style={s.alertDot} />
                    <Text style={s.alertRowText}>
                      {[a.emergencyType?.replace(/_/g, ' ') ?? 'SOS', a.residentName, alertPlace(a)].filter(Boolean).join(' · ')}
                    </Text>
                    <Text style={s.alertTimeText}>
                      {new Date(a.triggeredAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}
                    </Text>
                  </View>
                  {!!a.notes && <Text style={s.alertNotes} selectable dataDetectorType="phoneNumber">{a.notes}</Text>}
                  <View style={s.alertActions}>
                    {!!a.residentPhone && (
                      <TouchableOpacity style={s.alertBtn} onPress={() => Linking.openURL(`tel:${a.residentPhone}`)}>
                        <Text style={s.alertBtnText}>{t('guardSos.callResident')}</Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity style={s.alertBtn} onPress={() => closeAlert(a)}>
                      <Text style={s.alertBtnText}>{t('guardSos.closeAlert')}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}

          {/* Incident type */}
          <Text style={s.sectionLabel}>{t('guardSos.incidentType')}</Text>
          <View style={s.typeGrid}>
            {PANIC_TYPES.map(kind => {
              const sel = panicType === kind.key;
              return (
                <TouchableOpacity
                  key={kind.key}
                  style={[s.typeBtn, sel && { borderColor: kind.color, backgroundColor: kind.color + '18' }]}
                  onPress={() => setPanicType(kind.key)}
                >
                  <Ionicons name={kind.icon} size={22} color={sel ? kind.color : DARK_MUTED} />
                  <Text style={[s.typeBtnText, sel && { color: kind.color, fontWeight: '700' }]}>{t(kind.label)}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Location chips */}
          <Text style={s.sectionLabel}>{t('guardSos.location')}</Text>
          <ScrollView
            horizontal showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.chipRow}
          >
            {LOCATION_CHIPS.map(loc => {
              const sel = location === loc;
              return (
                <TouchableOpacity
                  key={loc}
                  style={[s.locChip, sel && s.locChipActive]}
                  onPress={() => setLocation(sel ? '' : loc)}
                >
                  <Text style={[s.locChipText, sel && s.locChipTextActive]}>{loc}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          <TextInput
            style={s.input}
            placeholder={t('guardSos.customLocation')}
            placeholderTextColor={DARK_MUTED}
            value={LOCATION_CHIPS.includes(location) ? '' : location}
            onChangeText={setLocation}
          />

          {/* Notes */}
          <Text style={s.sectionLabel}>{t('guardSos.notesOptional')}</Text>
          <TextInput
            style={[s.input, s.textarea]}
            placeholder={t('guardSos.notesPlaceholder')}
            placeholderTextColor={DARK_MUTED}
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
          />

          {/* SOS button */}
          <TouchableOpacity
            style={[s.sosBtn, { borderColor: selectedType.color }]}
            onPress={startCountdown}
            activeOpacity={0.85}
          >
            <View style={[s.sosBtnInner, { backgroundColor: selectedType.color }]}>
              <Ionicons name="alert-circle" size={36} color="#fff" />
              <Text style={s.sosBtnLabel}>{t('guardSos.sendSos')}</Text>
              <Text style={s.sosBtnSub}>{COUNTDOWN_SECS}s countdown · tap to start</Text>
            </View>
          </TouchableOpacity>

          {/* Disclaimer */}
          <View style={s.disclaimerBox}>
            <Ionicons name="information-circle-outline" size={14} color={DARK_MUTED} />
            <Text style={s.disclaimerText}>
              Sending a false SOS is a disciplinary offence. Use only in real emergencies.
            </Text>
          </View>

          <View style={{ height: 32 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ─────────────── Countdown styles ───────────────
const cd = StyleSheet.create({
  container: { flex: 1, backgroundColor: DARK_BG },
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 24, padding: 32 },
  title: { fontSize: 22, fontWeight: '700', color: DARK_TEXT },
  ring: {
    width: 160, height: 160, borderRadius: 80,
    borderWidth: 4, alignItems: 'center', justifyContent: 'center',
  },
  innerCircle: {
    width: 128, height: 128, borderRadius: 64,
    alignItems: 'center', justifyContent: 'center',
  },
  num: { fontSize: 64, fontWeight: '800', color: '#fff', fontFamily: 'monospace' },
  typeBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 6,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  typeBadgeText: { fontSize: 14, fontWeight: '600' },
  hint: { fontSize: 13, color: DARK_MUTED },
  cancelBtn: {
    backgroundColor: DARK_CARD, borderRadius: RADIUS.lg,
    paddingHorizontal: 44, paddingVertical: 14,
    borderWidth: 1, borderColor: DARK_BORDER,
  },
  cancelBtnText: { fontSize: 16, fontWeight: '700', color: DARK_TEXT },
});

// ─────────────── Active SOS styles ───────────────
const ac = StyleSheet.create({
  container: { flex: 1 },
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 28 },
  outerRing: {
    width: 140, height: 140, borderRadius: 70,
    backgroundColor: 'rgba(220,38,38,0.2)', alignItems: 'center', justifyContent: 'center',
    marginBottom: 4,
  },
  innerRing: {
    width: 108, height: 108, borderRadius: 54,
    backgroundColor: '#DC2626', alignItems: 'center', justifyContent: 'center',
    ...SHADOWS.lg,
  },
  title: { fontSize: 24, fontWeight: '800', color: '#EF4444', letterSpacing: 1.5 },
  sub: { fontSize: 13, color: DARK_SUB, textAlign: 'center', lineHeight: 19 },
  typeBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 6,
  },
  typeBadgeText: { fontSize: 13, fontWeight: '600' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { fontSize: 13, color: DARK_SUB },
  notesText: { fontSize: 13, color: DARK_MUTED, textAlign: 'center', lineHeight: 18, maxWidth: 280 },
  idBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: DARK_CARD, borderRadius: RADIUS.md,
    paddingHorizontal: 14, paddingVertical: 8,
    borderWidth: 1, borderColor: DARK_BORDER,
  },
  idLabel: { fontSize: 10, fontWeight: '800', color: DARK_MUTED, letterSpacing: 0.8 },
  idValue: { fontSize: 13, fontWeight: '700', color: DARK_TEXT },
  helpBox: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    backgroundColor: DARK_CARD, borderRadius: RADIUS.md,
    padding: 12, borderWidth: 1, borderColor: DARK_BORDER, maxWidth: 300,
  },
  helpText: { flex: 1, fontSize: 12, color: DARK_MUTED, lineHeight: 17 },
  resolveBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#16A34A', borderRadius: RADIUS.lg,
    paddingHorizontal: 28, paddingVertical: 14, marginTop: 8,
    ...SHADOWS.md,
  },
  resolveBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});

// ─────────────── Idle screen styles ───────────────
const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: DARK_BG },
  scroll: { padding: 16, gap: 16 },

  headerRow: { gap: 4 },
  title: { fontSize: 22, fontWeight: '800', color: DARK_TEXT, letterSpacing: -0.3 },
  sub: { fontSize: 13, color: DARK_SUB, lineHeight: 18 },

  // Active alerts banner
  alertsBanner: {
    backgroundColor: 'rgba(220,38,38,0.1)', borderRadius: RADIUS.lg,
    padding: 14, borderWidth: 1, borderColor: 'rgba(239,68,68,0.3)',
    gap: 8,
  },
  alertsBannerHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  alertsBannerTitle: { fontSize: 13, fontWeight: '700', color: '#EF4444' },
  alertRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  alertDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#EF4444' },
  alertRowText: { flex: 1, fontSize: 12, color: DARK_SUB },
  alertTimeText: { fontSize: 11, color: DARK_MUTED },
  alertItem: { gap: 6, paddingVertical: 4 },
  alertNotes: { fontSize: 13, color: DARK_SUB, lineHeight: 18, marginLeft: 14 },
  alertActions: { flexDirection: 'row', gap: 8, marginLeft: 14 },
  alertBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 8, borderWidth: 1, borderColor: '#EF4444' },
  alertBtnText: { fontSize: 13, fontWeight: '700', color: '#EF4444' },

  sectionLabel: {
    fontSize: 10, fontWeight: '800', color: DARK_MUTED,
    textTransform: 'uppercase', letterSpacing: 1,
  },

  // Incident type grid
  typeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typeBtn: {
    width: '30%', flexGrow: 1, borderRadius: RADIUS.lg,
    borderWidth: 1.5, borderColor: DARK_BORDER, backgroundColor: DARK_CARD,
    padding: 12, alignItems: 'center', gap: 6,
  },
  typeBtnText: {
    fontSize: 11, color: DARK_MUTED, textAlign: 'center', fontWeight: '500',
  },

  // Location
  chipRow: { flexDirection: 'row', gap: 8, paddingBottom: 8 },
  locChip: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.full,
    backgroundColor: DARK_CARD, borderWidth: 1, borderColor: DARK_BORDER,
  },
  locChipActive: { backgroundColor: 'rgba(239,68,68,0.15)', borderColor: '#EF4444' },
  locChipText: { fontSize: 12, fontWeight: '600', color: DARK_MUTED },
  locChipTextActive: { color: '#FCA5A5', fontWeight: '700' },

  input: {
    backgroundColor: DARK_CARD, borderRadius: RADIUS.lg,
    borderWidth: 1, borderColor: DARK_BORDER,
    paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 14, color: DARK_TEXT,
  },
  textarea: { height: 80, textAlignVertical: 'top' },

  // SOS button
  sosBtn: {
    borderRadius: 20, borderWidth: 2, padding: 3,
    ...SHADOWS.lg,
  },
  sosBtnInner: {
    borderRadius: 17, padding: 28, alignItems: 'center', gap: 6,
  },
  sosBtnLabel: {
    fontSize: 24, fontWeight: '800', color: '#fff', letterSpacing: 2,
  },
  sosBtnSub: { fontSize: 12, color: 'rgba(255,255,255,0.7)' },

  disclaimerBox: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 7,
    backgroundColor: DARK_CARD, borderRadius: RADIUS.md,
    padding: 12, borderWidth: 1, borderColor: DARK_BORDER,
  },
  disclaimerText: { flex: 1, fontSize: 12, color: DARK_MUTED, lineHeight: 17 },

  successBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#D1FAE5', borderRadius: RADIUS.md,
    padding: 12, borderWidth: 1, borderColor: '#6EE7B7',
  },
  successBannerText: { flex: 1, fontSize: 13, fontWeight: '600', color: '#065F46' },

  overlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  confirmSheet: {
    backgroundColor: DARK_CARD, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, paddingBottom: 40, gap: 12,
  },
  sheetHandle: {
    width: 36, height: 4, borderRadius: 2, backgroundColor: DARK_BORDER,
    alignSelf: 'center', marginBottom: 8,
  },
  confirmTitle: { fontSize: 18, fontWeight: '800', color: DARK_TEXT, textAlign: 'center' },
  confirmMsg: { fontSize: 14, color: DARK_MUTED, textAlign: 'center', lineHeight: 20 },
  confirmResolveBtn: {
    backgroundColor: '#16A34A', borderRadius: RADIUS.lg,
    paddingVertical: 14, alignItems: 'center', marginTop: 4,
  },
  confirmResolveBtnText: { fontSize: 15, fontWeight: '800', color: '#fff' },
  confirmCancelBtn: {
    borderRadius: RADIUS.lg, paddingVertical: 12, alignItems: 'center',
    borderWidth: 1, borderColor: DARK_BORDER,
  },
  confirmCancelBtnText: { fontSize: 14, fontWeight: '600', color: DARK_TEXT },
});
