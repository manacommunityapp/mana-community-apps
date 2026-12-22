import React, { useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, KeyboardTypeOptions,
  StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { COLORS, RADIUS } from '@/constants/config';
import { ADMIN_COLORS } from '@/constants/adminTheme';
import { LoadFailed } from '@/components/common/LoadFailed';
import {
  AddHealthPartnerDraft,
  EMPTY_HEALTH_PARTNER,
  HealthPartnerAdminView,
  healthPartnerAdminService,
  HomecareRoleOption,
  LocalHealthPartnerCategory,
} from '@/services/healthPartnerService';

const PARTNER_CATEGORIES: { key: LocalHealthPartnerCategory; label: string }[] = [
  { key: 'DIAGNOSTIC_CENTER', label: 'Diagnostic Lab' },
  { key: 'HOME_CARE', label: 'Home-Care Agency' },
];

const HOMECARE_ROLES: HomecareRoleOption[] = [
  'Nurse',
  'Physiotherapist',
  'Attendant',
  'Elder Care',
  'Post-Surgery Care',
  'Medical Equipment',
];

const QUERY_KEY = ['admin', 'health-partners'] as const;

export default function AdminHealthPartnersScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<AddHealthPartnerDraft>(EMPTY_HEALTH_PARTNER);
  const [linkingId, setLinkingId] = useState<number | null>(null);
  const [accountPhone, setAccountPhone] = useState('');

  const { data: partners = [], isLoading, isError, isRefetching, refetch } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: () => healthPartnerAdminService.list(),
  });

  const save = useMutation({
    mutationFn: (action: () => Promise<unknown>) => action(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: QUERY_KEY });
      setLinkingId(null);
      setAdding(false);
      setDraft(EMPTY_HEALTH_PARTNER);
    },
    onError: (err) => Alert.alert('Could not save', err instanceof Error ? err.message : 'Please try again.'),
  });

  const verify = (partner: HealthPartnerAdminView) => Alert.alert(
    'Verify local partner',
    `Have you verified ${partner.name} for residents in this society? Once verified, residents can book their services.`,
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Verify', onPress: () => save.mutate(() => healthPartnerAdminService.setVerified(partner.id, true)) },
    ],
  );

  const button = (label: string, onPress: () => void, options: { main?: boolean; disabled?: boolean } = {}) => (
    <TouchableOpacity
      accessibilityRole="button"
      disabled={save.isPending || options.disabled}
      onPress={onPress}
      style={[s.grow, options.main ? s.primary : s.secondary, (save.isPending || options.disabled) && s.disabled]}
    >
      <Text style={options.main ? s.primaryText : s.secondaryText}>{label}</Text>
    </TouchableOpacity>
  );

  const field = (label: string, value: string, onChange: (text: string) => void, keyboardType?: KeyboardTypeOptions) => (
    <View key={label}>
      <Text style={s.label}>{label}</Text>
      <TextInput style={s.input} value={value} onChangeText={onChange} keyboardType={keyboardType} placeholderTextColor={COLORS.textMuted} />
    </View>
  );

  const renderPartner = ({ item }: { item: HealthPartnerAdminView }) => {
    const isLab = item.category === 'DIAGNOSTIC_CENTER';
    return (
      <View style={s.card}>
        <View style={s.titleRow}>
          <Text style={[s.name, s.grow]}>{item.name}</Text>
          <View style={[s.badge, isLab ? s.badgeLab : s.badgeCare]}>
            <Text style={[s.badgeText, { color: isLab ? '#0F766E' : '#BE185D' }]}>
              {isLab ? 'Diagnostic Lab' : item.serviceRole || 'Home Care'}
            </Text>
          </View>
        </View>
        <Text style={s.meta}>{item.phone}{item.address ? ` · ${item.address}` : ''}</Text>
        {isLab ? (
          <Text style={s.meta}>{item.packageCount} lab package{item.packageCount === 1 ? '' : 's'}</Text>
        ) : (
          <Text style={s.meta}>Daily ₹{item.dailyRate ?? 0} · Hourly ₹{item.hourlyRate ?? 0}</Text>
        )}
        <Text style={[s.meta, !item.verified && s.warning]}>
          {item.verified ? 'Verified · Visible to residents' : 'Not verified yet — residents cannot see it'}
        </Text>
        <Text style={[s.meta, !item.accountName && s.warning]}>
          {item.accountName ? `Partner login: ${item.accountName}` : 'No partner login linked yet'}
        </Text>

        {linkingId === item.id ? (
          <View style={s.form}>
            <Text style={s.meta}>Orders route to whichever Mana Partner account has this phone number. Leave empty to unlink.</Text>
            {field('Partner login phone number', accountPhone, setAccountPhone, 'phone-pad')}
            <View style={s.row}>
              {button('Cancel', () => setLinkingId(null))}
              {button('Save login', () => save.mutate(() => healthPartnerAdminService.linkAccount(item.id, accountPhone)), { main: true })}
            </View>
          </View>
        ) : (
          <View style={s.row}>
            {button(item.accountName ? 'Change login' : 'Link login', () => {
              setAccountPhone(item.phone);
              setLinkingId(item.id);
            })}
            {item.verified
              ? button('Remove verification', () => save.mutate(() => healthPartnerAdminService.setVerified(item.id, false)))
              : button('Verify', () => verify(item), { main: true })}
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
        <Text style={[s.title, s.grow]}>Lab & Home-Care Partners</Text>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={adding ? 'Close form' : 'Add partner'} style={s.back} onPress={() => setAdding((was) => !was)}>
          <Ionicons name={adding ? 'close' : 'add'} size={26} color={ADMIN_COLORS.accent} />
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <ActivityIndicator style={s.loading} color={ADMIN_COLORS.accent} size="large" />
      ) : isError ? (
        <LoadFailed onRetry={() => void refetch()} message="Could not load health partners." />
      ) : (
        <FlatList
          data={partners}
          keyExtractor={(p) => String(p.id)}
          renderItem={renderPartner}
          contentContainerStyle={s.list}
          keyboardShouldPersistTaps="handled"
          refreshing={isRefetching}
          onRefresh={() => void refetch()}
          ListHeaderComponent={adding ? (
            <View style={[s.card, s.form]}>
              <Text style={s.label}>Partner type</Text>
              <View style={s.chips}>
                {PARTNER_CATEGORIES.map((c) => {
                  const on = draft.category === c.key;
                  return (
                    <TouchableOpacity key={c.key} style={[s.chip, on && s.chipOn]} onPress={() => setDraft({ ...draft, category: c.key })}>
                      <Text style={[s.chipText, on && s.chipTextOn]}>{c.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              {field('Partner / Lab name *', draft.name, (name) => setDraft({ ...draft, name }))}
              {field('Contact phone *', draft.phone, (phone) => setDraft({ ...draft, phone }), 'phone-pad')}
              {field('Address', draft.address, (address) => setDraft({ ...draft, address }))}
              {field('Email', draft.email, (email) => setDraft({ ...draft, email }), 'email-address')}
              {draft.category === 'HOME_CARE' && (
                <>
                  <Text style={s.label}>Primary care role</Text>
                  <View style={s.chips}>
                    {HOMECARE_ROLES.map((role) => {
                      const on = draft.serviceRole === role;
                      return (
                        <TouchableOpacity key={role} style={[s.chip, on && s.chipOn]} onPress={() => setDraft({ ...draft, serviceRole: role })}>
                          <Text style={[s.chipText, on && s.chipTextOn]}>{role}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <View style={s.row}>
                    <View style={s.grow}>{field('Daily rate (₹)', draft.dailyRate, (dailyRate) => setDraft({ ...draft, dailyRate }), 'number-pad')}</View>
                    <View style={s.grow}>{field('Hourly rate (₹)', draft.hourlyRate, (hourlyRate) => setDraft({ ...draft, hourlyRate }), 'number-pad')}</View>
                  </View>
                </>
              )}
              {field('Notes / accreditation', draft.bioSummary, (bioSummary) => setDraft({ ...draft, bioSummary }))}
              <View style={s.row}>
                {button('Add partner', () => save.mutate(() => healthPartnerAdminService.add(draft)), {
                  main: true,
                  disabled: !draft.name.trim() || !draft.phone.trim(),
                })}
              </View>
            </View>
          ) : undefined}
          ListEmptyComponent={adding ? undefined : <Text style={s.empty}>No local lab or home-care partner yet. Add one and link their Mana Partner login.</Text>}
        />
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, padding: 8 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 19, fontWeight: '800', color: COLORS.text },
  loading: { marginTop: 48 },
  list: { padding: 16, gap: 12 },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border, padding: 16 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  badge: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3 },
  badgeLab: { backgroundColor: '#CCFBF1' },
  badgeCare: { backgroundColor: '#FCE7F3' },
  badgeText: { fontSize: 11, fontWeight: '700' },
  row: { flexDirection: 'row', gap: 10, marginTop: 12 },
  grow: { flex: 1 },
  name: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  meta: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.text, marginBottom: 4 },
  warning: { color: COLORS.warning },
  form: { gap: 12, marginTop: 8 },
  input: { minHeight: 46, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, paddingHorizontal: 12, fontSize: 15, color: COLORS.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 18, backgroundColor: ADMIN_COLORS.accentLight },
  chipOn: { backgroundColor: ADMIN_COLORS.accent },
  chipText: { fontSize: 12, fontWeight: '600', color: ADMIN_COLORS.accentDark },
  chipTextOn: { color: '#fff' },
  primary: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.md, backgroundColor: ADMIN_COLORS.accent },
  primaryText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  secondary: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border },
  secondaryText: { fontSize: 14, fontWeight: '700', color: ADMIN_COLORS.accent },
  disabled: { opacity: 0.5 },
  empty: { textAlign: 'center', color: COLORS.textMuted, fontSize: 14, marginTop: 48, paddingHorizontal: 24 },
});
