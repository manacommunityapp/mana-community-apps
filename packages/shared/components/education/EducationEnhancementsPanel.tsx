import { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { educationService, type EducationRecord } from '@/services/educationService';
import { edStyles as s, val } from './educationStyles';
import { useEducationMutation } from './useEducationMutation';

interface Props {
  institutionId: number;
  mode: 'students' | 'attendance' | 'academics' | 'fees' | 'family' | 'ecosystem';
  branches: EducationRecord[];
  students: EducationRecord[];
  courses: EducationRecord[];
  years: EducationRecord[];
  sections: EducationRecord[];
}

export function EducationEnhancementsPanel({ institutionId, mode, branches, students, courses, years, sections }: Props) {
  const router = useRouter();
  const qc = useQueryClient();
  const bid = Number(branches[0]?.id ?? 0);
  const sid = Number(students[0]?.id ?? 0);
  const crs = Number(courses[0]?.id ?? 0);
  const yr = Number(years[0]?.id ?? 0);
  const sec = Number(sections[0]?.id ?? 0);

  const [delegateName, setDelegateName] = useState('');
  const [delegatePhone, setDelegatePhone] = useState('');
  const [subEntryId, setSubEntryId] = useState('');
  const [subTeacherId, setSubTeacherId] = useState('');
  const [draftTopic, setDraftTopic] = useState('');
  const [pdfId, setPdfId] = useState('');
  const [recName, setRecName] = useState('Monthly Bus Fee');
  const [recAmount, setRecAmount] = useState('1500');
  const [dunningRuleName, setDunningRuleName] = useState('7-Day Late Fee');
  const [mentorId, setMentorId] = useState('');
  const [mentorTopic, setMentorTopic] = useState('');
  const [endowTitle, setEndowTitle] = useState('');
  const [pledgeCampId, setPledgeCampId] = useState('');
  const [sportBridgeName, setSportBridgeName] = useState('');
  const [eventBridgeTitle, setEventBridgeTitle] = useState('');

  const delegatesQ = useQuery({ queryKey: ['education', institutionId, 'delegates', sid], queryFn: () => educationService.pickupDelegates(institutionId, sid), enabled: (mode === 'students' || mode === 'family') && sid > 0, retry: false });
  const subsQ = useQuery({ queryKey: ['education', institutionId, 'substitutions'], queryFn: () => educationService.substitutions(institutionId), enabled: mode === 'attendance' && institutionId > 0, retry: false });
  const plansQ = useQuery({ queryKey: ['education', institutionId, 'rec-plans'], queryFn: () => educationService.recurringPlans(institutionId), enabled: mode === 'fees' && institutionId > 0, retry: false });
  const endowQ = useQuery({ queryKey: ['education', 'public-endowments'], queryFn: () => educationService.publicEndowments(), enabled: mode === 'ecosystem', retry: false });
  const bridgedSportsQ = useQuery({ queryKey: ['education', institutionId, 'bridged-sports'], queryFn: () => educationService.bridgedSportsTournaments(institutionId), enabled: mode === 'ecosystem' && institutionId > 0, retry: false });
  const bridgedEventsQ = useQuery({ queryKey: ['education', institutionId, 'bridged-events'], queryFn: () => educationService.bridgedCommunityEvents(institutionId), enabled: mode === 'ecosystem' && institutionId > 0, retry: false });

  const refresh = () => qc.invalidateQueries({ queryKey: ['education'] });

  const toggleOtpStrict = useEducationMutation(() => educationService.upsertSafetyControls(institutionId, sid, { requirePickupOtp: true, directoryVisible: false, photoReleaseConsent: false }), 'Strict minor-safety defaults applied.');
  const addDel = useEducationMutation(() => educationService.addPickupDelegate(institutionId, sid, { delegateName, phone: delegatePhone, relationship: 'GUARDIAN' }), 'Pickup delegate saved.');
  const assignSub = useEducationMutation(() => educationService.assignSubstitution(institutionId, { timetableEntryId: Number(subEntryId), substituteTeacherUserId: Number(subTeacherId), substitutionDate: new Date().toISOString().slice(0, 10) }), 'Substitute teacher assigned.');
  const genMcqs = useMutation({ mutationFn: () => educationService.draftMcqs(institutionId, crs, { topic: draftTopic, count: 3, autoSave: true }), onSuccess: async (r) => { Alert.alert('MCQs Saved', `Mode: ${r.generationMode}`); await refresh(); }, onError: (e: Error) => Alert.alert('Error', e.message) });
  const genLp = useMutation({ mutationFn: () => educationService.draftLessonPlan(institutionId, crs, { topic: draftTopic, branchId: bid, sectionId: sec, academicYearId: yr, lessonDate: new Date().toISOString().slice(0, 10), autoSave: true }), onSuccess: async (r) => { Alert.alert('Lesson Plan Saved', `Mode: ${r.generationMode}`); await refresh(); }, onError: (e: Error) => Alert.alert('Error', e.message) });
  const fetchReceiptPdf = useEducationMutation(() => educationService.invoiceReceiptPdf(institutionId, Number(pdfId)), 'PDF receipt fetched successfully.');
  const fetchReportPdf = useEducationMutation(() => educationService.reportCardPdf(institutionId, sid, Number(pdfId)), 'Report Card PDF fetched successfully.');
  const addRecPlan = useEducationMutation(() => educationService.createRecurringPlan(institutionId, { chargeType: 'TRANSPORT', name: recName, amount: Number(recAmount || 0) }), 'Recurring billing plan created.');
  const genRec = useEducationMutation(() => educationService.generateRecurringBilling(institutionId, { billingPeriod: new Date().toISOString().slice(0, 7) }), 'Monthly recurring invoices generated.');
  const addDun = useEducationMutation(() => educationService.createDunningRule(institutionId, { name: dunningRuleName, graceDays: 7, lateFeeFlat: 100, lateFeePercent: 2 }), 'Dunning rule saved.');
  const runDun = useEducationMutation(() => educationService.runDunning(institutionId), 'Overdue dunning notifications sent.');
  const bookMentor = useEducationMutation(() => educationService.requestMentorship(institutionId, Number(mentorId), { topic: mentorTopic, scheduledAt: '2026-12-10T10:00:00Z' }), 'Mentorship session requested.');
  const addEndow = useEducationMutation(() => educationService.createEndowment(institutionId, { title: endowTitle, description: endowTitle, goalAmount: 500000 }), 'Endowment campaign created.');
  const pledgeEndow = useEducationMutation(() => educationService.pledgeEndowment(Number(pledgeCampId), { amount: 2500 }), 'Pledge recorded.');
  const bridgeSport = useEducationMutation(() => educationService.linkOrCreateSportsTournament(institutionId, { name: sportBridgeName, division: 'INTER_SCHOOL', eventDateStart: new Date().toISOString().slice(0, 10) }), 'Tournament created in Mana Sports.');
  const bridgeEvent = useEducationMutation(() => educationService.linkOrCreateCommunityEvent(institutionId, { title: eventBridgeTitle, eventCategory: 'ANNUAL_DAY', startDate: new Date().toISOString().slice(0, 10) }), 'Event created in Mana Events.');

  if (mode === 'students' || mode === 'family') {
    return (
      <View style={s.card}>
        <Text style={s.sectionTitle}>Minor Safety & Pickup Delegates ({(delegatesQ.data ?? []).length})</Text>
        <Pressable style={s.btnOutline} disabled={!sid} onPress={() => toggleOtpStrict.mutate()}><Text style={s.btnOutlineText}>Enforce strict Pickup OTP & private directory</Text></Pressable>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Delegate name" value={delegateName} onChangeText={setDelegateName} />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Phone" value={delegatePhone} onChangeText={setDelegatePhone} />
          <Pressable style={s.btn} disabled={!sid || !delegateName || !delegatePhone} onPress={() => addDel.mutate()}><Text style={s.btnText}>Add</Text></Pressable>
        </View>
        {(delegatesQ.data ?? []).slice(0, 2).map((d) => <View key={d.id} style={s.itemRow}><Text style={s.itemText}>{val(d, 'delegate_name')} · {val(d, 'phone')}</Text></View>)}
      </View>
    );
  }
  if (mode === 'attendance') {
    return (
      <View style={s.card}>
        <Text style={s.sectionTitle}>Substitute Teacher Swaps ({(subsQ.data ?? []).length})</Text>
        <View style={s.row}>
          <TextInput style={[s.input, { width: 95 }]} placeholder="Entry ID" keyboardType="numeric" value={subEntryId} onChangeText={setSubEntryId} />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Substitute Teacher User ID" keyboardType="numeric" value={subTeacherId} onChangeText={setSubTeacherId} />
          <Pressable style={s.btn} disabled={!subEntryId || !subTeacherId} onPress={() => assignSub.mutate()}><Text style={s.btnText}>Assign</Text></Pressable>
        </View>
      </View>
    );
  }
  if (mode === 'academics') {
    return (
      <View style={s.card}>
        <Text style={s.sectionTitle}>AI/Template Drafting & Official PDF Downloads</Text>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Topic to draft MCQs / Lesson plan" value={draftTopic} onChangeText={setDraftTopic} />
          <Pressable style={s.btn} disabled={!crs || !draftTopic} onPress={() => genMcqs.mutate()}><Text style={s.btnText}>MCQs</Text></Pressable>
          <Pressable style={s.btnOutline} disabled={!crs || !draftTopic || !sec || !yr || !bid} onPress={() => genLp.mutate()}><Text style={s.btnOutlineText}>Lesson</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Report Card ID for PDF" keyboardType="numeric" value={pdfId} onChangeText={setPdfId} />
          <Pressable style={s.btnOutline} disabled={!sid || !pdfId} onPress={() => fetchReportPdf.mutate()}><Text style={s.btnOutlineText}>Report PDF</Text></Pressable>
        </View>
      </View>
    );
  }
  if (mode === 'fees') {
    return (
      <View style={s.card}>
        <Text style={s.sectionTitle}>Recurring Billing ({(plansQ.data ?? []).length}), Dunning & Receipt PDF</Text>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Plan name" value={recName} onChangeText={setRecName} />
          <TextInput style={[s.input, { width: 85 }]} placeholder="Amount" keyboardType="numeric" value={recAmount} onChangeText={setRecAmount} />
          <Pressable style={s.btn} onPress={() => addRecPlan.mutate()}><Text style={s.btnText}>Add Plan</Text></Pressable>
        </View>
        <View style={s.row}>
          <Pressable style={s.btnOutline} onPress={() => genRec.mutate()}><Text style={s.btnOutlineText}>Run Monthly Billing</Text></Pressable>
          <Pressable style={s.btnOutline} onPress={() => runDun.mutate()}><Text style={s.btnOutlineText}>Run Overdue Dunning</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Dunning rule name" value={dunningRuleName} onChangeText={setDunningRuleName} />
          <Pressable style={s.btnOutline} onPress={() => addDun.mutate()}><Text style={s.btnOutlineText}>Save Rule</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Fee Invoice ID for PDF" keyboardType="numeric" value={pdfId} onChangeText={setPdfId} />
          <Pressable style={s.btnOutline} disabled={!pdfId} onPress={() => fetchReceiptPdf.mutate()}><Text style={s.btnOutlineText}>Receipt PDF</Text></Pressable>
        </View>
      </View>
    );
  }
  return (
    <View style={{ gap: 10 }}>
      <View style={s.card}>
        <Text style={s.sectionTitle}>Mana Sports & Events Bridge ({(bridgedSportsQ.data ?? []).length} sports · {(bridgedEventsQ.data ?? []).length} events)</Text>
        <Text style={s.muted}>Uses Mana&apos;s existing Sports tournaments &amp; Events/Ticketing modules.</Text>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="New Inter-School Sports Tournament" value={sportBridgeName} onChangeText={setSportBridgeName} />
          <Pressable style={s.btn} disabled={!institutionId || !sportBridgeName} onPress={() => bridgeSport.mutate()}><Text style={s.btnText}>Create</Text></Pressable>
          <Pressable style={s.btnOutline} onPress={() => router.push('/sports/tournaments' as any)}><Text style={s.btnOutlineText}>Sports →</Text></Pressable>
        </View>
        {(bridgedSportsQ.data ?? []).slice(0, 2).map((t) => (
          <Pressable key={t.id} style={s.itemRow} onPress={() => router.push(`/sports/tournament/${t.sports_tournament_id}` as any)}>
            <Text style={s.itemText}>{val(t, 'tournament_name')} · {val(t, 'division')}</Text>
            <Text style={s.btnOutlineText}>Open →</Text>
          </Pressable>
        ))}
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="New Annual Day / Cultural Fest" value={eventBridgeTitle} onChangeText={setEventBridgeTitle} />
          <Pressable style={s.btn} disabled={!institutionId || !eventBridgeTitle} onPress={() => bridgeEvent.mutate()}><Text style={s.btnText}>Create</Text></Pressable>
          <Pressable style={s.btnOutline} onPress={() => router.push('/tabs/events' as any)}><Text style={s.btnOutlineText}>Events →</Text></Pressable>
        </View>
        {(bridgedEventsQ.data ?? []).slice(0, 2).map((ev) => (
          <Pressable key={ev.id} style={s.itemRow} onPress={() => router.push('/tabs/events' as any)}>
            <Text style={s.itemText}>{val(ev, 'title')} · {val(ev, 'event_category')} ({val(ev, 'registrations_count')} reg)</Text>
            <Text style={s.btnOutlineText}>Tickets →</Text>
          </Pressable>
        ))}
      </View>
      <View style={s.card}>
        <Text style={s.sectionTitle}>Mentorship &amp; Alumni Endowments ({(endowQ.data ?? []).length})</Text>
        <View style={s.row}>
          <TextInput style={[s.input, { width: 90 }]} placeholder="Alumni ID" keyboardType="numeric" value={mentorId} onChangeText={setMentorId} />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Mentorship topic" value={mentorTopic} onChangeText={setMentorTopic} />
          <Pressable style={s.btn} disabled={!mentorId || !mentorTopic} onPress={() => bookMentor.mutate()}><Text style={s.btnText}>Book</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Endowment fund title" value={endowTitle} onChangeText={setEndowTitle} />
          <Pressable style={s.btnOutline} disabled={!endowTitle} onPress={() => addEndow.mutate()}><Text style={s.btnOutlineText}>Launch</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Campaign ID to pledge INR 2,500" keyboardType="numeric" value={pledgeCampId} onChangeText={setPledgeCampId} />
          <Pressable style={s.btn} disabled={!pledgeCampId} onPress={() => pledgeEndow.mutate()}><Text style={s.btnText}>Pledge</Text></Pressable>
        </View>
      </View>
    </View>
  );
}
