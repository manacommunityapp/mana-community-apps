import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AccessRequestCard, CardButton } from '@/components/access/AccessRequestCard';
import { DayField } from '@/components/access/DayField';
import { COLORS, RADIUS, SPACING } from '@/constants/config';
import { accessRequestService, requestError } from '@/services/accessRequestService';
import { roleLabel } from '@/services/roleHistoryService';
import { heldLabel, temporaryRoleService } from '@/services/temporaryRoleService';

const KEY = ['my-access'];

/** Ask for a role in this society, and follow what became of it. */
export default function MyAccessScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [role, setRole] = useState('');
  const [reason, setReason] = useState('');
  const [until, setUntil] = useState('');
  const [notice, setNotice] = useState<{ text: string; failed: boolean } | null>(null);

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: KEY,
    queryFn: async () => {
      const [roles, requests, held] = await Promise.all([accessRequestService.getRoles(), accessRequestService.getMine(), temporaryRoleService.getMine()]);
      return { roles, requests, held };
    },
  });

  const change = useMutation({
    mutationFn: async (action: { run: () => Promise<void>; done: string }) => { await action.run(); return action.done; },
    onSuccess: (done) => {
      setNotice({ text: done, failed: false });
      setRole('');
      setReason('');
      setUntil('');
      void queryClient.invalidateQueries({ queryKey: KEY });
    },
    onError: (cause) => setNotice({ text: requestError(cause), failed: true }),
  });

  const requests = data?.requests ?? [];
  const waiting = new Set(requests.filter((request) => request.status === 'PENDING').map((request) => request.role));
  const open = (data?.roles ?? []).filter((name) => !waiting.has(name));

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn} hitSlop={8} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={s.title}>My access</Text>
      </View>
      <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={s.content}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { void refetch(); }} tintColor={COLORS.primary} />}
        >
          {notice ? <Text accessibilityLiveRegion="polite" style={[s.notice, notice.failed && s.failed]}>{notice.text}</Text> : null}
          {isLoading ? <ActivityIndicator color={COLORS.primary} /> : null}
          {isError ? (
            <View style={s.gap}>
              <Text style={s.text}>{requestError(error)}</Text>
              <CardButton label="Try again" onPress={() => { void refetch(); }} />
            </View>
          ) : null}
          {data?.held.map((entry) => (
            <Text key={entry.id} style={s.held}>{entry.started ? 'You have' : 'You will have'} the role {heldLabel(entry)}.</Text>
          ))}
          {open.length ? (
            <View style={s.gap}>
              <Text style={s.label}>Role you need</Text>
              <View style={s.roles} accessibilityRole="radiogroup">
                {open.map((name) => (
                  <TouchableOpacity
                    key={name}
                    onPress={() => setRole(name)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: role === name }}
                    style={[s.role, role === name && s.roleOn]}
                  >
                    <Text style={[s.roleText, role === name && s.roleTextOn]}>{roleLabel(name)}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={s.label}>Why you need it</Text>
              <TextInput
                style={s.input}
                accessibilityLabel="Why you need it"
                multiline
                maxLength={500}
                value={reason}
                onChangeText={setReason}
              />
              <DayField label="Until (optional)" emptyLabel="For good" value={until} onChange={setUntil} />
              <CardButton
                primary
                label={change.isPending ? 'Sending…' : 'Ask for access'}
                disabled={!role || !reason.trim() || change.isPending}
                onPress={() => change.mutate({
                  run: () => accessRequestService.ask(role, reason.trim(), until || null),
                  done: 'Your request was sent. An administrator will decide.',
                })}
              />
            </View>
          ) : data && requests.length === 0 ? (
            <Text style={s.text}>There are no roles to ask for. Ask your society&apos;s administrator if you need more access.</Text>
          ) : null}
          {requests.map((request) => (
            <AccessRequestCard key={request.id} request={request} title={roleLabel(request.role)}>
              {request.status === 'PENDING' ? (
                <CardButton
                  label="Withdraw"
                  disabled={change.isPending}
                  onPress={() => change.mutate({ run: () => accessRequestService.withdraw(request.id), done: 'Your request was withdrawn.' })}
                />
              ) : null}
            </AccessRequestCard>
          ))}
        </ScrollView>
      </KeyboardAvoidingView>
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
  content: { padding: SPACING.md, gap: 12 },
  gap: { gap: 8 },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.text, fontFamily: 'Outfit-Bold' },
  text: { fontSize: 14, color: COLORS.textMuted, fontFamily: 'DMSans-Regular' },
  notice: { fontSize: 14, color: '#047857', fontFamily: 'DMSans-Regular' },
  held: { fontSize: 14, color: COLORS.text, fontFamily: 'DMSans-Regular' },
  failed: { color: '#B91C1C' },
  roles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  role: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: RADIUS.md, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: COLORS.surface },
  roleOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primary },
  roleText: { fontSize: 13, color: COLORS.text, fontFamily: 'DMSans-Regular' },
  roleTextOn: { color: '#fff' },
  input: {
    minHeight: 88, textAlignVertical: 'top', padding: 12, borderRadius: RADIUS.md, borderWidth: 1, borderColor: '#CBD5E1',
    backgroundColor: COLORS.surface, color: COLORS.text, fontSize: 14, fontFamily: 'DMSans-Regular',
  },
});
