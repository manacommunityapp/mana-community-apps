import { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { educationService, type EducationRecord } from '@/services/educationService';
import { edStyles as s, val } from './educationStyles';
import { EducationS3UploadPicker } from './EducationS3UploadPicker';
import { useEducationMutation } from './useEducationMutation';

interface Props {
  institutionId: number;
  communityId?: number;
  branches: EducationRecord[];
  sections: EducationRecord[];
  years: EducationRecord[];
  courses: EducationRecord[];
  students: EducationRecord[];
  curricula: EducationRecord[];
}

export function EducationAcademicsPanel({ institutionId, communityId = 0, branches, sections, years, courses, students, curricula }: Props) {
  const qc = useQueryClient();
  const sec = Number(sections[0]?.id ?? 0);
  const crs = Number(courses[0]?.id ?? 0);
  const stu = Number(students[0]?.id ?? 0);
  const cur = Number(curricula[0]?.id ?? 0);

  const [taskKind, setTaskKind] = useState<'HOMEWORK' | 'ASSIGNMENT'>('HOMEWORK');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskInstructions, setTaskInstructions] = useState('');
  const [subTaskId, setSubTaskId] = useState('');
  const [subAnswer, setSubAnswer] = useState('');
  const [gradeSubId, setGradeSubId] = useState('');
  const [gradeScore, setGradeScore] = useState('');
  const [examTitle, setExamTitle] = useState('');
  const [examDate, setExamDate] = useState('');
  const [examId, setExamId] = useState('');
  const [markScore, setMarkScore] = useState('');
  const [scaleGrade, setScaleGrade] = useState('A');
  const [scaleMin, setScaleMin] = useState('80');
  const [certTitle, setCertTitle] = useState('');
  const [certToken, setCertToken] = useState('');
  const [vcTitle, setVcTitle] = useState('');
  const [vcUrl, setVcUrl] = useState('');
  const [vcTeacher, setVcTeacher] = useState('');
  const [qPrompt, setQPrompt] = useState('');
  const [qAnsKey, setQAnsKey] = useState('');
  const [lpTitle, setLpTitle] = useState('');
  const [lpDate, setLpDate] = useState('');
  const [sylTitle, setSylTitle] = useState('');
  const [matTitle, setMatTitle] = useState('');
  const [matMediaId, setMatMediaId] = useState('');
  const [quizTitle, setQuizTitle] = useState('');
  const [selectedQuizId, setSelectedQuizId] = useState(0);
  const [quizQId, setQuizQId] = useState('');
  const [quizAns, setQuizAns] = useState<Record<string, string>>({});

  const hwQ = useQuery({ queryKey: ['education', institutionId, 'hw', sec], queryFn: () => educationService.homework(institutionId, sec), enabled: sec > 0, retry: false });
  const asgQ = useQuery({ queryKey: ['education', institutionId, 'asg', sec], queryFn: () => educationService.assignments(institutionId, sec), enabled: sec > 0, retry: false });
  const examQ = useQuery({ queryKey: ['education', institutionId, 'exams', sec], queryFn: () => educationService.examinations(institutionId, sec), enabled: sec > 0, retry: false });
  const rcQ = useQuery({ queryKey: ['education', institutionId, 'rc', stu], queryFn: () => educationService.reportCards(institutionId, stu), enabled: stu > 0, retry: false });
  const vcQ = useQuery({ queryKey: ['education', institutionId, 'vc', sec], queryFn: () => educationService.virtualClasses(institutionId, sec), enabled: sec > 0, retry: false });
  const qbQ = useQuery({ queryKey: ['education', institutionId, 'qb', crs], queryFn: () => educationService.questionBank(institutionId, crs), enabled: crs > 0, retry: false });
  const lpQ = useQuery({ queryKey: ['education', institutionId, 'lp', sec], queryFn: () => educationService.lessonPlans(institutionId, sec), enabled: sec > 0, retry: false });
  const matQ = useQuery({ queryKey: ['education', institutionId, 'mats', sec], queryFn: () => educationService.learningMaterials(institutionId, sec), enabled: sec > 0, retry: false });
  const quizQ = useQuery({ queryKey: ['education', institutionId, 'quizzes', sec], queryFn: () => educationService.quizzes(institutionId, sec), enabled: sec > 0, retry: false });
  const qid = selectedQuizId || Number(quizQ.data?.[0]?.id ?? 0);
  const quizQsQ = useQuery({ queryKey: ['education', institutionId, 'quiz-q', qid], queryFn: () => educationService.quizQuestions(institutionId, qid), enabled: qid > 0, retry: false });
  const quizAttQ = useQuery({ queryKey: ['education', institutionId, 'quiz-att', qid], queryFn: () => educationService.quizAttempts(institutionId, qid), enabled: qid > 0, retry: false });

  const refresh = () => qc.invalidateQueries({ queryKey: ['education'] });

  const addTask = useEducationMutation(() => {
    const p = { branchId: Number(branches[0]?.id), academicYearId: Number(years[0]?.id), courseId: crs, title: taskTitle, instructions: taskInstructions };
    return taskKind === 'HOMEWORK' ? educationService.createHomework(institutionId, sec, p) : educationService.createAssignment(institutionId, sec, p);
  }, 'Task published.');
  const submitTask = useEducationMutation(() => educationService.submitLearningTask(institutionId, Number(subTaskId), stu, { answerText: subAnswer }), 'Submission recorded.');
  const gradeSub = useEducationMutation(() => educationService.gradeSubmission(institutionId, Number(gradeSubId), { score: Number(gradeScore) }), 'Submission graded.');
  const addExam = useEducationMutation(() => educationService.createExamination(institutionId, { branchId: Number(branches[0]?.id), sectionId: sec, academicYearId: Number(years[0]?.id), courseId: crs, title: examTitle, examDate, maximumScore: 100, passingScore: 35 }), 'Exam scheduled.');
  const completeExam = useEducationMutation(() => educationService.examinationStatus(institutionId, Number(examId), 'COMPLETED'), 'Exam marked COMPLETED.');
  const saveMark = useEducationMutation(() => educationService.recordExamMark(institutionId, Number(examId), stu, { score: Number(markScore) }), 'Mark saved.');
  const addScale = useEducationMutation(() => educationService.createGradingScale(institutionId, { name: 'DEFAULT', grade: scaleGrade, minimumPercent: Number(scaleMin), maximumPercent: 100 }), 'Grading scale added.');
  const genRc = useEducationMutation(() => educationService.generateReportCard(institutionId, stu, { academicYearId: Number(years[0]?.id), term: 'TERM_1' }), 'Report card generated.');
  const pubRc = useMutation({ mutationFn: (reportId: number) => educationService.publishReportCard(institutionId, reportId), onSuccess: async () => { Alert.alert('Done', 'Report card published.'); await refresh(); }, onError: (e: Error) => Alert.alert('Error', e.message) });
  const issueCert = useEducationMutation(() => educationService.issueCertificate(institutionId, stu, { certificateType: 'BONAFIDE', title: certTitle }), 'Certificate issued.');
  const verifyCert = useMutation({ mutationFn: () => educationService.verifyCertificate(certToken), onSuccess: (r) => Alert.alert('Verified', `${val(r, 'title')} · ${val(r, 'given_name')}`), onError: (e: Error) => Alert.alert('Invalid', e.message) });
  const addVc = useEducationMutation(() => educationService.createVirtualClass(institutionId, { branchId: Number(branches[0]?.id), sectionId: sec, academicYearId: Number(years[0]?.id), courseId: crs, teacherUserId: Number(vcTeacher), title: vcTitle, joinUrl: vcUrl, startsAt: new Date().toISOString(), endsAt: new Date(Date.now() + 3600000).toISOString() }), 'Online class scheduled.');
  const addQ = useEducationMutation(() => educationService.createQuestion(institutionId, { courseId: crs, questionType: 'MULTIPLE_CHOICE', prompt: qPrompt, answerKey: qAnsKey, difficulty: 'MEDIUM', marks: 1 }), 'Question added.');
  const addLp = useEducationMutation(() => educationService.createLessonPlan(institutionId, { branchId: Number(branches[0]?.id), sectionId: sec, academicYearId: Number(years[0]?.id), courseId: crs, lessonDate: lpDate, title: lpTitle }), 'Lesson plan added.');
  const addSyl = useEducationMutation(() => educationService.addSyllabusUnit(institutionId, cur, { sequenceNumber: 1, title: sylTitle }), 'Syllabus unit added.');
  const addMat = useEducationMutation(() => educationService.createLearningMaterial(institutionId, { branchId: Number(branches[0]?.id), sectionId: sec, academicYearId: Number(years[0]?.id), courseId: crs, materialType: 'NOTE', title: matTitle, ...(matMediaId ? { mediaId: matMediaId } : {}) }), 'Study material added.');
  const addQuiz = useEducationMutation(() => educationService.createQuiz(institutionId, { branchId: Number(branches[0]?.id), sectionId: sec, academicYearId: Number(years[0]?.id), courseId: crs, title: quizTitle, passingPercent: 50 }), 'Quiz created.');
  const attachQuizQ = useEducationMutation(() => educationService.addQuizQuestion(institutionId, qid, { questionId: Number(quizQId), sequenceNumber: (quizQsQ.data?.length ?? 0) + 1, marks: 1 }), 'Question attached to quiz.');
  const submitQuiz = useEducationMutation(() => educationService.submitQuizAttempt(institutionId, qid, stu, quizAns), 'Quiz auto-graded.');

  return (
    <View style={{ gap: 12 }}>
      <View style={s.card}>
        <View style={s.row}>
          <Text style={[s.sectionTitle, { flex: 1 }]}>Tasks (HW {(hwQ.data ?? []).length} · Asg {(asgQ.data ?? []).length})</Text>
          <Pressable style={s.chip} onPress={() => setTaskKind((k) => (k === 'HOMEWORK' ? 'ASSIGNMENT' : 'HOMEWORK'))}><Text style={s.chipText}>{taskKind}</Text></Pressable>
        </View>
        <TextInput style={s.input} placeholder="Task title" value={taskTitle} onChangeText={setTaskTitle} />
        <TextInput style={s.input} placeholder="Instructions" value={taskInstructions} onChangeText={setTaskInstructions} />
        <Pressable style={s.btn} disabled={!sec || !crs || !taskTitle || !taskInstructions} onPress={() => addTask.mutate()}><Text style={s.btnText}>Publish {taskKind.toLowerCase()}</Text></Pressable>
        <View style={s.row}>
          <TextInput style={[s.input, { width: 80 }]} placeholder="Task ID" keyboardType="numeric" value={subTaskId} onChangeText={setSubTaskId} />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Answer text" value={subAnswer} onChangeText={setSubAnswer} />
          <Pressable style={s.btnOutline} disabled={!subTaskId || !stu || !subAnswer} onPress={() => submitTask.mutate()}><Text style={s.btnOutlineText}>Submit</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { width: 85 }]} placeholder="Sub ID" keyboardType="numeric" value={gradeSubId} onChangeText={setGradeSubId} />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Score" keyboardType="numeric" value={gradeScore} onChangeText={setGradeScore} />
          <Pressable style={s.btnOutline} disabled={!gradeSubId || !gradeScore} onPress={() => gradeSub.mutate()}><Text style={s.btnOutlineText}>Grade</Text></Pressable>
        </View>
      </View>

      <View style={s.card}>
        <Text style={s.sectionTitle}>Exams ({(examQ.data ?? []).length}), Report cards ({(rcQ.data ?? []).length}) & Certificates</Text>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Exam title" value={examTitle} onChangeText={setExamTitle} />
          <TextInput style={[s.input, { width: 115 }]} placeholder="YYYY-MM-DD" value={examDate} onChangeText={setExamDate} />
        </View>
        <Pressable style={s.btn} disabled={!sec || !examTitle || !examDate} onPress={() => addExam.mutate()}><Text style={s.btnText}>Schedule exam</Text></Pressable>
        <View style={s.row}>
          <TextInput style={[s.input, { width: 75 }]} placeholder="Exam ID" keyboardType="numeric" value={examId} onChangeText={setExamId} />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Score" keyboardType="numeric" value={markScore} onChangeText={setMarkScore} />
          <Pressable style={s.btnOutline} disabled={!examId} onPress={() => completeExam.mutate()}><Text style={s.btnOutlineText}>Complete</Text></Pressable>
          <Pressable style={s.btnOutline} disabled={!examId || !stu || !markScore} onPress={() => saveMark.mutate()}><Text style={s.btnOutlineText}>Save</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { width: 70 }]} placeholder="Grade" value={scaleGrade} onChangeText={setScaleGrade} />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Min %" keyboardType="numeric" value={scaleMin} onChangeText={setScaleMin} />
          <Pressable style={s.btnOutline} onPress={() => addScale.mutate()}><Text style={s.btnOutlineText}>Add scale</Text></Pressable>
        </View>
        <View style={s.row}>
          <Pressable style={s.btnOutline} disabled={!stu} onPress={() => genRc.mutate()}><Text style={s.btnOutlineText}>Generate report card</Text></Pressable>
          {(rcQ.data ?? []).filter((r) => val(r, 'status') === 'DRAFT').slice(0, 1).map((r) => (
            <Pressable key={r.id} style={s.btn} onPress={() => pubRc.mutate(Number(r.id))}><Text style={s.btnText}>Publish #{r.id}</Text></Pressable>
          ))}
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Certificate title" value={certTitle} onChangeText={setCertTitle} />
          <Pressable style={s.btnOutline} disabled={!stu || !certTitle} onPress={() => issueCert.mutate()}><Text style={s.btnOutlineText}>Issue</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Verify cert token" value={certToken} onChangeText={setCertToken} />
          <Pressable style={s.btnOutline} disabled={!certToken} onPress={() => verifyCert.mutate()}><Text style={s.btnOutlineText}>Verify</Text></Pressable>
        </View>
      </View>

      <View style={s.card}>
        <Text style={s.sectionTitle}>LMS Materials ({(matQ.data ?? []).length}), Quizzes ({(quizQ.data ?? []).length}), Virtual ({(vcQ.data ?? []).length})</Text>
        <TextInput style={s.input} placeholder="Virtual session title" value={vcTitle} onChangeText={setVcTitle} />
        <TextInput style={s.input} placeholder="HTTPS join URL" value={vcUrl} onChangeText={setVcUrl} />
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Teacher user ID" keyboardType="numeric" value={vcTeacher} onChangeText={setVcTeacher} />
          <Pressable style={s.btn} disabled={!sec || !vcTitle || !vcUrl || !vcTeacher} onPress={() => addVc.mutate()}><Text style={s.btnText}>Schedule</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Question prompt" value={qPrompt} onChangeText={setQPrompt} />
          <TextInput style={[s.input, { width: 80 }]} placeholder="Key" value={qAnsKey} onChangeText={setQAnsKey} />
          <Pressable style={s.btnOutline} disabled={!crs || !qPrompt} onPress={() => addQ.mutate()}><Text style={s.btnOutlineText}>+ Q ({(qbQ.data ?? []).length})</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Lesson title" value={lpTitle} onChangeText={setLpTitle} />
          <TextInput style={[s.input, { width: 110 }]} placeholder="YYYY-MM-DD" value={lpDate} onChangeText={setLpDate} />
          <Pressable style={s.btnOutline} disabled={!sec || !lpTitle || !lpDate} onPress={() => addLp.mutate()}><Text style={s.btnOutlineText}>+ LP ({(lpQ.data ?? []).length})</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Study material title" value={matTitle} onChangeText={setMatTitle} />
          <Pressable style={s.btnOutline} disabled={!sec || !crs || !matTitle} onPress={() => addMat.mutate()}><Text style={s.btnOutlineText}>Add material</Text></Pressable>
        </View>
        <EducationS3UploadPicker
          communityId={communityId}
          moduleId={String(institutionId)}
          label={matMediaId ? 'S3 material attached' : 'Attach study material (S3)'}
          onUploaded={(mediaId, fileName) => { setMatMediaId(mediaId); if (!matTitle) setMatTitle(fileName); }}
        />
        {cur > 0 && (
          <View style={s.row}>
            <TextInput style={[s.input, { flex: 1 }]} placeholder="Syllabus unit title" value={sylTitle} onChangeText={setSylTitle} />
            <Pressable style={s.btnOutline} disabled={!sylTitle} onPress={() => addSyl.mutate()}><Text style={s.btnOutlineText}>Add unit</Text></Pressable>
          </View>
        )}
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Interactive quiz title" value={quizTitle} onChangeText={setQuizTitle} />
          <Pressable style={s.btn} disabled={!sec || !crs || !quizTitle} onPress={() => addQuiz.mutate()}><Text style={s.btnText}>Create quiz</Text></Pressable>
        </View>
        <View style={s.row}>
          {(quizQ.data ?? []).map((qz) => (
            <Pressable key={qz.id} onPress={() => setSelectedQuizId(Number(qz.id))} style={[s.chip, qid === Number(qz.id) && s.chipActive]}>
              <Text style={[s.chipText, qid === Number(qz.id) && s.chipTextActive]}>{val(qz, 'title')}</Text>
            </Pressable>
          ))}
        </View>
        {qid > 0 && (
          <>
            <View style={s.row}>
              <TextInput style={[s.input, { flex: 1 }]} placeholder="Question ID to attach" keyboardType="numeric" value={quizQId} onChangeText={setQuizQId} />
              <Pressable style={s.btnOutline} disabled={!quizQId} onPress={() => attachQuizQ.mutate()}><Text style={s.btnOutlineText}>Attach</Text></Pressable>
            </View>
            {(quizQsQ.data ?? []).map((qq) => (
              <View key={qq.id} style={s.itemRow}>
                <Text style={s.itemText}>{val(qq, 'sequence_number')}. {val(qq, 'prompt')}</Text>
                <TextInput style={[s.input, { width: 90, height: 34 }]} placeholder="Ans" value={quizAns[String(qq.question_id)] ?? ''} onChangeText={(v) => setQuizAns((p) => ({ ...p, [String(qq.question_id)]: v }))} />
              </View>
            ))}
            {(quizQsQ.data?.length ?? 0) > 0 && <Pressable style={s.btn} disabled={!stu} onPress={() => submitQuiz.mutate()}><Text style={s.btnText}>Submit & auto-grade ({(quizAttQ.data ?? []).length})</Text></Pressable>}
          </>
        )}
      </View>
    </View>
  );
}
