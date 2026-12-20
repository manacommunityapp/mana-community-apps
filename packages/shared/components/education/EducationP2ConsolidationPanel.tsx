import { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { educationService, type EducationRecord } from '@/services/educationService';
import { edStyles as s, val } from './educationStyles';
import { useEducationMutation } from './useEducationMutation';
import { EducationS3UploadPicker } from './EducationS3UploadPicker';

interface Props {
  institutionId: number;
  communityId?: number;
  institutionCode?: string;
  mode: 'overview' | 'family' | 'ecosystem';
  branches?: EducationRecord[];
  sections?: EducationRecord[];
  students?: EducationRecord[];
}

export function EducationP2ConsolidationPanel({
  institutionId,
  communityId = 0,
  institutionCode = '',
  mode,
  branches = [],
  sections = [],
  students = [],
}: Props) {
  const qc = useQueryClient();
  const [diaryTitle, setDiaryTitle] = useState('');
  const [diaryNotes, setDiaryNotes] = useState('');
  const [diaryMediaId, setDiaryMediaId] = useState('');
  const [ticketName, setTicketName] = useState('Parent Pass');
  const [ticketPrice, setTicketPrice] = useState('200');
  const [galleryCaption, setGalleryCaption] = useState('');
  const [galleryMediaId, setGalleryMediaId] = useState('');

  const modulesQ = useQuery({
    queryKey: ['education', institutionId, 'modules'],
    queryFn: () => educationService.institutionModules(institutionId),
    enabled: institutionId > 0 && mode === 'overview',
    retry: false,
  });
  const diaryQ = useQuery({
    queryKey: ['education', institutionId, 'diary'],
    queryFn: () => educationService.diaryEntries(institutionId),
    enabled: institutionId > 0 && mode === 'family',
    retry: false,
  });
  const eventsQ = useQuery({
    queryKey: ['education', institutionId, 'bridged-events'],
    queryFn: () => educationService.bridgedCommunityEvents(institutionId),
    enabled: institutionId > 0 && mode === 'ecosystem',
    retry: false,
  });

  const activeEventId = Number(eventsQ.data?.[0]?.event_id ?? 0);
  const ticketsQ = useQuery({
    queryKey: ['education', institutionId, 'event-tickets', activeEventId],
    queryFn: () => educationService.eventTicketCategories(institutionId, activeEventId),
    enabled: institutionId > 0 && mode === 'ecosystem' && activeEventId > 0,
    retry: false,
  });
  const galleryQ = useQuery({
    queryKey: ['education', institutionId, 'event-gallery', activeEventId],
    queryFn: () => educationService.eventGallery(institutionId, activeEventId),
    enabled: institutionId > 0 && mode === 'ecosystem' && activeEventId > 0,
    retry: false,
  });

  const toggleMod = useEducationMutation<{ code: string; on: boolean }>(
    ({ code, on }) => {
      const existing = (modulesQ.data?.moduleOverrides ?? {}) as Record<string, boolean>;
      return educationService.updateModuleOverrides(institutionId, { ...existing, [code]: !on });
    },
    'SaaS module override updated.',
  );
  const postDiary = useEducationMutation(
    () => educationService.createDiaryEntry(institutionId, {
      branchId: Number(branches[0]?.id),
      sectionId: Number(sections[0]?.id),
      entryType: 'CLASSWORK',
      title: diaryTitle,
      notes: diaryNotes,
      ...(diaryMediaId ? { mediaId: diaryMediaId } : {}),
    }),
    'Digital diary entry published.',
  );
  const ackDiary = useEducationMutation<number>(
    (entryId) => educationService.acknowledgeDiaryEntry(institutionId, entryId, { studentId: Number(students[0]?.id), note: 'Acknowledged on mobile' }),
    'Diary acknowledged.',
  );
  const addTicket = useEducationMutation(
    () => educationService.addEventTicketCategory(institutionId, activeEventId, { name: ticketName, price: Number(ticketPrice || 0), capacity: 100 }),
    'Ticket tier added to Mana Ticketing.',
  );
  const addGallery = useEducationMutation(
    () => educationService.addEventGalleryItem(institutionId, activeEventId, { mediaId: galleryMediaId, albumName: 'Campus Highlights', caption: galleryCaption, featured: true }),
    'Photo added to Mana Event Gallery.',
  );

  const enabledSet = new Set<string>((modulesQ.data?.enabledModules as string[]) ?? []);
  const allModules = (modulesQ.data?.allModules as string[]) ?? [];

  return (
    <View style={{ gap: 12 }}>
      {mode === 'overview' && (
        <View style={s.card}>
          <Text style={s.sectionTitle}>SaaS Module Feature Gating ({val(modulesQ.data, 'planCode')})</Text>
          {institutionCode ? <Text style={s.muted}>Guest micro-site: /education/school/{institutionCode}</Text> : null}
          <View style={s.row}>
            {allModules.slice(0, 16).map((mod) => {
              const on = enabledSet.has(mod);
              return (
                <Pressable key={mod} onPress={() => toggleMod.mutate({ code: mod, on })} style={[s.chip, on && s.chipActive]}>
                  <Text style={[s.chipText, on && s.chipTextActive]}>{on ? '✓ ' : ''}{mod}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {mode === 'family' && (
        <View style={s.card}>
          <Text style={s.sectionTitle}>Digital Diary ({(diaryQ.data ?? []).length})</Text>
          <TextInput style={s.input} placeholder="Diary heading" value={diaryTitle} onChangeText={setDiaryTitle} />
          <TextInput style={s.input} placeholder="Classwork / homework note" value={diaryNotes} onChangeText={setDiaryNotes} />
          <EducationS3UploadPicker communityId={communityId} moduleId={`diary-${institutionId}`} label="Attach diary photo/PDF (S3)" onUploaded={(id) => setDiaryMediaId(id)} />
          <Pressable style={s.btn} disabled={!diaryTitle || !diaryNotes} onPress={() => postDiary.mutate()}><Text style={s.btnText}>Publish Diary</Text></Pressable>
          {(diaryQ.data ?? []).slice(0, 5).map((d) => (
            <View key={d.id} style={s.row}>
              <Text style={[s.muted, { flex: 1 }]}>{val(d, 'title')} · {val(d, 'diary_date')} (Acks: {val(d, 'ack_count')})</Text>
              <Pressable style={s.btnOutline} onPress={() => ackDiary.mutate(Number(d.id))}><Text style={s.btnOutlineText}>{d.acknowledged_by_me ? 'Signed' : 'Ack'}</Text></Pressable>
            </View>
          ))}
        </View>
      )}

      {mode === 'ecosystem' && activeEventId > 0 && (
        <View style={s.card}>
          <Text style={s.sectionTitle}>Mana Ticketing ({(ticketsQ.data ?? []).length}) &amp; Gallery ({(galleryQ.data ?? []).length})</Text>
          <Text style={s.muted}>Bridged Event #{activeEventId} ({val(eventsQ.data?.[0], 'title')})</Text>
          <View style={s.row}>
            <TextInput style={[s.input, { flex: 1 }]} placeholder="Ticket tier" value={ticketName} onChangeText={setTicketName} />
            <TextInput style={[s.input, { width: 80 }]} placeholder="INR" keyboardType="numeric" value={ticketPrice} onChangeText={setTicketPrice} />
            <Pressable style={s.btn} disabled={!ticketName} onPress={() => addTicket.mutate()}><Text style={s.btnText}>+ Tier</Text></Pressable>
          </View>
          <EducationS3UploadPicker communityId={communityId} moduleId={`event-gallery-${activeEventId}`} label="Upload Event Photo to S3" onUploaded={(id, name) => { setGalleryMediaId(id); if (!galleryCaption) setGalleryCaption(name); }} />
          <View style={s.row}>
            <TextInput style={[s.input, { flex: 1 }]} placeholder="Photo caption" value={galleryCaption} onChangeText={setGalleryCaption} />
            <Pressable style={s.btnOutline} disabled={!galleryMediaId} onPress={() => addGallery.mutate()}><Text style={s.btnOutlineText}>Save Photo</Text></Pressable>
          </View>
        </View>
      )}
    </View>
  );
}
