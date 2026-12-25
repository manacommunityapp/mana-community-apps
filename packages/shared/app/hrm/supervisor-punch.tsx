import { useEffect, useMemo, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator, Alert, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Header } from '@/components/common/Header';
import { useHrmOrg } from '@/hooks/useHrmOrg';
import { hrSupervisorService, eligibleFor, type TeamMember } from '@/services/hrSupervisorService';
import { contractorStyles as styles } from '@/components/hrm/contractorStyles';
import { COLORS } from '@/constants/config';

function errorText(err: any, fallback: string): string {
  return err?.response?.data?.message || err?.message || fallback;
}

const STATUS_TEXT: Record<TeamMember['status'], string> = { NOT_IN: 'Not in yet', IN: 'In', OUT: 'Gone home' };

/**
 * Supervisor punch: check team members in or out from this phone, for workers without a phone or when theirs
 * fails. Your location is recorded with each punch, and each worker is told it was made for them.
 */
export default function SupervisorPunchScreen() {
  const qc = useQueryClient();
  const { activeOrgId: orgId, initialize } = useHrmOrg();
  useEffect(() => { initialize(); }, [initialize]);

  const [direction, setDirection] = useState<'IN' | 'OUT'>('IN');
  const [selected, setSelected] = useState<Set<number>>(new Set());

  const team = useQuery({
    queryKey: ['hr-supervisor-team', orgId],
    queryFn: () => hrSupervisorService.team(orgId!),
    enabled: !!orgId,
  });

  const members = useMemo(() => team.data ?? [], [team.data]);
  const eligible = useMemo(() => members.filter((m) => eligibleFor(direction, m)), [members, direction]);
  useEffect(() => { setSelected(new Set()); }, [direction]);

  const toggle = (id: number) => setSelected((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const punch = useMutation({
    mutationFn: async () => {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') throw new Error('Allow location access: a supervisor punch records where you are.');
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      return hrSupervisorService.punch(orgId!, {
        employeeIds: [...selected], direction, latitude: loc.coords.latitude, longitude: loc.coords.longitude,
      });
    },
    onSuccess: (results) => {
      qc.invalidateQueries({ queryKey: ['hr-supervisor-team', orgId] });
      setSelected(new Set());
      const done = results.filter((r) => r.ok);
      const failed = results.filter((r) => !r.ok);
      Alert.alert(
        `${done.length} ${direction === 'IN' ? 'checked in' : 'checked out'}`,
        failed.length === 0 ? 'Each worker has been told.'
          : failed.map((f) => `${f.name ?? `#${f.employeeId}`}: ${f.message}`).join('\n'),
      );
    },
    onError: (err) => Alert.alert('Nothing recorded', errorText(err, 'Try again.')),
  });

  const confirm = () => {
    if (selected.size === 0) return;
    Alert.alert(
      direction === 'IN' ? 'Check these workers in?' : 'Check these workers out?',
      `${selected.size} worker${selected.size === 1 ? '' : 's'}. It will be recorded as done by you, with your location, and each worker will be told.`,
      [{ text: 'Cancel', style: 'cancel' }, { text: 'Confirm', onPress: () => punch.mutate() }],
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <Header title="Check in my team" showBack />

      <View style={styles.tabs}>
        {(['IN', 'OUT'] as const).map((d) => (
          <TouchableOpacity key={d} style={[styles.tab, direction === d && styles.tabActive]} onPress={() => setDirection(d)}
            accessibilityRole="tab" accessibilityState={{ selected: direction === d }}>
            <Text style={[styles.tabText, direction === d && styles.tabTextActive]}>{d === 'IN' ? 'Check in' : 'Check out'}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={[styles.hint, { marginTop: 8 }]}>
        For workers without a phone, or when theirs isn't working. Use it only when you are with them.
      </Text>

      {!orgId || team.isLoading ? (
        <View style={styles.center}><ActivityIndicator color={COLORS.primary} size="large" /></View>
      ) : team.isError ? (
        <View style={styles.center}>
          <Text style={styles.emptyTitle}>Can't load your team</Text>
          <Text style={styles.emptyDesc}>{errorText(team.error, 'Try again.')}</Text>
        </View>
      ) : (
        <FlatList
          data={members}
          keyExtractor={(m) => String(m.employeeId)}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={team.isRefetching} onRefresh={() => { void team.refetch(); }} tintColor={COLORS.primary} />}
          ListHeaderComponent={
            <View style={styles.rowBetween}>
              <Text style={styles.count}>{eligible.length} can be {direction === 'IN' ? 'checked in' : 'checked out'}</Text>
              {eligible.length > 0 && (
                <TouchableOpacity onPress={() => setSelected(selected.size === eligible.length ? new Set() : new Set(eligible.map((m) => m.employeeId)))}>
                  <Text style={[styles.secondaryBtnText, { color: COLORS.primary }]}>
                    {selected.size === eligible.length ? 'Clear' : 'Select all'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          }
          ListEmptyComponent={<Text style={styles.emptyDesc}>No one reports to you in this organisation.</Text>}
          renderItem={({ item }) => {
            const can = eligibleFor(direction, item);
            const on = selected.has(item.employeeId);
            return (
              <TouchableOpacity style={[styles.card, !can && { opacity: 0.5 }]} disabled={!can} onPress={() => toggle(item.employeeId)}
                accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: !can }} accessibilityLabel={item.name}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{item.name}</Text>
                    <Text style={styles.cardSub}>
                      {[item.employeeCode, item.designation].filter(Boolean).join(' · ')}
                      {' · '}{STATUS_TEXT[item.status]}
                      {item.status === 'IN' && item.firstCheckIn ? ` since ${item.firstCheckIn.slice(0, 5)}` : ''}
                    </Text>
                  </View>
                  <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={can ? COLORS.primary : COLORS.textMuted} />
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}

      <View style={{ padding: 16 }}>
        <TouchableOpacity style={[styles.primaryBtn, { alignItems: 'center', paddingVertical: 14 }, (selected.size === 0 || punch.isPending) && styles.disabled]}
          disabled={selected.size === 0 || punch.isPending} onPress={confirm}>
          <Text style={styles.primaryBtnText}>
            {punch.isPending ? 'Recording…' : `${direction === 'IN' ? 'Check in' : 'Check out'} ${selected.size || ''} selected`}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
