import React, { useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CardButton } from '@/components/access/AccessRequestCard';
import { Choice, DayField } from '@/components/access/DayField';
import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/config';
import { requestError } from '@/services/accessRequestService';
import { accessReviewService, reviewedLabel, reviewResult, toDecide, type AccessReviewItem } from '@/services/accessReviewService';
import { roleLabel } from '@/services/roleHistoryService';
import { dayLabel, toDay } from '@/services/temporaryRoleService';

const SCHEDULES: { months: number | null; label: string }[] = [
  { months: null, label: 'Never' },
  { months: 3, label: 'Every 3 months' },
  { months: 6, label: 'Every 6 months' },
  { months: 12, label: 'Every year' },
];

function inTwoWeeks(): string {
  const day = new Date();
  day.setDate(day.getDate() + 14);
  return toDay(day);
}

/** Going through who holds which role. Nothing is taken away unless an administrator says so. */
export default function AccessReviewsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [dueOn, setDueOn] = useState(inTwoWeeks);
  const [removing, setRemoving] = useState<number | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [notice, setNotice] = useState<{ text: string; failed: boolean } | null>(null);

  const { data: overview, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['admin', 'access-reviews'],
    queryFn: accessReviewService.getOverview,
  });
  const review = overview?.current ?? null;
  const reviewId = review?.id ?? 0;
  const items = useQuery({
    queryKey: ['admin', 'access-reviews', reviewId],
    queryFn: () => accessReviewService.getItems(reviewId),
    enabled: review !== null,
  });
  const left = items.data?.filter(toDecide);

  const change = useMutation({
    mutationFn: async (action: { run: () => Promise<void>; done: string }) => {
      await action.run();
      // The buttons stay off until the list shows what the server has now.
      await queryClient.invalidateQueries({ queryKey: ['admin'] });
      return action.done;
    },
    onSuccess: (done) => {
      setNotice({ text: done, failed: false });
      setRemoving(null);
      setFinishing(false);
    },
    onError: (cause) => setNotice({ text: requestError(cause), failed: true }),
  });

  const choices = (item: AccessReviewItem) => {
    const person = item.personName ?? 'this person';
    const label = reviewedLabel(item);
    if (item.mine) return <Text style={s.text}>This is you, so another administrator has to decide it.</Text>;
    if (removing !== item.id) {
      return (
        <View style={s.row}>
          <CardButton
            primary
            label="Keep"
            disabled={change.isPending}
            onPress={() => change.mutate({ run: () => accessReviewService.decide(reviewId, item.id, true), done: `${person} keeps: ${label}.` })}
          />
          <CardButton label="Remove" disabled={change.isPending} onPress={() => setRemoving(item.id)} />
        </View>
      );
    }
    return (
      <View style={s.gap}>
        <Text style={s.text}>
          {item.role === null ? 'This happens at once. They keep what their roles allow.' : 'This happens at once. Their other roles stay.'} They are told.
        </Text>
        {item.replacesOwnPermissions ? (
          <Text style={s.warning}>{person} also has permissions given to them individually. Removing the role removes those too.</Text>
        ) : null}
        <View style={s.row}>
          <CardButton
            primary
            label="Remove now"
            disabled={change.isPending}
            onPress={() => change.mutate({ run: () => accessReviewService.decide(reviewId, item.id, false), done: `${person} no longer has: ${label}.` })}
          />
          <CardButton label="Cancel" disabled={change.isPending} onPress={() => setRemoving(null)} />
        </View>
      </View>
    );
  };

  const failed = isError ? error : items.isError ? items.error : null;
  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn} hitSlop={8} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={s.title}>Access reviews</Text>
      </View>
      <ScrollView
        contentContainerStyle={s.content}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { void refetch(); void items.refetch(); }} tintColor={COLORS.primary} />}
      >
        {notice ? <Text accessibilityLiveRegion="polite" style={[s.notice, notice.failed && s.failed]}>{notice.text}</Text> : null}
        {isLoading ? <ActivityIndicator color={COLORS.primary} /> : null}
        {failed ? (
          <View style={s.gap}>
            <Text style={s.text}>{requestError(failed)}</Text>
            <CardButton label="Try again" onPress={() => { void refetch(); if (review) void items.refetch(); }} />
          </View>
        ) : null}

        {overview && !review ? (
          <View style={s.card}>
            <Text style={s.cardTitle}>Start a review</Text>
            <Text style={s.text}>
              It lists everyone with a role beyond resident or vendor, and you decide who keeps it. What nobody decides stays as it is.
            </Text>
            <DayField label="Decide by" value={dueOn} onChange={setDueOn} />
            <CardButton
              primary
              label="Start review"
              disabled={change.isPending || !dueOn}
              onPress={() => change.mutate({ run: () => accessReviewService.start(dueOn), done: 'The review has started. All administrators are told.' })}
            />
          </View>
        ) : null}

        {review ? (
          <View style={s.card}>
            <Text style={s.cardTitle}>Decide by {dayLabel(review.dueOn)}</Text>
            <Text style={s.text}>{review.open} to decide, {review.kept} kept, {review.removed} removed</Text>
            {finishing ? (
              <>
                <Text style={s.text}>{review.open ? `${review.open} not decided yet. They stay as they are.` : 'Everything is decided.'}</Text>
                <View style={s.row}>
                  <CardButton
                    primary
                    label="Finish now"
                    disabled={change.isPending}
                    onPress={() => change.mutate({ run: () => accessReviewService.finish(review.id), done: 'The review is finished.' })}
                  />
                  <CardButton label="Cancel" disabled={change.isPending} onPress={() => setFinishing(false)} />
                </View>
              </>
            ) : <CardButton label="Finish review" disabled={change.isPending} onPress={() => setFinishing(true)} />}
          </View>
        ) : null}
        {review && items.isLoading ? <ActivityIndicator color={COLORS.primary} /> : null}
        {review && left?.length === 0 ? <Text style={s.text}>Nothing left to decide.</Text> : null}
        {review ? left?.map((item) => (
          <View key={item.id} style={s.card}>
            <Text style={s.cardTitle}>{item.personName ?? 'Someone who has left'}{item.home ? `, ${item.home}` : ''}</Text>
            <Text style={s.body}>{reviewedLabel(item)}</Text>
            {item.accountOff ? <Text style={s.warning}>Account switched off</Text> : null}
            {item.permissions.length ? <Text style={s.text}>{item.permissions.join(', ')}</Text> : null}
            {item.otherRoles.length ? <Text style={s.text}>Also has: {item.otherRoles.map(roleLabel).join(', ')}</Text> : null}
            {choices(item)}
          </View>
        )) : null}

        {overview ? (
          <View style={s.card}>
            <Text style={s.cardTitle}>Start reviews automatically</Text>
            <View style={s.row} accessibilityRole="radiogroup">
              {SCHEDULES.map(({ months, label }) => (
                <Choice
                  key={label}
                  label={label}
                  on={overview.everyMonths === months}
                  onPress={() => {
                    if (overview.everyMonths !== months && !change.isPending) {
                      change.mutate({ run: () => accessReviewService.schedule(months), done: months ? 'Reviews start automatically.' : 'Reviews no longer start automatically.' });
                    }
                  }}
                />
              ))}
            </View>
            {overview.nextOn ? <Text style={s.text}>Next on {dayLabel(overview.nextOn)}</Text> : null}
          </View>
        ) : null}
        {overview?.past.map((entry) => (
          <View key={entry.id} style={s.card}>
            <Text style={s.cardTitle}>Finished {dayLabel(entry.finishedAt ?? entry.startedAt)}{entry.finishedBy ? ` by ${entry.finishedBy}` : ''}</Text>
            <Text style={s.text}>{reviewResult(entry)}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface, padding: SPACING.md },
  backBtn: {
    width: 36, height: 36, borderRadius: 18, marginRight: SPACING.sm,
    backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center',
  },
  title: { flex: 1, fontSize: 18, fontWeight: '800', color: COLORS.text, fontFamily: 'Outfit-Bold' },
  content: { padding: SPACING.md, gap: 12 },
  gap: { gap: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: SPACING.md, gap: 8, ...SHADOWS.sm },
  cardTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text, fontFamily: 'Outfit-Bold' },
  body: { fontSize: 13, color: COLORS.text, fontFamily: 'DMSans-Regular' },
  text: { fontSize: 13, color: COLORS.textMuted, fontFamily: 'DMSans-Regular' },
  warning: { fontSize: 13, color: '#B45309', fontFamily: 'DMSans-Regular' },
  notice: { fontSize: 14, color: '#047857', fontFamily: 'DMSans-Regular' },
  failed: { color: '#B91C1C' },
});
