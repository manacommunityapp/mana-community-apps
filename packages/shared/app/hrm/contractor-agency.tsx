import { useEffect, useMemo, useState } from 'react';
import {
  View, Text, FlatList, RefreshControl, TouchableOpacity, ActivityIndicator, Alert, Modal, TextInput,
  ScrollView, Switch, KeyboardAvoidingView, Platform, Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Header } from '@/components/common/Header';
import { useHrmOrg } from '@/hooks/useHrmOrg';
import { hrContractorService, type ContractorWorker } from '@/services/hrContractorService';
import { parseAmount, quotaState, rupees, workerGaps } from '@/utils/contractorRoster';
import { contractorStyles as styles } from '@/components/hrm/contractorStyles';
import { COLORS } from '@/constants/config';

function errorText(err: any, fallback: string): string {
  return err?.response?.data?.message || err?.message || fallback;
}

interface WorkerDraft {
  fullName: string;
  phone: string;
  category: string;
  deployedSite: string;
  shiftName: string;
  kycVerified: boolean;
  safetyTrainingPassed: boolean;
  dpdpConsentSigned: boolean;
}

const NEW_WORKER: WorkerDraft = {
  fullName: '', phone: '', category: '', deployedSite: '', shiftName: '',
  kycVerified: false, safetyTrainingPassed: false, dpdpConsentSigned: false,
};

function WorkerRow({ worker, onPress }: { worker: ContractorWorker; onPress: () => void }) {
  const inactive = worker.status === 'INACTIVE';
  const gaps = workerGaps(worker);
  return (
    <TouchableOpacity style={[styles.card, inactive && { opacity: 0.55 }]} onPress={onPress} accessibilityRole="button"
      accessibilityLabel={`${worker.fullName}${worker.onDuty ? ', on duty' : ''}${inactive ? ', inactive' : ''}`}>
      <View style={styles.rowBetween}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>{worker.fullName}</Text>
          <Text style={styles.cardSub}>
            {[worker.workerCode, worker.category, worker.deployedSite, worker.shiftName].filter(Boolean).join(' · ')}
          </Text>
        </View>
        {inactive ? (
          <View style={[styles.pill, styles.pillDanger]}><Text style={[styles.pillText, styles.pillDangerText]}>Inactive</Text></View>
        ) : worker.onDuty ? (
          <View style={[styles.pill, styles.pillOk]}><Text style={[styles.pillText, styles.pillOkText]}>On duty</Text></View>
        ) : null}
      </View>
      {!inactive && (gaps.length > 0 ? (
        <View style={styles.warnRow}>
          <Ionicons name="alert-circle-outline" size={14} color={COLORS.warningDark} />
          <Text style={styles.warnText}>Missing: {gaps.join(', ')}</Text>
        </View>
      ) : (
        <Text style={styles.meta}>KYC, safety training and consent done{worker.biometricEnrolled ? ' · face enrolled' : ''}</Text>
      ))}
    </TouchableOpacity>
  );
}

