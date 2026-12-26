import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import NetInfo from '@react-native-community/netinfo';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { COLORS, FONTS, RADIUS } from '@/constants/config';
import { educationService, type EducationRecord } from '@/services/educationService';
import { enqueueAttendance, flushAttendanceQueue, listQueuedAttendance, type OfflineAttendanceItem } from '@/services/educationOfflineQueue';
import { EducationStudentPanel } from '@/components/education/EducationStudentPanel';
import { EducationAcademicsPanel } from '@/components/education/EducationAcademicsPanel';
import { EducationFinancePanel } from '@/components/education/EducationFinancePanel';
import { EducationCampusPanel } from '@/components/education/EducationCampusPanel';
import { EducationEcosystemPanel } from '@/components/education/EducationEcosystemPanel';
import { EducationExtendedPanel } from '@/components/education/EducationExtendedPanel';
import { EducationEnhancementsPanel } from '@/components/education/EducationEnhancementsPanel';
import { EducationP1ParityPanel } from '@/components/education/EducationP1ParityPanel';
import { EducationP2ConsolidationPanel } from '@/components/education/EducationP2ConsolidationPanel';
import { EducationP3EnhancementsPanel } from '@/components/education/EducationP3EnhancementsPanel';
import { EducationV777EnterprisePanel } from '@/components/education/EducationV777EnterprisePanel';
import { EducationEduSysPanel } from '@/components/education/EducationEduSysPanel';
import { EducationS3UploadPicker } from '@/components/education/EducationS3UploadPicker';
import { EDUCATION_LOCALES, useEducationI18n } from '@/services/educationI18n';

type Tab = 'overview' | 'student-portal' | 'parent-portal' | 'teacher-portal' | 'students' | 'attendance' | 'academics' | 'fees' | 'campus' | 'family' | 'groups' | 'career' | 'ecosystem';
const TABS: { id: Tab; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'overview', label: 'ERP Overview', icon: 'grid-outline' },
  { id: 'student-portal', label: 'Student Portal', icon: 'school-outline' },
  { id: 'parent-portal', label: 'Parent Portal', icon: 'heart-outline' },
  { id: 'teacher-portal', label: 'Teacher Portal', icon: 'easel-outline' },
  { id: 'students', label: 'Students', icon: 'people-outline' },
  { id: 'attendance', label: 'Attendance', icon: 'checkmark-done-outline' },
  { id: 'academics', label: 'LMS & Exams', icon: 'calendar-outline' },
  { id: 'fees', label: 'Fees', icon: 'card-outline' },
  { id: 'campus', label: 'Campus', icon: 'business-outline' },
  { id: 'family', label: 'Family', icon: 'notifications-outline' },
  { id: 'groups', label: 'Groups', icon: 'chatbubbles-outline' },
  { id: 'career', label: 'Careers', icon: 'briefcase-outline' },
  { id: 'ecosystem', label: 'Ecosystem', icon: 'trophy-outline' },
];
const value = (row: EducationRecord, ...keys: string[]) => {
  for (const key of keys) if (row?.[key] !== undefined && row?.[key] !== null && row?.[key] !== '') return String(row[key]);
  return '—';
};

