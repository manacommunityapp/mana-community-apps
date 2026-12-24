import React, { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Modal, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Header } from '@/components/common/Header';
import { LoadFailed } from '@/components/common/LoadFailed';
import { communityJoinService, type JoinRequestView } from '@/services/communityJoinService';
import { COLORS, RADIUS } from '@/constants/config';

/** Society admin: approve or reject people who asked to join with the invite code. */
export default function JoinRequestsScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const [rejecting, setRejecting] = useState<JoinRequestView | null>(null);
  const [reason, setReason] = useState('');
  const pending = useQuery({ queryKey: ['admin', 'join-requests'], queryFn: communityJoinService.pending });

  const done = () => qc.invalidateQueries({ queryKey: ['admin', 'join-requests'] });
  const approve = useMutation({
    mutationFn: (id: number) => communityJoinService.approve(id),
    onSuccess: (r) => { done(); Alert.alert('Approved', `${r.userName ?? 'The resident'} can now use the society.`); },
    onError: (e: any) => Alert.alert('Not approved', e?.message ?? 'Please try again.'),
  });
  const reject = useMutation({
    mutationFn: ({ id, why }: { id: number; why: string }) => communityJoinService.reject(id, why),
    onSuccess: () => { setRejecting(null); setReason(''); done(); },
    onError: (e: any) => Alert.alert('Not rejected', e?.message ?? 'Please try again.'),
  });

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <Header title="Join requests" subtitle="People joining with your invite code" leftIcon="arrow-back" onLeftPress={() => router.back()} />
      {pending.isError ? (
        <LoadFailed onRetry={() => pending.refetch()} message="Could not load join requests." />
      ) : (
        <FlatList
          data={pending.data ?? []}
          keyExtractor={(r) => String(r.id)}
          contentContainerStyle={s.content}
          refreshing={pending.isRefetching}
          onRefresh={() => pending.refetch()}
          ListEmptyComponent={pending.isLoading ? <ActivityIndicator color={COLORS.primary} /> : <Text style={s.hint}>No one is waiting.</Text>}
          renderItem={({ item }) => (
            <View style={s.card}>
              <Text style={s.name}>{item.userName ?? 'Resident'}</Text>
              <Text style={s.hint}>Flat {item.block ? `${item.block}-` : ''}{item.flatNo} · asked {new Date(item.createdAt).toLocaleDateString('en-IN')}</Text>
              {!!item.note && <Text style={s.note}>"{item.note}"</Text>}
              <Text style={s.hint}>Check the flat against your records before approving.</Text>
              <View style={s.row}>
                <TouchableOpacity style={[s.btn, s.approve]} disabled={approve.isPending} onPress={() => approve.mutate(item.id)}>
                  <Text style={s.btnText}>Approve</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[s.btn, s.reject]} onPress={() => setRejecting(item)}>
                  <Text style={[s.btnText, { color: COLORS.error }]}>Reject</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      )}

      <Modal visible={!!rejecting} transparent animationType="fade" onRequestClose={() => setRejecting(null)}>
        <View style={s.overlay}>
          <View style={s.card}>
            <Text style={s.name}>Reject {rejecting?.userName ?? 'this request'}?</Text>
            <Text style={s.hint}>They will see your reason.</Text>
            <TextInput style={s.input} value={reason} onChangeText={setReason} placeholder="e.g. Flat not in our records" placeholderTextColor={COLORS.textSecondary} />
            <View style={s.row}>
              <TouchableOpacity style={s.btn} onPress={() => setRejecting(null)}><Text style={[s.btnText, { color: COLORS.text }]}>Cancel</Text></TouchableOpacity>
              <TouchableOpacity
                style={[s.btn, s.reject, (!reason.trim() || reject.isPending) && { opacity: 0.5 }]}
                disabled={!reason.trim() || reject.isPending}
                onPress={() => rejecting && reject.mutate({ id: rejecting.id, why: reason.trim() })}
              >
                <Text style={[s.btnText, { color: COLORS.error }]}>Reject</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, gap: 12 },
  card: { gap: 6, padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  name: { fontSize: 16, fontWeight: '600', color: COLORS.text },
  hint: { fontSize: 13, color: COLORS.textSecondary },
  note: { fontSize: 13, color: COLORS.text, fontStyle: 'italic' },
  row: { flexDirection: 'row', gap: 10, marginTop: 6 },
  btn: { flex: 1, paddingVertical: 10, borderRadius: RADIUS.md, alignItems: 'center', borderWidth: 1, borderColor: COLORS.border },
  approve: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  reject: { borderColor: COLORS.error },
  btnText: { fontWeight: '600', color: '#fff' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 24 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.sm, padding: 10, color: COLORS.text },
});
