import { useCallback, useEffect, useState } from 'react';
import { useHrmOrg } from '@/hooks/useHrmOrg';
import { View, Text, StyleSheet, FlatList, RefreshControl, ActivityIndicator, Pressable, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { sharePdf } from '@/utils/sharePdf';
import { errorMessage } from '@/utils/taxDeclaration';
import { useQuery } from '@tanstack/react-query';
import { Header } from '@/components/common/Header';
import { hrmService } from '@/services/hrmService';
import { COLORS, FONTS, SHADOWS, RADIUS } from '@/constants/config';
import type { Payslip } from '@/types/hrm';

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function fmt(n: number) { return `₹${Math.round(n).toLocaleString('en-IN')}`; }

function PayslipCard({ item, onShare, sharing }: { item: Payslip; onShare: (p: Payslip) => void; sharing: boolean }) {
  const run = item.payrollRun;
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.period}>{MONTHS[(run.payrollMonth ?? 1) - 1]} {run.payrollYear}</Text>
        <Text style={styles.net}>{fmt(item.netSalary)}</Text>
      </View>
      <View style={styles.row}>
        <View style={styles.col}><Text style={styles.colVal}>{fmt(item.grossSalary)}</Text><Text style={styles.colLabel}>Gross</Text></View>
        <View style={styles.col}><Text style={[styles.colVal, { color: COLORS.error }]}>{fmt(item.totalDeductions)}</Text><Text style={styles.colLabel}>Deductions</Text></View>
        <View style={styles.col}><Text style={styles.colVal}>{item.paidDays}/{item.workingDays}</Text><Text style={styles.colLabel}>Days</Text></View>
      </View>
      <View style={styles.breakdown}>
        {[
          ['Basic', item.basicSalary],
          ['HRA', item.hra],
          ['Special Allow.', item.specialAllowance],
          ['PF (Emp)', item.pfEmployee],
          ['ESI (Emp)', item.esiEmployee],
          ['Prof. Tax', item.professionalTax],
          ['TDS', item.tds],
        ].map(([label, val]) => (
          <View key={label as string} style={styles.breakdownRow}>
            <Text style={styles.breakdownLabel}>{label as string}</Text>
            <Text style={styles.breakdownVal}>{fmt(val as number)}</Text>
          </View>
        ))}
      </View>
      {item.tdsBasis === 'COMPUTED' && item.projectedAnnualTax != null && (
        <Text style={styles.note}>
          TDS is based on {item.taxRegime === 'OLD' ? 'the old' : 'the new'} regime and a projected tax of {fmt(Number(item.projectedAnnualTax))} for the year.
        </Text>
      )}
      <Pressable
        onPress={() => onShare(item)}
        disabled={sharing}
        style={({ pressed }) => [styles.shareBtn, (pressed || sharing) && { opacity: 0.6 }]}
        accessibilityRole="button"
        accessibilityLabel={`Share payslip PDF for ${MONTHS[(run.payrollMonth ?? 1) - 1]} ${run.payrollYear}`}
      >
        {sharing ? <ActivityIndicator size="small" color={COLORS.primary} /> : <Ionicons name="share-outline" size={18} color={COLORS.primary} />}
        <Text style={styles.shareText}>{sharing ? 'Preparing PDF…' : 'Share PDF'}</Text>
      </Pressable>
    </View>
  );
}

export default function PayslipsScreen() {
  const { activeOrgId: orgId, initialize } = useHrmOrg();
  useEffect(() => { initialize(); }, []);

  const { data: payslips, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['hrm-my-payslips', orgId],
    queryFn: () => hrmService.getMyPayslips(orgId!),
    enabled: !!orgId,
  });

  const onRefresh = useCallback(() => { refetch(); }, [refetch]);
  const router = useRouter();
  const [sharingId, setSharingId] = useState<number | null>(null);

  const share = useCallback(async (p: Payslip) => {
    if (!orgId) return;
    setSharingId(p.id);
    try {
      const pdf = await hrmService.downloadPayslipPdf(orgId, p.id);
      const period = `${p.payrollRun.payrollYear}-${String(p.payrollRun.payrollMonth).padStart(2, '0')}`;
      await sharePdf(pdf, `payslip-${period}.pdf`, `Payslip ${period}`);
    } catch (err) {
      Alert.alert('Payslip not available', errorMessage(err, 'Could not get the payslip PDF. Please try again.'));
    } finally {
      setSharingId(null);
    }
  }, [orgId]);

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Header title="My Payslips" showBack />
      <Pressable
        onPress={() => router.push('/hrm/tax-declaration')}
        style={({ pressed }) => [styles.taxLink, pressed && { opacity: 0.7 }]}
        accessibilityRole="button"
      >
        <Ionicons name="calculator-outline" size={18} color={COLORS.primary} />
        <Text style={styles.taxLinkText}>Tax regime and declarations</Text>
        <Ionicons name="chevron-forward" size={16} color={COLORS.textSecondary} />
      </Pressable>
      {isLoading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={COLORS.primary} />
      ) : (
        <FlatList
          data={payslips ?? []}
          keyExtractor={item => String(item.id)}
          renderItem={({ item }) => <PayslipCard item={item} onShare={share} sharing={sharingId === item.id} />}
          contentContainerStyle={{ padding: 16, gap: 12 }}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={onRefresh} tintColor={COLORS.primary} />}
          ListEmptyComponent={<Text style={styles.empty}>No payslips available yet.</Text>}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  card: { backgroundColor: COLORS.white, borderRadius: RADIUS.md, padding: 16, ...SHADOWS.sm },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  period: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.text },
  net: { fontFamily: FONTS.bold, fontSize: 18, color: COLORS.success },
  row: { flexDirection: 'row', marginBottom: 12 },
  col: { flex: 1, alignItems: 'center' },
  colVal: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.text },
  colLabel: { fontFamily: FONTS.regular, fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },
  breakdown: { borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 10, gap: 4 },
  breakdownRow: { flexDirection: 'row', justifyContent: 'space-between' },
  breakdownLabel: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.textSecondary },
  breakdownVal: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.text },
  empty: { textAlign: 'center', color: COLORS.textSecondary, marginTop: 40, fontFamily: FONTS.regular },
  note: { fontFamily: FONTS.regular, fontSize: 11, color: COLORS.textSecondary, marginTop: 8 },
  shareBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 12, minHeight: 44, borderRadius: RADIUS.sm, borderWidth: 1, borderColor: COLORS.primary },
  shareText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.primary },
  taxLink: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginTop: 12, padding: 14, minHeight: 48, backgroundColor: COLORS.white, borderRadius: RADIUS.md, ...SHADOWS.sm },
  taxLinkText: { flex: 1, fontFamily: FONTS.medium, fontSize: 14, color: COLORS.text },
});