export default function EducationHomeScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { locale, setLocale, t } = useEducationI18n();
  const [tab, setTab] = useState<Tab>('overview');
  const [selectedInstitutionId, setSelectedInstitutionId] = useState(0);
  const [showInstitutionForm, setShowInstitutionForm] = useState(false);
  const [showStudentForm, setShowStudentForm] = useState(false);
  const [institutionForm, setInstitutionForm] = useState({ name: '', code: '', institutionType: 'SCHOOL', contactName: '', contactEmail: '', contactPhone: '', primaryBranchName: '' });
  const [studentForm, setStudentForm] = useState({ givenName: '', familyName: '', admissionNumber: '', branchId: '', sectionId: '', academicYearId: '' });
  const [branchCode, setBranchCode] = useState('');
  const [branchName, setBranchName] = useState('');
  const [verifMediaIds, setVerifMediaIds] = useState('');
  const [subCycle, setSubCycle] = useState<'MONTHLY' | 'ANNUAL'>('MONTHLY');
  const [activateYearId, setActivateYearId] = useState('');
  const [calTitle, setCalTitle] = useState('');
  const [calStartsAt, setCalStartsAt] = useState('');
  const [calEndsAt, setCalEndsAt] = useState('');

  const institutions = useQuery({ queryKey: ['education', 'institutions'], queryFn: educationService.institutions });
  const institution = institutions.data?.find((i) => Number(i.id) === selectedInstitutionId) ?? institutions.data?.[0];
  const institutionId = Number(institution?.id ?? 0);

  const students = useQuery({ queryKey: ['education', institutionId, 'students'], queryFn: () => educationService.list(institutionId, 'students'), enabled: institutionId > 0 });
  const enrollments = useQuery({ queryKey: ['education', institutionId, 'enrollments'], queryFn: () => educationService.list(institutionId, 'enrollments'), enabled: institutionId > 0 });
  const sections = useQuery({ queryKey: ['education', institutionId, 'sections'], queryFn: () => educationService.list(institutionId, 'sections'), enabled: institutionId > 0 });
  const years = useQuery({ queryKey: ['education', institutionId, 'academic-years'], queryFn: () => educationService.list(institutionId, 'academic-years'), enabled: institutionId > 0 });
  const branches = useQuery({ queryKey: ['education', institutionId, 'branches'], queryFn: () => educationService.list(institutionId, 'branches'), enabled: institutionId > 0 });
  const courses = useQuery({ queryKey: ['education', institutionId, 'courses'], queryFn: () => educationService.list(institutionId, 'courses'), enabled: institutionId > 0 });
  const classes = useQuery({ queryKey: ['education', institutionId, 'classes'], queryFn: () => educationService.list(institutionId, 'classes'), enabled: institutionId > 0 });
  const curricula = useQuery({ queryKey: ['education', institutionId, 'curricula'], queryFn: () => educationService.list(institutionId, 'curricula'), enabled: institutionId > 0 });
  const calendar = useQuery({ queryKey: ['education', institutionId, 'calendar'], queryFn: () => educationService.list(institutionId, 'calendar'), enabled: institutionId > 0 && tab === 'academics', retry: false });
  const analytics = useQuery({ queryKey: ['education', institutionId, 'analytics'], queryFn: () => educationService.reportsAnalytics(institutionId), enabled: institutionId > 0 && tab === 'overview', retry: false });
  const subPlans = useQuery({ queryKey: ['education', 'sub-plans'], queryFn: educationService.subscriptionPlans, enabled: tab === 'overview', retry: false });
  const subscription = useQuery({ queryKey: ['education', institutionId, 'subscription'], queryFn: () => educationService.subscription(institutionId), enabled: institutionId > 0 && tab === 'overview', retry: false });

  const [setupType, setSetupType] = useState('academic-years');
  const [setupValues, setSetupValues] = useState<Record<string, string>>({});
  const [teacherUserId, setTeacherUserId] = useState('');
  const [teacherScheduleId, setTeacherScheduleId] = useState('');
  const [memberRole, setMemberRole] = useState('TEACHER');
  const [scheduleValues, setScheduleValues] = useState<Record<string, string>>({});
  const teacherSchedule = useQuery({
    queryKey: ['education', institutionId, 'teacher-timetable', teacherScheduleId],
    queryFn: () => educationService.teacherTimetable(institutionId, Number(teacherScheduleId)),
    enabled: institutionId > 0 && Number(teacherScheduleId) > 0 && tab === 'academics',
    retry: false,
  });

  const setupFields: Record<string, string[]> = {
    'academic-years': ['name', 'startsOn', 'endsOn'],
    departments: ['code', 'name'],
    courses: ['code', 'name', 'gradeLevel'],
    classes: ['branchId', 'gradeLevel', 'name', 'code'],
    sections: ['branchId', 'classId', 'academicYearId', 'name', 'capacity'],
    curricula: ['branchId', 'classId', 'courseId', 'academicYearId', 'title'],
    'teacher-allocations': ['teacherUserId', 'branchId', 'academicYearId', 'sectionId', 'courseId'],
  };
  const setupLabels: Record<string, string> = {
    name: 'Name', startsOn: 'Start date', endsOn: 'End date', code: 'Code', gradeLevel: 'Grade level',
    branchId: 'Branch ID', classId: 'Class ID', academicYearId: 'Academic year ID', capacity: 'Capacity',
    teacherUserId: 'Teacher user ID', sectionId: 'Section ID', courseId: 'Course ID', title: 'Title',
  };

  const summary = useQuery({ queryKey: ['education', institutionId, 'fees'], queryFn: () => educationService.financeSummary(institutionId), enabled: institutionId > 0 && tab === 'fees', retry: false });
  const dues = useQuery({ queryKey: ['education', institutionId, 'dues'], queryFn: () => educationService.dues(institutionId), enabled: institutionId > 0 && tab === 'fees', retry: false });
  const parent = useQuery({ queryKey: ['education', 'parent-dashboard'], queryFn: () => educationService.dashboard('parents'), enabled: tab === 'family' || tab === 'parent-portal', retry: false });
  const student = useQuery({ queryKey: ['education', 'student-dashboard'], queryFn: () => educationService.dashboard('students'), enabled: tab === 'family' || tab === 'student-portal', retry: false });
  const notifications = useQuery({ queryKey: ['education', 'notifications'], queryFn: educationService.notifications, enabled: tab === 'family' || tab === 'parent-portal' || tab === 'student-portal' });
  const teacherAllocations = useQuery({ queryKey: ['education', institutionId, 'teacher-allocations'], queryFn: () => educationService.list(institutionId, 'teacher-allocations'), enabled: institutionId > 0 && tab === 'teacher-portal', retry: false });

  const refresh = async () => qc.invalidateQueries({ queryKey: ['education'] });
  const createInstitution = useMutation({
    mutationFn: () => educationService.onboard({ ...institutionForm, primaryBranchName: institutionForm.primaryBranchName || institutionForm.name }),
    onSuccess: async () => { setShowInstitutionForm(false); await refresh(); },
    onError: (e: Error) => Alert.alert('Could not create institution', e.message),
  });
  const addBranch = useMutation({
    mutationFn: () => educationService.addBranch(institutionId, { code: branchCode, name: branchName }),
    onSuccess: async () => { setBranchCode(''); setBranchName(''); await refresh(); },
    onError: (e: Error) => Alert.alert('Could not add branch', e.message),
  });
  const submitVerification = useMutation({
    mutationFn: () => educationService.submitVerification(institutionId, { mediaIds: verifMediaIds.split(',').map((s) => s.trim()).filter(Boolean) }),
    onSuccess: async () => { setVerifMediaIds(''); Alert.alert('Submitted', 'Verification evidence submitted.'); await refresh(); },
    onError: (e: Error) => Alert.alert('Verification error', e.message),
  });
  const updatePlan = useMutation({
    mutationFn: (planCode: string) => educationService.updateSubscription(institutionId, planCode, subCycle),
    onSuccess: async () => { Alert.alert('Updated', 'SaaS plan updated.'); await refresh(); },
    onError: (e: Error) => Alert.alert('Subscription error', e.message),
  });
  const activateYear = useMutation({
    mutationFn: () => educationService.activateYear(institutionId, Number(activateYearId)),
    onSuccess: async () => { Alert.alert('Done', 'Academic year activated.'); await refresh(); },
    onError: (e: Error) => Alert.alert('Year error', e.message),
  });
  const saveCalendar = useMutation({
    mutationFn: () => educationService.create(institutionId, 'calendar', {
      branchId: Number(branches.data?.[0]?.id), eventType: 'EVENT', title: calTitle, startsAt: calStartsAt, endsAt: calEndsAt, status: 'PUBLISHED',
    }),
    onSuccess: async () => { setCalTitle(''); setCalStartsAt(''); setCalEndsAt(''); await refresh(); },
    onError: (e: Error) => Alert.alert('Calendar error', e.message),
  });
  const deactivateEntry = useMutation({
    mutationFn: (entryId: number) => educationService.deactivateTimetable(institutionId, entryId),
    onSuccess: refresh,
    onError: (e: Error) => Alert.alert('Timetable error', e.message),
  });
  const saveSetup = useMutation({
    mutationFn: () => {
      const numeric = new Set(['branchId', 'classId', 'academicYearId', 'capacity', 'teacherUserId', 'sectionId', 'courseId']);
      const payload = Object.fromEntries(Object.entries(setupValues).map(([k, v]) => [k, numeric.has(k) ? Number(v) : v]));
      return educationService.create(institutionId, setupType, payload);
    },
    onSuccess: async () => { setSetupValues({}); await refresh(); },
    onError: (e: Error) => Alert.alert('Could not save academic setup', e.message),
  });
  const addTeacher = useMutation({
    mutationFn: () => educationService.addMember(institutionId, { userId: Number(teacherUserId), role: memberRole }),
    onSuccess: async () => { setTeacherUserId(''); await refresh(); },
    onError: (e: Error) => Alert.alert('Could not add member', e.message),
  });
  const saveTimetable = useMutation({
    mutationFn: () => educationService.createTimetable(institutionId, {
      ...scheduleValues,
      branchId: Number(scheduleValues.branchId),
      sectionId: Number(scheduleValues.sectionId),
      academicYearId: Number(scheduleValues.academicYearId),
      courseId: Number(scheduleValues.courseId),
      teacherUserId: Number(scheduleValues.teacherUserId),
      dayOfWeek: Number(scheduleValues.dayOfWeek),
    }),
    onSuccess: async () => { setScheduleValues({}); await refresh(); },
    onError: (e: Error) => Alert.alert('Could not create timetable entry', e.message),
  });
  const createStudent = useMutation({
    mutationFn: async () => {
      const created = await educationService.create(institutionId, 'students', { ...studentForm, branchId: Number(studentForm.branchId), admissionDate: new Date().toISOString().slice(0, 10) });
      if (studentForm.sectionId && studentForm.academicYearId && studentForm.branchId) {
        await educationService.admit(institutionId, Number(created.id), { sectionId: Number(studentForm.sectionId), academicYearId: Number(studentForm.academicYearId), branchId: Number(studentForm.branchId), admissionDate: new Date().toISOString().slice(0, 10) });
      }
      return created;
    },
    onSuccess: async () => { setShowStudentForm(false); setStudentForm({ givenName: '', familyName: '', admissionNumber: '', branchId: '', sectionId: '', academicYearId: '' }); await refresh(); },
    onError: (e: Error) => Alert.alert('Could not save student', e.message),
  });
  const [isOnline, setIsOnline] = useState(true);
  const [offlineQueue, setOfflineQueue] = useState<OfflineAttendanceItem[]>([]);

  useEffect(() => {
    if (!institutionId) return;
    listQueuedAttendance(institutionId).then(setOfflineQueue).catch(() => {});
    const unsub = NetInfo.addEventListener((state) => {
      const online = Boolean(state.isConnected ?? true);
      setIsOnline(online);
      if (online && institutionId > 0) {
        flushAttendanceQueue(institutionId).then(() => listQueuedAttendance(institutionId).then(setOfflineQueue)).catch(() => {});
      }
    });
    return () => unsub();
  }, [institutionId]);

  const markAttendance = useMutation({
    mutationFn: async ({ id, enrollmentId, status }: { id: number; enrollmentId: number; status: 'PRESENT' | 'ABSENT' }) => {
      const attendanceDate = new Date().toISOString().slice(0, 10);
      if (!isOnline) {
        const queued = await enqueueAttendance({ institutionId, studentId: id, enrollmentId, attendanceDate, status });
        setOfflineQueue(queued);
        return { offlineQueued: true };
      }
      try {
        return await educationService.markAttendance(institutionId, id, status, enrollmentId);
      } catch {
        const queued = await enqueueAttendance({ institutionId, studentId: id, enrollmentId, attendanceDate, status });
        setOfflineQueue(queued);
        return { offlineQueued: true };
      }
    },
    onSuccess: (res: any) => {
      if (res?.offlineQueued) Alert.alert('Saved Offline', 'Attendance queued locally and will auto-sync when online.');
      refresh();
    },
    onError: (e: Error) => Alert.alert('Could not mark attendance', e.message),
  });
  const syncOfflineQueue = useMutation({
    mutationFn: async () => {
      const res = await flushAttendanceQueue(institutionId);
      setOfflineQueue(await listQueuedAttendance(institutionId));
      return res;
    },
    onSuccess: (res) => { Alert.alert('Synced', `${res.syncedCount} offline attendance record(s) synced (${res.remaining} pending).`); refresh(); },
    onError: (e: Error) => Alert.alert('Sync failed', e.message),
  });
  const markRead = useMutation({ mutationFn: educationService.markNotificationRead, onSuccess: refresh });

  const activeCount = useMemo(() => (students.data ?? []).filter((s) => String(s.status ?? '').toUpperCase() === 'ADMITTED').length, [students.data]);
  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

  if (institutions.isLoading) return <View style={styles.center}><ActivityIndicator color={COLORS.primary} /></View>;
  if (institutions.error && !institution) {
    return (
      <View style={styles.center}>
        <Ionicons name="cloud-offline-outline" size={34} color={COLORS.error} />
        <Text style={styles.errorTitle}>Education data could not load</Text>
        <Text style={styles.muted}>{(institutions.error as Error).message}</Text>
        <Pressable style={styles.primaryButton} onPress={() => institutions.refetch()}><Text style={styles.primaryText}>Try again</Text></Pressable>
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.topline}>
        <View><Text style={styles.eyebrow}>MANA EDUCATION HUB</Text><Text style={styles.title}>{t('title')}</Text></View>
        <Pressable style={styles.logo} onPress={() => setShowInstitutionForm((v) => !v)}><Ionicons name="school" size={22} color={COLORS.primary} /></Pressable>
      </View>

      <View style={styles.hubCard}>
        <Text style={styles.hubEyebrow}>UNIFIED EDUCATION ECOSYSTEM</Text>
        <Text style={styles.hubHint}>Separate ERP &amp; Mana Academy data models powered by shared Identity, Payments, Notifications &amp; Documents.</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
          <Pressable style={[styles.tab, tab === 'overview' && styles.tabActive]} onPress={() => setTab('overview')}>
            <Ionicons name="business-outline" size={14} color={tab === 'overview' ? '#fff' : COLORS.primary} />
            <Text style={[styles.tabText, tab === 'overview' && styles.tabTextActive]}>Institution ERP</Text>
          </Pressable>
          <Pressable style={[styles.tab, tab === 'student-portal' && styles.tabActive]} onPress={() => setTab('student-portal')}>
            <Ionicons name="school-outline" size={14} color={tab === 'student-portal' ? '#fff' : COLORS.primary} />
            <Text style={[styles.tabText, tab === 'student-portal' && styles.tabTextActive]}>Student Portal</Text>
          </Pressable>
          <Pressable style={[styles.tab, tab === 'parent-portal' && styles.tabActive]} onPress={() => setTab('parent-portal')}>
            <Ionicons name="heart-outline" size={14} color={tab === 'parent-portal' ? '#fff' : COLORS.primary} />
            <Text style={[styles.tabText, tab === 'parent-portal' && styles.tabTextActive]}>Parent Portal</Text>
          </Pressable>
          <Pressable style={[styles.tab, tab === 'teacher-portal' && styles.tabActive]} onPress={() => setTab('teacher-portal')}>
            <Ionicons name="easel-outline" size={14} color={tab === 'teacher-portal' ? '#fff' : COLORS.primary} />
            <Text style={[styles.tabText, tab === 'teacher-portal' && styles.tabTextActive]}>Teacher Portal</Text>
          </Pressable>
          <Pressable style={styles.academyPill} onPress={() => router.push('/academy')}>
            <Ionicons name="sparkles-outline" size={14} color="#B45309" />
            <Text style={styles.academyPillText}>Mana Academy</Text>
          </Pressable>
        </ScrollView>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {EDUCATION_LOCALES.map((l) => (
          <Pressable key={l.code} onPress={() => setLocale(l.code)} style={[styles.tab, locale === l.code && styles.tabActive]}>
            <Text style={[styles.tabText, locale === l.code && styles.tabTextActive]}>{l.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {(institutions.data?.length ?? 0) > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
          {institutions.data?.map((inst) => (
            <Pressable key={inst.id} onPress={() => setSelectedInstitutionId(Number(inst.id))} style={[styles.tab, institutionId === Number(inst.id) && styles.tabActive]}>
              <Text style={[styles.tabText, institutionId === Number(inst.id) && styles.tabTextActive]}>{value(inst, 'name')}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      {institution && !showInstitutionForm ? (
        <View style={styles.schoolCard}>
          <View style={styles.schoolIcon}><Ionicons name="business-outline" size={22} color={COLORS.primary} /></View>
          <View style={{ flex: 1 }}><Text style={styles.schoolName}>{value(institution, 'name')}</Text><Text style={styles.muted}>{value(institution, 'institution_type', 'institutionType')} · {value(institution, 'status')}</Text></View>
          <View style={styles.verified}><Text style={styles.verifiedText}>{String(institution.status).toUpperCase() === 'VERIFIED' ? 'VERIFIED' : 'SETUP'}</Text></View>
        </View>
      ) : (
        <View style={styles.onboardCard}>
          <Text style={styles.sectionTitle}>Set up your institution</Text>
          <Text style={styles.muted}>Create the school or college workspace connected to this Mana community.</Text>
          {!showInstitutionForm && !institution ? (
            <Pressable style={styles.primaryButton} onPress={() => setShowInstitutionForm(true)}><Text style={styles.primaryText}>Create institution</Text></Pressable>
          ) : (
            <View style={styles.form}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
                {(['SCHOOL', 'COLLEGE', 'UNIVERSITY', 'PRESCHOOL', 'COACHING', 'OTHER'] as const).map((t) => (
                  <Pressable key={t} onPress={() => setInstitutionForm((p) => ({ ...p, institutionType: t }))} style={[styles.tab, institutionForm.institutionType === t && styles.tabActive]}>
                    <Text style={[styles.tabText, institutionForm.institutionType === t && styles.tabTextActive]}>{t}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              {(['name', 'code', 'contactName', 'contactEmail', 'contactPhone', 'primaryBranchName'] as const).map((k) => (
                <TextInput key={k} style={styles.input} placeholder={{ name: 'Institution name', code: 'Institution code', contactName: 'Contact person', contactEmail: 'Contact email', contactPhone: 'Phone', primaryBranchName: 'Primary branch name' }[k]} value={institutionForm[k]} onChangeText={(v) => setInstitutionForm((p) => ({ ...p, [k]: v }))} autoCapitalize={k === 'code' ? 'characters' : 'words'} keyboardType={k === 'contactEmail' ? 'email-address' : 'default'} />
              ))}
              <View style={styles.actionRow}>
                <Pressable style={styles.secondaryButton} onPress={() => setShowInstitutionForm(false)}><Text style={styles.secondaryText}>Cancel</Text></Pressable>
                <Pressable style={styles.primaryButton} disabled={createInstitution.isPending || !institutionForm.name || !institutionForm.code || !institutionForm.contactName || !institutionForm.contactEmail} onPress={() => createInstitution.mutate()}>
                  <Text style={styles.primaryText}>{createInstitution.isPending ? 'Creating…' : 'Create institution'}</Text>
                </Pressable>
              </View>
              <Text style={styles.hint}>Onboarding is enabled for SCHOOL, COLLEGE, UNIVERSITY, COACHING, and PRESCHOOL communities.</Text>
            </View>
          )}
        </View>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {TABS.map((t) => (
          <Pressable key={t.id} onPress={() => setTab(t.id)} style={[styles.tab, tab === t.id && styles.tabActive]}>
            <Ionicons name={t.icon} size={16} color={tab === t.id ? '#fff' : COLORS.textMuted} />
            <Text style={[styles.tabText, tab === t.id && styles.tabTextActive]}>{t.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {!institution && tab !== 'family' && tab !== 'student-portal' && tab !== 'parent-portal' && tab !== 'ecosystem' && tab !== 'career' ? (
        <View style={styles.empty}><Ionicons name="school-outline" size={32} color={COLORS.textMuted} /><Text style={styles.sectionTitle}>Your institution setup will appear here</Text></View>
      ) : null}

      {institution && tab === 'overview' && (
        <View style={styles.block}>
          <Text style={styles.sectionTitle}>Today · {today}</Text>
          <View style={styles.metricRow}>
            <Metric label="Students" value={String(students.data?.length ?? 0)} icon="people-outline" />
            <Metric label="Admitted" value={String(activeCount)} icon="checkmark-circle-outline" />
          </View>
          {analytics.data && (
            <View style={styles.form}>
              <Text style={styles.rowTitle}>Institution Analytics</Text>
              <Text style={styles.muted}>30d attendance: {value(analytics.data.attendance, 'present_30d')}/{value(analytics.data.attendance, 'records_30d')} · Avg exam: {Number(analytics.data.academics?.avg_exam_percent ?? 0).toFixed(1)}% · Quizzes: {value(analytics.data.academics, 'quizzes')}</Text>
              <Text style={styles.muted}>Fees collected: {money(analytics.data.finance?.collected)} / {money(analytics.data.finance?.invoiced)} · Library loans: {value(analytics.data.campus, 'active_loans')} · Internships: {value(analytics.data.career, 'internships')}</Text>
            </View>
          )}
          <View style={styles.form}>
            <Text style={styles.rowTitle}>Add branch ({branches.data?.length ?? 0})</Text>
            <TextInput style={styles.input} placeholder="Branch code" value={branchCode} onChangeText={setBranchCode} />
            <TextInput style={styles.input} placeholder="Branch name" value={branchName} onChangeText={setBranchName} />
            <Pressable style={styles.primaryButton} disabled={!branchCode || !branchName || addBranch.isPending} onPress={() => addBranch.mutate()}><Text style={styles.primaryText}>Add branch</Text></Pressable>
          </View>
          <View style={styles.form}>
            <Text style={styles.rowTitle}>Institution verification</Text>
            <EducationS3UploadPicker
              communityId={Number(institution?.community_id ?? 0)}
              moduleId={String(institutionId)}
              label="Upload evidence to S3"
              onUploaded={(mediaId) => setVerifMediaIds((prev) => (prev ? `${prev}, ${mediaId}` : mediaId))}
            />
            <TextInput style={styles.input} placeholder="Evidence media UUIDs (comma-separated)" value={verifMediaIds} onChangeText={setVerifMediaIds} />
            <Pressable style={styles.secondaryButton} disabled={!verifMediaIds.trim() || submitVerification.isPending} onPress={() => submitVerification.mutate()}><Text style={styles.secondaryText}>Submit evidence</Text></Pressable>
          </View>
          <View style={styles.form}>
            <View style={styles.sectionHead}>
              <Text style={styles.rowTitle}>SaaS Plan ({value(subscription.data ?? {}, 'plan_code', 'planCode')})</Text>
              <Pressable onPress={() => setSubCycle((c) => (c === 'MONTHLY' ? 'ANNUAL' : 'MONTHLY'))}><Text style={{ color: COLORS.primary, fontWeight: '700', fontSize: 11 }}>{subCycle}</Text></Pressable>
            </View>
            {subscription.data && <Text style={styles.muted}>Students {value(subscription.data, 'activeStudents')}/{value(subscription.data, 'max_students', 'maxStudents')} · Branches {value(subscription.data, 'activeBranches')}/{value(subscription.data, 'max_branches', 'maxBranches')}</Text>}
            <View style={styles.actionRow}>
              {(subPlans.data ?? []).map((p) => (
                <Pressable key={p.code} style={styles.secondaryButton} onPress={() => updatePlan.mutate(String(p.code))}><Text style={styles.secondaryText}>{value(p, 'code')}</Text></Pressable>
              ))}
            </View>
          </View>
          <View style={styles.quickGrid}>
            {TABS.filter((t) => t.id !== 'overview').map((t) => (
              <Pressable key={t.id} style={styles.quickCard} onPress={() => setTab(t.id)}>
                <Ionicons name={t.icon} size={20} color={COLORS.primary} /><Text style={styles.quickTitle}>{t.label}</Text><Text style={styles.muted}>Open workspace</Text>
              </Pressable>
            ))}
          </View>
          <EducationP2ConsolidationPanel institutionId={institutionId} communityId={Number(institution?.community_id ?? 0)} institutionCode={value(institution, 'code')} mode="overview" branches={branches.data ?? []} sections={sections.data ?? []} students={students.data ?? []} />
          <EducationP3EnhancementsPanel institutionId={institutionId} mode="overview" students={students.data ?? []} sections={sections.data ?? []} />
          <EducationV777EnterprisePanel institutionId={institutionId} mode="overview" students={students.data ?? []} />
          <EducationEduSysPanel institutionId={institutionId} />
        </View>
      )}

      {institution && tab === 'students' && (
        <View style={styles.block}>
          <View style={styles.sectionHead}>
            <View><Text style={styles.sectionTitle}>Students</Text><Text style={styles.muted}>{students.data?.length ?? 0} profiles</Text></View>
            <Pressable style={styles.primaryButton} onPress={() => setShowStudentForm((v) => !v)}><Text style={styles.primaryText}>{showStudentForm ? 'Close' : '+ Add student'}</Text></Pressable>
          </View>
          {showStudentForm && (
            <View style={styles.form}>
              {(['givenName', 'familyName', 'admissionNumber', 'branchId', 'sectionId', 'academicYearId'] as const).map((k) => (
                <TextInput key={k} style={styles.input} placeholder={{ givenName: 'First name', familyName: 'Last name', admissionNumber: 'Admission number', branchId: 'Branch ID', sectionId: 'Section ID (optional)', academicYearId: 'Academic year ID (optional)' }[k]} value={studentForm[k]} keyboardType={['branchId', 'sectionId', 'academicYearId'].includes(k) ? 'numeric' : 'default'} onChangeText={(v) => setStudentForm((p) => ({ ...p, [k]: v }))} />
              ))}
              <Pressable style={styles.primaryButton} disabled={createStudent.isPending || !studentForm.givenName || !studentForm.admissionNumber || !studentForm.branchId} onPress={() => createStudent.mutate()}><Text style={styles.primaryText}>{createStudent.isPending ? 'Saving…' : 'Save student'}</Text></Pressable>
            </View>
          )}
          {students.isLoading ? <ActivityIndicator color={COLORS.primary} /> : students.data?.length ? students.data.map((s) => (
            <View key={s.id} style={styles.rowCard}><View style={styles.avatar}><Text style={styles.avatarText}>{value(s, 'given_name', 'givenName').slice(0, 1).toUpperCase()}</Text></View><View style={{ flex: 1 }}><Text style={styles.rowTitle}>{value(s, 'given_name', 'givenName')} {value(s, 'family_name', 'familyName')}</Text><Text style={styles.muted}>ID {value(s, 'student_code', 'studentCode', 'admission_number', 'admissionNumber')} · {value(s, 'status')}</Text></View></View>
          )) : <Empty text="No student profiles yet." />}
          <EducationStudentPanel institutionId={institutionId} communityId={Number(institution?.community_id ?? 0)} students={students.data ?? []} branches={branches.data ?? []} sections={sections.data ?? []} years={years.data ?? []} courses={courses.data ?? []} />
          <EducationExtendedPanel institutionId={institutionId} mode="students" branches={branches.data ?? []} students={students.data ?? []} courses={courses.data ?? []} years={years.data ?? []} />
          <EducationEnhancementsPanel institutionId={institutionId} mode="students" branches={branches.data ?? []} students={students.data ?? []} courses={courses.data ?? []} years={years.data ?? []} sections={sections.data ?? []} />
          <EducationP1ParityPanel institutionId={institutionId} mode="students" branches={branches.data ?? []} students={students.data ?? []} courses={courses.data ?? []} years={years.data ?? []} sections={sections.data ?? []} />
        </View>
      )}

      {institution && tab === 'attendance' && (
        <View style={styles.block}>
          <Text style={styles.sectionTitle}>Class attendance</Text>
          <Text style={styles.muted}>Mark attendance for {today}. {!isOnline ? '(Offline mode active)' : ''}</Text>
          {(offlineQueue.length > 0 || !isOnline) && (
            <View style={styles.form}>
              <Text style={styles.rowTitle}>Offline Sync Queue ({offlineQueue.length} pending)</Text>
              <Text style={styles.muted}>{isOnline ? 'Connection restored.' : 'No connection: attendance saves locally.'}</Text>
              <Pressable style={styles.secondaryButton} disabled={!offlineQueue.length || syncOfflineQueue.isPending} onPress={() => syncOfflineQueue.mutate()}>
                <Text style={styles.secondaryText}>{syncOfflineQueue.isPending ? 'Syncing…' : 'Sync Queued Attendance'}</Text>
              </Pressable>
            </View>
          )}
          {(students.data ?? []).map((s) => {
            const enrollment = (enrollments.data ?? []).find((e) => String(e.student_id ?? e.studentId) === String(s.id) && String(e.status).toUpperCase() === 'ACTIVE');
            return (
              <View key={s.id} style={styles.attendanceRow}>
                <View style={{ flex: 1 }}><Text style={styles.rowTitle}>{value(s, 'given_name', 'givenName')} {value(s, 'family_name', 'familyName')}</Text><Text style={styles.muted}>{value(s, 'admission_number', 'admissionNumber')}</Text></View>
                {enrollment ? (
                  <>
                    <Pressable style={styles.present} onPress={() => markAttendance.mutate({ id: Number(s.id), enrollmentId: Number(enrollment.id), status: 'PRESENT' })}><Text style={styles.presentText}>Present</Text></Pressable>
                    <Pressable style={styles.absent} onPress={() => markAttendance.mutate({ id: Number(s.id), enrollmentId: Number(enrollment.id), status: 'ABSENT' })}><Text style={styles.absentText}>Absent</Text></Pressable>
                  </>
                ) : <Text style={styles.hint}>Needs active enrollment</Text>}
              </View>
            );
          })}
          <EducationExtendedPanel institutionId={institutionId} mode="attendance" branches={branches.data ?? []} students={students.data ?? []} courses={courses.data ?? []} years={years.data ?? []} />
          <EducationEnhancementsPanel institutionId={institutionId} mode="attendance" branches={branches.data ?? []} students={students.data ?? []} courses={courses.data ?? []} years={years.data ?? []} sections={sections.data ?? []} />
        </View>
      )}

      {institution && tab === 'academics' && (
        <View style={styles.block}>
          <Text style={styles.sectionTitle}>Academic setup</Text>
          <Text style={styles.muted}>{branches.data?.length ?? 0} branches · {years.data?.length ?? 0} years · {classes.data?.length ?? 0} classes · {sections.data?.length ?? 0} sections · {courses.data?.length ?? 0} courses</Text>
          <View style={styles.form}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
              {Object.keys(setupFields).map((k) => (
                <Pressable key={k} onPress={() => { setSetupType(k); setSetupValues({}); }} style={[styles.tab, setupType === k && styles.tabActive]}>
                  <Text style={[styles.tabText, setupType === k && styles.tabTextActive]}>{k.replace('-', ' ')}</Text>
                </Pressable>
              ))}
            </ScrollView>
            {setupFields[setupType].map((k) => (
              <TextInput key={k} style={styles.input} placeholder={setupLabels[k]} value={setupValues[k] ?? ''} keyboardType={['branchId', 'classId', 'academicYearId', 'capacity', 'teacherUserId', 'sectionId', 'courseId'].includes(k) ? 'numeric' : 'default'} onChangeText={(v) => setSetupValues((p) => ({ ...p, [k]: v }))} />
            ))}
            <Pressable style={styles.primaryButton} disabled={saveSetup.isPending || setupFields[setupType].some((k) => !setupValues[k])} onPress={() => saveSetup.mutate()}>
              <Text style={styles.primaryText}>{saveSetup.isPending ? 'Saving…' : 'Create academic record'}</Text>
            </Pressable>
          </View>
          <View style={styles.form}>
            <Text style={styles.rowTitle}>Add institution member</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
              {(['TEACHER', 'PRINCIPAL', 'ADMIN', 'FINANCE_OFFICER', 'TRANSPORT_MANAGER', 'LIBRARIAN', 'WARDEN', 'STAFF'] as const).map((r) => (
                <Pressable key={r} onPress={() => setMemberRole(r)} style={[styles.tab, memberRole === r && styles.tabActive]}>
                  <Text style={[styles.tabText, memberRole === r && styles.tabTextActive]}>{r}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <TextInput style={styles.input} placeholder="Member user ID" value={teacherUserId} keyboardType="numeric" onChangeText={setTeacherUserId} />
            <Pressable style={styles.primaryButton} disabled={!teacherUserId || addTeacher.isPending} onPress={() => addTeacher.mutate()}><Text style={styles.primaryText}>Add {memberRole}</Text></Pressable>
          </View>
          <View style={styles.form}>
            <Text style={styles.rowTitle}>Activate academic year</Text>
            <View style={styles.actionRow}>
              <TextInput style={[styles.input, { flex: 1 }]} placeholder="Academic year ID" keyboardType="numeric" value={activateYearId} onChangeText={setActivateYearId} />
              <Pressable style={styles.secondaryButton} disabled={!activateYearId} onPress={() => activateYear.mutate()}><Text style={styles.secondaryText}>Activate</Text></Pressable>
            </View>
          </View>
          <View style={styles.form}>
            <Text style={styles.rowTitle}>School calendar ({(calendar.data ?? []).length})</Text>
            <TextInput style={styles.input} placeholder="Event title" value={calTitle} onChangeText={setCalTitle} />
            <TextInput style={styles.input} placeholder="Starts (ISO offset)" value={calStartsAt} onChangeText={setCalStartsAt} />
            <TextInput style={styles.input} placeholder="Ends (ISO offset)" value={calEndsAt} onChangeText={setCalEndsAt} />
            <Pressable style={styles.secondaryButton} disabled={!calTitle || !calStartsAt || !calEndsAt} onPress={() => saveCalendar.mutate()}><Text style={styles.secondaryText}>Publish event</Text></Pressable>
          </View>
          <View style={styles.form}>
            <Text style={styles.rowTitle}>Schedule a class</Text>
            {(['branchId', 'sectionId', 'academicYearId', 'courseId', 'teacherUserId', 'dayOfWeek', 'startsAt', 'endsAt', 'effectiveFrom', 'room'] as const).map((k) => (
              <TextInput key={k} style={styles.input} placeholder={{ branchId: 'Branch ID', sectionId: 'Section ID', academicYearId: 'Academic year ID', courseId: 'Course ID', teacherUserId: 'Teacher user ID', dayOfWeek: 'Day (1–7)', startsAt: 'Start (HH:mm:ss)', endsAt: 'End (HH:mm:ss)', effectiveFrom: 'From (YYYY-MM-DD)', room: 'Room' }[k]} value={scheduleValues[k] ?? ''} onChangeText={(v) => setScheduleValues((p) => ({ ...p, [k]: v }))} />
            ))}
            <Pressable style={styles.primaryButton} disabled={saveTimetable.isPending || Object.values(scheduleValues).filter(Boolean).length < 10} onPress={() => saveTimetable.mutate()}><Text style={styles.primaryText}>Add timetable entry</Text></Pressable>
          </View>
          {(sections.data ?? []).map((section) => <SectionSchedule key={section.id} institutionId={institutionId} section={section} onDeactivate={(entryId) => deactivateEntry.mutate(entryId)} />)}
          <View style={styles.form}>
            <Text style={styles.rowTitle}>Teacher schedule &amp; workload</Text>
            <TextInput style={styles.input} placeholder="Teacher user ID" keyboardType="numeric" value={teacherScheduleId} onChangeText={setTeacherScheduleId} />
            {teacherSchedule.data && (
              <Text style={styles.muted}>
                {value(teacherSchedule.data, 'totalPeriods')} periods · {value(teacherSchedule.data, 'weeklyHours')} hrs/week
              </Text>
            )}
          </View>
          <EducationAcademicsPanel institutionId={institutionId} communityId={Number(institution?.community_id ?? 0)} branches={branches.data ?? []} sections={sections.data ?? []} years={years.data ?? []} courses={courses.data ?? []} students={students.data ?? []} curricula={curricula.data ?? []} />
          <EducationExtendedPanel institutionId={institutionId} mode="academics" branches={branches.data ?? []} students={students.data ?? []} courses={courses.data ?? []} years={years.data ?? []} />
          <EducationEnhancementsPanel institutionId={institutionId} mode="academics" branches={branches.data ?? []} students={students.data ?? []} courses={courses.data ?? []} years={years.data ?? []} sections={sections.data ?? []} />
          <EducationP1ParityPanel institutionId={institutionId} mode="academics" branches={branches.data ?? []} students={students.data ?? []} courses={courses.data ?? []} years={years.data ?? []} sections={sections.data ?? []} />
          <EducationP3EnhancementsPanel institutionId={institutionId} mode="academics" students={students.data ?? []} sections={sections.data ?? []} />
          <EducationV777EnterprisePanel institutionId={institutionId} mode="academics" students={students.data ?? []} />
        </View>
      )}

      {institution && tab === 'fees' && (
        <View style={styles.block}>
          <Text style={styles.sectionTitle}>Fees & payments</Text>
          {summary.isLoading ? <ActivityIndicator color={COLORS.primary} /> : (
            <View style={styles.metricRow}>
              <Metric label="Invoiced" value={money(summary.data?.fees?.invoiced)} icon="receipt-outline" />
              <Metric label="Outstanding" value={money(summary.data?.fees?.outstanding)} icon="time-outline" />
            </View>
          )}
          {(dues.data ?? []).map((d, i) => (
            <View key={d.id ?? i} style={styles.rowCard}><View style={{ flex: 1 }}><Text style={styles.rowTitle}>{value(d, 'customer_name', 'customerName', 'invoice_code', 'invoiceCode')}</Text><Text style={styles.muted}>Inv #{d.id} · Due {value(d, 'due_date', 'dueDate')}</Text></View><Text style={styles.amount}>{money(d.net_amount ?? d.netAmount)}</Text></View>
          ))}
          <EducationFinancePanel institutionId={institutionId} years={years.data ?? []} students={students.data ?? []} />
          <EducationExtendedPanel institutionId={institutionId} mode="fees" branches={branches.data ?? []} students={students.data ?? []} courses={courses.data ?? []} years={years.data ?? []} />
          <EducationEnhancementsPanel institutionId={institutionId} mode="fees" branches={branches.data ?? []} students={students.data ?? []} courses={courses.data ?? []} years={years.data ?? []} sections={sections.data ?? []} />
        </View>
      )}

      {institution && tab === 'campus' && (
        <>
          <EducationCampusPanel institutionId={institutionId} branches={branches.data ?? []} students={students.data ?? []} />
          <EducationExtendedPanel institutionId={institutionId} mode="campus" branches={branches.data ?? []} students={students.data ?? []} courses={courses.data ?? []} years={years.data ?? []} />
          <EducationP1ParityPanel institutionId={institutionId} mode="campus" branches={branches.data ?? []} students={students.data ?? []} courses={courses.data ?? []} years={years.data ?? []} sections={sections.data ?? []} />
          <EducationV777EnterprisePanel institutionId={institutionId} mode="campus" students={students.data ?? []} />
        </>
      )}

      {tab === 'student-portal' && (
        <View style={styles.block}>
          <Text style={styles.sectionTitle}>Student Portal</Text>
          {student.data?.students?.length ? student.data.students.map((child: EducationRecord) => (
            <View key={child.student_id} style={styles.rowCard}><View style={styles.avatar}><Ionicons name="school-outline" size={17} color={COLORS.primary} /></View><View style={{ flex: 1 }}><Text style={styles.rowTitle}>{value(child, 'given_name')} {value(child, 'family_name')}</Text><Text style={styles.muted}>{value(child, 'institution_name')} · {value(child, 'section_name')}</Text></View></View>
          )) : <Empty text="No linked student profile found for your account yet." />}
          {institution && institutionId > 0 && <EducationStudentPanel institutionId={institutionId} communityId={Number(institution?.community_id ?? 0)} students={students.data ?? []} branches={branches.data ?? []} sections={sections.data ?? []} years={years.data ?? []} courses={courses.data ?? []} />}
        </View>
      )}

      {tab === 'parent-portal' && (
        <View style={styles.block}>
          <Text style={styles.sectionTitle}>Parent Portal</Text>
          {parent.data?.children?.length ? parent.data.children.map((child: EducationRecord) => (
            <View key={child.student_id} style={styles.rowCard}><View style={styles.avatar}><Ionicons name="person-outline" size={17} color={COLORS.primary} /></View><View style={{ flex: 1 }}><Text style={styles.rowTitle}>{value(child, 'given_name')} {value(child, 'family_name')}</Text><Text style={styles.muted}>{value(child, 'institution_name')} · {value(child, 'section_name')}</Text><Text style={styles.hint}>Open tasks {value(child, 'open_learning_tasks')} · Fees due {money(child.outstanding_fees)}</Text></View></View>
          )) : <Empty text="No linked children returned for this guardian account." />}
          <Text style={styles.sectionTitle}>Notifications ({parent.data?.unreadCount ?? 0} unread)</Text>
          {(notifications.data ?? []).map((n) => (
            <Pressable key={n.id} style={styles.rowCard} onPress={() => (n.read_at ? undefined : markRead.mutate(Number(n.id)))}><View style={{ flex: 1 }}><Text style={styles.rowTitle}>{value(n, 'title')}</Text><Text style={styles.muted}>{value(n, 'body')}</Text></View>{!n.read_at && <View style={styles.unreadDot} />}</Pressable>
          ))}
          {institutionId > 0 && <EducationEnhancementsPanel institutionId={institutionId} mode="family" branches={branches.data ?? []} students={students.data ?? []} courses={courses.data ?? []} years={years.data ?? []} sections={sections.data ?? []} />}
        </View>
      )}

      {institution && tab === 'teacher-portal' && (
        <View style={styles.block}>
          <Text style={styles.sectionTitle}>Teacher Portal — Classes &amp; Assessments</Text>
          {(teacherAllocations.data ?? []).length === 0 ? (
            <Empty text="No teacher allocations configured for this institution yet." />
          ) : (teacherAllocations.data ?? []).map((alloc, i) => (
            <View key={alloc.id ?? i} style={styles.rowCard}><View style={{ flex: 1 }}><Text style={styles.rowTitle}>Teacher #{value(alloc, 'teacher_user_id', 'teacherUserId')}</Text><Text style={styles.muted}>Section #{value(alloc, 'section_id', 'sectionId')} · Course #{value(alloc, 'course_id', 'courseId')}</Text></View></View>
          ))}
          <EducationAcademicsPanel institutionId={institutionId} communityId={Number(institution?.community_id ?? 0)} branches={branches.data ?? []} sections={sections.data ?? []} years={years.data ?? []} courses={courses.data ?? []} students={students.data ?? []} curricula={curricula.data ?? []} />
        </View>
      )}

      {tab === 'family' && (
        <View style={styles.block}>
          <Text style={styles.sectionTitle}>Parent & student portal</Text>
          {parent.data?.children?.length ? parent.data.children.map((child: EducationRecord) => (
            <View key={child.student_id} style={styles.rowCard}><View style={styles.avatar}><Ionicons name="person-outline" size={17} color={COLORS.primary} /></View><View style={{ flex: 1 }}><Text style={styles.rowTitle}>{value(child, 'given_name')} {value(child, 'family_name')}</Text><Text style={styles.muted}>{value(child, 'institution_name')} · {value(child, 'section_name')}</Text><Text style={styles.hint}>Open tasks {value(child, 'open_learning_tasks')} · Fees due {money(child.outstanding_fees)}</Text></View></View>
          )) : <Text style={styles.muted}>No linked parent children are available for this account.</Text>}
          {student.data?.students?.map((child: EducationRecord) => (
            <View key={child.student_id} style={styles.rowCard}><View style={styles.avatar}><Ionicons name="school-outline" size={17} color={COLORS.primary} /></View><View style={{ flex: 1 }}><Text style={styles.rowTitle}>{value(child, 'given_name')} {value(child, 'family_name')}</Text><Text style={styles.muted}>{value(child, 'institution_name')} · {value(child, 'section_name')}</Text></View></View>
          ))}
          <Text style={styles.sectionTitle}>Notifications</Text>
          {(notifications.data ?? []).map((n) => (
            <Pressable key={n.id} style={styles.rowCard} onPress={() => (n.read_at ? undefined : markRead.mutate(Number(n.id)))}><View style={{ flex: 1 }}><Text style={styles.rowTitle}>{value(n, 'title')}</Text><Text style={styles.muted}>{value(n, 'body')}</Text></View>{!n.read_at && <View style={styles.unreadDot} />}</Pressable>
          ))}
          <EducationEcosystemPanel institutionId={institutionId} communityId={Number(institution?.community_id ?? 0)} mode="family" students={students.data ?? []} />
          <EducationExtendedPanel institutionId={institutionId} mode="family" branches={branches.data ?? []} students={students.data ?? []} courses={courses.data ?? []} years={years.data ?? []} />
          <EducationEnhancementsPanel institutionId={institutionId} mode="family" branches={branches.data ?? []} students={students.data ?? []} courses={courses.data ?? []} years={years.data ?? []} sections={sections.data ?? []} />
          {institutionId > 0 && <EducationP2ConsolidationPanel institutionId={institutionId} communityId={Number(institution?.community_id ?? 0)} institutionCode={value(institution ?? {}, 'code')} mode="family" branches={branches.data ?? []} sections={sections.data ?? []} students={students.data ?? []} />}
          {institutionId > 0 && <EducationV777EnterprisePanel institutionId={institutionId} mode="family" students={students.data ?? []} />}
        </View>
      )}

      {(tab === 'groups' || tab === 'career' || tab === 'ecosystem') && (
        <>
          <EducationEcosystemPanel institutionId={institutionId} communityId={Number(institution?.community_id ?? 0)} mode={tab} students={students.data ?? []} />
          {tab === 'ecosystem' && <EducationExtendedPanel institutionId={institutionId} mode="ecosystem" branches={branches.data ?? []} students={students.data ?? []} courses={courses.data ?? []} years={years.data ?? []} />}
          {tab === 'ecosystem' && <EducationEnhancementsPanel institutionId={institutionId} mode="ecosystem" branches={branches.data ?? []} students={students.data ?? []} courses={courses.data ?? []} years={years.data ?? []} sections={sections.data ?? []} />}
          {tab === 'ecosystem' && institutionId > 0 && <EducationP2ConsolidationPanel institutionId={institutionId} communityId={Number(institution?.community_id ?? 0)} institutionCode={value(institution ?? {}, 'code')} mode="ecosystem" branches={branches.data ?? []} sections={sections.data ?? []} students={students.data ?? []} />}
          {tab === 'ecosystem' && institutionId > 0 && <EducationP3EnhancementsPanel institutionId={institutionId} mode="ecosystem" students={students.data ?? []} sections={sections.data ?? []} />}
          {tab === 'ecosystem' && institutionId > 0 && <EducationV777EnterprisePanel institutionId={institutionId} mode="ecosystem" students={students.data ?? []} />}
        </>
      )}

      <Text style={styles.footer}>School data is scoped by the signed-in account and institution membership.</Text>
    </ScrollView>
  );
}

function SectionSchedule({ institutionId, section, onDeactivate }: { institutionId: number; section: EducationRecord; onDeactivate: (entryId: number) => void }) {
  const [open, setOpen] = useState(false);
  const schedule = useQuery({ queryKey: ['education', institutionId, 'timetable', section.id], queryFn: () => educationService.timetable(institutionId, Number(section.id)), enabled: open });
  return (
    <View style={styles.scheduleCard}>
      <Pressable onPress={() => setOpen((v) => !v)} style={styles.sectionHead}>
        <View><Text style={styles.rowTitle}>{value(section, 'name')}</Text><Text style={styles.muted}>Class {value(section, 'class_id', 'classId')}</Text></View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={COLORS.primary} />
      </Pressable>
      {open && (schedule.data ?? []).map((entry, i) => (
        <View key={entry.id ?? i} style={styles.scheduleRow}>
          <View style={styles.sectionHead}>
            <Text style={styles.scheduleDay}>{dayName(entry.day_of_week ?? entry.dayOfWeek)}</Text>
            {entry.id ? <Pressable onPress={() => onDeactivate(Number(entry.id))}><Text style={{ color: COLORS.error, fontSize: 11, fontWeight: '700' }}>Deactivate</Text></Pressable> : null}
          </View>
          <Text style={styles.rowTitle}>{value(entry, 'course_name', 'courseName')}</Text>
          <Text style={styles.muted}>{value(entry, 'starts_at', 'startsAt')} – {value(entry, 'ends_at', 'endsAt')}</Text>
        </View>
      ))}
    </View>
  );
}
function dayName(raw: unknown) { const d = Number(raw); return ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][d] ?? 'Day'; }
function money(raw: unknown) { const n = Number(raw); return Number.isFinite(n) ? `₹${n.toLocaleString('en-IN')}` : '₹0'; }
function Metric({ label, value, icon }: { label: string; value: string; icon: keyof typeof Ionicons.glyphMap }) { return <View style={styles.metric}><Ionicons name={icon} size={19} color={COLORS.primary} /><Text style={styles.metricValue}>{value}</Text><Text style={styles.muted}>{label}</Text></View>; }
function Empty({ text }: { text: string }) { return <View style={styles.empty}><Ionicons name="file-tray-outline" size={26} color={COLORS.textMuted} /><Text style={styles.muted}>{text}</Text></View>; }
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background }, content: { padding: 16, paddingBottom: 42, gap: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12, backgroundColor: COLORS.background },
  topline: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10 },
  eyebrow: { fontFamily: FONTS.bold, fontSize: 10, color: COLORS.primary, letterSpacing: 1.6 },
  title: { fontFamily: FONTS.displayBold, fontSize: 26, color: COLORS.text, marginTop: 3 },
  logo: { width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.primaryLight },
  schoolCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: RADIUS.lg, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  schoolIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.primaryLight },
  schoolName: { fontFamily: FONTS.bold, fontSize: 15, color: COLORS.text },
  verified: { borderRadius: 12, backgroundColor: COLORS.successLight, paddingHorizontal: 9, paddingVertical: 5 },
  verifiedText: { fontFamily: FONTS.bold, fontSize: 9, color: COLORS.success },
  onboardCard: { padding: 16, borderRadius: RADIUS.lg, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, gap: 10 },
  block: { gap: 12 }, sectionTitle: { fontFamily: FONTS.bold, fontSize: 17, color: COLORS.text },
  muted: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.textMuted, lineHeight: 18 },
  tabs: { gap: 8, paddingVertical: 2 },
  tab: { height: 40, paddingHorizontal: 13, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  tabActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  tabText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.textSecondary },
  tabTextActive: { color: '#fff' },
  metricRow: { flexDirection: 'row', gap: 10 },
  metric: { flex: 1, padding: 14, borderRadius: RADIUS.lg, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, gap: 5 },
  metricValue: { fontFamily: FONTS.displayBold, fontSize: 23, color: COLORS.text },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  quickCard: { width: '48%', minHeight: 96, padding: 13, borderRadius: RADIUS.lg, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, gap: 6 },
  quickTitle: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.text },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  primaryButton: { minHeight: 42, paddingHorizontal: 15, justifyContent: 'center', alignItems: 'center', borderRadius: RADIUS.md, backgroundColor: COLORS.primary },
  primaryText: { fontFamily: FONTS.bold, fontSize: 12, color: '#fff' },
  secondaryButton: { minHeight: 42, paddingHorizontal: 15, justifyContent: 'center', alignItems: 'center', borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border },
  secondaryText: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.text },
  form: { padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.backgroundAlt, gap: 9 },
  input: { height: 43, borderRadius: 11, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface, paddingHorizontal: 12, fontFamily: FONTS.regular, fontSize: 13, color: COLORS.text },
  actionRow: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end' },
  hint: { fontFamily: FONTS.regular, fontSize: 10, color: COLORS.textMuted, lineHeight: 15 },
  rowCard: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  rowTitle: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.text },
  avatar: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.primaryLight },
  avatarText: { fontFamily: FONTS.bold, color: COLORS.primary },
  attendanceRow: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  present: { paddingVertical: 8, paddingHorizontal: 10, borderRadius: 10, backgroundColor: COLORS.successLight },
  presentText: { fontFamily: FONTS.bold, fontSize: 10, color: COLORS.success },
  absent: { paddingVertical: 8, paddingHorizontal: 10, borderRadius: 10, backgroundColor: COLORS.errorLight },
  absentText: { fontFamily: FONTS.bold, fontSize: 10, color: COLORS.error },
  empty: { alignItems: 'center', justifyContent: 'center', padding: 22, gap: 8, borderRadius: RADIUS.lg, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  scheduleCard: { padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, gap: 8 },
  scheduleRow: { paddingVertical: 9, borderTopWidth: 1, borderTopColor: COLORS.border, gap: 3 },
  scheduleDay: { fontFamily: FONTS.bold, fontSize: 10, color: COLORS.primary },
  amount: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.text },
  footer: { textAlign: 'center', fontFamily: FONTS.regular, fontSize: 10, color: COLORS.textMuted, marginTop: 6 },
  errorTitle: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.text },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary },
  hubCard: { padding: 14, borderRadius: RADIUS.lg, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, gap: 8 },
  hubEyebrow: { fontFamily: FONTS.bold, fontSize: 10, color: COLORS.primary, letterSpacing: 1.2 },
  hubHint: { fontFamily: FONTS.regular, fontSize: 11, color: COLORS.textMuted, lineHeight: 16 },
  academyPill: { height: 40, paddingHorizontal: 13, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#FCD34D' },
  academyPillText: { fontFamily: FONTS.bold, fontSize: 11, color: '#92400E' },
});
