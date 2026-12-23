import { useEffect, useState } from 'react';
import {
  View, Text, FlatList, RefreshControl, TouchableOpacity, ActivityIndicator, Alert,
  Modal, TextInput, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Header } from '@/components/common/Header';
import { useHrmOrg } from '@/hooks/useHrmOrg';
import { hrContractorService, type ContractorAgency, type AgencyHours } from '@/services/hrContractorService';
import {
  agencyFormError, currentMonth, monthLabel, parseAmount, quotaState, rupees, shiftMonth, type AgencyForm,
} from '@/utils/contractorRoster';
import { COLORS } from '@/constants/config';
import { contractorStyles as styles } from '@/components/hrm/contractorStyles';

const EMPTY_FORM: AgencyForm = { agencyName: '', contactPerson: '', phone: '', rate: '', quota: '' };

function errorText(err: any, fallback: string): string {
  return err?.response?.data?.message || err?.message || fallback;
}

function AgencyCard({ agency, onPress }: { agency: ContractorAgency; onPress: () => void }) {
  const q = quotaState(agency.activeHeadcount, agency.maxHeadcountQuota);
  return (
    <TouchableOpacity style={styles.card} onPress={onPress} accessibilityRole="button"
      accessibilityLabel={`${agency.agencyName}, ${agency.activeHeadcount} on duty`}>
      <View style={styles.rowBetween}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>{agency.agencyName}</Text>
          <Text style={styles.cardSub}>
            {agency.agencyCode}{agency.contactPerson ? ` · ${agency.contactPerson}` : ''}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
      </View>
      <View style={styles.statsRow}>
        <View style={[styles.pill, q === 'OVER' ? styles.pillDanger : q === 'AT' ? styles.pillWarn : styles.pillOk]}>
          <Text style={[styles.pillText, q === 'OVER' ? styles.pillDangerText : q === 'AT' ? styles.pillWarnText : styles.pillOkText]}>
            {agency.activeHeadcount}
            {q === 'NO_LIMIT' ? ' on duty' : ` / ${agency.maxHeadcountQuota} on duty`}
            {q === 'OVER' ? ' · over limit' : ''}
          </Text>
        </View>
        <Text style={styles.meta}>{rupees(agency.billingRatePerHour)}/hr</Text>
        {agency.complianceStatus ? <Text style={styles.meta}>{agency.complianceStatus}</Text> : null}
      </View>
    </TouchableOpacity>
  );
}

function HoursRow({ row }: { row: AgencyHours }) {
  return (
    <View style={styles.card}>
      <View style={styles.rowBetween}>
        <Text style={styles.cardTitle}>{row.agencyName}</Text>
        <Text style={styles.amount}>{rupees(row.amount)}</Text>
      </View>
      <Text style={styles.cardSub}>
        {Number(row.hours).toLocaleString('en-IN')} hours × {rupees(row.hourlyRate)}/hr
      </Text>
      {row.unclosedShifts > 0 && (
        <View style={styles.warnRow}>
          <Ionicons name="alert-circle-outline" size={14} color={COLORS.warningDark} />
          <Text style={styles.warnText}>
            {row.unclosedShifts} entr{row.unclosedShifts === 1 ? 'y' : 'ies'} with no exit, not billed. Check them
            against the agency's invoice.
          </Text>
        </View>
      )}
    </View>
  );
}

