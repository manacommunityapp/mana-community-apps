import React, { useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CardButton } from '@/components/access/AccessRequestCard';
import { Choice, DayField } from '@/components/access/DayField';
import { COLORS, RADIUS, SHADOWS, SPACING } from '@/constants/config';
import { requestError } from '@/services/accessRequestService';
import { roleLabel } from '@/services/roleHistoryService';
import roleManagementService from '@/services/roleManagementService';
import { canBeTemporary, dayLabel, heldLabel, temporaryRoleService, toDay, type TemporaryRole } from '@/services/temporaryRoleService';

type Step = 'change' | 'keep' | 'end';

/** Roles that end by themselves. Opened with a person, it also gives them one. */
export default function TemporaryRolesScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ userId?: string; userName?: string }>();
  const personId = params.userId ? Number(params.userId) : null;
  const person = params.userName || 'this person';
  const [role, setRole] = useState('');
  const [from, setFrom] = useState('');
  const [until, setUntil] = useState('');
  const [open, setOpen] = useState<{ id: number; step: Step; until: string } | null>(null);
  const [notice, setNotice] = useState<{ text: string; failed: boolean } | null>(null);

  const { data: held, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['admin', 'temporary-roles'],
    queryFn: temporaryRoleService.getInSociety,
  });
  const { data: roles = [] } = useQuery({
    queryKey: ['admin', 'roles'],
    queryFn: roleManagementService.getRoles,
    enabled: personId !== null,
  });

  const change = useMutation({
    mutationFn: async (action: { run: () => Promise<void>; done: string }) => { await action.run(); return action.done; },
    onSuccess: (done) => {
      setNotice({ text: done, failed: false });
      setOpen(null);
      setRole('');
      setFrom('');
      setUntil('');
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (cause) => setNotice({ text: requestError(cause), failed: true }),
  });

  const theirs = new Set((held ?? []).filter((entry) => entry.personId === personId).map((entry) => entry.role));
  const choices = roles.map((entry) => entry.name).filter((name) => canBeTemporary(name) && !theirs.has(name));

  const steps = (entry: TemporaryRole) => {
    const name = entry.personName ?? 'this person';
    const label = roleLabel(entry.role);
    if (open?.id !== entry.id) {
      const start = (step: Step) => () => setOpen({ id: entry.id, step, until: entry.until });
      return (
        <View style={s.row}>
          <CardButton label="Change end date" onPress={start('change')} />
          <CardButton label="Make permanent" onPress={start('keep')} />
          <CardButton label="End now" onPress={start('end')} />
        </View>
      );
    }
    const chosen = {
      change: { label: 'Save', run: () => temporaryRoleService.changeEnd(entry.id, open.until), done: `${label} now ends after ${dayLabel(open.until)}.` },
      keep: { label: 'Make permanent', run: () => temporaryRoleService.makePermanent(entry.id), done: `${name} keeps the role ${label}.` },
      end: { label: 'End now', run: () => temporaryRoleService.end(entry.id), done: `${name} no longer has the role ${label}.` },
    }[open.step];
    return (
      <View style={s.gap}>
        {open.step === 'change' ? (
          <DayField label="Last day" value={open.until} earliest={entry.started ? undefined : entry.from} onChange={(day) => setOpen({ ...open, until: day })} />
        ) : open.step === 'end' ? (
          <Text style={s.text}>Only this role goes. Their other roles stay.</Text>
        ) : entry.replacesOwnPermissions ? (
          <Text style={s.warning}>
            {name} also has permissions given to them individually. Making the role permanent removes those, and they get only what their roles allow.
          </Text>
        ) : (
          <Text style={s.text}>The role no longer ends on {dayLabel(entry.until)}.</Text>
        )}
        <View style={s.row}>
          <CardButton
            primary
            label={chosen.label}
            disabled={change.isPending || (open.step === 'change' && open.until === entry.until)}
            onPress={() => change.mutate({ run: chosen.run, done: chosen.done })}
          />
          <CardButton label="Cancel" disabled={change.isPending} onPress={() => setOpen(null)} />
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn} hitSlop={8} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={s.title}>Temporary roles</Text>
      </View>
      <ScrollView
        contentContainerStyle={s.content}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { void refetch(); }} tintColor={COLORS.primary} />}
      >
        {notice ? <Text accessibilityLiveRegion="polite" style={[s.notice, notice.failed && s.failed]}>{notice.text}</Text> : null}
        {personId !== null ? (
          <View style={s.card}>
            <Text style={s.cardTitle}>Give {person} a role until a date</Text>
            <Text style={s.text}>It is added to what they already have, and ends by itself after the last day.</Text>
            <View style={s.row} accessibilityRole="radiogroup">
              {choices.map((name) => <Choice key={name} label={roleLabel(name)} on={role === name} onPress={() => setRole(name)} />)}
            </View>
            <DayField label="First day" emptyLabel="Now" value={from} onChange={(day) => { setFrom(day); if (until && day > until) setUntil(''); }} />
            <DayField label="Last day" value={until} earliest={from || undefined} onChange={setUntil} />
            <CardButton
              primary
              label={change.isPending ? 'Saving…' : 'Give role'}
              disabled={!role || !until || change.isPending}
              onPress={() => change.mutate({
                run: () => temporaryRoleService.give(personId, role, from || null, until),
                done: `${person} has the role ${heldLabel({ role, from, until, started: !from || from <= toDay(new Date()) })}.`,
              })}
            />
          </View>
        ) : null}
        {isLoading ? <ActivityIndicator color={COLORS.primary} /> : null}
        {isError ? (
          <View style={s.gap}>
            <Text style={s.text}>{requestError(error)}</Text>
            <CardButton label="Try again" onPress={() => { void refetch(); }} />
          </View>
        ) : null}
        {held?.length === 0 ? (
          <Text style={s.text}>Nobody has a temporary role. To give one, open a role, choose a person and tap Temporary role.</Text>
        ) : null}
        {held?.map((entry) => (
          <View key={entry.id} style={s.card}>
            <Text style={s.cardTitle}>{entry.personName ?? 'Someone who has left'}</Text>
            <Text style={s.body}>{heldLabel(entry)}</Text>
            {entry.givenBy ? <Text style={s.text}>Given by {entry.givenBy}</Text> : null}
            {steps(entry)}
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
