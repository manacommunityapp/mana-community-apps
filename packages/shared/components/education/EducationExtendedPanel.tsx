import { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { educationService, type EducationRecord } from '@/services/educationService';
import { edStyles as s, val } from './educationStyles';
import { useEducationMutation } from './useEducationMutation';

interface Props {
  institutionId: number;
  mode: 'students' | 'attendance' | 'academics' | 'fees' | 'campus' | 'family' | 'ecosystem';
  branches: EducationRecord[];
  students: EducationRecord[];
  courses: EducationRecord[];
  years: EducationRecord[];
}

export function EducationExtendedPanel({ institutionId, mode, branches, students, courses, years }: Props) {
  const qc = useQueryClient();
  const bid = Number(branches[0]?.id ?? 0);
  const sid = Number(students[0]?.id ?? 0);
  const crs = Number(courses[0]?.id ?? 0);
  const yr = Number(years[0]?.id ?? 0);

  const [enqName, setEnqName] = useState('');
  const [enqPhone, setEnqPhone] = useState('');
  const [meritTitle, setMeritTitle] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [preActivities, setPreActivities] = useState('');
  const [pickupOtp, setPickupOtp] = useState('');
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveStart, setLeaveStart] = useState('');
  const [leaveEnd, setLeaveEnd] = useState('');
  const [staffUserId, setStaffUserId] = useState('');
  const [coDesc, setCoDesc] = useState('');
  const [examId, setExamId] = useState('');
  const [seatNum, setSeatNum] = useState('');
  const [stopRouteId, setStopRouteId] = useState('');
  const [stopName, setStopName] = useState('');
  const [ticketSubj, setTicketSubj] = useState('');
  const [tutorName, setTutorName] = useState('');
  const [tutorSubjects, setTutorSubjects] = useState('');
  const [revListingId, setRevListingId] = useState('');
  const [revNote, setRevNote] = useState('');

  const enqQ = useQuery({ queryKey: ['education', institutionId, 'enq'], queryFn: () => educationService.enquiries(institutionId), enabled: mode === 'students' && institutionId > 0, retry: false });
  const leavesQ = useQuery({ queryKey: ['education', institutionId, 'leaves'], queryFn: () => educationService.leaves(institutionId), enabled: mode === 'attendance' && institutionId > 0, retry: false });
  const coPoQ = useQuery({ queryKey: ['education', institutionId, 'co-po'], queryFn: () => educationService.coPoMappings(institutionId), enabled: mode === 'academics' && institutionId > 0, retry: false });
  const ticketsQ = useQuery({ queryKey: ['education', institutionId, 'tickets'], queryFn: () => educationService.tickets(institutionId), enabled: mode === 'family' && institutionId > 0, retry: false });
  const tutorsQ = useQuery({ queryKey: ['education', 'tutors'], queryFn: () => educationService.tutors(), enabled: mode === 'ecosystem', retry: false });

  const addEnq = useEducationMutation(() => educationService.createEnquiry(institutionId, { branchId: bid, ...(yr ? { academicYearId: yr } : {}), applicantName: enqName, phone: enqPhone }), 'Enquiry logged.');
  const addMerit = useEducationMutation(() => educationService.createMeritList(institutionId, { branchId: bid, academicYearId: yr, title: meritTitle, cutoffScore: 60, published: true }), 'Merit list created.');
  const saveMed = useEducationMutation(() => educationService.upsertMedical(institutionId, sid, { bloodGroup }), 'Medical record saved.');
  const savePre = useEducationMutation(() => educationService.logPreschool(institutionId, sid, { mealStatus: 'ATE_ALL', napMinutes: 45, activities: preActivities }), 'Pre-school log saved.');
  const genOtp = useMutation({ mutationFn: () => educationService.issuePickupOtp(institutionId, sid), onSuccess: (r) => Alert.alert('Pickup OTP', `Code: ${r.otp ?? ''}`), onError: (e: Error) => Alert.alert('Error', e.message) });
  const checkOtp = useEducationMutation(() => educationService.verifyPickupOtp(institutionId, sid, pickupOtp), 'Pickup verified.');
  const addLeave = useEducationMutation(() => educationService.createLeave(institutionId, { startsOn: leaveStart, endsOn: leaveEnd, reason: leaveReason }), 'Leave requested.');
  const markStaff = useEducationMutation(() => educationService.recordStaffAttendance(institutionId, { userId: Number(staffUserId), status: 'PRESENT' }), 'Staff marked present.');
  const addCo = useEducationMutation(() => educationService.createCourseOutcome(institutionId, crs, { code: 'CO1', description: coDesc }), 'CO added.');
  const issueHt = useEducationMutation(() => educationService.issueHallTicket(institutionId, Number(examId), { studentId: sid, hallNumber: 'A1', seatNumber: seatNum || '01' }), 'Hall ticket issued.');
  const genFines = useEducationMutation(() => educationService.generateCampusDues(institutionId, 10), 'Library overdue fines billed.');
  const addStop = useEducationMutation(() => educationService.addTransportStop(institutionId, Number(stopRouteId), { stopOrder: 1, stopName, monthlyFee: 500 }), 'Transport stop added.');
  const addTicket = useEducationMutation(() => educationService.createTicket(institutionId, { subject: ticketSubj, description: ticketSubj }), 'Support ticket created.');
  const addTutor = useEducationMutation(() => educationService.createTutor(institutionId, { displayName: tutorName, subjects: tutorSubjects, hourlyRate: 500 }), 'Tutor listed.');
  const addReview = useEducationMutation(() => educationService.reviewMarketplaceListing(Number(revListingId), { rating: 5, reviewText: revNote }), 'Review saved.');

  if (mode === 'students') {
    return (
      <View style={s.card}>
        <Text style={s.sectionTitle}>Enquiries ({(enqQ.data ?? []).length}), Medical, Pre-school & Pickup OTP</Text>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Enquiry applicant" value={enqName} onChangeText={setEnqName} />
          <TextInput style={[s.input, { width: 100 }]} placeholder="Phone" value={enqPhone} onChangeText={setEnqPhone} />
          <Pressable style={s.btn} disabled={!bid || !enqName} onPress={() => addEnq.mutate()}><Text style={s.btnText}>+ Enq</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Merit list title" value={meritTitle} onChangeText={setMeritTitle} />
          <Pressable style={s.btnOutline} disabled={!bid || !yr || !meritTitle} onPress={() => addMerit.mutate()}><Text style={s.btnOutlineText}>Merit</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { width: 85 }]} placeholder="Blood" value={bloodGroup} onChangeText={setBloodGroup} />
          <Pressable style={s.btnOutline} disabled={!sid || !bloodGroup} onPress={() => saveMed.mutate()}><Text style={s.btnOutlineText}>Medical</Text></Pressable>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Pre-school activities" value={preActivities} onChangeText={setPreActivities} />
          <Pressable style={s.btnOutline} disabled={!sid || !preActivities} onPress={() => savePre.mutate()}><Text style={s.btnOutlineText}>Log</Text></Pressable>
        </View>
        <View style={s.row}>
          <Pressable style={s.btn} disabled={!sid} onPress={() => genOtp.mutate()}><Text style={s.btnText}>Issue OTP</Text></Pressable>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Verify 6-digit OTP" keyboardType="numeric" value={pickupOtp} onChangeText={setPickupOtp} />
          <Pressable style={s.btnOutline} disabled={!sid || !pickupOtp} onPress={() => checkOtp.mutate()}><Text style={s.btnOutlineText}>Verify</Text></Pressable>
        </View>
      </View>
    );
  }
  if (mode === 'attendance') {
    return (
      <View style={s.card}>
        <Text style={s.sectionTitle}>Leaves ({(leavesQ.data ?? []).length}) & Staff Attendance</Text>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="From YYYY-MM-DD" value={leaveStart} onChangeText={setLeaveStart} />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="To YYYY-MM-DD" value={leaveEnd} onChangeText={setLeaveEnd} />
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Leave reason" value={leaveReason} onChangeText={setLeaveReason} />
          <Pressable style={s.btn} disabled={!leaveStart || !leaveEnd || !leaveReason} onPress={() => addLeave.mutate()}><Text style={s.btnText}>Request</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Staff user ID" keyboardType="numeric" value={staffUserId} onChangeText={setStaffUserId} />
          <Pressable style={s.btnOutline} disabled={!staffUserId} onPress={() => markStaff.mutate()}><Text style={s.btnOutlineText}>Mark staff</Text></Pressable>
        </View>
      </View>
    );
  }
  if (mode === 'academics') {
    return (
      <View style={s.card}>
        <Text style={s.sectionTitle}>OBE ({(coPoQ.data ?? []).length}) & Hall Tickets</Text>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="CO1 description" value={coDesc} onChangeText={setCoDesc} />
          <Pressable style={s.btnOutline} disabled={!crs || !coDesc} onPress={() => addCo.mutate()}><Text style={s.btnOutlineText}>Add CO</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { width: 80 }]} placeholder="Exam ID" keyboardType="numeric" value={examId} onChangeText={setExamId} />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Seat #" value={seatNum} onChangeText={setSeatNum} />
          <Pressable style={s.btn} disabled={!examId || !sid} onPress={() => issueHt.mutate()}><Text style={s.btnText}>Hall ticket</Text></Pressable>
        </View>
      </View>
    );
  }
  if (mode === 'fees') {
    return (
      <View style={s.card}>
        <Text style={s.sectionTitle}>Recurring Campus Fine Billing</Text>
        <Pressable style={s.btnOutline} onPress={() => genFines.mutate()}><Text style={s.btnOutlineText}>Generate overdue library fine invoices</Text></Pressable>
      </View>
    );
  }
  if (mode === 'campus') {
    return (
      <View style={s.card}>
        <Text style={s.sectionTitle}>Transport Route Stops</Text>
        <View style={s.row}>
          <TextInput style={[s.input, { width: 85 }]} placeholder="Route ID" keyboardType="numeric" value={stopRouteId} onChangeText={setStopRouteId} />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Stop name" value={stopName} onChangeText={setStopName} />
          <Pressable style={s.btnOutline} disabled={!stopRouteId || !stopName} onPress={() => addStop.mutate()}><Text style={s.btnOutlineText}>Add stop</Text></Pressable>
        </View>
      </View>
    );
  }
  if (mode === 'family') {
    return (
      <View style={s.card}>
        <Text style={s.sectionTitle}>Support Tickets ({(ticketsQ.data ?? []).length})</Text>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Ticket subject" value={ticketSubj} onChangeText={setTicketSubj} />
          <Pressable style={s.btn} disabled={!institutionId || !ticketSubj} onPress={() => addTicket.mutate()}><Text style={s.btnText}>Raise</Text></Pressable>
        </View>
      </View>
    );
  }
  return (
    <View style={s.card}>
      <Text style={s.sectionTitle}>Tutors ({(tutorsQ.data ?? []).length}) & Listing Reviews</Text>
      <View style={s.row}>
        <TextInput style={[s.input, { flex: 1 }]} placeholder="Tutor name" value={tutorName} onChangeText={setTutorName} />
        <TextInput style={[s.input, { flex: 1 }]} placeholder="Subjects" value={tutorSubjects} onChangeText={setTutorSubjects} />
        <Pressable style={s.btn} disabled={!institutionId || !tutorName || !tutorSubjects} onPress={() => addTutor.mutate()}><Text style={s.btnText}>List</Text></Pressable>
      </View>
      <View style={s.row}>
        <TextInput style={[s.input, { width: 85 }]} placeholder="List ID" keyboardType="numeric" value={revListingId} onChangeText={setRevListingId} />
        <TextInput style={[s.input, { flex: 1 }]} placeholder="5-star review" value={revNote} onChangeText={setRevNote} />
        <Pressable style={s.btnOutline} disabled={!revListingId} onPress={() => addReview.mutate()}><Text style={s.btnOutlineText}>Review</Text></Pressable>
      </View>
      {(tutorsQ.data ?? []).slice(0, 2).map((t) => <View key={t.id} style={s.itemRow}><Text style={s.itemText}>{val(t, 'display_name')} · {val(t, 'subjects')}</Text></View>)}
    </View>
  );
}
