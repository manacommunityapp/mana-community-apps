import { useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LoadFailed } from '@/components/common/LoadFailed';
import { COLORS, RADIUS } from '@/constants/config';
import { ADMIN_COLORS } from '@/constants/adminTheme';
import { GATE_REVIEWS_KEY, useGateReviews } from '@/hooks/useGateReviews';
import { gateReviewService, recordableAs, REVIEW_LIST_LIMIT, reviewReason, type GateReviewItem } from '@/services/gateReviewService';

function titleOf(item: GateReviewItem): string {
  const who = item.subjectName
    || (item.entityType === 'SCHOOL_BUS_ENTRY' ? 'Unknown child' : item.passCode ? `Pass ${item.passCode}` : 'Unknown visitor');
  if (item.action === 'CHECK_IN') return `${who}, entry`;
  return item.action === 'CHECK_OUT' ? `${who}, exit` : who;
}

function formatTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export default function GateReviewsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [openId, setOpenId] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const { data: items = [], isLoading, isError, isRefetching, refetch } = useGateReviews();

  const review = useMutation({
    mutationFn: ({ id, record }: { id: number; record: boolean }) =>
      record ? gateReviewService.recordAndReview(id, note.trim()) : gateReviewService.markReviewed(id, note.trim()),
    onSuccess: (_result, { id }) => {
      setOpenId(null);
      queryClient.setQueryData<GateReviewItem[]>(GATE_REVIEWS_KEY, (old) => old?.filter((item) => item.id !== id));
      void queryClient.invalidateQueries({ queryKey: GATE_REVIEWS_KEY });
    },
  });

  const open = (id: number) => {
    review.reset();
    setNote('');
    setOpenId(id);
  };

  const renderItem = ({ item }: { item: GateReviewItem }) => {
    const refused = item.syncStatus === 'REJECTED_REPLAY';
    return (
      <View style={s.card}>
        <View style={s.row}>
          <Text style={[s.name, s.grow]}>{titleOf(item)}</Text>
          <Text style={[s.badge, refused ? s.refused : s.conflict]}>{refused ? 'Refused' : 'Mismatch'}</Text>
        </View>
        <Text style={s.reason}>{reviewReason(item.conflictReason)}</Text>
        <Text style={s.meta}>{[formatTime(item.occurredAt), item.gateName, item.guardName].filter(Boolean).join(' · ')}</Text>
        <Text style={s.meta}>{[item.subjectName && item.passCode && `Pass ${item.passCode}`, `Tablet ${item.deviceId}`].filter(Boolean).join(' · ')}</Text>

        {openId === item.id ? (
          <View style={s.form}>
            <TextInput
              accessibilityLabel="Note"
              style={s.input}
              value={note}
              onChangeText={setNote}
              placeholder="What did you find? (optional)"
              placeholderTextColor={COLORS.textMuted}
              maxLength={500}
              multiline
              autoFocus
            />
            {review.isError && <Text style={s.error}>Couldn&apos;t save this. Please try again.</Text>}
            <View style={s.row}>
              <TouchableOpacity accessibilityRole="button" style={[s.secondary, s.grow]} onPress={() => setOpenId(null)}>
                <Text style={s.secondaryText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                style={[s.primary, s.grow, review.isPending && s.disabled]}
                disabled={review.isPending}
                onPress={() => review.mutate({ id: item.id, record: false })}
              >
                <Text style={s.primaryText}>{review.isPending ? 'Saving…' : 'Mark reviewed'}</Text>
              </TouchableOpacity>
            </View>
            {recordableAs(item) && (
              <TouchableOpacity
                accessibilityRole="button"
                style={[s.primary, review.isPending && s.disabled]}
                disabled={review.isPending}
                onPress={() => review.mutate({ id: item.id, record: true })}
              >
                <Text style={s.primaryText}>
                  {recordableAs(item) === 'exit' ? 'Record that they left' : 'Record that they came in'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <TouchableOpacity accessibilityRole="button" style={s.review} disabled={review.isPending} onPress={() => open(item.id)}>
            <Text style={s.secondaryText}>Review</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" style={s.back} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </TouchableOpacity>
        <View style={s.grow}>
          <Text style={s.title}>Gate entries to review</Text>
          <Text style={s.meta}>Marking one reviewed does not change the visitor&apos;s record; recording it does.</Text>
        </View>
      </View>
      {isLoading ? (
        <ActivityIndicator style={s.loading} color={ADMIN_COLORS.accent} size="large" />
      ) : isError ? (
        <LoadFailed onRetry={() => void refetch()} message="Could not load the entries." />
      ) : (
        <KeyboardAvoidingView style={s.grow} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <FlatList
            data={items}
            keyExtractor={(item) => String(item.id)}
            renderItem={renderItem}
            contentContainerStyle={s.list}
            keyboardShouldPersistTaps="handled"
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            ListHeaderComponent={items.length >= REVIEW_LIST_LIMIT
              ? <Text style={s.meta}>Showing the latest {REVIEW_LIST_LIMIT}. Older ones appear as you review these.</Text>
              : undefined}
            ListEmptyComponent={<Text style={s.empty}>Nothing to review. Offline entries that the server refuses will appear here.</Text>}
          />
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 12 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.text },
  loading: { marginTop: 48 },
  list: { padding: 16, gap: 12 },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border, padding: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1 },
  name: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  badge: { fontSize: 12, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, overflow: 'hidden' },
  refused: { color: '#991B1B', backgroundColor: '#FEE2E2' },
  conflict: { color: '#78350F', backgroundColor: '#FEF3C7' },
  reason: { fontSize: 14, lineHeight: 20, color: COLORS.text, marginTop: 6, marginBottom: 4 },
  meta: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  review: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start', marginTop: 4, paddingRight: 24 },
  form: { marginTop: 14, gap: 12 },
  input: { minHeight: 72, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 12, fontSize: 15, color: COLORS.text, textAlignVertical: 'top' },
  primary: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.md, backgroundColor: ADMIN_COLORS.accent },
  primaryText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  secondary: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border },
  secondaryText: { fontSize: 14, fontWeight: '700', color: ADMIN_COLORS.accent },
  disabled: { opacity: 0.5 },
  error: { fontSize: 13, color: COLORS.error },
  empty: { textAlign: 'center', color: COLORS.textMuted, fontSize: 14, marginTop: 48, paddingHorizontal: 24 },
});
