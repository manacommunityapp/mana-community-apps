import { ActivityIndicator, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SPACING } from '@/constants/config';
import { useGateStatus, type GateStatus } from '@/hooks/useGateStatus';
import { t } from '@/utils/i18n';

const TONES = {
  online: { background: '#ECFDF5', text: '#065F46' },
  offline: { background: '#FEF3C7', text: '#78350F' },
  problem: { background: '#FEE2E2', text: '#991B1B' },
};

function ageText(savedAt: number): string {
  const minutes = Math.max(0, Math.floor((Date.now() - savedAt) / 60_000));
  if (minutes < 1) return t('guardOffline.justNow');
  return minutes < 60
    ? t('guardOffline.minutesAgo', { n: minutes })
    : t('guardOffline.hoursAgo', { n: Math.floor(minutes / 60) });
}

function listText({ blocked, pending, listSavedAt, listExpired }: GateStatus): string {
  if (blocked) return t('guardOffline.blocked');
  if (pending) return t('guardOffline.pendingShort');
  if (listSavedAt == null) return t('guardOffline.listNone');
  if (listExpired) return t('guardOffline.listExpired');
  return t('guardOffline.listAge', { age: ageText(listSavedAt) });
}

/** Shows on every guard screen whether the gate is online, what is unsent, and how old the pass list is. */
export function GateStatusBar() {
  const { status, syncing, syncNow } = useGateStatus();
  if (!status) return null;

  const listUnusable = status.listSavedAt == null || status.listExpired;
  const tone = listUnusable ? TONES.problem : status.online ? TONES.online : TONES.offline;
  const details = [
    listText(status),
    status.waiting > 0 && t('guardOffline.waiting', { n: status.waiting }),
    status.waitingForOthers > 0 && t('guardOffline.waitingForOthers', { n: status.waitingForOthers }),
    status.needsReview > 0 && t('guardOffline.needsReview', { n: status.needsReview }),
  ].filter(Boolean);

  return (
    <TouchableOpacity
      style={[styles.bar, { backgroundColor: tone.background }]}
      onPress={() => void syncNow()}
      disabled={syncing}
      accessibilityRole="button"
      accessibilityHint={t('guardOffline.tapToSync')}
    >
      {syncing
        ? <ActivityIndicator size="small" color={tone.text} />
        : <Ionicons name={status.online ? 'cloud-done-outline' : 'cloud-offline-outline'} size={16} color={tone.text} />}
      <Text style={[styles.text, { color: tone.text }]}>
        <Text style={styles.state}>{t(status.online ? 'guardOffline.online' : 'guardOffline.offline')}</Text>
        {` · ${details.join(' · ')}`}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 36,
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
  },
  text: { flex: 1, fontSize: 12 },
  state: { fontWeight: '700' },
});
