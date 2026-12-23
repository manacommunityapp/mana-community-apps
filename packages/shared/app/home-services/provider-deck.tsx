import { useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, Image, KeyboardAvoidingView, Modal, Platform,
  ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LoadFailed } from '@/components/common/LoadFailed';
import { COLORS, RADIUS } from '@/constants/config';
import { BOOKING_STATUS_LABEL, homeServicesService, type HomeServiceBookingDto, type JobAction } from '@/services/homeServicesService';
import { captureVisitorPhoto as takePhoto } from '@/utils/captureVisitorPhoto';

const JOBS_KEY = ['assigned-home-service-jobs'];
const PIN_LENGTH = 6;

type Tab = 'new' | 'active' | 'done';
const TABS: { key: Tab; label: string; statuses: HomeServiceBookingDto['status'][] }[] = [
  { key: 'new', label: 'New', statuses: ['REQUESTED'] },
  { key: 'active', label: 'Accepted', statuses: ['CONFIRMED', 'IN_PROGRESS'] },
  { key: 'done', label: 'Closed', statuses: ['COMPLETED', 'CANCELLED', 'REJECTED'] },
];

function PhotoSlot({ label, photo, onTake }: { label: string; photo?: string; onTake: () => void }) {
  return (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} style={s.photoSlot} onPress={onTake}>
      {photo
        ? <Image source={{ uri: photo }} style={s.photo} />
        : <Ionicons name="camera-outline" size={28} color={COLORS.primary} />}
      <Text style={s.photoLabel}>{photo ? 'Retake' : label}</Text>
    </TouchableOpacity>
  );
}

