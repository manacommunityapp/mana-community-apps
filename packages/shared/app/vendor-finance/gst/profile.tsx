import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Header } from '@/components/common/Header';
import { vendorGstService } from '@/services/vendorGstService';
import { COLORS, RADIUS } from '@/constants/config';

/** Business details printed on every invoice. The state comes from the GSTIN when there is one. */
export default function GstProfileScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const profile = useQuery({ queryKey: ['gst', 'profile'], queryFn: vendorGstService.getProfile });
  const states = useQuery({ queryKey: ['gst', 'states'], queryFn: vendorGstService.getStates, staleTime: Infinity });
  const [name, setName] = useState('');
  const [gstin, setGstin] = useState('');
  const [state, setState] = useState('');
  const [address, setAddress] = useState('');
  const [prefix, setPrefix] = useState('INV');
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    const p = profile.data;
    if (!p) return;
    setName(p.legalName ?? '');
    setGstin(p.gstin ?? '');
    setState(p.stateCode ?? '');
    setAddress(p.address ?? '');
    setPrefix(p.invoicePrefix || 'INV');
  }, [profile.data]);

  const save = useMutation({
    mutationFn: () => vendorGstService.saveProfile({
      legalName: name.trim(),
      gstin: gstin.trim() || undefined,
      stateCode: gstin.trim() ? undefined : state || undefined,
      address: address.trim() || undefined,
      invoicePrefix: prefix.trim() || undefined,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['gst'] });
      router.back();
    },
    onError: (e: any) => Alert.alert('Not saved', e?.response?.data?.message || e?.message || 'Please try again.'),
  });

  const gstinState = gstin.trim().length >= 2 ? gstin.trim().slice(0, 2) : '';
  const shownState = gstin.trim() ? gstinState : state;
  const stateName = states.data?.[shownState];

  if (profile.isLoading) return <SafeAreaView style={s.container}><ActivityIndicator style={{ marginTop: 60 }} color={COLORS.primary} /></SafeAreaView>;

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <Header title="Billing details" subtitle="Printed on every invoice" leftIcon="arrow-back" onLeftPress={() => router.back()} />
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={s.label}>Legal business name</Text>
        <TextInput style={s.input} value={name} onChangeText={setName} placeholder="As on your GST certificate" placeholderTextColor={COLORS.textSecondary} />

        <Text style={s.label}>GSTIN (leave empty if not registered)</Text>
        <TextInput
          style={s.input}
          value={gstin}
          onChangeText={(t) => setGstin(t.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 15))}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder="e.g. 36ABCDE1234F1Z5"
          placeholderTextColor={COLORS.textSecondary}
        />
        <Text style={s.hint}>
          {gstin.trim()
            ? 'Invoices are Tax Invoices with GST.'
            : 'Without a GSTIN you issue a Bill of Supply and cannot charge GST.'}
        </Text>

        <Text style={s.label}>State</Text>
        {gstin.trim() ? (
          <Text style={s.value}>{stateName ? `${stateName} (${gstinState})` : 'From your GSTIN'}</Text>
        ) : (
          <>
            <TouchableOpacity style={s.input} onPress={() => setPicking((p) => !p)}>
              <Text style={{ color: stateName ? COLORS.text : COLORS.textSecondary }}>{stateName ?? 'Choose your state'}</Text>
            </TouchableOpacity>
            {picking && (
              <View style={s.list}>
                {Object.entries(states.data ?? {}).sort((a, b) => a[1].localeCompare(b[1])).map(([code, label]) => (
                  <TouchableOpacity key={code} style={s.option} onPress={() => { setState(code); setPicking(false); }}>
                    <Text style={[s.optionText, code === state && { fontWeight: '700' }]}>{label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </>
        )}

        <Text style={s.label}>Address</Text>
        <TextInput style={[s.input, { minHeight: 70 }]} value={address} onChangeText={setAddress} multiline placeholder="Shop or office address" placeholderTextColor={COLORS.textSecondary} />

        <Text style={s.label}>Invoice number prefix</Text>
        <TextInput
          style={s.input}
          value={prefix}
          onChangeText={(t) => setPrefix(t.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 4))}
          autoCapitalize="characters"
          placeholderTextColor={COLORS.textSecondary}
        />
        <Text style={s.hint}>Invoices are numbered {prefix || 'INV'}/26-27/0001, starting again each April.</Text>

        <TouchableOpacity style={[s.button, (!name.trim() || save.isPending) && { opacity: 0.5 }]} disabled={!name.trim() || save.isPending} onPress={() => save.mutate()}>
          {save.isPending ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>Save</Text>}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, gap: 8 },
  label: { fontSize: 14, fontWeight: '600', color: COLORS.text, marginTop: 8 },
  value: { fontSize: 15, color: COLORS.text },
  hint: { fontSize: 12, color: COLORS.textSecondary },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.sm, padding: 12, color: COLORS.text, backgroundColor: COLORS.surface },
  list: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.sm, backgroundColor: COLORS.surface, maxHeight: 260, overflow: 'hidden' },
  option: { paddingVertical: 10, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  optionText: { color: COLORS.text },
  button: { backgroundColor: COLORS.primary, borderRadius: RADIUS.md, paddingVertical: 14, alignItems: 'center', marginTop: 16 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
