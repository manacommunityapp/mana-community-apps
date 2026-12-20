import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  Alert, ActivityIndicator, RefreshControl, Modal, TextInput, Linking,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS, SHADOWS } from '@/constants/config';
import { healthGuardService } from '@/services/healthGuardService';
import {
  buildMobileOAuthRedirectUri,
  probeNativeHealthBridge,
  syncNativeDeviceBridge,
} from '@/services/healthSyncBridge';
import { LoadFailed } from '@/components/common/LoadFailed';
import type {
  HealthDataScope,
  HealthObservationDto,
  HealthProvider,
  HealthProviderStatusDto,
  WearableDeviceDto,
  WearableEventType,
  WearableType,
} from '@/types/healthguard';

const DEVICE_ICONS: Record<string, string> = {
  APPLE_WATCH: '⌚',
  FITBIT: '🏃',
  GARMIN: '🧭',
  SAMSUNG_GALAXY_WATCH: '⌚',
  GENERIC_BLUETOOTH: '📶',
  MANUAL: '📱',
};

const DEVICE_TYPES: { key: WearableType; label: string }[] = [
  { key: 'APPLE_WATCH', label: 'Apple Watch' },
  { key: 'FITBIT', label: 'Fitbit' },
  { key: 'GARMIN', label: 'Garmin' },
  { key: 'SAMSUNG_GALAXY_WATCH', label: 'Galaxy Watch' },
  { key: 'GENERIC_BLUETOOTH', label: 'Bluetooth' },
  { key: 'MANUAL', label: 'Manual' },
];

const SCOPE_LABELS: Record<HealthDataScope, string> = {
  STEPS: 'Steps',
  WORKOUTS: 'Workouts',
  HEART_RATE: 'Heart Rate',
  SPO2: 'SpO₂',
  SLEEP: 'Sleep',
};

const EVENT_ICON: Record<WearableEventType, string> = {
  FALL_DETECTED: '🆘',
  HIGH_HEART_RATE: '❤️‍🔥',
  LOW_HEART_RATE: '💙',
  IRREGULAR_HEART_RATE: '💔',
  LOW_SPO2: '💧',
  INACTIVITY_ALERT: '⏰',
  LOW_BATTERY: '🔋',
  DEVICE_DISCONNECTED: '📵',
  MANUAL_CHECK_IN: '✅',
};

const EVENT_LABEL: Record<WearableEventType, string> = {
  FALL_DETECTED: 'Fall Detected',
  HIGH_HEART_RATE: 'High Heart Rate',
  LOW_HEART_RATE: 'Low Heart Rate',
  IRREGULAR_HEART_RATE: 'Irregular Heart Rate',
  LOW_SPO2: 'Low Blood Oxygen',
  INACTIVITY_ALERT: 'Inactivity Alert',
  LOW_BATTERY: 'Low Battery',
  DEVICE_DISCONNECTED: 'Device Disconnected',
  MANUAL_CHECK_IN: 'Manual Check-In',
};

const CRITICAL_EVENTS: WearableEventType[] = ['FALL_DETECTED', 'LOW_SPO2'];

