import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View, type KeyboardTypeOptions } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LoadFailed } from '@/components/common/LoadFailed';
import { COLORS, RADIUS } from '@/constants/config';
import { ADMIN_COLORS } from '@/constants/adminTheme';
import { describeHours, doctorAdminService, EMPTY_DOCTOR, EMPTY_HOURS, hoursForm, WEEK, type AdminDoctor } from '@/services/doctorAdminService';

const QUERY_KEY = ['admin-doctors'];

const DOCTOR_FIELDS: { key: keyof typeof EMPTY_DOCTOR; label: string; keyboard?: KeyboardTypeOptions; optional?: boolean }[] = [
  { key: 'name', label: 'Name' },
  { key: 'phone', label: 'Phone number', keyboard: 'phone-pad' },
  { key: 'specialty', label: 'Specialty' },
  { key: 'qualifications', label: 'Qualifications, separated by commas (optional)', optional: true },
  { key: 'experienceYears', label: 'Years of experience (optional)', keyboard: 'number-pad', optional: true },
  { key: 'registrationNumber', label: 'Medical registration number' },
  { key: 'medicalCouncil', label: 'Medical council' },
  { key: 'clinicName', label: 'Clinic name' },
  { key: 'clinicAddress', label: 'Clinic address' },
  { key: 'consultationFee', label: 'Consultation fee in rupees', keyboard: 'number-pad' },
];

