import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { educationService, type EducationRecord } from '@/services/educationService';
import { edStyles as s, val } from './educationStyles';
import { useEducationMutation } from './useEducationMutation';

interface Props {
  institutionId: number;
  mode: 'overview' | 'academics' | 'campus' | 'family' | 'ecosystem';
  students?: EducationRecord[];
}

export function EducationV777EnterprisePanel({ institutionId, mode, students = [] }: Props) {
  const sid = Number(students[0]?.id ?? 0);

  // Branding & Custom Domain
  const brandingQ = useQuery({
    queryKey: ['education', institutionId, 'branding'],
    queryFn: () => educationService.getBranding(institutionId),
    enabled: institutionId > 0 && mode === 'overview',
    retry: false,
  });
  const [customDomain, setCustomDomain] = useState('');
  const [tagline, setTagline] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#047857');
  useEffect(() => {
    if (brandingQ.data) {
      setCustomDomain(String(brandingQ.data.custom_domain ?? ''));
      setTagline(String(brandingQ.data.tagline ?? ''));
      setPrimaryColor(String(brandingQ.data.primary_color ?? '#047857'));
    }
  }, [brandingQ.data]);
  const saveBranding = useEducationMutation(
    () => educationService.saveBranding(institutionId, {
      customDomain: customDomain.trim() || undefined,
      tagline: tagline.trim() || undefined,
      primaryColor: primaryColor.trim() || '#047857',
    }),
    'White-label branding saved.',
  );

  // Recovery Centre
  const recoveryQ = useQuery({
    queryKey: ['education', institutionId, 'recovery-bin'],
    queryFn: () => educationService.listRecoveryBin(institutionId, 'ARCHIVED'),
    enabled: institutionId > 0 && mode === 'overview',
    retry: false,
  });
  const restoreItem = useEducationMutation<number>(
    (itemId) => educationService.restoreRecoveryItem(institutionId, itemId),
    'Archived record restored.',
  );

  // Holistic Progress Cards (NEP)
  const rubricsQ = useQuery({
    queryKey: ['education', institutionId, 'holistic-rubrics'],
    queryFn: () => educationService.listHolisticRubrics(institutionId),
    enabled: institutionId > 0 && mode === 'academics',
    retry: false,
  });
  const holisticQ = useQuery({
    queryKey: ['education', institutionId, 'holistic-assessments', sid],
    queryFn: () => educationService.listStudentHolisticAssessments(institutionId, sid),
    enabled: institutionId > 0 && mode === 'academics' && sid > 0,
    retry: false,
  });
  const [rubricCode, setRubricCode] = useState('');
  const [rubricTitle, setRubricTitle] = useState('');
  const [rubricDomain, setRubricDomain] = useState('COGNITIVE');
  const createRubric = useEducationMutation(
    () => educationService.createHolisticRubric(institutionId, {
      domain: rubricDomain,
      competencyCode: rubricCode.trim(),
      title: rubricTitle.trim(),
    }),
    'Holistic competency rubric added.',
  );
  const assessProficient = useEducationMutation<number>(
    (rubricId) => educationService.recordHolisticAssessment(institutionId, sid, {
      rubricId,
      proficiencyLevel: 'PROFICIENT',
      termLabel: 'TERM_1',
    }),
    'Holistic assessment recorded.',
  );

  // Campus CCTV Links
  const cctvQ = useQuery({
    queryKey: ['education', institutionId, 'cctv-links'],
    queryFn: () => educationService.listCctvLinks(institutionId),
    enabled: institutionId > 0 && mode === 'campus',
    retry: false,
  });
  const [cameraCode, setCameraCode] = useState('');
  const [zoneLabel, setZoneLabel] = useState('');
  const addCctv = useEducationMutation(
    () => educationService.createCctvLink(institutionId, {
      cameraCode: cameraCode.trim(),
      zoneLabel: zoneLabel.trim(),
      accessLevel: 'ADMIN_ONLY',
    }),
    'CCTV camera linked.',
  );

  // Surveys & Feedback
  const surveysQ = useQuery({
    queryKey: ['education', institutionId, 'surveys', mode],
    queryFn: () => educationService.listSurveys(institutionId, mode === 'family' ? 'PARENTS' : undefined),
    enabled: institutionId > 0 && (mode === 'family' || mode === 'ecosystem'),
    retry: false,
  });
  const [surveyTitle, setSurveyTitle] = useState('');
  const createSurvey = useEducationMutation(
    () => educationService.createSurvey(institutionId, { title: surveyTitle.trim(), audience: 'PARENTS' }),
    'Survey launched.',
  );
  const submitSurvey = useEducationMutation<number>(
    (surveyId) => educationService.submitSurveyResponse(institutionId, surveyId, {
      rating: 5,
      respondentRole: 'PARENT',
      comments: 'Submitted from mobile app',
    }),
    'Survey response submitted (5/5).',
  );

  if (mode === 'overview') {
    return (
      <View style={{ gap: 12 }}>
        <View style={s.card}>
          <Text style={s.sectionTitle}>White-Label Branding &amp; Custom Domain</Text>
          <Text style={s.muted}>Configure your institution microsite domain, tagline, and brand color.</Text>
          <TextInput style={s.input} placeholder="Custom domain (e.g. school.mana.edu)" value={customDomain} onChangeText={setCustomDomain} autoCapitalize="none" />
          <TextInput style={s.input} placeholder="Tagline" value={tagline} onChangeText={setTagline} />
          <TextInput style={s.input} placeholder="Primary color (#047857)" value={primaryColor} onChangeText={setPrimaryColor} autoCapitalize="none" />
          <Pressable style={s.btn} disabled={saveBranding.isPending} onPress={() => saveBranding.mutate()}>
            <Text style={s.btnText}>{saveBranding.isPending ? 'Saving…' : 'Save Branding'}</Text>
          </Pressable>
        </View>

        <View style={s.card}>
          <Text style={s.sectionTitle}>Undo &amp; Recovery Centre ({(recoveryQ.data ?? []).length})</Text>
          {(recoveryQ.data ?? []).length === 0 ? (
            <Text style={s.muted}>No archived records awaiting restore.</Text>
          ) : (recoveryQ.data ?? []).map((item, i) => (
            <View key={item.id ?? i} style={s.itemRow}>
              <Text style={s.itemText}>{val(item, 'display_label')} · {val(item, 'entity_type')} #{val(item, 'entity_id')}</Text>
              <Pressable style={s.btnOutline} disabled={restoreItem.isPending} onPress={() => restoreItem.mutate(Number(item.id))}>
                <Text style={s.btnOutlineText}>Restore</Text>
              </Pressable>
            </View>
          ))}
        </View>
      </View>
    );
  }

  if (mode === 'academics') {
    return (
      <View style={s.card}>
        <Text style={s.sectionTitle}>Holistic Progress Cards (NEP)</Text>
        <View style={s.row}>
          {(['COGNITIVE', 'SOCIO_EMOTIONAL', 'PHYSICAL', 'ARTS_CREATIVE', 'LIFE_SKILLS'] as const).map((dom) => (
            <Pressable key={dom} style={[s.chip, rubricDomain === dom && s.chipActive]} onPress={() => setRubricDomain(dom)}>
              <Text style={[s.chipText, rubricDomain === dom && s.chipTextActive]}>{dom.replace('_', ' ')}</Text>
            </Pressable>
          ))}
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { width: 110 }]} placeholder="Code" value={rubricCode} onChangeText={setRubricCode} autoCapitalize="characters" />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Competency title" value={rubricTitle} onChangeText={setRubricTitle} />
          <Pressable style={s.btn} disabled={!rubricCode.trim() || !rubricTitle.trim() || createRubric.isPending} onPress={() => { createRubric.mutate(); setRubricCode(''); setRubricTitle(''); }}>
            <Text style={s.btnText}>Add</Text>
          </Pressable>
        </View>
        {(rubricsQ.data ?? []).map((r, i) => (
          <View key={r.id ?? i} style={s.itemRow}>
            <Text style={s.itemText}>{val(r, 'title')} · {val(r, 'domain')}</Text>
            {sid > 0 ? (
              <Pressable style={s.btnOutline} disabled={assessProficient.isPending} onPress={() => assessProficient.mutate(Number(r.id))}>
                <Text style={s.btnOutlineText}>Rate Proficient</Text>
              </Pressable>
            ) : null}
          </View>
        ))}
        {(holisticQ.data ?? []).length > 0 ? (
          <Text style={s.notice}>Latest holistic ratings for student #{sid}: {(holisticQ.data ?? []).slice(0, 3).map((h) => `${val(h, 'competency_code')}=${val(h, 'proficiency_level')}`).join(', ')}</Text>
        ) : null}
      </View>
    );
  }

  if (mode === 'campus') {
    return (
      <View style={s.card}>
        <Text style={s.sectionTitle}>Campus CCTV Links ({(cctvQ.data ?? []).length})</Text>
        <View style={s.row}>
          <TextInput style={[s.input, { width: 120 }]} placeholder="CAM-01" value={cameraCode} onChangeText={setCameraCode} autoCapitalize="characters" />
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Zone (Main Gate, Lab 2)" value={zoneLabel} onChangeText={setZoneLabel} />
          <Pressable style={s.btn} disabled={!cameraCode.trim() || !zoneLabel.trim() || addCctv.isPending} onPress={() => { addCctv.mutate(); setCameraCode(''); setZoneLabel(''); }}>
            <Text style={s.btnText}>Link</Text>
          </Pressable>
        </View>
        {(cctvQ.data ?? []).map((c, i) => (
          <View key={c.id ?? i} style={s.itemRow}>
            <Text style={s.itemText}>{val(c, 'zone_label')} · {val(c, 'camera_code')} ({val(c, 'access_level')})</Text>
          </View>
        ))}
      </View>
    );
  }

  return (
    <View style={s.card}>
      <Text style={s.sectionTitle}>Surveys &amp; Feedback ({(surveysQ.data ?? []).length})</Text>
      {mode === 'ecosystem' ? (
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="New survey title" value={surveyTitle} onChangeText={setSurveyTitle} />
          <Pressable style={s.btn} disabled={!surveyTitle.trim() || createSurvey.isPending} onPress={() => { createSurvey.mutate(); setSurveyTitle(''); }}>
            <Text style={s.btnText}>Launch</Text>
          </Pressable>
        </View>
      ) : null}
      {(surveysQ.data ?? []).length === 0 ? (
        <Text style={s.muted}>No active surveys right now.</Text>
      ) : (surveysQ.data ?? []).map((sv, i) => (
        <View key={sv.id ?? i} style={s.itemRow}>
          <Text style={s.itemText}>{val(sv, 'title')} · {val(sv, 'audience')} ({val(sv, 'response_count')} responses)</Text>
          <Pressable style={s.btnOutline} disabled={submitSurvey.isPending} onPress={() => submitSurvey.mutate(Number(sv.id))}>
            <Text style={s.btnOutlineText}>Rate 5★</Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
}
