import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LoadFailed } from '@/components/common/LoadFailed';
import { COLORS, RADIUS } from '@/constants/config';
import { ADMIN_COLORS } from '@/constants/adminTheme';
import { SERVICE_CATEGORIES, technicianService, type Technician } from '@/services/technicianService';

const QUERY_KEY = ['technicians'];

export default function TechniciansScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [category, setCategory] = useState<string>(SERVICE_CATEGORIES[0]);
  const [linkingId, setLinkingId] = useState<string | null>(null);
  const [accountPhone, setAccountPhone] = useState('');

  const { data: technicians = [], isLoading, isError, isRefetching, refetch } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: technicianService.list,
  });

  const done = () => {
    setAdding(false);
    setLinkingId(null);
    setName('');
    setPhone('');
    void queryClient.invalidateQueries({ queryKey: QUERY_KEY });
  };
  const failed = (err: Error) => Alert.alert('Not saved', err.message);
  const add = useMutation({ mutationFn: () => technicianService.add({ displayName: name, phone, categoryId: category }), onSuccess: done, onError: failed });
  const link = useMutation({ mutationFn: (t: { id: string; phone: string }) => technicianService.linkAccount(t.id, t.phone), onSuccess: done, onError: failed });
  const verify = useMutation({ mutationFn: (t: { id: string; verified: boolean }) => technicianService.setVerified(t.id, t.verified), onSuccess: done, onError: failed });
  const busy = add.isPending || link.isPending || verify.isPending;

  const button = (label: string, onPress: () => void, { main = false, disabled = false } = {}) => (
    <TouchableOpacity
      accessibilityRole="button"
      style={[main ? s.primary : s.secondary, s.grow, (busy || disabled) && s.disabled]}
      disabled={busy || disabled}
      onPress={onPress}
    >
      <Text style={main ? s.primaryText : s.secondaryText}>{label}</Text>
    </TouchableOpacity>
  );

  const renderTechnician = ({ item }: { item: Technician }) => {
    const verified = item.verificationStatus === 'VERIFIED';
    return (
      <View style={s.card}>
        <Text style={s.name}>{item.displayName}</Text>
        <Text style={s.meta}>{[item.category?.replace(/_/g, ' '), item.phone].filter(Boolean).join(' · ')}</Text>
        <Text style={[s.meta, !verified && s.warning]}>{verified ? 'Verified: residents can book them' : 'Not verified: residents cannot see them yet'}</Text>
        <Text style={[s.meta, !item.accountName && s.warning]}>
          {item.accountName ? `Jobs go to ${item.accountName}'s login` : 'No login linked: they cannot see their jobs'}
        </Text>
        {linkingId === item.id ? (
          <View style={s.form}>
            <TextInput
              accessibilityLabel="Phone number they sign in with"
              style={s.input}
              value={accountPhone}
              onChangeText={setAccountPhone}
              placeholder="Phone number they sign in with"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="phone-pad"
            />
            <View style={s.row}>
              {button('Cancel', () => setLinkingId(null))}
              {button('Link login', () => link.mutate({ id: item.id, phone: accountPhone }), { main: true, disabled: !accountPhone.trim() })}
            </View>
          </View>
        ) : (
          <View style={s.row}>
            {button(item.accountName ? 'Change login' : 'Link login', () => { setAccountPhone(item.phone); setLinkingId(item.id); })}
            {button(verified ? 'Remove verification' : 'Verify', () => verify.mutate({ id: item.id, verified: !verified }), { main: !verified })}
          </View>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" style={s.back} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={[s.title, s.grow]}>Technicians</Text>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Add technician" style={s.back} onPress={() => setAdding((open) => !open)}>
          <Ionicons name={adding ? 'close' : 'add'} size={26} color={ADMIN_COLORS.accent} />
        </TouchableOpacity>
      </View>
      {isLoading ? (
        <ActivityIndicator style={s.loading} color={ADMIN_COLORS.accent} size="large" />
      ) : isError ? (
        <LoadFailed onRetry={() => void refetch()} message="Could not load technicians." />
      ) : (
        <FlatList
          data={technicians}
          keyExtractor={(t) => t.id}
          renderItem={renderTechnician}
          contentContainerStyle={s.list}
          keyboardShouldPersistTaps="handled"
          refreshing={isRefetching}
          onRefresh={() => void refetch()}
          ListHeaderComponent={adding ? (
            <View style={[s.card, s.form]}>
              <TextInput accessibilityLabel="Name" style={s.input} value={name} onChangeText={setName} placeholder="Name" placeholderTextColor={COLORS.textMuted} maxLength={150} />
              <TextInput accessibilityLabel="Phone number" style={s.input} value={phone} onChangeText={setPhone} placeholder="Phone number" placeholderTextColor={COLORS.textMuted} keyboardType="phone-pad" maxLength={15} />
              <View style={s.chips}>
                {SERVICE_CATEGORIES.map((c) => (
                  <TouchableOpacity key={c} accessibilityRole="button" accessibilityState={{ selected: category === c }} style={[s.chip, category === c && s.chipOn]} onPress={() => setCategory(c)}>
                    <Text style={[s.chipText, category === c && s.chipTextOn]}>{c.replace(/_/g, ' ')}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={s.row}>{button('Add technician', () => add.mutate(), { main: true, disabled: !name.trim() || !phone.trim() })}</View>
            </View>
          ) : undefined}
          ListEmptyComponent={adding ? undefined : <Text style={s.empty}>No technicians yet. Add one so residents can book home services.</Text>}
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
  warning: { color: COLORS.warning },
  form: { gap: 12, marginTop: 8 },
  input: { minHeight: 48, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, paddingHorizontal: 12, fontSize: 15, color: COLORS.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 18, backgroundColor: ADMIN_COLORS.accentLight },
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
