import { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput, Pressable, ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Header } from '@/components/common/Header';
import { useHrmOrg } from '@/hooks/useHrmOrg';
import { hrmService } from '@/services/hrmService';
import { COLORS, FONTS, SHADOWS, RADIUS } from '@/constants/config';
import { DECLARATION_FIELDS, buildDeclaration, errorMessage, financialYearOf } from '@/utils/taxDeclaration';
import type { TaxRegime } from '@/types/hrm';

const REGIMES: { value: TaxRegime; title: string; body: string }[] = [
  { value: 'NEW', title: 'New regime', body: 'Lower rates, no deductions. Income up to ₹12 lakh after the standard deduction pays no tax.' },
  { value: 'OLD', title: 'Old regime', body: 'Higher rates, but the deductions below reduce your taxable income.' },
];

/** The employee's tax regime and declared deductions for this financial year; payroll uses them for TDS. */
export default function TaxDeclarationScreen() {
  const { activeOrgId: orgId, initialize } = useHrmOrg();
  useEffect(() => { initialize(); }, []);
  const queryClient = useQueryClient();
  const fy = financialYearOf();

  const { data, isLoading, error } = useQuery({
    queryKey: ['hrm-tax-declaration', orgId, fy],
    queryFn: () => hrmService.getMyTaxDeclaration(orgId!, fy),
    enabled: !!orgId,
  });

  const [regime, setRegime] = useState<TaxRegime>('NEW');
  const [values, setValues] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!data) return;
    setRegime(data.taxRegime ?? 'NEW');
    setValues(Object.fromEntries(DECLARATION_FIELDS.map(f => [f.key, data[f.key] ? String(data[f.key]) : ''])));
  }, [data]);

  const save = useMutation({
    mutationFn: () => {
      const built = buildDeclaration(fy, regime, values);
      if ('error' in built) throw new Error(built.error);
      return hrmService.saveMyTaxDeclaration(orgId!, built.body);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hrm-tax-declaration', orgId] });
      Alert.alert('Saved', 'Your declaration applies from the next payroll run.');
    },
    onError: (err: unknown) => {
      Alert.alert('Not saved', err instanceof Error && !('response' in err)
        ? err.message
        : errorMessage(err, 'Could not save your declaration. Please try again.'));
    },
  });

  return (
    <SafeAreaView style={s.container} edges={['bottom']}>
      <Header title="Tax declaration" showBack />
      {isLoading || !orgId ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={COLORS.primary} />
      ) : error ? (
        <Text style={s.empty}>{errorMessage(error, 'Could not load your declaration.')}</Text>
      ) : (
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <Text style={s.heading}>Financial year {fy}</Text>

          <Text style={s.label}>Tax regime</Text>
          {REGIMES.map(r => (
            <Pressable
              key={r.value}
              onPress={() => setRegime(r.value)}
              style={[s.option, regime === r.value && s.optionActive]}
              accessibilityRole="radio"
              accessibilityState={{ selected: regime === r.value }}
            >
              <View style={[s.radio, regime === r.value && s.radioActive]} />
              <View style={{ flex: 1 }}>
                <Text style={s.optionTitle}>{r.title}</Text>
                <Text style={s.optionBody}>{r.body}</Text>
              </View>
            </Pressable>
          ))}

          <Text style={[s.label, { marginTop: 20 }]}>Deductions (₹ a year)</Text>
          {regime === 'NEW' && <Text style={s.hint}>The new regime ignores these. Switch to the old regime to use them.</Text>}
          {DECLARATION_FIELDS.map(f => (
            <View key={f.key} style={[s.field, regime === 'NEW' && { opacity: 0.5 }]}>
              <Text style={s.fieldLabel}>{f.label}</Text>
              <TextInput
                value={values[f.key] ?? ''}
                onChangeText={t => setValues(v => ({ ...v, [f.key]: t }))}
                editable={regime === 'OLD'}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor={COLORS.textSecondary}
                style={s.input}
                accessibilityLabel={f.label}
              />
              <Text style={s.hint}>{f.hint}</Text>
            </View>
          ))}

          <Text style={s.hint}>These are declarations. HR may ask for proof before the year's last payroll.</Text>
          <Pressable
            onPress={() => save.mutate()}
            disabled={save.isPending}
            style={({ pressed }) => [s.submit, (pressed || save.isPending) && { opacity: 0.7 }]}
            accessibilityRole="button"
          >
            {save.isPending ? <ActivityIndicator color={COLORS.white} /> : <Text style={s.submitText}>Save declaration</Text>}
          </Pressable>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, paddingBottom: 40 },
  heading: { fontFamily: FONTS.semibold, fontSize: 18, color: COLORS.text, marginBottom: 16 },
  label: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.text, marginBottom: 8 },
  option: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', padding: 14, marginBottom: 10, backgroundColor: COLORS.white, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, ...SHADOWS.sm },
  optionActive: { borderColor: COLORS.primary },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: COLORS.border, marginTop: 2 },
  radioActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primary },
  optionTitle: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.text },
  optionBody: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  field: { marginBottom: 14 },
  fieldLabel: { fontFamily: FONTS.medium, fontSize: 14, color: COLORS.text, marginBottom: 6 },
  input: { backgroundColor: COLORS.white, borderRadius: RADIUS.sm, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 12, minHeight: 48, fontSize: 16, fontFamily: FONTS.regular, color: COLORS.text },
  hint: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.textSecondary, marginTop: 4, marginBottom: 6 },
  submit: { marginTop: 16, minHeight: 50, borderRadius: RADIUS.md, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  submitText: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.white },
  empty: { textAlign: 'center', color: COLORS.textSecondary, marginTop: 40, fontFamily: FONTS.regular, paddingHorizontal: 24 },
});