export default function ContractorAgencyScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { agencyId: agencyParam } = useLocalSearchParams<{ agencyId: string }>();
  const agencyId = Number(agencyParam);
  const { activeOrgId: orgId, initialize } = useHrmOrg();
  useEffect(() => { initialize(); }, [initialize]);

  const agencies = useQuery({
    queryKey: ['hr-contractor-agencies', orgId],
    queryFn: () => hrContractorService.agencies(orgId!),
    enabled: !!orgId,
  });
  const agency = useMemo(() => agencies.data?.find((a) => a.id === agencyId), [agencies.data, agencyId]);

  const workers = useQuery({
    queryKey: ['hr-contractor-workers', orgId, agencyId],
    queryFn: () => hrContractorService.workers(orgId!, agencyId),
    enabled: !!orgId && Number.isFinite(agencyId),
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['hr-contractor-agencies', orgId] });
    qc.invalidateQueries({ queryKey: ['hr-contractor-workers', orgId, agencyId] });
  };

  // ── Agency terms ────────────────────────────────────────────────────────
  const [editingTerms, setEditingTerms] = useState(false);
  const [rate, setRate] = useState('');
  const [quota, setQuota] = useState('');
  const [compliance, setCompliance] = useState('');
  const openTerms = () => {
    setRate(agency?.billingRatePerHour != null ? String(agency.billingRatePerHour) : '');
    setQuota(agency?.maxHeadcountQuota ? String(agency.maxHeadcountQuota) : '');
    setCompliance(agency?.complianceStatus ?? '');
    setEditingTerms(true);
  };
  const saveTerms = useMutation({
    mutationFn: () => hrContractorService.updateAgency(orgId!, agencyId, {
      billingRatePerHour: parseAmount(rate).value ?? 0,
      maxHeadcountQuota: parseAmount(quota).value ?? 0,
      complianceStatus: compliance.trim() || undefined,
    }),
    onSuccess: () => { refresh(); setEditingTerms(false); },
    onError: (err) => Alert.alert('Could not save', errorText(err, 'Try again.')),
  });
  const submitTerms = () => {
    const r = parseAmount(rate);
    const q = parseAmount(quota);
    if (r.error) return Alert.alert('Check the details', 'Hourly rate: enter a number of 0 or more.');
    if (q.error || (q.value !== undefined && !Number.isInteger(q.value))) {
      return Alert.alert('Check the details', 'Headcount limit: enter a whole number.');
    }
    saveTerms.mutate();
  };

  const endContract = useMutation({
    mutationFn: () => hrContractorService.endAgency(orgId!, agencyId),
    onSuccess: () => {
      refresh();
      router.back();
    },
    onError: (err) => Alert.alert('Could not end the contract', errorText(err, 'Try again.')),
  });
  const confirmEnd = () => Alert.alert(
    'End this agency?',
    `${agency?.agencyName} and all its workers will be taken off the rolls. Their faces will no longer open the gate. Past hours stay on record.`,
    [{ text: 'Cancel', style: 'cancel' }, { text: 'End contract', style: 'destructive', onPress: () => endContract.mutate() }],
  );

  // ── Workers ─────────────────────────────────────────────────────────────
  const [draft, setDraft] = useState<WorkerDraft | null>(null);
  const [editing, setEditing] = useState<ContractorWorker | null>(null);

  const addWorker = useMutation({
    mutationFn: (d: WorkerDraft) => hrContractorService.addWorker(orgId!, {
      agencyId,
      fullName: d.fullName.trim(),
      phone: d.phone.trim() || undefined,
      category: d.category.trim() || undefined,
      deployedSite: d.deployedSite.trim() || undefined,
      shiftName: d.shiftName.trim() || undefined,
      kycVerified: d.kycVerified,
      safetyTrainingPassed: d.safetyTrainingPassed,
      dpdpConsentSigned: d.dpdpConsentSigned,
    }),
    onSuccess: () => { refresh(); setDraft(null); },
    onError: (err) => Alert.alert('Could not add the worker', errorText(err, 'Try again.')),
  });

  const updateWorker = useMutation({
    mutationFn: ({ id, d, status }: { id: number; d?: WorkerDraft; status?: 'ACTIVE' | 'INACTIVE' }) =>
      hrContractorService.updateWorker(orgId!, id, d ? {
        phone: d.phone.trim(),
        category: d.category.trim(),
        deployedSite: d.deployedSite.trim(),
        shiftName: d.shiftName.trim(),
        kycVerified: d.kycVerified,
        safetyTrainingPassed: d.safetyTrainingPassed,
        status,
      } : { status }),
    onSuccess: () => { refresh(); setDraft(null); setEditing(null); },
    onError: (err) => Alert.alert('Could not update the worker', errorText(err, 'Try again.')),
  });

  const openWorker = (w: ContractorWorker) => {
    setEditing(w);
    setDraft({
      fullName: w.fullName, phone: w.phone ?? '', category: w.category ?? '', deployedSite: w.deployedSite ?? '',
      shiftName: w.shiftName ?? '', kycVerified: w.kycVerified, safetyTrainingPassed: w.safetyTrainingPassed,
      dpdpConsentSigned: w.dpdpConsentSigned,
    });
  };
  const closeWorker = () => { setDraft(null); setEditing(null); };
  const saveWorker = () => {
    if (!draft) return;
    if (editing) {
      updateWorker.mutate({ id: editing.id, d: draft });
    } else {
      if (!draft.fullName.trim()) return Alert.alert('Check the details', "Enter the worker's name.");
      addWorker.mutate(draft);
    }
  };
  const toggleActive = () => {
    if (!editing) return;
    const next = editing.status === 'INACTIVE' ? 'ACTIVE' : 'INACTIVE';
    if (next === 'ACTIVE') return updateWorker.mutate({ id: editing.id, status: next });
    Alert.alert(
      `Take ${editing.fullName} off the rolls?`,
      'They will not be let in at the gate, and their face will no longer open it. You can restore them later.',
      [{ text: 'Cancel', style: 'cancel' },
        { text: 'Take off rolls', style: 'destructive', onPress: () => updateWorker.mutate({ id: editing.id, status: next }) }],
    );
  };

  const list = workers.data ?? [];
  const activeCount = list.filter((w) => w.status !== 'INACTIVE').length;
  const q = agency ? quotaState(agency.activeHeadcount, agency.maxHeadcountQuota) : 'NO_LIMIT';
  const saving = addWorker.isPending || updateWorker.isPending;

  if (!orgId || agencies.isLoading) {
    return (
      <SafeAreaView style={styles.safe}>
        <Header title="Agency" showBack />
        <View style={styles.center}><ActivityIndicator color={COLORS.primary} size="large" /></View>
      </SafeAreaView>
    );
  }
  if (!agency) {
    return (
      <SafeAreaView style={styles.safe}>
        <Header title="Agency" showBack />
        <View style={styles.center}>
          <Text style={styles.emptyTitle}>Agency not found</Text>
          <Text style={styles.emptyDesc}>It may have been ended, or belong to another organisation.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const header = (
    <View style={{ gap: 12 }}>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{agency.agencyName}</Text>
        <Text style={styles.cardSub}>{agency.agencyCode}{agency.gstNumber ? ` · GST ${agency.gstNumber}` : ''}</Text>
        {agency.contactPerson ? (
          <TouchableOpacity onPress={() => agency.phone && Linking.openURL(`tel:${agency.phone}`)}
            accessibilityRole="button" accessibilityLabel={`Call ${agency.contactPerson}`}>
            <Text style={styles.meta}>
              <Ionicons name="call-outline" size={12} /> {agency.contactPerson}{agency.phone ? ` · ${agency.phone}` : ''}
            </Text>
          </TouchableOpacity>
        ) : null}
        <View style={styles.statsRow}>
          <View style={[styles.pill, q === 'OVER' ? styles.pillDanger : q === 'AT' ? styles.pillWarn : styles.pillOk]}>
            <Text style={[styles.pillText, q === 'OVER' ? styles.pillDangerText : q === 'AT' ? styles.pillWarnText : styles.pillOkText]}>
              {agency.activeHeadcount}{q === 'NO_LIMIT' ? '' : ` / ${agency.maxHeadcountQuota}`} on duty
            </Text>
          </View>
          <Text style={styles.meta}>{rupees(agency.billingRatePerHour)}/hr</Text>
          <Text style={styles.meta}>{activeCount} on the rolls</Text>
          {agency.complianceStatus ? <Text style={styles.meta}>{agency.complianceStatus}</Text> : null}
        </View>
        {q === 'OVER' && (
          <View style={styles.warnRow}>
            <Ionicons name="alert-circle-outline" size={14} color={COLORS.errorDark} />
            <Text style={[styles.warnText, { color: COLORS.errorDark }]}>
              More workers are inside than the agency's limit. TimeGuard has flagged it.
            </Text>
          </View>
        )}
        <View style={[styles.statsRow, { marginTop: 4 }]}>
          <TouchableOpacity style={styles.secondaryBtn} onPress={openTerms}>
            <Text style={styles.secondaryBtnText}>Edit rate & limit</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondaryBtn} onPress={confirmEnd} disabled={endContract.isPending}>
            <Text style={[styles.secondaryBtnText, { color: COLORS.errorDark }]}>End contract</Text>
          </TouchableOpacity>
        </View>
      </View>
      <View style={styles.rowBetween}>
        <Text style={styles.count}>Workers</Text>
        <TouchableOpacity style={styles.primaryBtn} onPress={() => { setEditing(null); setDraft(NEW_WORKER); }}>
          <Text style={styles.primaryBtnText}>+ Worker</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <Header title="Agency" showBack />
      <FlatList
        data={[...list].sort((a, b) => Number(a.status === 'INACTIVE') - Number(b.status === 'INACTIVE'))}
        keyExtractor={(w) => String(w.id)}
        contentContainerStyle={styles.list}
        ListHeaderComponent={header}
        ListEmptyComponent={workers.isLoading
          ? <ActivityIndicator color={COLORS.primary} />
          : <Text style={styles.emptyDesc}>No workers yet. Add the people this agency deploys here.</Text>}
        refreshControl={<RefreshControl refreshing={workers.isRefetching} onRefresh={refresh} tintColor={COLORS.primary} />}
        renderItem={({ item }) => <WorkerRow worker={item} onPress={() => openWorker(item)} />}
      />

      <Modal visible={editingTerms} animationType="slide" transparent onRequestClose={() => setEditingTerms(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalWrap}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Rate and limit</Text>
            <View style={styles.field}>
              <Text style={styles.label}>Billing rate per hour (₹)</Text>
              <TextInput style={styles.input} value={rate} onChangeText={setRate} keyboardType="decimal-pad" accessibilityLabel="Billing rate per hour" />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Most workers on duty at once (blank = no limit)</Text>
              <TextInput style={styles.input} value={quota} onChangeText={setQuota} keyboardType="number-pad" accessibilityLabel="Headcount limit" />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Compliance status (e.g. Licence valid to Mar 2027)</Text>
              <TextInput style={styles.input} value={compliance} onChangeText={setCompliance} accessibilityLabel="Compliance status" />
            </View>
            <View style={styles.sheetActions}>
              <TouchableOpacity style={styles.secondaryBtn} onPress={() => setEditingTerms(false)}>
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.primaryBtn, saveTerms.isPending && styles.disabled]} onPress={submitTerms} disabled={saveTerms.isPending}>
                <Text style={styles.primaryBtnText}>{saveTerms.isPending ? 'Saving…' : 'Save'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={!!draft} animationType="slide" transparent onRequestClose={closeWorker}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalWrap}>
          {draft && (
            <View style={styles.sheet}>
              <Text style={styles.sheetTitle}>{editing ? editing.fullName : 'Add a worker'}</Text>
              <ScrollView keyboardShouldPersistTaps="handled">
                {!editing && (
                  <View style={styles.field}>
                    <Text style={styles.label}>Full name</Text>
                    <TextInput style={styles.input} value={draft.fullName} accessibilityLabel="Full name"
                      onChangeText={(v) => setDraft({ ...draft, fullName: v })} />
                  </View>
                )}
                {([
                  ['phone', 'Phone', 'phone-pad'],
                  ['category', 'Work (e.g. Housekeeping)', 'default'],
                  ['deployedSite', 'Deployed at (e.g. Tower B)', 'default'],
                  ['shiftName', 'Shift', 'default'],
                ] as const).map(([key, label, keyboard]) => (
                  <View key={key} style={styles.field}>
                    <Text style={styles.label}>{label}</Text>
                    <TextInput style={styles.input} value={draft[key]} keyboardType={keyboard} accessibilityLabel={label}
                      onChangeText={(v) => setDraft({ ...draft, [key]: v })} />
                  </View>
                ))}
                {([
                  ['kycVerified', 'ID (KYC) checked'],
                  ['safetyTrainingPassed', 'Safety training done'],
                ] as const).map(([key, label]) => (
                  <View key={key} style={[styles.rowBetween, styles.field]}>
                    <Text style={styles.label}>{label}</Text>
                    <Switch value={draft[key]} onValueChange={(v) => setDraft({ ...draft, [key]: v })} accessibilityLabel={label} />
                  </View>
                ))}
                {!editing && (
                  <View style={[styles.rowBetween, styles.field]}>
                    <Text style={[styles.label, { flex: 1 }]}>Worker has signed consent for their data (DPDP Act)</Text>
                    <Switch value={draft.dpdpConsentSigned} accessibilityLabel="Consent signed"
                      onValueChange={(v) => setDraft({ ...draft, dpdpConsentSigned: v })} />
                  </View>
                )}
                {editing && (
                  <TouchableOpacity style={[styles.secondaryBtn, { alignSelf: 'flex-start' }]} onPress={toggleActive} disabled={saving}>
                    <Text style={[styles.secondaryBtnText, editing.status !== 'INACTIVE' && { color: COLORS.errorDark }]}>
                      {editing.status === 'INACTIVE' ? 'Put back on the rolls' : 'Take off the rolls'}
                    </Text>
                  </TouchableOpacity>
                )}
              </ScrollView>
              <View style={styles.sheetActions}>
                <TouchableOpacity style={styles.secondaryBtn} onPress={closeWorker}>
                  <Text style={styles.secondaryBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.primaryBtn, saving && styles.disabled]} onPress={saveWorker} disabled={saving}>
                  <Text style={styles.primaryBtnText}>{saving ? 'Saving…' : editing ? 'Save' : 'Add worker'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}