export default function DoctorsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState(EMPTY_DOCTOR);
  const [open, setOpen] = useState<{ id: number; form: 'login' | 'hours' } | null>(null);
  const [accountPhone, setAccountPhone] = useState('');
  const [hours, setHours] = useState(EMPTY_HOURS);

  const { data: doctors = [], isLoading, isError, isRefetching, refetch } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: doctorAdminService.list,
  });

  const options = {
    onSuccess: () => {
      setAdding(false);
      setOpen(null);
      setDraft(EMPTY_DOCTOR);
      void queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    },
    onError: (err: Error) => Alert.alert('Not saved', err.message),
  };
  const save = useMutation({ mutationFn: (change: () => Promise<void>) => change(), ...options });

  const button = (label: string, onPress: () => void, { main = false, disabled = false } = {}) => (
    <TouchableOpacity
      accessibilityRole="button"
      style={[main ? s.primary : s.secondary, s.grow, (save.isPending || disabled) && s.disabled]}
      disabled={save.isPending || disabled}
      onPress={onPress}
    >
      <Text style={main ? s.primaryText : s.secondaryText}>{label}</Text>
    </TouchableOpacity>
  );

  const input = (label: string, value: string, onChangeText: (text: string) => void, keyboardType?: KeyboardTypeOptions) => (
    <View key={label} style={s.grow}>
      <Text style={s.label}>{label}</Text>
      <TextInput accessibilityLabel={label} style={s.input} value={value} onChangeText={onChangeText} keyboardType={keyboardType} />
    </View>
  );

  const verify = (doctor: AdminDoctor) => Alert.alert(
    'Have you checked the registration?',
    `${doctor.registrationNumber}, ${doctor.medicalCouncil}. Residents will see ${doctor.name} as verified.`,
    [
      { text: 'Not yet', style: 'cancel' },
      { text: 'Yes, verify', onPress: () => save.mutate(() => doctorAdminService.setVerified(doctor.id, true)) },
    ],
  );

  const renderDoctor = ({ item }: { item: AdminDoctor }) => (
    <View style={s.card}>
      <Text style={s.name}>{item.name}</Text>
      <Text style={s.meta}>{item.specialty} · {item.phone} · ₹{item.consultationFee}</Text>
      <Text style={s.meta}>Reg {item.registrationNumber}, {item.medicalCouncil}</Text>
      <Text style={[s.meta, !item.verified && s.warning]}>{item.verified ? 'Verified: residents can book' : 'Not verified: residents cannot see them yet'}</Text>
      <Text style={[s.meta, !item.hours.length && s.warning]}>{describeHours(item.hours)}</Text>
      <Text style={[s.meta, !item.accountName && s.warning]}>
        {item.accountName ? `Appointments go to ${item.accountName}'s login` : 'No login linked: nobody can confirm appointments'}
      </Text>

      {open?.id === item.id && open.form === 'login' && (
        <View style={s.form}>
          {input('Phone number they sign in with', accountPhone, setAccountPhone, 'phone-pad')}
          <View style={s.row}>
            {button('Cancel', () => setOpen(null))}
            {button('Link login', () => save.mutate(() => doctorAdminService.linkAccount(item.id, accountPhone)), { main: true, disabled: !accountPhone.trim() })}
          </View>
        </View>
      )}
      {open?.id === item.id && open.form === 'hours' && (
        <View style={s.form}>
          <View style={s.chips}>
            {WEEK.map((name, i) => {
              const on = hours.days.includes(i + 1);
              return (
                <TouchableOpacity
                  key={name}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  style={[s.chip, on && s.chipOn]}
                  onPress={() => setHours({ ...hours, days: on ? hours.days.filter((d) => d !== i + 1) : [...hours.days, i + 1] })}
                >
                  <Text style={[s.chipText, on && s.chipTextOn]}>{name}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={s.meta}>Use 24-hour times, such as 09:30. Leave morning or evening empty if closed.</Text>
          <View style={s.row}>
            {input('Morning from', hours.morningStart, (morningStart) => setHours({ ...hours, morningStart }))}
            {input('Morning to', hours.morningEnd, (morningEnd) => setHours({ ...hours, morningEnd }))}
          </View>
          <View style={s.row}>
            {input('Evening from', hours.eveningStart, (eveningStart) => setHours({ ...hours, eveningStart }))}
            {input('Evening to', hours.eveningEnd, (eveningEnd) => setHours({ ...hours, eveningEnd }))}
          </View>
          {input('Minutes for each patient', hours.slotMinutes, (slotMinutes) => setHours({ ...hours, slotMinutes }), 'number-pad')}
          <View style={s.row}>
            {button('Cancel', () => setOpen(null))}
            {button('Save hours', () => save.mutate(() => doctorAdminService.setHours(item.id, hours)), { main: true, disabled: !hours.days.length })}
          </View>
        </View>
      )}
      {open?.id !== item.id && (
        <>
          <View style={s.row}>
            {button(item.hours.length ? 'Change hours' : 'Set hours', () => { setHours(hoursForm(item.hours)); setOpen({ id: item.id, form: 'hours' }); })}
            {button(item.accountName ? 'Change login' : 'Link login', () => { setAccountPhone(item.phone); setOpen({ id: item.id, form: 'login' }); })}
          </View>
          <View style={s.row}>
            {item.verified
              ? button('Remove verification', () => save.mutate(() => doctorAdminService.setVerified(item.id, false)))
              : button('Verify', () => verify(item), { main: true })}
          </View>
        </>
      )}
    </View>
  );

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" style={s.back} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={[s.title, s.grow]}>Doctors</Text>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={adding ? 'Close form' : 'Add doctor'} style={s.back} onPress={() => setAdding((was) => !was)}>
          <Ionicons name={adding ? 'close' : 'add'} size={26} color={ADMIN_COLORS.accent} />
        </TouchableOpacity>
      </View>
      {isLoading ? (
        <ActivityIndicator style={s.loading} color={ADMIN_COLORS.accent} size="large" />
      ) : isError ? (
        <LoadFailed onRetry={() => void refetch()} message="Could not load doctors." />
      ) : (
        <FlatList
          data={doctors}
          keyExtractor={(d) => String(d.id)}
          renderItem={renderDoctor}
          contentContainerStyle={s.list}
          keyboardShouldPersistTaps="handled"
          refreshing={isRefetching}
          onRefresh={() => void refetch()}
          ListHeaderComponent={adding ? (
            <View style={[s.card, s.form]}>
              {DOCTOR_FIELDS.map((f) => input(f.label, draft[f.key], (text) => setDraft({ ...draft, [f.key]: text }), f.keyboard))}
              <View style={s.row}>
                {button('Add doctor', () => save.mutate(() => doctorAdminService.add(draft)), {
                  main: true, disabled: DOCTOR_FIELDS.some((f) => !f.optional && !draft[f.key].trim()),
                })}
              </View>
            </View>
          ) : undefined}
          ListEmptyComponent={adding ? undefined : <Text style={s.empty}>No doctors yet. Add one so residents can book appointments.</Text>}
        />
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, padding: 8 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.text },
  loading: { marginTop: 48 },
  list: { padding: 16, gap: 12 },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border, padding: 16 },
  row: { flexDirection: 'row', gap: 10, marginTop: 12 },
  grow: { flex: 1 },
  name: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  meta: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.text, marginBottom: 4 },
  warning: { color: COLORS.warning },
  form: { gap: 12, marginTop: 8 },
  input: { minHeight: 48, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, paddingHorizontal: 12, fontSize: 15, color: COLORS.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 20, backgroundColor: ADMIN_COLORS.accentLight },
  chipOn: { backgroundColor: ADMIN_COLORS.accent },
  chipText: { fontSize: 13, fontWeight: '600', color: ADMIN_COLORS.accentDark },
  chipTextOn: { color: '#fff' },
  primary: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.md, backgroundColor: ADMIN_COLORS.accent },
  primaryText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  secondary: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border },
  secondaryText: { fontSize: 14, fontWeight: '700', color: ADMIN_COLORS.accent },
  disabled: { opacity: 0.5 },
  empty: { textAlign: 'center', color: COLORS.textMuted, fontSize: 14, marginTop: 48, paddingHorizontal: 24 },
});