export default function WearableScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ provider?: string; code?: string; state?: string }>();

  const [devices, setDevices] = useState<WearableDeviceDto[]>([]);
  const [events, setEvents] = useState<WearableHealthEventDtoSafe[]>([]);
  const [providers, setProviders] = useState<HealthProviderStatusDto[]>([]);
  const [observations, setObservations] = useState<HealthObservationDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState<WearableEventType | null>(null);
  const [providerBusy, setProviderBusy] = useState<string | null>(null);

  // Device registration modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newDeviceType, setNewDeviceType] = useState<WearableType>('APPLE_WATCH');
  const [newDeviceName, setNewDeviceName] = useState('');
  const [newDeviceId, setNewDeviceId] = useState('');
  const [savingDevice, setSavingDevice] = useState(false);

  // Selected scopes for device-bridge consent saving
  const [selectedScopes, setSelectedScopes] = useState<Record<string, HealthDataScope[]>>({
    APPLE_HEALTH: ['STEPS', 'WORKOUTS', 'HEART_RATE'],
    HEALTH_CONNECT: ['STEPS', 'WORKOUTS', 'HEART_RATE'],
    SAMSUNG_HEALTH: ['STEPS', 'HEART_RATE'],
  });

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const to = new Date().toISOString();
      const from = new Date(Date.now() - 7 * 86_400_000).toISOString();
      const [d, e, p, o] = await Promise.all([
        healthGuardService.getWearableDevices(),
        healthGuardService.getRecentWearableEvents(),
        healthGuardService.getWearableProviders(),
        healthGuardService.getHealthObservations(from, to),
      ]);
      setDevices(d);
      setEvents(e);
      setProviders(p);
      setObservations(o);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (params.provider && params.code && params.state) {
      const prov = String(params.provider);
      const redirectUri = buildMobileOAuthRedirectUri(prov as HealthProvider);
      setProviderBusy(prov);
      healthGuardService
        .completeProviderOAuth(prov, String(params.code), String(params.state), redirectUri)
        .then(() => {
          Alert.alert('Connected', `${prov} has been connected to HealthGuard.`);
          return load();
        })
        .catch(() => {
          Alert.alert('OAuth Error', `Could not complete ${prov} connection.`);
          return load();
        })
        .finally(() => setProviderBusy(null));
      return;
    }
    load();
  }, [load, params.code, params.provider, params.state]);

  const latestBpm = events.find(e => typeof e.heartRateBpm === 'number')?.heartRateBpm
    ?? observations.find(o => o.type === 'HEART_RATE')?.numericValue;
  const latestSpo2 = events.find(e => typeof e.spo2Percent === 'number')?.spo2Percent
    ?? observations.find(o => o.type === 'SPO2')?.numericValue;

  const registerDevice = async () => {
    const trimmedId = newDeviceId.trim() || `${newDeviceType.toLowerCase()}-${Date.now()}`;
    setSavingDevice(true);
    try {
      await healthGuardService.registerWearableDevice({
        deviceType: newDeviceType,
        deviceIdentifier: trimmedId,
        deviceName: newDeviceName.trim() || DEVICE_TYPES.find(t => t.key === newDeviceType)?.label,
      });
      setShowAddModal(false);
      setNewDeviceName('');
      setNewDeviceId('');
      load();
    } catch {
      Alert.alert('Error', 'Could not register wearable device.');
    } finally {
      setSavingDevice(false);
    }
  };

  const removeDevice = (device: WearableDeviceDto) => {
    Alert.alert('Remove Device', `Remove ${device.deviceName ?? device.deviceIdentifier}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove', style: 'destructive', onPress: async () => {
          if (device.id) {
            await healthGuardService.removeWearableDevice(device.id);
            load();
          }
        },
      },
    ]);
  };

  const toggleScope = (provider: HealthProvider, scope: HealthDataScope) => {
    setSelectedScopes(prev => {
      const current = prev[provider] ?? ['STEPS'];
      const next = current.includes(scope)
        ? current.filter(s => s !== scope)
        : [...current, scope];
      return { ...prev, [provider]: next.length > 0 ? next : ['STEPS'] };
    });
  };

  const handleProviderConnect = async (p: HealthProviderStatusDto) => {
    setProviderBusy(p.provider);
    try {
      if (p.connectionMode === 'CLOUD_OAUTH') {
        if (!p.configured) {
          Alert.alert('Credentials Pending', p.note ?? 'Server OAuth credentials are not configured yet.');
          return;
        }
        const redirectUri = buildMobileOAuthRedirectUri(p.provider);
        const res = await healthGuardService.createProviderConnectUrl(p.provider, redirectUri);
        if (res?.authorizationUrl) {
          await Linking.openURL(res.authorizationUrl);
        }
      } else {
        const scopes = selectedScopes[p.provider] ?? ['STEPS'];
        await healthGuardService.saveHealthConsents(p.provider, 'mobile-v1', scopes);
        const outcome = await syncNativeDeviceBridge(p.provider, scopes);
        Alert.alert(
          outcome.status === 'UNAVAILABLE_IN_BINARY' ? 'Consent Saved · Native Build Required' : 'Sync Complete',
          outcome.message,
        );
        await load();
      }
    } catch (err: any) {
      Alert.alert('Connection Error', err?.response?.data?.message || err?.message || `Could not connect ${p.displayName}.`);
    } finally {
      setProviderBusy(null);
    }
  };

  const handleProviderSync = async (p: HealthProviderStatusDto) => {
    setProviderBusy(p.provider);
    try {
      if (p.connectionMode === 'CLOUD_OAUTH') {
        const res = await healthGuardService.syncWearableProvider(p.provider);
        Alert.alert(
          res.status === 'FAILED' ? 'Sync Failed' : 'Sync Complete',
          res.status === 'FAILED'
            ? (res.error ?? 'Provider sync failed.')
            : `Ingested ${res.recordsIngested} observation(s) from ${p.displayName}.`,
        );
      } else {
        const scopes = (p.grantedScopes.length > 0 ? p.grantedScopes : selectedScopes[p.provider]) ?? ['STEPS'];
        const outcome = await syncNativeDeviceBridge(p.provider, scopes);
        Alert.alert(
          outcome.status === 'UNAVAILABLE_IN_BINARY' ? 'Native Bridge Required' : 'Sync Complete',
          outcome.message,
        );
      }
      await load();
    } catch {
      Alert.alert('Sync Error', `Could not sync ${p.displayName}.`);
    } finally {
      setProviderBusy(null);
    }
  };

  const handleProviderDisconnect = (p: HealthProviderStatusDto) => {
    Alert.alert('Disconnect Provider', `Disconnect ${p.displayName} and revoke active consents?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Disconnect',
        style: 'destructive',
        onPress: async () => {
          setProviderBusy(p.provider);
          try {
            await healthGuardService.disconnectWearableProvider(p.provider);
            await load();
          } finally {
            setProviderBusy(null);
          }
        },
      },
    ]);
  };

  const simulateEvent = async (eventType: WearableEventType) => {
    const isCritical = CRITICAL_EVENTS.includes(eventType);
    if (isCritical) {
      Alert.alert(
        `Simulate ${EVENT_LABEL[eventType]}`,
        'Wearable alerts notify you and are logged for review. Continue?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Simulate', style: 'destructive', onPress: () => doSubmit(eventType) },
        ],
      );
    } else {
      doSubmit(eventType);
    }
  };

  const doSubmit = async (eventType: WearableEventType) => {
    setSubmitting(eventType);
    try {
      await healthGuardService.submitWearableEvent({
        eventType,
        heartRateBpm: ['HIGH_HEART_RATE', 'LOW_HEART_RATE', 'IRREGULAR_HEART_RATE'].includes(eventType)
          ? (eventType === 'HIGH_HEART_RATE' ? 185 : eventType === 'LOW_HEART_RATE' ? 33 : Number(latestBpm ?? 72))
          : undefined,
        spo2Percent: eventType === 'LOW_SPO2' ? 88 : (typeof latestSpo2 === 'number' ? latestSpo2 : undefined),
        deviceId: devices[0]?.id,
      });
      Alert.alert('Alert Sent', `${EVENT_LABEL[eventType]} observation logged.`);
      load();
    } catch {
      Alert.alert('Error', 'Could not submit event. Check your connection.');
    } finally {
      setSubmitting(null);
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }
  if (failed) {
    return <LoadFailed onRetry={load} message="Could not load wearable devices and vitals." />;
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
    >
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Wearable &amp; Health Sync</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Live Metrics */}
      <View style={styles.metricsRow}>
        <MetricTile icon="❤️" label="Heart Rate" value={latestBpm != null ? `${latestBpm}` : '—'} unit="bpm"
          color={latestBpm == null ? COLORS.textMuted : latestBpm > 130 || latestBpm < 50 ? '#ef4444' : latestBpm > 100 ? '#f59e0b' : '#22c55e'} />
        <MetricTile icon="💧" label="SpO₂" value={latestSpo2 != null ? `${latestSpo2}` : '—'} unit="%"
          color={latestSpo2 == null ? COLORS.textMuted : latestSpo2 < 94 ? '#ef4444' : latestSpo2 < 96 ? '#f59e0b' : '#22c55e'} />
        <MetricTile icon="📡" label="Synced" value={`${observations.length}`} unit="7d obs"
          color={COLORS.primary} />
      </View>

      {/* Health Provider Connections */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Health Data Providers</Text>
        <Text style={styles.sectionHint}>
          Connect cloud accounts (Fitbit, Google Fit) or record mobile bridge consents (Apple Health, Health Connect, Samsung Health).
        </Text>
        {providers.map(p => {
          const isDeviceBridge = p.connectionMode === 'DEVICE_BRIDGE';
          const probe = isDeviceBridge ? probeNativeHealthBridge(p.provider) : null;
          const isConnected = p.status === 'CONNECTED' || p.status === 'STALE' || p.status === 'ERROR';
          const scopes = selectedScopes[p.provider] ?? ['STEPS'];
          const busy = providerBusy === p.provider;

          return (
            <View key={p.provider} style={styles.providerCard}>
              <View style={styles.providerTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.deviceName}>{p.displayName}</Text>
                  <Text style={styles.deviceSub}>
                    {p.status}{p.stale ? ' · STALE (>24h)' : ''} · {p.recordsSyncedTotal} synced
                  </Text>
                </View>
                <View style={styles.providerActions}>
                  {isConnected ? (
                    <>
                      <TouchableOpacity onPress={() => handleProviderSync(p)} disabled={busy} style={styles.smallBtn}>
                        <Text style={styles.smallBtnText}>{busy ? '...' : 'Sync'}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleProviderDisconnect(p)} disabled={busy} style={styles.smallBtnGhost}>
                        <Text style={styles.smallBtnGhostText}>Revoke</Text>
                      </TouchableOpacity>
                    </>
                  ) : (
                    <TouchableOpacity
                      onPress={() => handleProviderConnect(p)}
                      disabled={busy || (!isDeviceBridge && !p.configured)}
                      style={[styles.smallBtn, (!isDeviceBridge && !p.configured) && { opacity: 0.45 }]}
                    >
                      <Text style={styles.smallBtnText}>
                        {busy ? '...' : !isDeviceBridge && !p.configured ? 'Keys Pending' : 'Connect'}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              {isDeviceBridge && (
                <View style={styles.scopeRow}>
                  {p.supportedScopes.map(scope => {
                    const active = (isConnected ? p.grantedScopes : scopes).includes(scope);
                    return (
                      <TouchableOpacity
                        key={scope}
                        disabled={isConnected}
                        onPress={() => toggleScope(p.provider, scope)}
                        style={[styles.scopeChip, active && styles.scopeChipActive]}
                      >
                        <Text style={[styles.scopeChipText, active && styles.scopeChipTextActive]}>
                          {SCOPE_LABELS[scope]}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              {probe && !probe.nativeModuleLinked && probe.reason && (
                <Text style={styles.providerNote}>{probe.reason}</Text>
              )}
              {!isDeviceBridge && p.note && !p.configured && (
                <Text style={styles.providerNote}>{p.note}</Text>
              )}
              {p.lastSyncError && (
                <Text style={[styles.providerNote, { color: '#dc2626' }]}>{p.lastSyncError}</Text>
              )}
            </View>
          );
        })}
      </View>

      {/* Registered Wearables */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Registered Wearables</Text>
          <TouchableOpacity onPress={() => setShowAddModal(true)} style={styles.addBtn}>
            <Ionicons name="add" size={18} color="#fff" />
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
        </View>

        {devices.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>⌚</Text>
            <Text style={styles.emptyText}>No wearable registered</Text>
            <Text style={styles.emptySub}>Register your watch or band to track firmware and sync timestamps</Text>
            <TouchableOpacity style={styles.connectBtn} onPress={() => setShowAddModal(true)}>
              <Text style={styles.connectBtnText}>Register Wearable</Text>
            </TouchableOpacity>
          </View>
        ) : (
          devices.map(d => (
            <View key={d.id} style={styles.deviceCard}>
              <Text style={styles.deviceIcon}>{DEVICE_ICONS[d.deviceType ?? 'GENERIC_BLUETOOTH'] ?? '⌚'}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.deviceName}>{d.deviceName ?? d.deviceIdentifier}</Text>
                <Text style={styles.deviceSub}>{d.deviceType?.replace(/_/g, ' ')} · {d.isActive ? '🟢 Active' : '⚫ Inactive'}</Text>
                {d.lastSyncAt && (
                  <Text style={styles.deviceSub}>Last sync: {new Date(d.lastSyncAt).toLocaleTimeString()}</Text>
                )}
              </View>
              <TouchableOpacity onPress={() => removeDevice(d)} style={styles.removeBtn}>
                <Ionicons name="trash-outline" size={18} color="#ef4444" />
              </TouchableOpacity>
            </View>
          ))
        )}
      </View>

      {/* Recent Synced Observations */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Synced Health Observations (7d)</Text>
        {observations.length === 0 ? (
          <Text style={styles.noEvents}>No observations synced in the last 7 days</Text>
        ) : (
          observations.slice(0, 10).map(obs => (
            <View key={obs.id} style={styles.eventRow}>
              <Text style={styles.eventRowIcon}>📊</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.eventRowLabel}>
                  {obs.type}: {obs.numericValue ?? '—'} {obs.unit ?? ''}
                </Text>
                <Text style={styles.eventRowMeta}>{obs.provider}{obs.sourceApp ? ` · ${obs.sourceApp}` : ''}</Text>
                <Text style={styles.eventRowTime}>{new Date(obs.startedAt).toLocaleString()}</Text>
              </View>
            </View>
          ))
        )}
      </View>

      {/* Simulate Events */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Test Alerts (Simulation)</Text>
        <Text style={styles.sectionHint}>Simulate wearable alert events to verify notification delivery</Text>
        <View style={styles.eventGrid}>
          {(Object.keys(EVENT_LABEL) as WearableEventType[]).filter(t => t !== 'DEVICE_DISCONNECTED').map(eventType => (
            <TouchableOpacity
              key={eventType}
              style={[
                styles.eventBtn,
                CRITICAL_EVENTS.includes(eventType) && styles.eventBtnCritical,
                submitting === eventType && styles.eventBtnDisabled,
              ]}
              onPress={() => simulateEvent(eventType)}
              disabled={submitting !== null}
            >
              {submitting === eventType ? (
                <ActivityIndicator size="small" color={CRITICAL_EVENTS.includes(eventType) ? '#fff' : COLORS.primary} />
              ) : (
                <Text style={styles.eventBtnIcon}>{EVENT_ICON[eventType]}</Text>
              )}
              <Text style={[
                styles.eventBtnLabel,
                CRITICAL_EVENTS.includes(eventType) && styles.eventBtnLabelCritical,
              ]}>
                {EVENT_LABEL[eventType]}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Recent Events */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Recent Alert Events (24h)</Text>
        {events.length === 0 ? (
          <Text style={styles.noEvents}>No events in the last 24 hours</Text>
        ) : (
          events.slice(0, 15).map(e => (
            <View key={e.id} style={[styles.eventRow, e.sosTriggered && styles.eventRowCritical]}>
              <Text style={styles.eventRowIcon}>{EVENT_ICON[e.eventType]}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.eventRowLabel}>{EVENT_LABEL[e.eventType]}</Text>
                {e.heartRateBpm && <Text style={styles.eventRowMeta}>{e.heartRateBpm} bpm</Text>}
                {e.spo2Percent && <Text style={styles.eventRowMeta}>SpO₂ {e.spo2Percent}%</Text>}
                <Text style={styles.eventRowTime}>
                  {e.eventAt ? new Date(e.eventAt).toLocaleString() : ''}
                </Text>
              </View>
              {e.sosTriggered && (
                <View style={styles.sosBadge}>
                  <Text style={styles.sosBadgeText}>SOS</Text>
                </View>
              )}
            </View>
          ))
        )}
      </View>

      {/* Register Wearable Modal */}
      <Modal visible={showAddModal} transparent animationType="slide" onRequestClose={() => setShowAddModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Register Wearable Device</Text>
            <View style={styles.typeGrid}>
              {DEVICE_TYPES.map(t => (
                <TouchableOpacity
                  key={t.key}
                  onPress={() => setNewDeviceType(t.key)}
                  style={[styles.typeChip, newDeviceType === t.key && styles.typeChipActive]}
                >
                  <Text style={[styles.typeChipText, newDeviceType === t.key && styles.typeChipTextActive]}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={styles.input}
              placeholder="Device name (e.g. Sandesh Apple Watch)"
              value={newDeviceName}
              onChangeText={setNewDeviceName}
            />
            <TextInput
              style={styles.input}
              placeholder="Device ID / Serial (optional)"
              value={newDeviceId}
              onChangeText={setNewDeviceId}
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity onPress={() => setShowAddModal(false)} style={styles.smallBtnGhost}>
                <Text style={styles.smallBtnGhostText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={registerDevice} disabled={savingDevice} style={styles.connectBtn}>
                <Text style={styles.connectBtnText}>{savingDevice ? 'Saving...' : 'Save Device'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

type WearableHealthEventDtoSafe = import('@/types/healthguard').WearableHealthEventDto;

function MetricTile({ icon, label, value, unit, color }: {
  icon: string; label: string; value: string; unit: string; color: string;
}) {
  return (
    <View style={[styles.metricTile, { borderTopColor: color }]}>
      <Text style={styles.metricIcon}>{icon}</Text>
      <Text style={[styles.metricValue, { color }]}>{value}</Text>
      <Text style={styles.metricUnit}>{unit}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: SPACING.md, paddingBottom: 48 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: SPACING.md },
  backBtn: { padding: 8 },
  title: { fontSize: 20, fontWeight: '700', color: COLORS.text },

  metricsRow: { flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.md },
  metricTile: {
    flex: 1, backgroundColor: COLORS.surface, borderRadius: RADIUS.md,
    padding: SPACING.sm, alignItems: 'center', borderTopWidth: 3, ...SHADOWS.sm,
  },
  metricIcon: { fontSize: 20, marginBottom: 2 },
  metricValue: { fontSize: 22, fontWeight: '800' },
  metricUnit: { fontSize: 11, color: COLORS.textSecondary, marginTop: -2 },
  metricLabel: { fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },

  section: { marginBottom: SPACING.lg },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: SPACING.sm },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: SPACING.xs },
  sectionHint: { fontSize: 12, color: COLORS.textSecondary, marginBottom: SPACING.sm },

  providerCard: {
    backgroundColor: COLORS.surface, borderRadius: RADIUS.md, padding: SPACING.md,
    marginBottom: SPACING.xs, ...SHADOWS.sm,
  },
  providerTop: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  providerActions: { flexDirection: 'row', gap: 6 },
  providerNote: { fontSize: 11, color: COLORS.textSecondary, marginTop: 6, lineHeight: 16 },
  scopeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  scopeChip: {
    borderRadius: 12, borderWidth: 1, borderColor: COLORS.border,
    paddingHorizontal: 8, paddingVertical: 3,
  },
  scopeChipActive: { backgroundColor: COLORS.primary + '15', borderColor: COLORS.primary },
  scopeChipText: { fontSize: 11, color: COLORS.textSecondary },
  scopeChipTextActive: { color: COLORS.primary, fontWeight: '600' },

  smallBtn: { backgroundColor: COLORS.primary, paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.sm },
  smallBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  smallBtnGhost: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.sm, borderWidth: 1, borderColor: COLORS.border },
  smallBtnGhostText: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '600' },

  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: COLORS.primary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.sm },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },

  emptyCard: { backgroundColor: COLORS.surface, borderRadius: RADIUS.md, padding: SPACING.xl, alignItems: 'center', ...SHADOWS.sm },
  emptyIcon: { fontSize: 40, marginBottom: SPACING.sm },
  emptyText: { fontSize: 16, fontWeight: '600', color: COLORS.text, marginBottom: 4 },
  emptySub: { fontSize: 13, color: COLORS.textSecondary, textAlign: 'center', marginBottom: SPACING.md },
  connectBtn: { backgroundColor: COLORS.primary, paddingHorizontal: 20, paddingVertical: 10, borderRadius: RADIUS.md },
  connectBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },

  deviceCard: { backgroundColor: COLORS.surface, borderRadius: RADIUS.md, padding: SPACING.md, flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginBottom: SPACING.xs, ...SHADOWS.sm },
  deviceIcon: { fontSize: 28 },
  deviceName: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  deviceSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  removeBtn: { padding: 8 },

  eventGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  eventBtn: {
    width: '47%', backgroundColor: COLORS.surface, borderRadius: RADIUS.md,
    padding: SPACING.sm, alignItems: 'center', gap: 4, borderWidth: 1.5, borderColor: COLORS.border, ...SHADOWS.sm,
  },
  eventBtnCritical: { backgroundColor: '#fef2f2', borderColor: '#fca5a5' },
  eventBtnDisabled: { opacity: 0.5 },
  eventBtnIcon: { fontSize: 22 },
  eventBtnLabel: { fontSize: 11, color: COLORS.textSecondary, textAlign: 'center' },
  eventBtnLabelCritical: { color: '#dc2626', fontWeight: '600' },

  noEvents: { fontSize: 13, color: COLORS.textSecondary, textAlign: 'center', paddingVertical: SPACING.lg },
  eventRow: { backgroundColor: COLORS.surface, borderRadius: RADIUS.sm, padding: SPACING.sm, flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.sm, marginBottom: SPACING.xs, ...SHADOWS.sm },
  eventRowCritical: { backgroundColor: '#fff1f2', borderLeftWidth: 3, borderLeftColor: '#ef4444' },
  eventRowIcon: { fontSize: 20, marginTop: 2 },
  eventRowLabel: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  eventRowMeta: { fontSize: 12, color: COLORS.textSecondary },
  eventRowTime: { fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },
  sosBadge: { backgroundColor: '#ef4444', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2, alignSelf: 'flex-start' },
  sosBadgeText: { fontSize: 10, fontWeight: '700', color: '#fff' },

  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: COLORS.surface, borderTopLeftRadius: RADIUS.lg, borderTopRightRadius: RADIUS.lg, padding: SPACING.lg, gap: SPACING.sm },
  modalTitle: { fontSize: 17, fontWeight: '700', color: COLORS.text },
  typeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  typeChip: { borderRadius: RADIUS.sm, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 10, paddingVertical: 6 },
  typeChipActive: { backgroundColor: COLORS.primary + '18', borderColor: COLORS.primary },
  typeChipText: { fontSize: 12, color: COLORS.textSecondary },
  typeChipTextActive: { color: COLORS.primary, fontWeight: '700' },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.sm, padding: 10, fontSize: 14, color: COLORS.text },
  modalButtons: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 6 },
});
