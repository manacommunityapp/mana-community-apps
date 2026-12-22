import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '@/constants/config';
import { useAuth } from '@/hooks/useAuth';
import { clubhouseService, formatRupees } from '@/services/clubhouseService';
import type {
  FlatTabAccount,
  GuestAccessPass,
  GuestPassQuote,
  PosTabChallenge,
} from '@/types/clubhouse';
import QrCodeDisplay from '@/components/common/QrCodeDisplay';

const SOCIETY_FALLBACK_MESSAGE = 'Your community or flat could not be determined. Please update your profile.';

export default function ClubhouseScreen() {
  const { user } = useAuth();
  const societyId = Number(user?.communityId);
  const flatId = Number(user?.flatId);
  const hasAccount = Number.isFinite(societyId) && societyId > 0 && Number.isFinite(flatId) && flatId > 0;
  const flatLabel = (user?.flatNo ?? user?.flatNumber ?? '').trim();

  const [account, setAccount] = useState<FlatTabAccount | null>(null);
  const [challenges, setChallenges] = useState<PosTabChallenge[]>([]);
  const [pin, setPin] = useState('');
  const [pinAgain, setPinAgain] = useState('');
  const [savingPin, setSavingPin] = useState(false);
  const [shownPass, setShownPass] = useState<string | null>(null);

  const [visitDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [guestName, setGuestName] = useState('');
  const [quote, setQuote] = useState<GuestPassQuote | null>(null);
  const [passes, setPasses] = useState<GuestAccessPass[]>([]);

  const loadAll = useCallback(async () => {
    if (!hasAccount) return;
    // Each part loads on its own, so one failure doesn't blank the screen.
    const [acc, chs, pss, q] = await Promise.allSettled([
      clubhouseService.getFlatTabAccount(societyId, flatId),
      clubhouseService.listPendingChallenges(societyId, flatId),
      clubhouseService.listPasses(societyId, flatId),
      clubhouseService.quotePoolGuests(societyId, flatId, visitDate, 1),
    ]);
    if (acc.status === 'fulfilled') setAccount(acc.value);
    if (chs.status === 'fulfilled') setChallenges(chs.value);
    if (pss.status === 'fulfilled') setPasses(pss.value);
    if (q.status === 'fulfilled') setQuote(q.value);
  }, [visitDate, hasAccount, societyId, flatId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const requireAccount = () => {
    if (!hasAccount) {
      Alert.alert('Profile incomplete', SOCIETY_FALLBACK_MESSAGE);
      return false;
    }
    return true;
  };

  const handleSetPin = async () => {
    if (!requireAccount()) return;
    if (!/^\d{4}$/.test(pin)) {
      Alert.alert('PIN', 'Enter 4 digits.');
      return;
    }
    if (pin !== pinAgain) {
      Alert.alert('PIN', 'The two PINs do not match.');
      return;
    }
    setSavingPin(true);
    try {
      setAccount(await clubhouseService.setTabPin(societyId, flatId, pin));
      setPin('');
      setPinAgain('');
      Alert.alert('PIN set', 'Give this PIN at the clubhouse counter to charge your tab without your phone.');
    } catch (err) {
      Alert.alert('Not set', err instanceof Error ? err.message : 'Could not set the PIN');
    } finally {
      setSavingPin(false);
    }
  };

  const handleResolvePush = async (challengeId: string, approve: boolean) => {
    try {
      const res = await clubhouseService.resolveChallenge(
        challengeId,
        user?.name ?? 'Resident',
        approve,
      );
      Alert.alert('Tab Push Confirmation', `Outcome: ${res.outcome}`);
      await loadAll();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to respond');
    }
  };

  const handleIssueGuest = async () => {
    if (!requireAccount()) return;
    const trimmed = guestName.trim();
    if (!trimmed) {
      Alert.alert('Validation', 'Please enter the guest name.');
      return;
    }
    try {
      const issued = await clubhouseService.issuePoolPasses(societyId, flatId, visitDate, [trimmed]);
      Alert.alert(
        'Pool Guest Pass Issued',
        `${issued.passes[0]?.pricingTier ?? ''} • Fee: ${formatRupees(issued.quote.totalPayablePaise)}`,
      );
      await loadAll();
    } catch (err) {
      Alert.alert('Issue Failed', err instanceof Error ? err.message : 'Could not issue pass');
    }
  };


  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.header}>Clubhouse POS &amp; Pool Passes</Text>
        <Text style={styles.subHeader}>
          {flatLabel ? `${flatLabel} • ` : ''}Credit Headroom &amp; Dynamic Guest QR
        </Text>

        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Available Tab</Text>
            <Text style={styles.kpiVal}>
              {account ? formatRupees(account.availableCreditPaise) : '—'}
            </Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Free Pool Slots</Text>
            <Text style={styles.kpiVal}>
              {quote ? `${quote.freeRemainingBefore}/${quote.freeLimit}` : '—'}
            </Text>
          </View>
        </View>

        {challenges.map((ch) => (
          <View key={ch.challengeId} style={styles.card}>
            <Text style={styles.cardTitle}>Approve Café Tab ({formatRupees(ch.totalPaise)})</Text>
            <Text style={styles.meta}>{ch.outletName} • {ch.itemsSummary}</Text>
            <View style={styles.rowGap}>
              <TouchableOpacity style={styles.approveBtn} onPress={() => handleResolvePush(ch.challengeId, true)}>
                <Text style={styles.btnText}>Approve Charge</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.declineBtn} onPress={() => handleResolvePush(ch.challengeId, false)}>
                <Text style={styles.btnText}>Decline</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Clubhouse tab PIN</Text>
          <Text style={styles.meta}>
            {account?.pinSet
              ? 'Your flat has a PIN. Set a new one here if you need to.'
              : 'Set a 4-digit PIN to charge your tab at the counter without your phone. Until then the counter sends each charge to your phone to approve.'}
          </Text>
          <TextInput
            style={styles.input}
            value={pin}
            onChangeText={setPin}
            placeholder="New 4-digit PIN"
            keyboardType="number-pad"
            maxLength={4}
            secureTextEntry
          />
          <TextInput
            style={styles.input}
            value={pinAgain}
            onChangeText={setPinAgain}
            placeholder="Same PIN again"
            keyboardType="number-pad"
            maxLength={4}
            secureTextEntry
          />
          <TouchableOpacity style={[styles.primaryBtn, savingPin && { opacity: 0.6 }]} disabled={savingPin} onPress={handleSetPin}>
            <Text style={styles.btnText}>{savingPin ? 'Saving…' : 'Set PIN'}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Swimming Pool Guest Pass ({visitDate})</Text>
          <Text style={styles.meta}>
            {quote
              ? `${quote.dayCategory}: Free ${quote.freeRemainingBefore}/2 • Extra ₹${(quote.paidUnitPricePaise / 100).toFixed(0)}`
              : '2 free/month, then ₹150 weekday / ₹300 weekend'}
          </Text>
          <TextInput
            style={styles.input}
            value={guestName}
            onChangeText={setGuestName}
            placeholder="Guest Full Name"
          />
          <TouchableOpacity style={styles.primaryBtn} onPress={handleIssueGuest}>
            <Text style={styles.btnText}>Issue Signed Turnstile QR Pass</Text>
          </TouchableOpacity>

          {passes.slice(0, 4).map((p) => (
            <View key={p.passId} style={styles.passRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.passGuest}>{p.guestName} ({p.pricingTier})</Text>
                <Text style={styles.meta}>{p.status} • {formatRupees(p.totalPaise)}</Text>
              </View>
              {p.status === 'ACTIVE' && (
                <TouchableOpacity style={styles.scanBtn} onPress={() => setShownPass(shownPass === p.passId ? null : p.passId)}>
                  <Text style={styles.btnText}>{shownPass === p.passId ? 'Hide QR' : 'Show QR'}</Text>
                </TouchableOpacity>
              )}
            </View>
          ))}
          {passes.filter((p) => p.passId === shownPass && p.status === 'ACTIVE').map((p) => (
            <View key={`qr-${p.passId}`} style={styles.qrBox}>
              <QrCodeDisplay value={p.qrToken} size={200} />
              <Text style={styles.meta}>Your guest shows this at the clubhouse counter.</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background ?? '#F8FAFC' },
  content: { padding: 16, gap: 14 },
  header: { fontSize: 22, fontWeight: '700', color: '#0F172A' },
  subHeader: { fontSize: 13, color: '#475569' },
  kpiRow: { flexDirection: 'row', gap: 12 },
  kpiCard: { flex: 1, backgroundColor: '#FFFFFF', padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0' },
  kpiLabel: { fontSize: 12, color: '#64748B' },
  kpiVal: { fontSize: 18, fontWeight: '700', color: '#0F172A', marginTop: 4 },
  card: { backgroundColor: '#FFFFFF', padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', gap: 10 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  meta: { fontSize: 12, color: '#475569' },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 14 },
  rowGap: { flexDirection: 'row', gap: 10 },
  primaryBtn: { backgroundColor: COLORS.primary ?? '#2563EB', padding: 11, borderRadius: 8, alignItems: 'center' },
  approveBtn: { flex: 1, backgroundColor: '#059669', padding: 10, borderRadius: 8, alignItems: 'center' },
  declineBtn: { flex: 1, backgroundColor: '#DC2626', padding: 10, borderRadius: 8, alignItems: 'center' },
  scanBtn: { backgroundColor: '#0284C7', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8 },
  passRow: { flexDirection: 'row', alignItems: 'center', paddingTop: 6, borderTopWidth: 1, borderTopColor: '#F1F5F9', gap: 8 },
  qrBox: { alignItems: 'center', gap: 8, paddingTop: 8 },
  passGuest: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  btnText: { color: '#FFFFFF', fontWeight: '600', fontSize: 13 },
});
