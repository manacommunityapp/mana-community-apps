import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LoadFailed } from '@/components/common/LoadFailed';
import { COLORS, RADIUS } from '@/constants/config';
import { ADMIN_COLORS } from '@/constants/adminTheme';
import { schoolBusAdminService, type AdminBus, type BusInput } from '@/services/schoolBusAdminService';

const QUERY_KEY = ['admin-school-buses'];
const EMPTY: BusInput = {
  busNumber: '', schoolName: '', routeName: '', driverName: '', driverPhone: '',
  attendantName: '', attendantPhone: '', morningPickupTime: '', afternoonDropTime: '',
};
const FIELDS: { key: keyof BusInput; label: string; phone?: boolean; required?: boolean }[] = [
  { key: 'busNumber', label: 'Bus number', required: true },
  { key: 'schoolName', label: 'School', required: true },
  { key: 'routeName', label: 'Route name' },
  { key: 'driverName', label: 'Driver name', required: true },
  { key: 'driverPhone', label: 'Driver phone (the number they sign in to Mana Field with)', phone: true, required: true },
  { key: 'attendantName', label: 'Attendant name' },
  { key: 'attendantPhone', label: 'Attendant phone', phone: true },
  { key: 'morningPickupTime', label: 'Morning pickup (e.g. 07:15 AM)' },
  { key: 'afternoonDropTime', label: 'Afternoon drop (e.g. 03:45 PM)' },
];

const toInput = (b: AdminBus): BusInput => ({
  busNumber: b.busNumber, schoolName: b.schoolName, routeName: b.routeName ?? '', driverName: b.driverName,
  driverPhone: b.driverPhone ?? '', attendantName: b.attendantName ?? '', attendantPhone: b.attendantPhone ?? '',
  morningPickupTime: b.morningPickupTime ?? '', afternoonDropTime: b.afternoonDropTime ?? '',
});

export default function SchoolBusesScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  /** null: no form; 'new': adding; a number: editing that bus. */
  const [editing, setEditing] = useState<'new' | number | null>(null);
  const [form, setForm] = useState<BusInput>(EMPTY);

  const { data: buses = [], isLoading, isError, isRefetching, refetch } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: schoolBusAdminService.list,
  });

  const done = () => {
    setEditing(null);
    setForm(EMPTY);
    void queryClient.invalidateQueries({ queryKey: QUERY_KEY });
  };
  const failed = (err: Error) => Alert.alert('Not saved', err.message);
  const save = useMutation({
    mutationFn: () => (editing === 'new' ? schoolBusAdminService.add(form) : schoolBusAdminService.update(editing as number, form)),
    onSuccess: done,
    onError: failed,
  });
  const remove = useMutation({ mutationFn: (id: number) => schoolBusAdminService.remove(id), onSuccess: done, onError: failed });
  const busy = save.isPending || remove.isPending;
  const missing = FIELDS.some((f) => f.required && !form[f.key]?.trim());

  const renderForm = () => (
    <View style={[s.card, s.form]}>
      <Text style={s.name}>{editing === 'new' ? 'Add a bus' : 'Edit bus'}</Text>
      {FIELDS.map((f) => (
        <TextInput
          key={f.key}
          accessibilityLabel={f.label}
          style={s.input}
          value={form[f.key] ?? ''}
          onChangeText={(v) => setForm((prev) => ({ ...prev, [f.key]: v }))}
          placeholder={f.required ? `${f.label} *` : f.label}
          placeholderTextColor={COLORS.textMuted}
          keyboardType={f.phone ? 'phone-pad' : 'default'}
          maxLength={f.phone ? 20 : 150}
        />
      ))}
      <View style={s.row}>
        <TouchableOpacity accessibilityRole="button" style={[s.secondary, s.grow]} disabled={busy} onPress={() => { setEditing(null); setForm(EMPTY); }}>
          <Text style={s.secondaryText}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" style={[s.primary, s.grow, (busy || missing) && s.disabled]} disabled={busy || missing} onPress={() => save.mutate()}>
          <Text style={s.primaryText}>{save.isPending ? 'Saving…' : 'Save bus'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderBus = ({ item }: { item: AdminBus }) => (
    editing === item.id ? renderForm() : (
      <View style={s.card}>
        <Text style={s.name}>{item.busNumber} · {item.schoolName}</Text>
        <Text style={s.meta}>{[item.routeName, item.morningPickupTime && `pickup ${item.morningPickupTime}`, item.afternoonDropTime && `drop ${item.afternoonDropTime}`].filter(Boolean).join(' · ')}</Text>
        <Text style={s.meta}>Driver: {item.driverName} · {item.driverPhone}</Text>
        {item.attendantName || item.attendantPhone ? <Text style={s.meta}>Attendant: {[item.attendantName, item.attendantPhone].filter(Boolean).join(' · ')}</Text> : null}
        <Text style={s.meta}>{item.children} child{item.children === 1 ? '' : 'ren'} registered</Text>
        <View style={s.row}>
          <TouchableOpacity accessibilityRole="button" style={[s.secondary, s.grow]} disabled={busy} onPress={() => { setForm(toInput(item)); setEditing(item.id); }}>
            <Text style={s.secondaryText}>Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            style={[s.secondary, s.grow, (busy || item.children > 0) && s.disabled]}
            disabled={busy || item.children > 0}
            onPress={() => Alert.alert(`Remove bus ${item.busNumber}?`, 'This cannot be undone.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Remove', style: 'destructive', onPress: () => remove.mutate(item.id) },
            ])}
          >
            <Text style={s.secondaryText}>{item.children > 0 ? 'Has children' : 'Remove'}</Text>
          </TouchableOpacity>
        </View>
      </View>
    )
  );

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" style={s.back} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={[s.title, s.grow]}>School buses</Text>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Add bus"
          style={s.back}
          onPress={() => { setForm(EMPTY); setEditing((e) => (e === 'new' ? null : 'new')); }}
        >
          <Ionicons name={editing === 'new' ? 'close' : 'add'} size={26} color={ADMIN_COLORS.accent} />
        </TouchableOpacity>
      </View>
      {isLoading ? (
        <ActivityIndicator style={s.loading} color={ADMIN_COLORS.accent} size="large" />
      ) : isError ? (
        <LoadFailed onRetry={() => void refetch()} message="Could not load school buses." />
      ) : (
        <FlatList
          data={buses}
          keyExtractor={(b) => String(b.id)}
          renderItem={renderBus}
          contentContainerStyle={s.list}
          keyboardShouldPersistTaps="handled"
          refreshing={isRefetching}
          onRefresh={() => void refetch()}
          ListHeaderComponent={editing === 'new' ? renderForm() : undefined}
          ListEmptyComponent={editing === 'new' ? undefined : (
            <Text style={s.empty}>No school buses yet. Add one so parents can register children and the driver can run trips in Mana Field.</Text>
          )}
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
  form: { gap: 12 },
  input: { minHeight: 48, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, paddingHorizontal: 12, fontSize: 15, color: COLORS.text },
  primary: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.md, backgroundColor: ADMIN_COLORS.accent },
  primaryText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  secondary: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border },
  secondaryText: { fontSize: 14, fontWeight: '700', color: ADMIN_COLORS.accent },
  disabled: { opacity: 0.5 },
  empty: { textAlign: 'center', color: COLORS.textMuted, fontSize: 14, marginTop: 48, paddingHorizontal: 24 },
});
