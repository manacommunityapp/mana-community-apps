import React, { useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AccessRequestCard, CardButton } from '@/components/access/AccessRequestCard';
import { Choice, DayField } from '@/components/access/DayField';
import { COLORS, RADIUS, SPACING } from '@/constants/config';
import { accessRequestService, requestError, type AccessRequest } from '@/services/accessRequestService';
import { roleLabel } from '@/services/roleHistoryService';
import { toDay } from '@/services/temporaryRoleService';

/** Everyone's requests in the society, open ones first, for whoever decides them. */
export default function AccessRequestsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [deciding, setDeciding] = useState<{ request: AccessRequest; approve: boolean } | null>(null);
  const [note, setNote] = useState('');
  const [limited, setLimited] = useState(false);
  const [until, setUntil] = useState('');

  const { data, isLoading, isError, error, refetch, isRefetching, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ['admin', 'access-requests'],
    queryFn: ({ pageParam }) => accessRequestService.getInSociety(pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.page + 1 < last.totalPages ? last.page + 1 : undefined),
  });
  const requests = data?.pages.flatMap((page) => page.content) ?? [];

  const decide = useMutation({
    mutationFn: ({ request, approve }: { request: AccessRequest; approve: boolean }) =>
      approve ? accessRequestService.approve(request.id, note.trim(), limited ? until : null) : accessRequestService.decline(request.id, note.trim()),
    onSuccess: () => {
      setDeciding(null);
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
  });

  const start = (request: AccessRequest, approve: boolean) => {
    decide.reset();
    setNote('');
    setLimited(Boolean(request.until));
    // A day that has passed while the request waited is no longer a choice to start from.
    setUntil(request.until && request.until >= toDay(new Date()) ? request.until : '');
    setDeciding({ request, approve });
  };
  const close = () => { if (!decide.isPending) setDeciding(null); };
  const person = deciding?.request.personName ?? 'this person';

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn} hitSlop={8} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={s.title}>Access requests</Text>
      </View>
      {isLoading ? (
        <View style={s.center}><ActivityIndicator color={COLORS.primary} /></View>
      ) : isError && requests.length === 0 ? (
        <View style={s.center}>
          <Text style={s.text}>{requestError(error)}</Text>
          <CardButton label="Try again" onPress={() => { void refetch(); }} />
        </View>
      ) : (
        <FlatList
          data={requests}
          keyExtractor={(request) => String(request.id)}
          renderItem={({ item }) => (
            <AccessRequestCard request={item} title={`${item.personName ?? 'Someone who has left'} asks for ${roleLabel(item.role)}`}>
              {item.status === 'PENDING' ? (
                <View style={s.row}>
                  <CardButton primary label="Approve" onPress={() => start(item, true)} />
                  <CardButton label="Decline" onPress={() => start(item, false)} />
                </View>
              ) : null}
            </AccessRequestCard>
          )}
          contentContainerStyle={s.list}
          refreshControl={<RefreshControl refreshing={isRefetching && !isFetchingNextPage} onRefresh={() => { void refetch(); }} tintColor={COLORS.primary} />}
          onEndReached={() => { if (hasNextPage && !isFetchingNextPage) void fetchNextPage(); }}
          ListEmptyComponent={<View style={s.center}><Text style={s.text}>No requests yet. When someone asks for a role, it appears here.</Text></View>}
        />
      )}
      <Modal visible={deciding !== null} transparent animationType="slide" onRequestClose={close}>
        <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <Pressable style={s.overlay} onPress={close} accessibilityLabel="Close" />
          <View style={s.sheet}>
            <Text style={s.sheetTitle}>
              {deciding?.approve ? `Give ${person} the role ${roleLabel(deciding.request.role)}?` : `Decline ${person}'s request?`}
            </Text>
            {deciding?.approve ? (
              <View style={s.row} accessibilityRole="radiogroup">
                <Choice label="Permanent" on={!limited} onPress={() => setLimited(false)} />
                <Choice label="Until a date" on={limited} onPress={() => setLimited(true)} />
              </View>
            ) : null}
            {deciding?.approve && limited ? <DayField label="Last day" value={until} onChange={setUntil} /> : null}
            {deciding?.approve && !limited && deciding.request.replacesOwnPermissions ? (
              <Text style={s.warning}>
                {person} also has permissions given to them individually. Approving removes those, and they get only what their roles allow.
              </Text>
            ) : null}
            <Text style={s.text}>Note to the person (optional)</Text>
            <TextInput style={s.input} accessibilityLabel="Note to the person" multiline maxLength={500} value={note} onChangeText={setNote} />
            {decide.isError ? <Text style={s.failed}>{requestError(decide.error)}</Text> : null}
            <View style={s.row}>
              <CardButton
                primary
                label={deciding?.approve ? 'Approve' : 'Decline'}
                disabled={decide.isPending || Boolean(deciding?.approve && limited && !until)}
                onPress={() => { if (deciding) decide.mutate(deciding); }}
              />
              <CardButton label="Cancel" disabled={decide.isPending} onPress={close} />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  fill: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface, padding: SPACING.md },
  backBtn: {
    width: 36, height: 36, borderRadius: 18, marginRight: SPACING.sm,
    backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center',
  },
  title: { flex: 1, fontSize: 18, fontWeight: '800', color: COLORS.text, fontFamily: 'Outfit-Bold' },
  list: { padding: SPACING.md, flexGrow: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40, gap: 8 },
  text: { fontSize: 14, color: COLORS.textMuted, fontFamily: 'DMSans-Regular' },
  row: { flexDirection: 'row', gap: 10 },
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)' },
  sheet: { backgroundColor: COLORS.surface, padding: SPACING.md, paddingBottom: 32, gap: 10, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  sheetTitle: { fontSize: 16, fontWeight: '800', color: COLORS.text, fontFamily: 'Outfit-Bold' },
  warning: { fontSize: 13, color: '#B45309', fontFamily: 'DMSans-Regular' },
  failed: { fontSize: 13, color: '#B91C1C', fontFamily: 'DMSans-Regular' },
  input: {
    minHeight: 80, textAlignVertical: 'top', padding: 12, borderRadius: RADIUS.md, borderWidth: 1, borderColor: '#CBD5E1',
    color: COLORS.text, fontSize: 14, fontFamily: 'DMSans-Regular',
  },
});
