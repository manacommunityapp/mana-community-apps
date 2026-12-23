import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet,
  Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { COLORS, RADIUS } from '@/constants/config';
import { VENDOR_COLORS } from '@/constants/vendorTheme';
import { LoadFailed } from '@/components/common/LoadFailed';
import {
  healthPartnerFulfilmentService,
  HealthPartnerAdminView,
  PartnerHomecareBooking,
  PartnerLabBooking,
} from '@/services/healthPartnerService';
import type { LabPackageDto } from '@/types/health';

type Tab = 'labs' | 'homecare' | 'packages';

export default function PartnerHealthOrdersScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('labs');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [profiles, setProfiles] = useState<HealthPartnerAdminView[]>([]);
  const [labBookings, setLabBookings] = useState<PartnerLabBooking[]>([]);
  const [homecareBookings, setHomecareBookings] = useState<PartnerHomecareBooking[]>([]);
  const [packages, setPackages] = useState<LabPackageDto[]>([]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [staffName, setStaffName] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [reportDraftId, setReportDraftId] = useState<string | null>(null);
  const [reportUrl, setReportUrl] = useState('');

  const [addingPkg, setAddingPkg] = useState(false);
  const [pkgName, setPkgName] = useState('');
  const [pkgPrice, setPkgPrice] = useState('');
  const [pkgTests, setPkgTests] = useState('');
  const [pkgTurnaround, setPkgTurnaround] = useState('24');
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    setFailed(false);
    try {
      const [p, labs, care, pkgs] = await Promise.all([
        healthPartnerFulfilmentService.getProfiles(),
        healthPartnerFulfilmentService.getLabBookings(),
        healthPartnerFulfilmentService.getHomecareBookings(),
        healthPartnerFulfilmentService.getPackages(),
      ]);
      setProfiles(p);
      setLabBookings(labs);
      setHomecareBookings(care);
      setPackages(pkgs);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadAll();
    }, [loadAll]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  };

  const runAction = async (fn: () => Promise<unknown>) => {
    setSaving(true);
    try {
      await fn();
      setEditingId(null);
      setReportDraftId(null);
      setStaffName('');
      setStaffPhone('');
      setReportUrl('');
      await loadAll();
    } catch (err) {
      Alert.alert('Update failed', err instanceof Error ? err.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreatePackage = async () => {
    const price = Number(pkgPrice.trim());
    if (!pkgName.trim() || !Number.isFinite(price) || price <= 0) {
      Alert.alert('Invalid package', 'Enter a package name and valid price.');
      return;
    }
    const testsIncluded = pkgTests.split(',').map((t) => t.trim()).filter(Boolean);
    const turnaround = Number(pkgTurnaround.trim()) || 24;
    await runAction(async () => {
      await healthPartnerFulfilmentService.createPackage({
        name: pkgName.trim(),
        price,
        testsIncluded,
        reportTurnaroundHours: turnaround,
        fastingRequired: false,
      });
      setAddingPkg(false);
      setPkgName('');
      setPkgPrice('');
      setPkgTests('');
    });
  };

  const hasLabProfile = profiles.some((p) => p.category === 'DIAGNOSTIC_CENTER');

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" style={s.back} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={s.title}>Lab & Home-Care Fulfilment</Text>
      </View>

      <View style={s.tabRow}>
        {([
          ['labs', `Lab (${labBookings.length})`],
          ['homecare', `Home Care (${homecareBookings.length})`],
          ['packages', `Packages (${packages.length})`],
        ] as [Tab, string][]).map(([key, label]) => (
          <TouchableOpacity key={key} style={[s.tab, tab === key && s.tabActive]} onPress={() => setTab(key)}>
            <Text style={[s.tabText, tab === key && s.tabTextActive]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <ActivityIndicator style={s.center} color={VENDOR_COLORS.accent} size="large" />
      ) : failed ? (
        <LoadFailed onRetry={() => void loadAll()} message="Could not load health partner orders." />
      ) : (
        <ScrollView
          contentContainerStyle={s.body}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {profiles.length === 0 && (
            <View style={s.noticeCard}>
              <Text style={s.noticeTitle}>Account not linked to a Health Partner</Text>
              <Text style={s.noticeText}>
                Ask your society admin to add your diagnostic lab or home-care agency under Lab & Home-Care Partners and link your phone number.
              </Text>
            </View>
          )}

          {tab === 'labs' && (
            labBookings.length === 0 ? (
              <Text style={s.empty}>No home sample collection bookings yet.</Text>
            ) : labBookings.map((b) => (
              <View key={b.bookingUuid} style={s.card}>
                <View style={s.rowBetween}>
                  <Text style={s.cardTitle}>{b.packageName}</Text>
                  <View style={s.statusPill}><Text style={s.statusText}>{b.status.replace(/_/g, ' ')}</Text></View>
                </View>
                <Text style={s.meta}>{b.residentName || 'Resident'}{b.residentPhone ? ` · ${b.residentPhone}` : ''}</Text>
                <Text style={s.meta}>{b.address}</Text>
                <Text style={s.meta}>{b.collectionDate} · {b.collectionSlot}</Text>
                {b.specialInstructions ? <Text style={s.meta}>Note: {b.specialInstructions}</Text> : null}
                {b.phlebotomistName ? (
                  <Text style={s.assigned}>Collector: {b.phlebotomistName}{b.phlebotomistPhone ? ` (${b.phlebotomistPhone})` : ''}</Text>
                ) : null}

                {editingId === b.bookingUuid ? (
                  <View style={s.inlineForm}>
                    <TextInput style={s.input} placeholder="Collector name *" value={staffName} onChangeText={setStaffName} />
                    <TextInput style={s.input} placeholder="Collector phone" keyboardType="phone-pad" value={staffPhone} onChangeText={setStaffPhone} />
                    <View style={s.btnRow}>
                      <TouchableOpacity style={s.secBtn} onPress={() => setEditingId(null)}><Text style={s.secText}>Cancel</Text></TouchableOpacity>
                      <TouchableOpacity
                        style={[s.priBtn, (!staffName.trim() || saving) && s.disabled]}
                        disabled={!staffName.trim() || saving}
                        onPress={() => void runAction(() => healthPartnerFulfilmentService.assignPhlebotomist(b.bookingUuid, staffName, staffPhone))}
                      >
                        <Text style={s.priText}>Assign</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : reportDraftId === b.bookingUuid ? (
                  <View style={s.inlineForm}>
                    <TextInput style={s.input} placeholder="Report URL (https://...)" value={reportUrl} onChangeText={setReportUrl} autoCapitalize="none" />
                    <View style={s.btnRow}>
                      <TouchableOpacity style={s.secBtn} onPress={() => setReportDraftId(null)}><Text style={s.secText}>Cancel</Text></TouchableOpacity>
                      <TouchableOpacity
                        style={[s.priBtn, (!reportUrl.trim() || saving) && s.disabled]}
                        disabled={!reportUrl.trim() || saving}
                        onPress={() => void runAction(() => healthPartnerFulfilmentService.updateLabBookingStatus(b.bookingUuid, 'REPORT_READY', reportUrl))}
                      >
                        <Text style={s.priText}>Publish Report</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : b.status !== 'REPORT_READY' && b.status !== 'CANCELLED' ? (
                  <View style={s.btnRow}>
                    <TouchableOpacity style={s.secBtn} onPress={() => { setStaffName(b.phlebotomistName || ''); setStaffPhone(b.phlebotomistPhone || ''); setEditingId(b.bookingUuid); }}>
                      <Text style={s.secText}>{b.phlebotomistName ? 'Reassign Collector' : 'Assign Collector'}</Text>
                    </TouchableOpacity>
                    {b.status === 'BOOKED' || b.status === 'PHLEBOTOMIST_ASSIGNED' ? (
                      <TouchableOpacity style={s.priBtn} onPress={() => void runAction(() => healthPartnerFulfilmentService.updateLabBookingStatus(b.bookingUuid, 'SAMPLE_COLLECTED'))}>
                        <Text style={s.priText}>Mark Collected</Text>
                      </TouchableOpacity>
                    ) : b.status === 'SAMPLE_COLLECTED' ? (
                      <TouchableOpacity style={s.priBtn} onPress={() => void runAction(() => healthPartnerFulfilmentService.updateLabBookingStatus(b.bookingUuid, 'PROCESSING'))}>
                        <Text style={s.priText}>Mark Processing</Text>
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity style={s.priBtn} onPress={() => { setReportUrl(b.reportUrl || ''); setReportDraftId(b.bookingUuid); }}>
                        <Text style={s.priText}>Send Report</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                ) : null}
              </View>
            ))
          )}

          {tab === 'homecare' && (
            homecareBookings.length === 0 ? (
              <Text style={s.empty}>No home-care requests yet.</Text>
            ) : homecareBookings.map((b) => (
              <View key={b.bookingUuid} style={s.card}>
                <View style={s.rowBetween}>
                  <Text style={s.cardTitle}>{b.serviceType} · {b.patientName}</Text>
                  <View style={s.statusPill}><Text style={s.statusText}>{b.status.replace(/_/g, ' ')}</Text></View>
                </View>
                <Text style={s.meta}>{b.address}{b.residentPhone ? ` · ${b.residentPhone}` : ''}</Text>
                <Text style={s.meta}>{b.serviceDate} at {b.startTime} · {b.shiftType} · ₹{b.fee}</Text>
                {b.notes ? <Text style={s.meta}>Notes: {b.notes}</Text> : null}
                {b.caregiverName ? (
                  <Text style={s.assigned}>Caregiver: {b.caregiverName}{b.caregiverPhone ? ` (${b.caregiverPhone})` : ''}</Text>
                ) : null}

                {editingId === b.bookingUuid ? (
                  <View style={s.inlineForm}>
                    <TextInput style={s.input} placeholder="Caregiver name *" value={staffName} onChangeText={setStaffName} />
                    <TextInput style={s.input} placeholder="Caregiver phone" keyboardType="phone-pad" value={staffPhone} onChangeText={setStaffPhone} />
                    <View style={s.btnRow}>
                      <TouchableOpacity style={s.secBtn} onPress={() => setEditingId(null)}><Text style={s.secText}>Cancel</Text></TouchableOpacity>
                      <TouchableOpacity
                        style={[s.priBtn, (!staffName.trim() || saving) && s.disabled]}
                        disabled={!staffName.trim() || saving}
                        onPress={() => void runAction(() => healthPartnerFulfilmentService.assignCaregiver(b.bookingUuid, staffName, staffPhone))}
                      >
                        <Text style={s.priText}>Assign Caregiver</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : b.status !== 'COMPLETED' && b.status !== 'CANCELLED' ? (
                  <View style={s.btnRow}>
                    <TouchableOpacity style={s.secBtn} onPress={() => { setStaffName(b.caregiverName || ''); setStaffPhone(b.caregiverPhone || ''); setEditingId(b.bookingUuid); }}>
                      <Text style={s.secText}>{b.caregiverName ? 'Change Caregiver' : 'Assign Caregiver'}</Text>
                    </TouchableOpacity>
                    {b.status === 'BOOKED' || b.status === 'CAREGIVER_ASSIGNED' ? (
                      <TouchableOpacity style={s.priBtn} onPress={() => void runAction(() => healthPartnerFulfilmentService.updateHomecareStatus(b.bookingUuid, 'IN_PROGRESS'))}>
                        <Text style={s.priText}>Start Care</Text>
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity style={s.priBtn} onPress={() => void runAction(() => healthPartnerFulfilmentService.updateHomecareStatus(b.bookingUuid, 'COMPLETED'))}>
                        <Text style={s.priText}>Complete</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                ) : null}
              </View>
            ))
          )}

          {tab === 'packages' && (
            <>
              {hasLabProfile && (
                <TouchableOpacity style={s.addBanner} onPress={() => setAddingPkg((v) => !v)}>
                  <Ionicons name={addingPkg ? 'close-circle-outline' : 'add-circle-outline'} size={20} color="#0D9488" />
                  <Text style={s.addBannerText}>{addingPkg ? 'Close package form' : 'Add Lab Package'}</Text>
                </TouchableOpacity>
              )}
              {addingPkg && (
                <View style={s.card}>
                  <TextInput style={s.input} placeholder="Package name *" value={pkgName} onChangeText={setPkgName} />
                  <TextInput style={s.input} placeholder="Price (₹) *" keyboardType="number-pad" value={pkgPrice} onChangeText={setPkgPrice} />
                  <TextInput style={s.input} placeholder="Tests included (comma-separated)" value={pkgTests} onChangeText={setPkgTests} />
                  <TextInput style={s.input} placeholder="Report turnaround hours (default 24)" keyboardType="number-pad" value={pkgTurnaround} onChangeText={setPkgTurnaround} />
                  <TouchableOpacity style={[s.priBtn, saving && s.disabled]} disabled={saving} onPress={() => void handleCreatePackage()}>
                    <Text style={s.priText}>Publish Package</Text>
                  </TouchableOpacity>
                </View>
              )}
              {packages.length === 0 ? (
                <Text style={s.empty}>No lab packages configured yet.</Text>
              ) : packages.map((p) => (
                <View key={p.id} style={s.card}>
                  <View style={s.rowBetween}>
                    <Text style={s.cardTitle}>{p.name}</Text>
                    <Text style={s.price}>₹{p.price}</Text>
                  </View>
                  <Text style={s.meta}>{p.testCount} tests · Report in {p.reportTurnaroundHours}h</Text>
                  {p.testsIncluded.length > 0 && <Text style={s.meta}>{p.testsIncluded.join(', ')}</Text>}
                </View>
              ))}
            </>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 10 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  tabRow: { flexDirection: 'row', marginHorizontal: 14, marginBottom: 8, backgroundColor: '#F1F5F9', borderRadius: 10, padding: 4 },
  tab: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8 },
  tabActive: { backgroundColor: '#FFFFFF' },
  tabText: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  tabTextActive: { color: '#0F172A', fontWeight: '700' },
  center: { marginTop: 48 },
  body: { padding: 14, gap: 12, paddingBottom: 32 },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border, padding: 14, gap: 4 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text, flex: 1 },
  statusPill: { backgroundColor: '#E0F2FE', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3 },
  statusText: { fontSize: 10, fontWeight: '700', color: '#0369A1' },
  meta: { fontSize: 12, color: COLORS.textMuted },
  assigned: { fontSize: 12, fontWeight: '700', color: '#0D9488', marginTop: 2 },
  price: { fontSize: 15, fontWeight: '800', color: '#0D9488' },
  inlineForm: { gap: 8, marginTop: 8 },
  input: { minHeight: 42, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, paddingHorizontal: 12, fontSize: 14, color: COLORS.text, backgroundColor: '#fff', marginBottom: 4 },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  priBtn: { flex: 1, minHeight: 40, borderRadius: RADIUS.md, backgroundColor: '#0D9488', alignItems: 'center', justifyContent: 'center' },
  priText: { fontSize: 13, fontWeight: '700', color: '#fff' },
  secBtn: { flex: 1, minHeight: 40, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center' },
  secText: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  disabled: { opacity: 0.5 },
  noticeCard: { backgroundColor: '#FEF3C7', borderRadius: RADIUS.md, padding: 14, borderWidth: 1, borderColor: '#FDE68A' },
  noticeTitle: { fontSize: 14, fontWeight: '700', color: '#92400E' },
  noticeText: { fontSize: 12, color: '#92400E', marginTop: 4, lineHeight: 17 },
  addBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12, borderRadius: RADIUS.md, borderWidth: 1, borderColor: '#0D9488', backgroundColor: '#F0FDFA' },
  addBannerText: { fontSize: 14, fontWeight: '700', color: '#0D9488' },
  empty: { textAlign: 'center', color: COLORS.textMuted, fontSize: 14, marginTop: 32 },
});
