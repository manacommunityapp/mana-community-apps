import { useState } from 'react';
import { Alert, Linking, Pressable, Text, TextInput, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { educationService, type EducationRecord } from '@/services/educationService';
import { edStyles as s, val } from './educationStyles';
import { useEducationMutation } from './useEducationMutation';

interface Props {
  institutionId: number;
  mode: 'students' | 'academics' | 'campus';
  branches?: EducationRecord[];
  students?: EducationRecord[];
  courses?: EducationRecord[];
  years?: EducationRecord[];
  sections?: EducationRecord[];
}

export function EducationP1ParityPanel({
  institutionId,
  mode,
  branches = [],
  students = [],
  courses = [],
  years = [],
  sections = [],
}: Props) {
  const qc = useQueryClient();
  const [fromYearId, setFromYearId] = useState(String(years[0]?.id ?? ''));
  const [fromSectionId, setFromSectionId] = useState(String(sections[0]?.id ?? ''));
  const [toYearId, setToYearId] = useState(String(years[1]?.id ?? years[0]?.id ?? ''));
  const [toSectionId, setToSectionId] = useState(String(sections[1]?.id ?? sections[0]?.id ?? ''));
  const [promoMode, setPromoMode] = useState<'PROMOTE' | 'GRADUATE'>('PROMOTE');

  const [obeTarget, setObeTarget] = useState('60');
  const [examId, setExamId] = useState('');
  const [invigUserId, setInvigUserId] = useState('');
  const [invigRoom, setInvigRoom] = useState('');
  const [marksSectionId, setMarksSectionId] = useState(String(sections[0]?.id ?? ''));

  const [vehicleId, setVehicleId] = useState('');
  const [qrPayload, setQrPayload] = useState('');
  const [stopName, setStopName] = useState('');
  const [boardEvent, setBoardEvent] = useState<'BOARDED' | 'DROPPED'>('BOARDED');

  const firstStudent = Number(students[0]?.id ?? 0);
  const firstCourse = Number(courses[0]?.id ?? 0);
  const refresh = () => qc.invalidateQueries({ queryKey: ['education'] });

  const enquiriesQ = useQuery({ queryKey: ['education', institutionId, 'enquiries'], queryFn: () => educationService.enquiries(institutionId), enabled: institutionId > 0 && mode === 'students', retry: false });
  const promosQ = useQuery({ queryKey: ['education', institutionId, 'promotions'], queryFn: () => educationService.promotions(institutionId), enabled: institutionId > 0 && mode === 'students', retry: false });
  const obeQ = useQuery({ queryKey: ['education', institutionId, 'obe', firstCourse, obeTarget], queryFn: () => educationService.courseObeAttainment(institutionId, firstCourse, { targetPercent: Number(obeTarget || 60) }), enabled: institutionId > 0 && mode === 'academics' && firstCourse > 0, retry: false });
  const qrQ = useQuery({ queryKey: ['education', institutionId, 'bus-qr', firstStudent], queryFn: () => educationService.studentTransportQr(institutionId, firstStudent), enabled: institutionId > 0 && mode === 'campus' && firstStudent > 0, retry: false });
  const logsQ = useQuery({ queryKey: ['education', institutionId, 'boarding-logs'], queryFn: () => educationService.boardingLogs(institutionId), enabled: institutionId > 0 && mode === 'campus', retry: false });

  const promote = useEducationMutation(
    () => educationService.promoteStudents(institutionId, {
      fromAcademicYearId: Number(fromYearId),
      fromSectionId: Number(fromSectionId),
      ...(promoMode === 'PROMOTE' ? { toAcademicYearId: Number(toYearId), toSectionId: Number(toSectionId) } : {}),
      mode: promoMode,
    }),
    (r) => `Promoted: ${r.promotedCount ?? 0}, Graduated: ${r.graduatedCount ?? 0}`,
  );
  const convertEnq = useEducationMutation((id: number) => educationService.convertEnquiryToStudent(institutionId, id, {}), (r) => `Student ${val(r.student, 'student_code')} created.`);
  const assignInvig = useEducationMutation(() => educationService.assignInvigilator(institutionId, Number(examId), { teacherUserId: Number(invigUserId), room: invigRoom, dutyRole: 'INVIGILATOR' }), () => 'Invigilator assigned.');
  const logBoard = useEducationMutation(
    () => educationService.recordBoardingEvent(institutionId, Number(vehicleId), {
      ...(qrPayload ? { qrPayload } : { studentId: firstStudent }),
      eventType: boardEvent,
      stopName: stopName || undefined,
    }),
    (r) => `Bus ${val(r, 'event_type')} logged (${val(r, 'scan_method')}).`,
  );

  const importExcelOrCsv = async () => {
    const branchId = Number(branches[0]?.id ?? 0);
    if (!branchId) return Alert.alert('Branch required', 'Create a branch first.');
    try {
      const picked = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      if (picked.canceled || !picked.assets?.length) return;
      const a = picked.assets[0];
      const res = await educationService.bulkImportStudentsFile(institutionId, branchId, {
        uri: a.uri,
        name: a.name,
        type: a.mimeType ?? 'application/octet-stream',
      });
      Alert.alert('Imported', `Imported ${res.imported ?? 0} students.`);
      await refresh();
    } catch (e) {
      Alert.alert('Import Error', e instanceof Error ? e.message : 'Unable to import file');
    }
  };

  return (
    <View style={{ gap: 12 }}>
      {mode === 'students' && (
        <>
          <View style={s.card}>
            <Text style={s.sectionTitle}>Bulk Promotion &amp; Excel/CSV Import ({(promosQ.data ?? []).length})</Text>
            <View style={s.row}>
              {(['PROMOTE', 'GRADUATE'] as const).map((m) => (
                <Pressable key={m} onPress={() => setPromoMode(m)} style={[s.chip, promoMode === m && s.chipActive]}>
                  <Text style={[s.chipText, promoMode === m && s.chipTextActive]}>{m}</Text>
                </Pressable>
              ))}
            </View>
            <View style={s.row}>
              <TextInput style={[s.input, { flex: 1 }]} placeholder="From Year ID" keyboardType="numeric" value={fromYearId} onChangeText={setFromYearId} />
              <TextInput style={[s.input, { flex: 1 }]} placeholder="From Section ID" keyboardType="numeric" value={fromSectionId} onChangeText={setFromSectionId} />
            </View>
            {promoMode === 'PROMOTE' && (
              <View style={s.row}>
                <TextInput style={[s.input, { flex: 1 }]} placeholder="To Year ID" keyboardType="numeric" value={toYearId} onChangeText={setToYearId} />
                <TextInput style={[s.input, { flex: 1 }]} placeholder="To Section ID" keyboardType="numeric" value={toSectionId} onChangeText={setToSectionId} />
              </View>
            )}
            <View style={s.row}>
              <Pressable style={s.btn} disabled={!fromYearId || !fromSectionId} onPress={() => promote.mutate()}><Text style={s.btnText}>Run {promoMode}</Text></Pressable>
              <Pressable style={s.btnOutline} onPress={importExcelOrCsv}><Text style={s.btnOutlineText}>Import .xlsx / .csv</Text></Pressable>
            </View>
          </View>
          <View style={s.card}>
            <Text style={s.sectionTitle}>1-Click Enquiry → Student Conversion</Text>
            {(enquiriesQ.data ?? []).slice(0, 6).map((e) => (
              <View key={e.id} style={s.row}>
                <Text style={[s.muted, { flex: 1 }]}>{val(e, 'applicant_name')} ({val(e, 'status')})</Text>
                {e.converted_student_id ? (
                  <Text style={s.muted}>Student #{String(e.converted_student_id)}</Text>
                ) : (
                  <Pressable style={s.btnOutline} onPress={() => convertEnq.mutate(Number(e.id))}><Text style={s.btnOutlineText}>Convert</Text></Pressable>
                )}
              </View>
            ))}
          </View>
        </>
      )}

      {mode === 'academics' && (
        <>
          <View style={s.card}>
            <Text style={s.sectionTitle}>OBE CO-PO Attainment</Text>
            <View style={s.row}>
              <TextInput style={[s.input, { width: 90 }]} placeholder="Target %" keyboardType="numeric" value={obeTarget} onChangeText={setObeTarget} />
              {obeQ.data && <Text style={[s.muted, { flex: 1 }]}>Direct {val(obeQ.data, 'directAttainmentPercent')}% · Level {val(obeQ.data, 'directAttainmentLevel')}</Text>}
            </View>
            {((obeQ.data?.poAttainments as EducationRecord[]) ?? []).map((po) => (
              <Text key={String(po.poCode)} style={s.muted}>{String(po.poCode)}: Level {String(po.attainedLevel)} ({String(po.attainedPercent)}%)</Text>
            ))}
          </View>
          <View style={s.card}>
            <Text style={s.sectionTitle}>Invigilators, Question Paper &amp; Marks Sheet PDF</Text>
            <View style={s.row}>
              <TextInput style={[s.input, { width: 80 }]} placeholder="Exam ID" keyboardType="numeric" value={examId} onChangeText={setExamId} />
              <TextInput style={[s.input, { flex: 1 }]} placeholder="Teacher User ID" keyboardType="numeric" value={invigUserId} onChangeText={setInvigUserId} />
              <TextInput style={[s.input, { width: 75 }]} placeholder="Room" value={invigRoom} onChangeText={setInvigRoom} />
            </View>
            <View style={s.row}>
              <Pressable style={s.btn} disabled={!examId || !invigUserId} onPress={() => assignInvig.mutate()}><Text style={s.btnText}>Assign</Text></Pressable>
              <Pressable style={s.btnOutline} disabled={!examId} onPress={() => Linking.openURL(educationService.questionPaperPdfUrl(institutionId, Number(examId)))}><Text style={s.btnOutlineText}>Paper PDF</Text></Pressable>
            </View>
            <View style={s.row}>
              <TextInput style={[s.input, { flex: 1 }]} placeholder="Section ID" keyboardType="numeric" value={marksSectionId} onChangeText={setMarksSectionId} />
              <Pressable style={s.btnOutline} disabled={!marksSectionId} onPress={() => Linking.openURL(educationService.consolidatedMarksPdfUrl(institutionId, Number(marksSectionId)))}><Text style={s.btnOutlineText}>Marks PDF</Text></Pressable>
            </View>
          </View>
        </>
      )}

      {mode === 'campus' && (
        <View style={s.card}>
          <Text style={s.sectionTitle}>QR Bus Boarding / Drop-off ({(logsQ.data ?? []).length})</Text>
          {qrQ.data?.qrPayload && (
            <Pressable style={s.chip} onPress={() => setQrPayload(String(qrQ.data?.qrPayload ?? ''))}>
              <Text style={s.chipText}>Tap to load Student QR: {String(qrQ.data.qrPayload)}</Text>
            </Pressable>
          )}
          <View style={s.row}>
            {(['BOARDED', 'DROPPED'] as const).map((ev) => (
              <Pressable key={ev} onPress={() => setBoardEvent(ev)} style={[s.chip, boardEvent === ev && s.chipActive]}>
                <Text style={[s.chipText, boardEvent === ev && s.chipTextActive]}>{ev}</Text>
              </Pressable>
            ))}
          </View>
          <View style={s.row}>
            <TextInput style={[s.input, { width: 90 }]} placeholder="Vehicle ID" keyboardType="numeric" value={vehicleId} onChangeText={setVehicleId} />
            <TextInput style={[s.input, { flex: 1 }]} placeholder="Stop name" value={stopName} onChangeText={setStopName} />
          </View>
          <TextInput style={s.input} placeholder="QR payload (MANA-BUS:...)" value={qrPayload} onChangeText={setQrPayload} />
          <Pressable style={s.btn} disabled={!vehicleId} onPress={() => logBoard.mutate()}><Text style={s.btnText}>Log {boardEvent}</Text></Pressable>
        </View>
      )}
    </View>
  );
}
