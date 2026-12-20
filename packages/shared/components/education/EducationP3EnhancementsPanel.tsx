import { useState } from 'react';
import { Alert, Linking, Pressable, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { educationService, type EducationRecord } from '@/services/educationService';
import { edStyles as s, val } from './educationStyles';
import { useEducationMutation } from './useEducationMutation';

interface Props {
  institutionId: number;
  mode: 'overview' | 'academics' | 'ecosystem';
  students?: EducationRecord[];
  sections?: EducationRecord[];
}

export function EducationP3EnhancementsPanel({ institutionId, mode, students = [], sections = [] }: Props) {
  const qc = useQueryClient();
  const [seatExamId, setSeatExamId] = useState('');
  const [roomsCsv, setRoomsCsv] = useState('Hall-A,Hall-B');
  const [omrKey, setOmrKey] = useState('1:A,2:B,3:C,4:D');
  const [omrResp, setOmrResp] = useState('1:A,2:B,3:C,4:D');
  const [reportId, setReportId] = useState('');
  const [narrative, setNarrative] = useState('');
  const [modTargetId, setModTargetId] = useState('');
  const [modReason, setModReason] = useState('');
  const [listingId, setListingId] = useState('');
  const [commerceProductId, setCommerceProductId] = useState('');

  const sec = Number(sections[0]?.id ?? 0);
  const stu = Number(students[0]?.id ?? 0);

  const trendsQ = useQuery({
    queryKey: ['education', institutionId, 'trends'],
    queryFn: () => educationService.reportsTrends(institutionId, 30),
    enabled: institutionId > 0 && mode === 'overview',
    retry: false,
  });
  const examsQ = useQuery({
    queryKey: ['education', institutionId, 'exams', sec],
    queryFn: () => educationService.examinations(institutionId, sec),
    enabled: institutionId > 0 && mode === 'academics' && sec > 0,
    retry: false,
  });
  const activeExamId = Number(seatExamId || examsQ.data?.[0]?.id || 0);
  const seatingQ = useQuery({
    queryKey: ['education', institutionId, 'seating', activeExamId],
    queryFn: () => educationService.seatingAllocations(institutionId, activeExamId),
    enabled: institutionId > 0 && mode === 'academics' && activeExamId > 0,
    retry: false,
  });
  const modQ = useQuery({
    queryKey: ['education', institutionId, 'moderation'],
    queryFn: () => educationService.moderationReports(institutionId),
    enabled: institutionId > 0 && mode === 'ecosystem',
    retry: false,
  });

  const parsePairs = (csv: string) => {
    const out: Record<string, string> = {};
    for (const part of csv.split(',')) {
      const [k, v] = part.split(':').map((x) => x.trim());
      if (k && v) out[k] = v;
    }
    return out;
  };

  const assignSeats = useEducationMutation(() => educationService.autoAssignSeating(institutionId, activeExamId, { roomsCsv, seatsPerRoom: 30 }), 'Seating allocated.');
  const evalOmr = useEducationMutation(() => educationService.evaluateOmrBatch(institutionId, activeExamId, { answerKey: parsePairs(omrKey), sheets: [{ studentId: stu, responses: parsePairs(omrResp) }] }), 'OMR graded.');
  const explainRc = useMutation({
    mutationFn: () => educationService.explainReportCard(institutionId, stu, Number(reportId), {}),
    onSuccess: (r) => setNarrative(String(r.narrative ?? '')),
    onError: (e: Error) => Alert.alert('Error', e.message),
  });
  const fileReport = useEducationMutation(() => educationService.createModerationReport({ targetType: 'NETWORK_POST', targetId: Number(modTargetId), reason: modReason }), 'Reported.');
  const resolveReport = useEducationMutation<number>((id) => educationService.reviewModerationReport(institutionId, id, { status: 'RESOLVED', hideTarget: true }), 'Report resolved.');
  const linkCommerce = useEducationMutation(() => educationService.linkListingToCommerce(institutionId, Number(listingId), Number(commerceProductId)), 'Commerce product linked.');

  if (mode === 'overview') {
    const cohorts = (trendsQ.data?.cohortExams as EducationRecord[] | undefined) ?? [];
    const monthly = (trendsQ.data?.financeMonthly as EducationRecord[] | undefined) ?? [];
    return (
      <View style={s.card}>
        <Text style={s.sectionTitle}>Time-Series & Cohort Trends</Text>
        {monthly.slice(0, 3).map((m) => (
          <View key={String(m.month)} style={s.itemRow}>
            <Text style={s.itemText}>{val(m, 'month')}: ₹{val(m, 'collected')} / ₹{val(m, 'invoiced')}</Text>
          </View>
        ))}
        {cohorts.slice(0, 4).map((c) => (
          <View key={String(c.section_id)} style={s.itemRow}>
            <Text style={s.itemText}>{val(c, 'class_name')} · {val(c, 'section_name')}</Text>
            <Text style={s.muted}>{val(c, 'avg_percent')}%</Text>
          </View>
        ))}
        {!monthly.length && !cohorts.length && <Text style={s.muted}>No historical trend records yet.</Text>}
      </View>
    );
  }

  if (mode === 'academics') {
    return (
      <View style={s.card}>
        <Text style={s.sectionTitle}>Seating ({(seatingQ.data ?? []).length}), OMR & Report Explainer</Text>
        <View style={s.row}>
          <TextInput style={[s.input, { width: 80 }]} placeholder="Exam ID" keyboardType="numeric" value={seatExamId} onChangeText={setSeatExamId} />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Rooms CSV" value={roomsCsv} onChangeText={setRoomsCsv} />
          <Pressable style={s.btn} disabled={!activeExamId} onPress={() => assignSeats.mutate()}><Text style={s.btnText}>Seat</Text></Pressable>
        </View>
        {activeExamId > 0 && (
          <Pressable style={s.btnOutline} onPress={() => Linking.openURL(educationService.seatingChartPdfUrl(institutionId, activeExamId))}>
            <Text style={s.btnOutlineText}>Open Seating Chart PDF</Text>
          </Pressable>
        )}
        <TextInput style={s.input} placeholder="OMR key (1:A,2:B...)" value={omrKey} onChangeText={setOmrKey} />
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Student sheet (1:A...)" value={omrResp} onChangeText={setOmrResp} />
          <Pressable style={s.btnOutline} disabled={!activeExamId || !stu} onPress={() => evalOmr.mutate()}><Text style={s.btnOutlineText}>OMR Grade</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Report ID to explain" keyboardType="numeric" value={reportId} onChangeText={setReportId} />
          <Pressable style={s.btn} disabled={!stu || !reportId} onPress={() => explainRc.mutate()}><Text style={s.btnText}>Explain</Text></Pressable>
        </View>
        {narrative ? <View style={s.notice}><Text style={s.itemText}>{narrative}</Text></View> : null}
      </View>
    );
  }

  return (
    <View style={s.card}>
      <Text style={s.sectionTitle}>Moderation ({(modQ.data ?? []).length}) & Commerce Bridge</Text>
      <View style={s.row}>
        <TextInput style={[s.input, { width: 85 }]} placeholder="Post ID" keyboardType="numeric" value={modTargetId} onChangeText={setModTargetId} />
        <TextInput style={[s.input, { flex: 1 }]} placeholder="Reason" value={modReason} onChangeText={setModReason} />
        <Pressable style={s.btn} disabled={!modTargetId || !modReason} onPress={() => fileReport.mutate()}><Text style={s.btnText}>Report</Text></Pressable>
      </View>
      {(modQ.data ?? []).slice(0, 3).map((r) => (
        <View key={String(r.id)} style={s.itemRow}>
          <Text style={s.itemText}>#{val(r, 'target_id')} · {val(r, 'reason')}</Text>
          {val(r, 'status') === 'OPEN' && <Pressable onPress={() => resolveReport.mutate(Number(r.id))}><Text style={{ color: '#DC2626', fontWeight: '700' }}>Hide</Text></Pressable>}
        </View>
      ))}
      <View style={s.row}>
        <TextInput style={[s.input, { flex: 1 }]} placeholder="Listing ID" keyboardType="numeric" value={listingId} onChangeText={setListingId} />
        <TextInput style={[s.input, { flex: 1 }]} placeholder="Commerce ID" keyboardType="numeric" value={commerceProductId} onChangeText={setCommerceProductId} />
        <Pressable style={s.btnOutline} disabled={!listingId || !commerceProductId} onPress={() => linkCommerce.mutate()}><Text style={s.btnOutlineText}>Link</Text></Pressable>
      </View>
    </View>
  );
}
