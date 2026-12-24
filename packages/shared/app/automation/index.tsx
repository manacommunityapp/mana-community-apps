import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Header } from '@/components/common/Header';
import { LoadFailed } from '@/components/common/LoadFailed';
import { useAuth } from '@/hooks/useAuth';
import { automationService, type SocietyRule, type SocietyRuleUpdate } from '@/services/automationService';
import { COLORS, RADIUS } from '@/constants/config';

const ICONS: Record<SocietyRule['id'], keyof typeof Ionicons.glyphMap> = {
  DUES_REMINDER: 'cash-outline',
  VISITOR_OVERSTAY: 'time-outline',
  HELPDESK_SLA_ESCALATION: 'trending-up-outline',
};

/** Society rules: real server jobs the society admin switches on or off and tunes. */
export default function SocietyRulesScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN', 'COMMUNITY_ADMIN', 'SUPER_ADMIN');
  const rules = useQuery({ queryKey: ['society-rules'], queryFn: automationService.getRules });

  const update = useMutation({
    mutationFn: ({ id, change }: { id: SocietyRule['id']; change: SocietyRuleUpdate }) => automationService.updateRule(id, change),
    onSuccess: (next) => qc.setQueryData(['society-rules'], next),
    onError: (e: any) => Alert.alert('Not changed', e?.message ?? 'Please try again.'),
  });

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <Header title="Society rules" subtitle="Automatic reminders and alerts" leftIcon="arrow-back" onLeftPress={() => router.back()} />
      {rules.isError ? (
        <LoadFailed onRetry={() => rules.refetch()} message="Could not load the society rules." />
      ) : rules.isLoading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={COLORS.primary} />
      ) : (
        <ScrollView contentContainerStyle={s.content}>
          {!isAdmin && <Text style={s.hint}>Your society admin decides which of these run.</Text>}
          {(rules.data ?? []).map((rule) => (
            <RuleCard key={rule.id} rule={rule} isAdmin={isAdmin} busy={update.isPending}
              onChange={(change) => update.mutate({ id: rule.id, change })} />
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function RuleCard({ rule, isAdmin, busy, onChange }: {
  rule: SocietyRule; isAdmin: boolean; busy: boolean; onChange: (c: SocietyRuleUpdate) => void;
}) {
  const [days, setDays] = useState(String(rule.settings.daysAfterDue ?? ''));
  const [every, setEvery] = useState(String(rule.settings.repeatEveryDays ?? ''));
  const [hours, setHours] = useState(String(rule.settings.hours ?? ''));
  useEffect(() => {
    setDays(String(rule.settings.daysAfterDue ?? ''));
    setEvery(String(rule.settings.repeatEveryDays ?? ''));
    setHours(String(rule.settings.hours ?? ''));
  }, [rule.settings.daysAfterDue, rule.settings.repeatEveryDays, rule.settings.hours]);

  const canEdit = isAdmin && rule.editable;
  const changed = (rule.id === 'DUES_REMINDER' && (days !== String(rule.settings.daysAfterDue) || every !== String(rule.settings.repeatEveryDays)))
    || (rule.id === 'VISITOR_OVERSTAY' && hours !== String(rule.settings.hours));
  const save = () => {
    const n = (v: string) => (v.trim() === '' ? undefined : Number(v));
    onChange(rule.id === 'DUES_REMINDER' ? { daysAfterDue: n(days), repeatEveryDays: n(every) } : { hours: n(hours) });
  };

  return (
    <View style={s.card}>
      <View style={s.row}>
        <Ionicons name={ICONS[rule.id]} size={22} color={COLORS.primary} />
        <Text style={[s.title, { flex: 1 }]}>{rule.name}</Text>
        {rule.editable
          ? <Switch value={rule.enabled} disabled={!canEdit || busy} onValueChange={(v) => onChange({ enabled: v })} />
          : <Text style={s.badge}>Always on</Text>}
      </View>
      <Text style={s.desc}>{rule.description}</Text>

      {canEdit && rule.id === 'DUES_REMINDER' && (
        <View style={s.row}>
          <Text style={s.label}>Days after due</Text>
          <TextInput style={s.input} value={days} onChangeText={setDays} keyboardType="number-pad" maxLength={2} />
          <Text style={s.label}>Repeat every</Text>
          <TextInput style={s.input} value={every} onChangeText={setEvery} keyboardType="number-pad" maxLength={2} />
          <Text style={s.label}>days</Text>
        </View>
      )}
      {canEdit && rule.id === 'VISITOR_OVERSTAY' && (
        <View style={s.row}>
          <Text style={s.label}>Alert after</Text>
          <TextInput style={s.input} value={hours} onChangeText={setHours} keyboardType="number-pad" maxLength={2} />
          <Text style={s.label}>hours inside</Text>
        </View>
      )}
      {canEdit && changed && (
        <TouchableOpacity style={s.save} disabled={busy} onPress={save}>
          <Text style={s.saveText}>Save</Text>
        </TouchableOpacity>
      )}

      {rule.lastRunAt && (
        <Text style={s.hint}>
          Last run {new Date(rule.lastRunAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
          {rule.lastRunCount != null ? ` · ${rule.lastRunCount} ${rule.lastRunLabel ?? ''}` : ''}
        </Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, gap: 12 },
  card: { gap: 8, padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  title: { fontSize: 16, fontWeight: '600', color: COLORS.text },
  desc: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 18 },
  hint: { fontSize: 12, color: COLORS.textSecondary },
  label: { fontSize: 13, color: COLORS.text },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.sm, paddingHorizontal: 8, paddingVertical: 4, minWidth: 44, textAlign: 'center', color: COLORS.text },
  badge: { fontSize: 11, fontWeight: '700', color: COLORS.success, backgroundColor: '#D1FAE5', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  save: { alignSelf: 'flex-start', backgroundColor: COLORS.primary, borderRadius: RADIUS.sm, paddingHorizontal: 14, paddingVertical: 6 },
  saveText: { color: '#fff', fontWeight: '600' },
});