/** Asks for the resident's PIN and photos of the work, which the server needs to close a job. */
function CompleteJobSheet({ job, onClose }: { job: HomeServiceBookingDto; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [pin, setPin] = useState('');
  const [beforePhoto, setBeforePhoto] = useState<string>();
  const [afterPhoto, setAfterPhoto] = useState<string>();

  const complete = useMutation({
    mutationFn: (proof: { otp: string; afterPhoto: string }) => homeServicesService.completeJob(job.id, { ...proof, beforePhoto }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: JOBS_KEY });
      onClose();
    },
  });

  const take = async (keep: (photo: string) => void) => {
    const photo = await takePhoto().catch(() => undefined);
    if (photo) keep(photo);
    else Alert.alert('No photo taken', 'Allow the camera and try again.');
  };

  const ready = pin.length === PIN_LENGTH && !!afterPhoto && !complete.isPending;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={s.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={s.sheet}>
          <View style={s.row}>
            <Text style={[s.sheetTitle, s.grow]}>Complete job</Text>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close" style={s.close} onPress={onClose}>
              <Ionicons name="close" size={22} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={s.label}>Photos of the work</Text>
            <View style={s.photoRow}>
              <PhotoSlot label="Before (optional)" photo={beforePhoto} onTake={() => void take(setBeforePhoto)} />
              <PhotoSlot label="After" photo={afterPhoto} onTake={() => void take(setAfterPhoto)} />
            </View>
            <Text style={s.label}>Resident&apos;s PIN</Text>
            <Text style={s.hint}>Ask the resident for the {PIN_LENGTH}-digit PIN shown on this booking in their app.</Text>
            <TextInput
              accessibilityLabel="Resident's PIN"
              style={s.pin}
              value={pin}
              onChangeText={(text) => setPin(text.replace(/\D/g, ''))}
              keyboardType="number-pad"
              maxLength={PIN_LENGTH}
            />
            {complete.isError && <Text style={s.error}>{complete.error.message}</Text>}
            <TouchableOpacity
              accessibilityRole="button"
              style={[s.primary, !ready && s.disabled]}
              disabled={!ready}
              onPress={() => afterPhoto && complete.mutate({ otp: pin, afterPhoto })}
            >
              {complete.isPending ? <ActivityIndicator color="#fff" /> : <Text style={s.primaryText}>Complete job</Text>}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function ProviderDeckScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>('active');
  const [completing, setCompleting] = useState<HomeServiceBookingDto | null>(null);

  const { data: jobs = [], isLoading, isError, isRefetching, refetch } = useQuery({
    queryKey: JOBS_KEY,
    queryFn: homeServicesService.getAssignedJobs,
  });

  const change = useMutation({
    mutationFn: ({ id, action }: { id: string; action: JobAction }) => homeServicesService.updateJob(id, action),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: JOBS_KEY }),
    onError: (err: Error) => Alert.alert('Not changed', err.message),
  });

  const confirm = (job: HomeServiceBookingDto, action: JobAction, question: string) =>
    Alert.alert(question, undefined, [
      { text: 'Back', style: 'cancel' },
      { text: 'Yes', style: 'destructive', onPress: () => change.mutate({ id: job.id, action }) },
    ]);

  const inTab = (key: Tab) => jobs.filter((job) => TABS.find((t) => t.key === key)!.statuses.includes(job.status));

  const button = (label: string, onPress: () => void, main = false) => (
    <TouchableOpacity
      key={label}
      accessibilityRole="button"
      style={[main ? s.primary : s.secondary, s.grow, change.isPending && s.disabled]}
      disabled={change.isPending}
      onPress={onPress}
    >
      <Text style={main ? s.primaryText : s.secondaryText}>{label}</Text>
    </TouchableOpacity>
  );

  const renderJob = ({ item: job }: { item: HomeServiceBookingDto }) => (
    <View style={s.card}>
      <View style={s.row}>
        <Text style={[s.title, s.grow]}>{job.category.replace(/_/g, ' ')}</Text>
        <Text style={s.status}>{BOOKING_STATUS_LABEL[job.status]}</Text>
      </View>
      {!!job.flat && <Text style={s.flat}>{job.flat}</Text>}
      <Text style={s.meta}>{job.date} · {job.timeSlot}</Text>
      <Text style={s.notes}>{job.issue}</Text>
      {job.status === 'REQUESTED' && (
        <View style={s.actions}>
          {button('Decline', () => confirm(job, 'REJECTED', 'Decline this job?'))}
          {button('Accept', () => change.mutate({ id: job.id, action: 'CONFIRMED' }), true)}
        </View>
      )}
      {job.status === 'CONFIRMED' && (
        <View style={s.actions}>
          {button('Cancel', () => confirm(job, 'CANCELLED_BY_WORKER', 'Cancel this job?'))}
          {button('Start work', () => change.mutate({ id: job.id, action: 'IN_PROGRESS' }), true)}
        </View>
      )}
      {job.status === 'IN_PROGRESS' && <View style={s.actions}>{button('Complete job', () => setCompleting(job), true)}</View>}
    </View>
  );

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" style={s.back} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={s.heading}>My jobs</Text>
      </View>
      <View style={s.tabs}>
        {TABS.map(({ key, label }) => (
          <TouchableOpacity key={key} accessibilityRole="tab" accessibilityState={{ selected: tab === key }} style={[s.tab, tab === key && s.tabOn]} onPress={() => setTab(key)}>
            <Text style={[s.tabText, tab === key && s.tabTextOn]}>{label} ({inTab(key).length})</Text>
          </TouchableOpacity>
        ))}
      </View>
      {isLoading ? (
        <ActivityIndicator style={s.loading} size="large" color={COLORS.primary} />
      ) : isError ? (
        <LoadFailed onRetry={() => void refetch()} message="Could not load your jobs." />
      ) : (
        <FlatList
          data={inTab(tab)}
          keyExtractor={(job) => job.id}
          renderItem={renderJob}
          contentContainerStyle={s.list}
          refreshing={isRefetching}
          onRefresh={() => void refetch()}
          ListEmptyComponent={
            <Text style={s.empty}>
              {jobs.length === 0
                ? 'No jobs yet. If you expect some, ask the society office to link your account to your technician record.'
                : 'Nothing here.'}
            </Text>
          }
        />
      )}
      {completing && <CompleteJobSheet job={completing} onClose={() => setCompleting(null)} />}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 8 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  heading: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 16 },
  tab: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface },
  tabOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  tabText: { fontSize: 13, fontWeight: '700', color: COLORS.textMuted },
  tabTextOn: { color: '#fff' },
  loading: { marginTop: 48 },
  list: { padding: 16, gap: 12 },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border, padding: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1 },
  title: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  status: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  flat: { fontSize: 15, fontWeight: '600', color: COLORS.text, marginTop: 4 },
  meta: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
  notes: { fontSize: 14, lineHeight: 20, color: COLORS.text, marginTop: 8 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  primary: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.md, backgroundColor: COLORS.primary },
  primaryText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  secondary: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border },
  secondaryText: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  disabled: { opacity: 0.5 },
  empty: { textAlign: 'center', color: COLORS.textMuted, fontSize: 14, lineHeight: 20, marginTop: 48, paddingHorizontal: 24 },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(15, 23, 42, 0.6)' },
  sheet: { maxHeight: '90%', padding: 20, backgroundColor: COLORS.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 14, fontWeight: '700', color: COLORS.text, marginTop: 12 },
  hint: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
  photoRow: { flexDirection: 'row', gap: 12, marginTop: 8 },
  photoSlot: { flex: 1, minHeight: 120, gap: 6, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, overflow: 'hidden', paddingBottom: 8 },
  photo: { width: '100%', height: 96 },
  photoLabel: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  pin: { minHeight: 56, marginVertical: 10, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, fontSize: 24, fontWeight: '700', letterSpacing: 8, textAlign: 'center', color: COLORS.text },
  error: { fontSize: 14, color: COLORS.error, marginBottom: 10 },
});
