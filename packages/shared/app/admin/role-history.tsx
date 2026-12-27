import React from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useInfiniteQuery } from '@tanstack/react-query';
import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/config';
import { changedNames, changeTitle, getRoleHistory, type RoleChange } from '@/services/roleHistoryService';

function when(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

function ChangeCard({ change }: { change: RoleChange }) {
  const added = changedNames(change, 'added');
  const removed = changedNames(change, 'removed');
  return (
    <View style={s.card}>
      <Text style={s.cardTitle}>{changeTitle(change)}</Text>
      <Text style={s.meta}>{change.changedBy ? `${change.changedBy}, ` : ''}{when(change.changedAt)}</Text>
      {added ? <Text style={s.names}><Text style={s.word}>Added: </Text>{added}</Text> : null}
      {removed ? <Text style={s.names}><Text style={s.word}>Removed: </Text>{removed}</Text> : null}
    </View>
  );
}

/** Who changed which role, or whose, newest first. */
export default function RoleHistoryScreen() {
  const router = useRouter();
  const { data, isLoading, isError, refetch, isRefetching, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ['admin', 'role-history'],
    queryFn: ({ pageParam }) => getRoleHistory(pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.page + 1 < last.totalPages ? last.page + 1 : undefined),
  });
  const changes = data?.pages.flatMap((page) => page.content) ?? [];

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn} hitSlop={8} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={s.title}>Role history</Text>
      </View>
      {isLoading ? (
        <View style={s.center}><ActivityIndicator color={COLORS.primary} /></View>
      ) : isError && changes.length === 0 ? (
        <View style={s.center}>
          <Text style={s.emptyText}>The history could not be loaded.</Text>
          <TouchableOpacity onPress={() => { void refetch(); }} accessibilityRole="button"><Text style={s.link}>Try again</Text></TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={changes}
          keyExtractor={(change) => String(change.id)}
          renderItem={({ item }) => <ChangeCard change={item} />}
          contentContainerStyle={s.list}
          refreshControl={<RefreshControl refreshing={isRefetching && !isFetchingNextPage} onRefresh={() => { void refetch(); }} tintColor={COLORS.primary} />}
          onEndReached={() => { if (hasNextPage && !isFetchingNextPage) void fetchNextPage(); }}
          ListFooterComponent={isFetchingNextPage ? <ActivityIndicator color={COLORS.primary} /> : undefined}
          ListEmptyComponent={
            <View style={s.center}>
              <Text style={s.emptyTitle}>No changes yet</Text>
              <Text style={s.emptyText}>Every change to a role, or to who holds one, is listed here from now on.</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.md, paddingVertical: SPACING.md,
  },
  backBtn: {
    width: 36, height: 36, borderRadius: 18, marginRight: SPACING.sm,
    backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center',
  },
  title: { flex: 1, fontSize: 18, fontWeight: '800', color: COLORS.text, fontFamily: 'Outfit-Bold' },
  list: { padding: SPACING.md, flexGrow: 1 },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: SPACING.md, marginBottom: 10, gap: 4, ...SHADOWS.sm },
  cardTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text, fontFamily: 'Outfit-Bold' },
  meta: { fontSize: 12, color: COLORS.textMuted, fontFamily: 'DMSans-Regular' },
  names: { fontSize: 13, color: COLORS.text, fontFamily: 'DMSans-Regular' },
  word: { color: COLORS.textMuted },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40, gap: 8 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text, fontFamily: 'Outfit-Bold' },
  emptyText: { fontSize: 14, color: COLORS.textMuted, textAlign: 'center', fontFamily: 'DMSans-Regular' },
  link: { fontSize: 14, fontWeight: '700', color: COLORS.primary, fontFamily: 'Outfit-Bold' },
});
