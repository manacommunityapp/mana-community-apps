import React, { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Header } from '@/components/common/Header';
import { LoadFailed } from '@/components/common/LoadFailed';
import { SHADOWS } from '@/constants/config';
import { crewService, type CrewRoster, type PunchDirection } from '@/services/crewService';
import { t } from '@/utils/i18n';

const QUERY_KEY = ['guard', 'crew'];

const clock = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export default function ContractorCrewScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [agencyId, setAgencyId] = useState<number | null>(null);

  const { data, isLoading, isError, refetch } = useQuery<CrewRoster>({
    queryKey: QUERY_KEY,
    queryFn: () => crewService.getRoster(),
  });

  const punch = useMutation({
    mutationFn: ({ ids, direction }: { ids: number[]; direction: PunchDirection }) => crewService.punch(ids, direction),
    onSuccess: roster => queryClient.setQueryData(QUERY_KEY, roster),
    onError: () => Alert.alert(t('guardCrew.notRecorded')),
  });

  const agencies = data?.agencies ?? [];
  const agency = agencies.find(a => a.id === agencyId) ?? agencies[0];
  const crew = (data?.workers ?? []).filter(w => w.agencyId === agency?.id);
  const outside = crew.filter(w => !w.onDuty);

  const markAllIn = () =>
    Alert.alert(t('guardCrew.markAllIn'), t('guardCrew.confirmAll', { count: outside.length }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.confirm'), onPress: () => punch.mutate({ ids: outside.map(w => w.id), direction: 'IN' }) },
    ]);

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <Header title={t('guardCrew.title')} leftIcon="arrow-back" onLeftPress={() => router.back()} />
      {isError ? (
        <LoadFailed onRetry={() => { void refetch(); }} />
      ) : isLoading ? (
        <ActivityIndicator size="large" color="#0284C7" style={s.spinner} />
      ) : !agency ? (
        <Text style={s.empty}>{t('guardCrew.noAgencies')}</Text>
      ) : (
        <ScrollView contentContainerStyle={s.content}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.agencies}>
            {agencies.map(a => {
              const selected = a.id === agency.id;
              return (
                <TouchableOpacity key={a.id} style={[s.agency, selected && s.agencySelected]} onPress={() => setAgencyId(a.id)}>
                  <Text style={[s.agencyName, selected && s.white]} numberOfLines={1}>{a.agencyName}</Text>
                  <Text style={[s.agencyCount, selected && s.white]}>
                    {a.maxHeadcountQuota
                      ? t('guardCrew.insideOfLimit', { count: a.activeHeadcount, limit: a.maxHeadcountQuota })
                      : t('guardCrew.inside', { count: a.activeHeadcount })}
                  </Text>
                  {a.maxHeadcountQuota != null && a.maxHeadcountQuota > 0 && a.activeHeadcount >= a.maxHeadcountQuota && (
                    <Text style={s.quotaWarning}>Quota limit reached</Text>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {outside.length > 0 && (
            <TouchableOpacity style={s.allBtn} onPress={markAllIn} disabled={punch.isPending}>
              <Ionicons name="enter-outline" size={16} color="#FFF" />
              <Text style={s.allBtnText}>{t('guardCrew.markAllIn')}</Text>
            </TouchableOpacity>
          )}

          {crew.length === 0 && <Text style={s.empty}>{t('guardCrew.noWorkers')}</Text>}
          {crew.map(w => (
            <View key={w.id} style={s.worker}>
              <View style={s.workerInfo}>
                <Text style={s.workerName}>{w.fullName}</Text>
                <Text style={s.workerSub}>{[w.workerCode, w.category, w.shiftName].filter(Boolean).join(' • ')}</Text>
                {w.lastPunchTime && (
                  <Text style={s.workerSub}>
                    {t(w.onDuty ? 'guardCrew.cameInAt' : 'guardCrew.leftAt', { time: clock(w.lastPunchTime) })}
                  </Text>
                )}
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={`${t(w.onDuty ? 'guardCrew.markOut' : 'guardCrew.markIn')} ${w.fullName}`}
                style={[s.punchBtn, w.onDuty ? s.outBtn : s.inBtn]}
                disabled={punch.isPending}
                onPress={() => punch.mutate({ ids: [w.id], direction: w.onDuty ? 'OUT' : 'IN' })}
              >
                <Text style={s.punchText}>{t(w.onDuty ? 'guardCrew.markOut' : 'guardCrew.markIn')}</Text>
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, gap: 10 },
  spinner: { marginTop: 40 },
  empty: { textAlign: 'center', color: '#64748B', padding: 24, fontSize: 14 },
  agencies: { gap: 10, paddingBottom: 6 },
  agency: { width: 200, backgroundColor: '#FFF', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#E2E8F0', ...SHADOWS.sm },
  agencySelected: { backgroundColor: '#0F172A', borderColor: '#0F172A' },
  agencyName: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  agencyCount: { fontSize: 12, color: '#64748B', marginTop: 6 },
  white: { color: '#FFF' },
  quotaWarning: { fontSize: 11, fontWeight: '700', color: '#F59E0B', marginTop: 6 },
  allBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#0284C7', borderRadius: 8, paddingVertical: 12 },
  allBtnText: { color: '#FFF', fontWeight: '700', fontSize: 13 },
  worker: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFF', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#E2E8F0' },
  workerInfo: { flex: 1 },
  workerName: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  workerSub: { fontSize: 11, color: '#64748B', marginTop: 2 },
  punchBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  inBtn: { backgroundColor: '#059669' },
  outBtn: { backgroundColor: '#475569' },
  punchText: { color: '#FFF', fontWeight: '700', fontSize: 12 },
});
