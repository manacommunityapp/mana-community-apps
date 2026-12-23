import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Linking,
  Share,
  Modal,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StitchBackground } from '@/components/common/StitchBackground';
import { LoadFailed } from '@/components/common/LoadFailed';
import { useAuth } from '@/hooks/useAuth';
import { splitBillService, equalShares, type SplitBill, type SplitType } from '@/services/splitBillService';

const TOKENS = {
  bg: '#FAF8FF',
  surfaceLowest: '#FFFFFF',
  surfaceLow: '#F2F3FF',
  surfaceContainer: '#EAEDFF',
  primary: '#004AC6',
  tertiary: '#006247',
  text: '#131B2E',
  textVariant: '#434655',
  textMuted: '#737686',
};

const CATEGORIES: SplitBill['category'][] = ['UTILITY', 'FOOD', 'MAINTENANCE', 'EVENT', 'OTHER'];

export default function SplitBillScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { user } = useAuth();

  const [createVisible, setCreateVisible] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [category, setCategory] = useState<SplitBill['category']>('UTILITY');
  const [participantNames, setParticipantNames] = useState('');
  const [payeeVpa, setPayeeVpa] = useState('');

  const {
    data: splits = [],
    isLoading,
    isError,
    isRefetching,
    refetch,
  } = useQuery({
    queryKey: ['split-bills'],
    queryFn: splitBillService.getSplits,
    staleTime: 2 * 60 * 1000,
  });

  const settleMutation = useMutation({
    mutationFn: ({
      splitId,
      memberId,
      amount,
      payeeName,
    }: {
      splitId: string;
      memberId: string;
      amount: number;
      payeeName: string;
    }) => splitBillService.settle(splitId, memberId, amount, payeeName),
    onSuccess: async (result) => {
      qc.invalidateQueries({ queryKey: ['split-bills'] });
      const launched = await Linking.canOpenURL(result.phone_pe_url)
        .then((ok) => (ok ? Linking.openURL(result.phone_pe_url) : Linking.openURL(result.upi_intent_url)))
        .catch(() => false);
      if (!launched) {
        Linking.openURL(result.upi_intent_url).catch(() =>
          Alert.alert('UPI Link Ready', `Transaction Ref: ${result.transaction_ref}`)
        );
      }
    },
    onError: (err: any) =>
      Alert.alert('Payment link not available', err?.response?.data?.message || err?.message || 'Please try again.'),
  });

  const receivedMutation = useMutation({
    mutationFn: ({ splitId, memberId }: { splitId: string; memberId: string }) =>
      splitBillService.markReceived(splitId, memberId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['split-bills'] }),
    onError: (err: any) => Alert.alert('Not updated', err?.response?.data?.message || err?.message || 'Please try again.'),
  });

  const shareLink = async (split: SplitBill, memberId: string, memberName: string) => {
    try {
      const link = await splitBillService.settle(split.id, memberId, 0, split.created_by_name);
      await Share.share({
        message: `${memberName}, your share for "${split.title}" is ₹${link.amount.toLocaleString('en-IN')}. Pay ${split.created_by_name} by UPI: ${link.upi_intent_url}`,
      });
    } catch (err: any) {
      Alert.alert('Link not made', err?.response?.data?.message || err?.message || 'Please try again.');
    }
  };

  const createMutation = useMutation({
    mutationFn: (payload: Parameters<typeof splitBillService.createSplit>[0]) =>
      splitBillService.createSplit(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['split-bills'] });
      setCreateVisible(false);
      setTitle('');
      setDescription('');
      setTotalAmount('');
      setParticipantNames('');
      setPayeeVpa('');
      Alert.alert('Split created', 'Mark each share received as people pay you, or share their UPI payment link.');
    },
    onError: (err: any) =>
      Alert.alert('Split not created', err?.response?.data?.message || err?.message || 'Unable to save expense split.'),
  });

  const summary = useMemo(() => {
    const totalPending = splits.reduce((acc, s) => acc + (s.pending_amount || 0), 0);
    const totalSettled = splits.reduce((acc, s) => acc + (s.settled_amount || 0), 0);
    return { totalPending, totalSettled };
  }, [splits]);

  const handleCreateSplit = () => {
    const amount = Number(totalAmount);
    if (!title.trim()) {
      Alert.alert('Missing Title', 'Enter an expense title.');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      Alert.alert('Invalid Amount', 'Enter a valid amount greater than 0.');
      return;
    }

    const parsedNames = participantNames
      .split(',')
      .map((n) => n.trim())
      .filter(Boolean);

    const participants = [
      {
        user_id: String(user?.id ?? 'self'),
        name: user?.fullName || 'You',
        flat: user?.flatNumber,
      },
      ...parsedNames.map((name, idx) => ({
        user_id: `member-${idx + 1}`,
        name,
      })),
    ];

    if (participants.length < 2) {
      Alert.alert('Add people', 'Enter at least one other person to split with.');
      return;
    }
    const shares = equalShares(amount, participants.length);
    const splitType: SplitType = 'EQUAL';

    createMutation.mutate({
      title: title.trim(),
      description: description.trim() || undefined,
      total_amount: amount,
      split_type: splitType,
      category,
      members: participants.map((p, i) => ({
        ...p,
        share_amount: shares[i],
      })),
      payee_vpa: payeeVpa.trim() || undefined,
    });
  };

  return (
    <StitchBackground showGlow style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.safeTop}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/tabs/pay'))}
          >
            <Ionicons name="arrow-back" size={20} color={TOKENS.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            Split Bills & Expenses
          </Text>
          <TouchableOpacity
            style={styles.addHeaderBtn}
            onPress={() => setCreateVisible(true)}
          >
            <Ionicons name="add" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollBody}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={TOKENS.primary} />
          }
        >
          <View style={styles.summaryRow}>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>OPEN PENDING</Text>
              <Text style={styles.summaryValue}>₹{summary.totalPending.toLocaleString('en-IN')}</Text>
            </View>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>SETTLED</Text>
              <Text style={[styles.summaryValue, { color: TOKENS.tertiary }]}>
                ₹{summary.totalSettled.toLocaleString('en-IN')}
              </Text>
            </View>
          </View>

          {isLoading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={TOKENS.primary} />
              <Text style={styles.emptySub}>Loading shared expenses...</Text>
            </View>
          ) : isError ? (
            <LoadFailed onRetry={() => void refetch()} message="Could not load split bills." />
          ) : splits.length === 0 ? (
            <View style={styles.card}>
              <View style={styles.centerBox}>
                <Ionicons name="receipt-outline" size={40} color={TOKENS.textMuted} />
                <Text style={styles.emptyTitle}>No split bills yet</Text>
                <Text style={styles.emptySub}>
                  Tap + to split groceries, utilities, or community event costs with neighbors.
                </Text>
                <TouchableOpacity style={styles.primaryBtn} onPress={() => setCreateVisible(true)}>
                  <Ionicons name="add" size={16} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Create Split Expense</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            splits.map((split) => (
              <View key={split.id} style={styles.card}>
                <View style={styles.splitHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.splitCategory}>{split.category}</Text>
                    <Text style={styles.splitTitle}>{split.title}</Text>
                    {!!split.description && (
                      <Text style={styles.splitDesc}>{split.description}</Text>
                    )}
                    <Text style={styles.splitMeta}>
                      Created by {split.created_by_name} · Total ₹{split.total_amount.toLocaleString('en-IN')}
                    </Text>
                  </View>
                  <View style={[styles.statusBadge, split.status === 'SETTLED' && styles.statusSettled]}>
                    <Text
                      style={[
                        styles.statusText,
                        split.status === 'SETTLED' && { color: TOKENS.tertiary },
                      ]}
                    >
                      {split.status.replace('_', ' ')}
                    </Text>
                  </View>
                </View>

                <View style={styles.membersList}>
                  {split.members.map((member) => (
                    <View key={member.user_id} style={styles.memberRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.memberName}>
                          {member.name}
                          {member.flat ? ` (${member.flat})` : ''}
                        </Text>
                        <Text style={styles.memberStatus}>
                          Share: ₹{member.share_amount.toLocaleString('en-IN')} · {member.status}
                        </Text>
                      </View>
                      {member.status === 'PENDING' && split.is_creator && (
                        <View style={{ flexDirection: 'row', gap: 6 }}>
                          {split.has_upi && (
                            <TouchableOpacity
                              style={styles.settleBtn}
                              onPress={() => shareLink(split, member.user_id, member.name)}
                              accessibilityLabel={`Share a UPI payment link with ${member.name}`}
                            >
                              <Ionicons name="share-outline" size={14} color={TOKENS.primary} />
                            </TouchableOpacity>
                          )}
                          <TouchableOpacity
                            style={styles.settleBtn}
                            disabled={receivedMutation.isPending}
                            onPress={() => receivedMutation.mutate({ splitId: split.id, memberId: member.user_id })}
                          >
                            <Text style={styles.settleBtnText}>Received</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                      {member.status === 'PENDING' && !split.is_creator && member.is_you && split.has_upi && (
                        <TouchableOpacity
                          style={styles.settleBtn}
                          disabled={settleMutation.isPending}
                          onPress={() =>
                            settleMutation.mutate({
                              splitId: split.id,
                              memberId: member.user_id,
                              amount: member.share_amount,
                              payeeName: split.created_by_name,
                            })
                          }
                        >
                          <Text style={styles.settleBtnText}>Pay by UPI</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  ))}
                </View>
              </View>
            ))
          )}
        </ScrollView>

        <Modal visible={createVisible} transparent animationType="slide" onRequestClose={() => setCreateVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>New Split Expense</Text>
                <TouchableOpacity onPress={() => setCreateVisible(false)}>
                  <Ionicons name="close" size={22} color={TOKENS.textMuted} />
                </TouchableOpacity>
              </View>

              <Text style={styles.inputLabel}>Title</Text>
              <TextInput
                style={styles.input}
                value={title}
                onChangeText={setTitle}
                placeholder="e.g. Monthly Groceries"
                placeholderTextColor={TOKENS.textMuted}
              />

              <Text style={styles.inputLabel}>Total Amount (₹)</Text>
              <TextInput
                style={styles.input}
                value={totalAmount}
                onChangeText={setTotalAmount}
                keyboardType="numeric"
                placeholder="e.g. 1200"
                placeholderTextColor={TOKENS.textMuted}
              />

              <Text style={styles.inputLabel}>Category</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {CATEGORIES.map((cat) => (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.catChip, category === cat && styles.catChipActive]}
                      onPress={() => setCategory(cat)}
                    >
                      <Text style={[styles.catChipText, category === cat && styles.catChipTextActive]}>
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>

              <Text style={styles.inputLabel}>Other Participants (comma separated names)</Text>
              <TextInput
                style={styles.input}
                value={participantNames}
                onChangeText={setParticipantNames}
                placeholder="e.g. Ananya, Vikram"
                placeholderTextColor={TOKENS.textMuted}
              />

              <Text style={styles.inputLabel}>Your UPI ID (optional, for payment links)</Text>
              <TextInput
                style={styles.input}
                value={payeeVpa}
                onChangeText={setPayeeVpa}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="e.g. name@okbank"
                placeholderTextColor={TOKENS.textMuted}
              />

              <Text style={styles.inputLabel}>Notes (optional)</Text>
              <TextInput
                style={styles.input}
                value={description}
                onChangeText={setDescription}
                placeholder="Short description"
                placeholderTextColor={TOKENS.textMuted}
              />

              <TouchableOpacity
                style={[styles.primaryBtn, { marginTop: 12, justifyContent: 'center' }]}
                disabled={createMutation.isPending}
                onPress={handleCreateSplit}
              >
                {createMutation.isPending ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryBtnText}>Create Split</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </StitchBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safeTop: { flex: 1 },
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
    backgroundColor: 'rgba(250, 248, 255, 0.9)',
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: TOKENS.surfaceLow,
  },
  addHeaderBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: TOKENS.primary,
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: TOKENS.text },
  scrollBody: { padding: 16, paddingBottom: 40 },
  summaryRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  summaryCard: {
    flex: 1,
    backgroundColor: TOKENS.surfaceLowest,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E7FF',
  },
  summaryLabel: { fontSize: 11, fontWeight: '700', color: TOKENS.textMuted, letterSpacing: 0.5 },
  summaryValue: { fontSize: 20, fontWeight: '800', color: TOKENS.primary, marginTop: 4 },
  card: {
    backgroundColor: TOKENS.surfaceLowest,
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E7FF',
  },
  centerBox: { alignItems: 'center', paddingVertical: 28 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: TOKENS.text, marginTop: 10 },
  emptySub: { fontSize: 13, color: TOKENS.textMuted, textAlign: 'center', marginTop: 6 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: TOKENS.primary,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
    marginTop: 16,
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  splitHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  splitCategory: { fontSize: 11, fontWeight: '700', color: TOKENS.primary },
  splitTitle: { fontSize: 16, fontWeight: '700', color: TOKENS.text, marginTop: 2 },
  splitDesc: { fontSize: 12, color: TOKENS.textVariant, marginTop: 4 },
  splitMeta: { fontSize: 12, color: TOKENS.textMuted, marginTop: 4 },
  statusBadge: { backgroundColor: TOKENS.surfaceLow, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  statusSettled: { backgroundColor: '#DCFCE7' },
  statusText: { fontSize: 10, fontWeight: '700', color: TOKENS.primary },
  membersList: { marginTop: 12, borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 10, gap: 8 },
  memberRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  memberName: { fontSize: 13, fontWeight: '600', color: TOKENS.text },
  memberStatus: { fontSize: 12, color: TOKENS.textMuted, marginTop: 2 },
  settleBtn: { backgroundColor: TOKENS.tertiary, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
  settleBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
    paddingBottom: 32,
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  modalTitle: { fontSize: 17, fontWeight: '700', color: TOKENS.text },
  inputLabel: { fontSize: 12, fontWeight: '700', color: TOKENS.textVariant, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: TOKENS.text,
    marginBottom: 12,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: TOKENS.surfaceLow,
  },
  catChipActive: { backgroundColor: TOKENS.primary },
  catChipText: { fontSize: 12, fontWeight: '600', color: TOKENS.textVariant },
  catChipTextActive: { color: '#FFFFFF' },
});