export default function ContractorsScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { activeOrgId: orgId, initialize } = useHrmOrg();
  useEffect(() => { initialize(); }, [initialize]);

  const [tab, setTab] = useState<'agencies' | 'hours'>('agencies');
  const [month, setMonth] = useState(currentMonth());
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<AgencyForm>(EMPTY_FORM);

  const agencies = useQuery({
    queryKey: ['hr-contractor-agencies', orgId],
    queryFn: () => hrContractorService.agencies(orgId!),
    enabled: !!orgId,
  });
  const hours = useQuery({
    queryKey: ['hr-contractor-hours', orgId, month],
    queryFn: () => hrContractorService.hours(orgId!, month),
    enabled: !!orgId && tab === 'hours',
  });

  const create = useMutation({
    mutationFn: () => {
      const rate = parseAmount(form.rate).value;
      const quota = parseAmount(form.quota).value;
      return hrContractorService.createAgency(orgId!, {
        agencyName: form.agencyName.trim(),
        contactPerson: form.contactPerson.trim(),
        phone: form.phone.trim(),
        billingRatePerHour: rate,
        maxHeadcountQuota: quota,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hr-contractor-agencies', orgId] });
      setAdding(false);
      setForm(EMPTY_FORM);
    },
    onError: (err) => Alert.alert('Could not add the agency', errorText(err, 'Try again.')),
  });

  const submit = () => {
    const problem = agencyFormError(form);
    if (problem) {
      Alert.alert('Check the details', problem);
      return;
    }
    create.mutate();
  };

  const list = agencies.data ?? [];
  const onDuty = list.reduce((n, a) => n + (a.activeHeadcount || 0), 0);
  const total = (hours.data ?? []).reduce((n, h) => n + Number(h.amount || 0), 0);

  return (
    <SafeAreaView style={styles.safe}>
      <Header title="Contractors" showBack />

      <View style={styles.tabs}>
        {(['agencies', 'hours'] as const).map((t) => (
          <TouchableOpacity key={t} style={[styles.tab, tab === t && styles.tabActive]} onPress={() => setTab(t)}
            accessibilityRole="tab" accessibilityState={{ selected: tab === t }}>
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t === 'agencies' ? 'Agencies' : 'Hours & billing'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {!orgId ? (
        <View style={styles.center}><Text style={styles.emptyDesc}>No HR organisation is linked to your account.</Text></View>
      ) : tab === 'agencies' ? (
        <>
          <View style={styles.headerRow}>
            <Text style={styles.count}>{list.length} agenc{list.length === 1 ? 'y' : 'ies'} · {onDuty} on duty now</Text>
            <TouchableOpacity style={styles.primaryBtn} onPress={() => setAdding(true)}>
              <Text style={styles.primaryBtnText}>+ Agency</Text>
            </TouchableOpacity>
          </View>
          {agencies.isLoading ? (
            <View style={styles.center}><ActivityIndicator color={COLORS.primary} size="large" /></View>
          ) : agencies.isError ? (
            <View style={styles.center}>
              <Text style={styles.emptyTitle}>Could not load agencies</Text>
              <Text style={styles.emptyDesc}>{errorText(agencies.error, 'Try again.')}</Text>
            </View>
          ) : list.length === 0 ? (
            <View style={styles.center}>
              <Ionicons name="people-outline" size={44} color={COLORS.textMuted} />
              <Text style={styles.emptyTitle}>No contractor agencies yet</Text>
              <Text style={styles.emptyDesc}>Add the housekeeping, security or maintenance agencies that supply workers.</Text>
            </View>
          ) : (
            <FlatList
              data={list}
              keyExtractor={(a) => String(a.id)}
              contentContainerStyle={styles.list}
              refreshControl={<RefreshControl refreshing={agencies.isRefetching} onRefresh={() => { void agencies.refetch(); }} tintColor={COLORS.primary} />}
              renderItem={({ item }) => (
                <AgencyCard agency={item}
                  onPress={() => router.push({ pathname: '/hrm/contractor-agency', params: { agencyId: String(item.id) } } as any)} />
              )}
            />
          )}
        </>
      ) : (
        <>
          <View style={styles.monthRow}>
            <TouchableOpacity onPress={() => setMonth(shiftMonth(month, -1))} accessibilityLabel="Previous month" style={styles.monthBtn}>
              <Ionicons name="chevron-back" size={20} color={COLORS.text} />
            </TouchableOpacity>
            <Text style={styles.monthText}>{monthLabel(month)}</Text>
            <TouchableOpacity onPress={() => setMonth(shiftMonth(month, 1))} accessibilityLabel="Next month" style={styles.monthBtn}
              disabled={month >= currentMonth()}>
              <Ionicons name="chevron-forward" size={20} color={month >= currentMonth() ? COLORS.borderLight : COLORS.text} />
            </TouchableOpacity>
          </View>
          <Text style={styles.hint}>Hours between each recorded gate entry and exit, at the agency's hourly rate.</Text>
          {hours.isLoading ? (
            <View style={styles.center}><ActivityIndicator color={COLORS.primary} size="large" /></View>
          ) : hours.isError ? (
            <View style={styles.center}><Text style={styles.emptyDesc}>{errorText(hours.error, 'Could not load hours.')}</Text></View>
          ) : (
            <FlatList
              data={hours.data ?? []}
              keyExtractor={(h) => String(h.agencyId)}
              contentContainerStyle={styles.list}
              ListHeaderComponent={(hours.data ?? []).length > 0 ? (
                <Text style={styles.count}>Total for the month: {rupees(total)}</Text>
              ) : undefined}
              ListEmptyComponent={<Text style={styles.emptyDesc}>No agencies to bill.</Text>}
              renderItem={({ item }) => <HoursRow row={item} />}
            />
          )}
        </>
      )}

      <Modal visible={adding} animationType="slide" transparent onRequestClose={() => setAdding(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalWrap}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Add an agency</Text>
            <ScrollView keyboardShouldPersistTaps="handled">
              {([
                ['agencyName', 'Agency name', 'default'],
                ['contactPerson', 'Contact person', 'default'],
                ['phone', 'Contact phone', 'phone-pad'],
                ['rate', 'Billing rate per hour (₹)', 'decimal-pad'],
                ['quota', 'Most workers on duty at once (blank = no limit)', 'number-pad'],
              ] as const).map(([key, label, keyboard]) => (
                <View key={key} style={styles.field}>
                  <Text style={styles.label}>{label}</Text>
                  <TextInput style={styles.input} value={form[key]} keyboardType={keyboard}
                    onChangeText={(v) => setForm((f) => ({ ...f, [key]: v }))} accessibilityLabel={label} />
                </View>
              ))}
            </ScrollView>
            <View style={styles.sheetActions}>
              <TouchableOpacity style={styles.secondaryBtn} onPress={() => setAdding(false)}>
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.primaryBtn, create.isPending && styles.disabled]} onPress={submit} disabled={create.isPending}>
                <Text style={styles.primaryBtnText}>{create.isPending ? 'Adding…' : 'Add agency'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}
