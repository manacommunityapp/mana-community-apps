import { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, Alert,
} from 'react-native';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { COLORS, RADIUS, SPACING } from '@/constants/config';
import { t } from '@/utils/i18n';
import { childExitService, type ChildExit } from '@/services/childExitService';

function reason(err: unknown): string {
  const e = err as { response?: { data?: { message?: string } }; message?: string };
  return e?.response?.data?.message || e?.message || t('gate.tryAgain');
}

function when(value?: string | null): string {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString();
}

/** Parents see who is waiting at the gate with their child and say yes or no. */
export default function ChildExitApprovalsScreen() {
  const client = useQueryClient();
  const [error, setError] = useState('');
  const { data = [], isLoading, isRefetching, refetch } = useQuery({
    queryKey: ['child-exits'],
    queryFn: () => childExitService.myExits(),
    refetchInterval: 15000,
  });

  const answer = useMutation({
    mutationFn: ({ exit, approved }: { exit: ChildExit; approved: boolean }) => childExitService.respond(exit, approved),
    onSuccess: () => { setError(''); void client.invalidateQueries({ queryKey: ['child-exits'] }); },
    onError: (err) => setError(reason(err)),
  });

  const confirm = useCallback((exit: ChildExit, approved: boolean) => {
    Alert.alert(
      approved ? t('childExit.approveTitle') : t('childExit.denyTitle'),
      exit.childName,
      [
        { text: t('childExit.cancel'), style: 'cancel' },
        { text: approved ? t('childExit.approve') : t('childExit.deny'), style: approved ? 'default' : 'destructive',
          onPress: () => answer.mutate({ exit, approved }) },
      ],
    );
  }, [answer]);

  const waiting = data.filter((x) => x.status === 'PENDING' && x.canApprove);
  const past = data.filter((x) => !(x.status === 'PENDING' && x.canApprove));

  return (
    <ScrollView
      style={s.safe} contentContainerStyle={s.body}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}
    >
      {error ? <Text style={s.error} accessibilityRole="alert">{error}</Text> : null}
      {isLoading ? <ActivityIndicator color={COLORS.primary} /> : null}

      {!isLoading && waiting.length === 0 ? <Text style={s.muted}>{t('childExit.none')}</Text> : null}
      {waiting.map((exit) => (
        <View key={`${exit.requestId}-${exit.guardianId}`} style={s.card}>
          <Text style={s.title}>{exit.childName}</Text>
          <Text style={s.line}>{t('childExit.atGate')} {[exit.towerName, exit.gateId].filter(Boolean).join(' · ')}</Text>
          {exit.companionName ? (
            <Text style={s.line}>
              {t('childExit.with')} {exit.companionName}{exit.companionRelation ? ` (${exit.companionRelation})` : ''}
            </Text>
          ) : null}
          <Text style={s.line}>{when(exit.requestedAt)}</Text>
          <View style={s.row}>
            <TouchableOpacity style={[s.button, s.deny, answer.isPending && s.off]} disabled={answer.isPending}
              onPress={() => confirm(exit, false)}>
              <Text style={s.denyText}>{t('childExit.deny')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.button, s.approve, answer.isPending && s.off]} disabled={answer.isPending}
              onPress={() => confirm(exit, true)}>
              <Text style={s.approveText}>{t('childExit.approve')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      ))}

      {past.length > 0 ? <Text style={s.section}>{t('childExit.earlier')}</Text> : null}
      {past.map((exit) => (
        <View key={`${exit.requestId}-${exit.guardianId}-p`} style={s.card}>
          <Text style={s.title}>{exit.childName}</Text>
          <Text style={s.line}>{exit.status}{exit.approvedByName ? ` · ${exit.approvedByName}` : ''}</Text>
          <Text style={s.line}>{when(exit.requestedAt)}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  body: { padding: SPACING.md, gap: 12 },
  card: { backgroundColor: '#fff', borderRadius: RADIUS.md, padding: 14, gap: 4, borderWidth: 1, borderColor: COLORS.border },
  title: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  line: { fontSize: 13, color: COLORS.textMuted },
  muted: { fontSize: 14, color: COLORS.textMuted, textAlign: 'center', padding: 24 },
  section: { fontSize: 14, fontWeight: '800', color: COLORS.text, marginTop: 8 },
  row: { flexDirection: 'row', gap: 10, marginTop: 10 },
  button: { flex: 1, borderRadius: RADIUS.md, padding: 14, alignItems: 'center' },
  approve: { backgroundColor: '#059669' },
  approveText: { color: '#fff', fontWeight: '800' },
  deny: { backgroundColor: '#FEE2E2' },
  denyText: { color: '#B91C1C', fontWeight: '800' },
  off: { opacity: 0.5 },
  error: { color: '#B91C1C', backgroundColor: '#FEE2E2', padding: 10, borderRadius: RADIUS.md },
});
