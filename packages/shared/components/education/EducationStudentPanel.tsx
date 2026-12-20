import { useState } from 'react';
import { Alert, Linking, Pressable, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { educationService, type EducationRecord } from '@/services/educationService';
import { edStyles as s, val } from './educationStyles';
import { useEducationMutation } from './useEducationMutation';
import { EducationS3UploadPicker } from './EducationS3UploadPicker';

interface Props {
  institutionId: number;
  communityId?: number;
  students: EducationRecord[];
  branches: EducationRecord[];
  sections: EducationRecord[];
  years: EducationRecord[];
  courses: EducationRecord[];
}

export function EducationStudentPanel({ institutionId, communityId = 0, students, branches, sections, years, courses }: Props) {
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState(0);
  const sid = selectedId || Number(students[0]?.id ?? 0);
  const [guardianId, setGuardianId] = useState('');
  const [relationship, setRelationship] = useState('PARENT');
  const [phone, setPhone] = useState('');
  const [emergencyName, setEmergencyName] = useState('');
  const [docMediaId, setDocMediaId] = useState('');
  const [docName, setDocName] = useState('');
  const [reviewDocId, setReviewDocId] = useState('');
  const [verifyToken, setVerifyToken] = useState('');
  const [recordTitle, setRecordTitle] = useState('');
  const [recordGrade, setRecordGrade] = useState('');
  const [transferForm, setTransferForm] = useState({ branchId: '', sectionId: '', academicYearId: '', reason: '' });
  const [accountUserId, setAccountUserId] = useState('');

  const profileQ = useQuery({ queryKey: ['education', institutionId, 'student', sid], queryFn: () => educationService.studentProfile(institutionId, sid), enabled: sid > 0, retry: false });
  const guardiansQ = useQuery({ queryKey: ['education', institutionId, 'guardians', sid], queryFn: () => educationService.guardians(institutionId, sid), enabled: sid > 0, retry: false });
  const idCardQ = useQuery({ queryKey: ['education', institutionId, 'id-card', sid], queryFn: () => educationService.idCard(institutionId, sid), enabled: sid > 0, retry: false });
  const docsQ = useQuery({ queryKey: ['education', institutionId, 'docs', sid], queryFn: () => educationService.documents(institutionId, sid), enabled: sid > 0, retry: false });
  const histQ = useQuery({ queryKey: ['education', institutionId, 'att-hist', sid], queryFn: () => educationService.attendance(institutionId, sid), enabled: sid > 0, retry: false });
  const attAuditQ = useQuery({ queryKey: ['education', institutionId, 'att-audit', sid], queryFn: () => educationService.attendanceAudit(institutionId, sid), enabled: sid > 0, retry: false });
  const acadQ = useQuery({ queryKey: ['education', institutionId, 'acad-hist', sid], queryFn: () => educationService.academicHistory(institutionId, sid), enabled: sid > 0, retry: false });
  const transferQ = useQuery({ queryKey: ['education', institutionId, 'transfer-hist', sid], queryFn: () => educationService.transferHistory(institutionId, sid), enabled: sid > 0, retry: false });

  const refresh = () => qc.invalidateQueries({ queryKey: ['education'] });

  const updateProfile = useEducationMutation(() => educationService.updateStudentProfile(institutionId, sid, { ...(phone ? { phone } : {}), ...(emergencyName ? { emergencyContactName: emergencyName } : {}) }), 'Student profile updated.');
  const addGuardian = useEducationMutation(() => educationService.addGuardian(institutionId, sid, { guardianUserId: Number(guardianId), relationship }), 'Guardian linked.');
  const acceptConsent = useEducationMutation(() => educationService.guardianConsent(institutionId, sid, Number(guardianId), 'ACCEPT'), 'Guardian consent accepted.');
  const issueCard = useMutation({
    mutationFn: () => educationService.issueIdCard(institutionId, sid, {}),
    onSuccess: async (res) => { Alert.alert('ID Card Issued', `Token: ${res.verificationToken ?? ''}`); await refresh(); },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });
  const revokeCard = useEducationMutation(() => educationService.revokeIdCard(institutionId, sid), 'ID card revoked.');
  const verifyCard = useMutation({
    mutationFn: () => educationService.verifyIdCard(verifyToken),
    onSuccess: (res) => Alert.alert('Verified', `${val(res, 'given_name')} (${val(res, 'institution_name')})`),
    onError: (e: Error) => Alert.alert('Invalid', e.message),
  });
  const attachDoc = useEducationMutation(() => educationService.attachDocument(institutionId, sid, { mediaId: docMediaId, documentType: 'RECORD', displayName: docName, guardianVisible: true }), 'Document attached.');
  const approveDoc = useEducationMutation(() => educationService.reviewDocument(institutionId, Number(reviewDocId), { status: 'APPROVED' }), 'Document approved.');
  const addRecord = useEducationMutation(() => educationService.addAcademicRecord(institutionId, sid, {
    academicYearId: Number(years[0]?.id), ...(courses[0]?.id ? { courseId: Number(courses[0].id) } : {}), recordType: 'GRADE', title: recordTitle, grade: recordGrade || undefined,
  }), 'Academic record saved.');
  const transfer = useEducationMutation(() => educationService.transfer(institutionId, sid, {
    branchId: Number(transferForm.branchId || branches[0]?.id),
    sectionId: Number(transferForm.sectionId || sections[0]?.id),
    academicYearId: Number(transferForm.academicYearId || years[0]?.id),
    reason: transferForm.reason,
  }), 'Student transferred.');
  const linkAcc = useEducationMutation(() => educationService.linkStudentAccount(institutionId, sid, Number(accountUserId)), 'Student account linked.');

  if (!students.length) return null;

  return (
    <View style={{ gap: 12 }}>
      <View style={s.card}>
        <Text style={s.sectionTitle}>Student profile & family links</Text>
        <View style={s.row}>
          {students.slice(0, 6).map((st) => (
            <Pressable key={st.id} onPress={() => setSelectedId(Number(st.id))} style={[s.chip, sid === Number(st.id) && s.chipActive]}>
              <Text style={[s.chipText, sid === Number(st.id) && s.chipTextActive]}>{val(st, 'given_name', 'givenName')}</Text>
            </Pressable>
          ))}
        </View>
        {profileQ.data && <Text style={s.muted}>Code {val(profileQ.data, 'student_code')} · Phone {val(profileQ.data, 'phone')} · Emergency {val(profileQ.data, 'emergency_contact_name')}</Text>}
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Phone" value={phone} onChangeText={setPhone} />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Emergency name" value={emergencyName} onChangeText={setEmergencyName} />
          <Pressable style={s.btnOutline} disabled={!phone && !emergencyName} onPress={() => updateProfile.mutate()}><Text style={s.btnOutlineText}>Save</Text></Pressable>
        </View>
        <Text style={s.muted}>Guardians: {(guardiansQ.data ?? []).length} · Docs: {(docsQ.data ?? []).length} · Attendance: {(histQ.data ?? []).length} · Records: {(acadQ.data ?? []).length} · Transfers: {(transferQ.data ?? []).length}</Text>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Guardian user ID" keyboardType="numeric" value={guardianId} onChangeText={setGuardianId} />
          <TextInput style={[s.input, { width: 100 }]} placeholder="Role" value={relationship} onChangeText={setRelationship} />
        </View>
        <View style={s.row}>
          <Pressable style={s.btn} disabled={!guardianId} onPress={() => addGuardian.mutate()}><Text style={s.btnText}>Link guardian</Text></Pressable>
          <Pressable style={s.btnOutline} disabled={!guardianId} onPress={() => acceptConsent.mutate()}><Text style={s.btnOutlineText}>Accept consent</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Link student user ID" keyboardType="numeric" value={accountUserId} onChangeText={setAccountUserId} />
          <Pressable style={s.btnOutline} disabled={!accountUserId} onPress={() => linkAcc.mutate()}><Text style={s.btnOutlineText}>Link account</Text></Pressable>
        </View>
      </View>

      <View style={s.card}>
        <Text style={s.sectionTitle}>Digital ID card, Documents & Records</Text>
        <Text style={s.muted}>{idCardQ.data ? `Active card ${val(idCardQ.data, 'card_number')}` : 'No active ID card'}</Text>
        <View style={s.row}>
          <Pressable style={s.btn} onPress={() => issueCard.mutate()}><Text style={s.btnText}>Issue card</Text></Pressable>
          <Pressable style={s.btnOutline} disabled={!idCardQ.data} onPress={() => Linking.openURL(educationService.studentIdCardPdfUrl(institutionId, sid))}><Text style={s.btnOutlineText}>ID PDF</Text></Pressable>
          <Pressable style={s.btnOutline} onPress={() => revokeCard.mutate()}><Text style={s.btnOutlineText}>Revoke</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Verify card token" value={verifyToken} onChangeText={setVerifyToken} />
          <Pressable style={s.btnOutline} disabled={!verifyToken} onPress={() => verifyCard.mutate()}><Text style={s.btnOutlineText}>Verify</Text></Pressable>
        </View>
        <EducationS3UploadPicker
          communityId={communityId}
          moduleId={`student-${sid}`}
          label="Upload document to S3"
          onUploaded={(mediaId, name) => {
            setDocMediaId(mediaId);
            if (!docName) setDocName(name);
          }}
        />
        <TextInput style={s.input} placeholder="Document media UUID" value={docMediaId} onChangeText={setDocMediaId} />
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Document title" value={docName} onChangeText={setDocName} />
          <Pressable style={s.btnOutline} disabled={!docMediaId || !docName} onPress={() => attachDoc.mutate()}><Text style={s.btnOutlineText}>Attach</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Document ID to approve" keyboardType="numeric" value={reviewDocId} onChangeText={setReviewDocId} />
          <Pressable style={s.btnOutline} disabled={!reviewDocId} onPress={() => approveDoc.mutate()}><Text style={s.btnOutlineText}>Approve doc</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Record title" value={recordTitle} onChangeText={setRecordTitle} />
          <TextInput style={[s.input, { width: 75 }]} placeholder="Grade" value={recordGrade} onChangeText={setRecordGrade} />
          <Pressable style={s.btnOutline} disabled={!recordTitle || !years[0]?.id} onPress={() => addRecord.mutate()}><Text style={s.btnOutlineText}>Add rec</Text></Pressable>
        </View>
        {(attAuditQ.data ?? []).slice(0, 3).map((a) => (
          <Text key={a.id} style={s.muted}>{val(a, 'attendance_date')}: {val(a, 'previous_status')} → {val(a, 'new_status')} ({val(a, 'reason')})</Text>
        ))}
      </View>

      <View style={s.card}>
        <Text style={s.sectionTitle}>Transfer student</Text>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Target section ID" keyboardType="numeric" value={transferForm.sectionId} onChangeText={(v) => setTransferForm((p) => ({ ...p, sectionId: v }))} />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Reason" value={transferForm.reason} onChangeText={(v) => setTransferForm((p) => ({ ...p, reason: v }))} />
          <Pressable style={s.btn} onPress={() => transfer.mutate()}><Text style={s.btnText}>Transfer</Text></Pressable>
        </View>
      </View>
    </View>
  );
}
