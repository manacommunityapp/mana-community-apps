import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, RefreshControl, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import { COLORS, SPACING, RADIUS } from '@/constants/config';
import { useAuth } from '@/hooks/useAuth';
import { mediaService } from '@/services/mediaService';
import { smartHelpdeskService, HelpdeskTicketDto } from '@/services/smartHelpdeskService';
import { roleManagementService } from '@/services/roleManagementService';

const statusOptions = ['ALL', 'OPEN', 'IN_PROGRESS', 'ON_HOLD', 'RESOLVED', 'CLOSED'] as const;

export default function AdminHelpdeskScreen() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [status, setStatus] = useState<string>('ALL');
  const [category, setCategory] = useState<string>('ALL');
  const [priority, setPriority] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [assigneeIds, setAssigneeIds] = useState<Record<string, string>>({});
  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});
  const [resolutionCodes, setResolutionCodes] = useState<Record<string, string>>({});
  const [ticketUpdates, setTicketUpdates] = useState<Record<string, string>>({});
  const [holdReasons, setHoldReasons] = useState<Record<string, string>>({});
  const [proofPhotos, setProofPhotos] = useState<Record<string, string>>({});
  const [selectedAssignees, setSelectedAssignees] = useState<Record<string, number>>({});
  const [scheduleDrafts, setScheduleDrafts] = useState<Record<string, Date>>({});
  const [schedulePicker, setSchedulePicker] = useState<{ ticketId: string; mode: 'date' | 'time' } | null>(null);

  const { data: tickets = [], isLoading, isRefetching, refetch, error } = useQuery({
    queryKey: ['helpdesk', 'community-tickets'],
    queryFn: () => smartHelpdeskService.getCommunityTickets(),
  });
  const { data: assignees = [] } = useQuery({
    queryKey: ['helpdesk', 'assignees'],
    queryFn: async () => {
      const groups = await Promise.all(['STAFF', 'TECHNICIAN', 'HELPDESK_ADMIN'].map((role) => roleManagementService.getUsersByRole(role)));
      return Array.from(new Map(groups.flat().map((person) => [person.id, person])).values());
    },
  });

  const refreshTickets = () => queryClient.invalidateQueries({ queryKey: ['helpdesk'] });
  const assignMutation = useMutation({
    mutationFn: ({ ticketId, assigneeId }: { ticketId: string; assigneeId: number }) => smartHelpdeskService.assignTicket(ticketId, assigneeId),
    onSuccess: refreshTickets,
    onError: (e: any) => Alert.alert('Assignment failed', e?.response?.data?.message || e?.message || 'Please try again.'),
  });
  const statusMutation = useMutation({
    mutationFn: ({ ticketId, next, note }: { ticketId: string; next: 'IN_PROGRESS' | 'ON_HOLD'; note?: string }) =>
      smartHelpdeskService.updateTicketStatus(ticketId, next, note),
    onSuccess: (_result, variables) => {
      setHoldReasons((previous) => ({ ...previous, [variables.ticketId]: '' }));
      refreshTickets();
    },
    onError: (e: any) => Alert.alert('Could not update ticket', e?.response?.data?.message || e?.message || 'Please try again.'),
  });
  const scheduleMutation = useMutation({
    mutationFn: ({ ticketId, scheduledAt }: { ticketId: string; scheduledAt: string }) => smartHelpdeskService.scheduleTicket(ticketId, scheduledAt),
    onSuccess: refreshTickets,
    onError: (e: any) => Alert.alert('Could not schedule visit', e?.response?.data?.message || e?.message || 'Please try again.'),
  });
  const commentMutation = useMutation({
    mutationFn: ({ ticketId, message }: { ticketId: string; message: string }) => smartHelpdeskService.addComment(ticketId, message),
    onSuccess: (_result, variables) => {
      setTicketUpdates((previous) => ({ ...previous, [variables.ticketId]: '' }));
      refreshTickets();
    },
    onError: (e: any) => Alert.alert('Could not post update', e?.response?.data?.message || e?.message || 'Please try again.'),
  });
  const resolveMutation = useMutation({
    mutationFn: async ({ ticket }: { ticket: HelpdeskTicketDto }) => {
      const uri = proofPhotos[ticket.id];
      if (!uri) throw new Error('Select a proof photo before resolving this request.');
      const communityId = Number(user?.communityId);
      if (!Number.isFinite(communityId) || communityId <= 0) throw new Error('Select a community before uploading proof.');
      const name = uri.split('/').pop()?.split('?')[0] || `helpdesk-resolution-${ticket.id}.jpg`;
      const uploaded = await mediaService.uploadMedia(
        { uri, name, type: /\.png$/i.test(name) ? 'image/png' : 'image/jpeg' },
        { module: 'COMPLAINT', moduleId: 'helpdesk', communityId, mediaType: 'IMAGE', altText: 'Helpdesk resolution proof' },
      );
      return smartHelpdeskService.resolveTicket(ticket.id, resolutionNotes[ticket.id]?.trim() || 'Work completed.', uploaded.url, resolutionCodes[ticket.id] || '');
    },
    onSuccess: refreshTickets,
    onError: (e: any) => Alert.alert('Could not resolve ticket', e?.response?.data?.message || e?.message || 'Please try again.'),
  });

  const selectProofPhoto = async (ticketId: string) => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (permission.status !== 'granted') return Alert.alert('Permission Required', 'Allow photo library access to attach resolution proof.');
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7, allowsEditing: true, aspect: [4, 3] });
    if (!result.canceled && result.assets[0]) setProofPhotos((previous) => ({ ...previous, [ticketId]: result.assets[0].uri }));
  };

  const filtered = useMemo(() => tickets.filter((ticket) => {
    const q = search.trim().toLowerCase();
    return (status === 'ALL' || ticket.status === status)
      && (category === 'ALL' || ticket.category === category)
      && (priority === 'ALL' || ticket.priority === priority)
      && (!q || [ticket.ticketNumber, ticket.title, ticket.description, ticket.category, ticket.priority, ticket.locationArea]
        .some((field) => String(field || '').toLowerCase().includes(q)));
  }), [tickets, search, status, category, priority]);
  const getScheduleDate = (ticketId: string) => scheduleDrafts[ticketId] || new Date(Date.now() + 60 * 60 * 1000);
  const scheduleDateToLocalIso = (date: Date) => {
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:00`;
  };

  if (isLoading) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={COLORS.primary} /></View>;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: '#F8FAFC' }}
      contentContainerStyle={{ padding: SPACING.lg, gap: 12 }}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={async () => { await refetch(); }} />}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Ionicons name="headset" size={24} color={COLORS.primary} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 22, fontWeight: '800', color: COLORS.text }}>Helpdesk queue</Text>
          <Text style={{ color: COLORS.textMuted, marginTop: 2 }}>Assign staff, track SLA, and resolve resident requests.</Text>
        </View>
      </View>
      {error ? <Text style={{ color: '#B91C1C' }}>Could not load the queue. Check that your account has ticket management access, then pull to refresh.</Text> : null}
      <TextInput value={search} onChangeText={setSearch} placeholder="Search ticket, category, or location" placeholderTextColor={COLORS.textMuted} style={{ backgroundColor: '#fff', borderColor: COLORS.border, borderWidth: 1, borderRadius: RADIUS.md, padding: 12 }} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {statusOptions.map((item) => (
          <TouchableOpacity key={item} onPress={() => setStatus(item)} style={{ paddingHorizontal: 13, paddingVertical: 8, borderRadius: 20, backgroundColor: status === item ? COLORS.primary : '#fff' }}>
            <Text style={{ color: status === item ? '#fff' : COLORS.textSecondary, fontWeight: '700', fontSize: 12 }}>{item.replace('_', ' ')}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {['ALL', 'PLUMBING', 'ELECTRICAL', 'CARPENTRY', 'SECURITY', 'LIFT', 'OTHER'].map((item) => (
          <TouchableOpacity key={item} onPress={() => setCategory(item)} style={{ paddingHorizontal: 11, paddingVertical: 8, borderRadius: 20, backgroundColor: category === item ? '#0F766E' : '#fff' }}>
            <Text style={{ color: category === item ? '#fff' : COLORS.textSecondary, fontWeight: '700', fontSize: 11 }}>{item === 'ALL' ? 'All categories' : item}</Text>
          </TouchableOpacity>
        ))}
        {['ALL', 'URGENT', 'HIGH', 'MEDIUM', 'LOW'].map((item) => (
          <TouchableOpacity key={item} onPress={() => setPriority(item)} style={{ paddingHorizontal: 11, paddingVertical: 8, borderRadius: 20, backgroundColor: priority === item ? '#7C3AED' : '#fff' }}>
            <Text style={{ color: priority === item ? '#fff' : COLORS.textSecondary, fontWeight: '700', fontSize: 11 }}>{item === 'ALL' ? 'All priorities' : item}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <Text style={{ color: COLORS.textMuted, fontWeight: '600' }}>{filtered.length} tickets</Text>
      {filtered.map((ticket) => (
        <View key={ticket.id} style={{ backgroundColor: '#fff', borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border, padding: 14, gap: 9 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <Text style={{ color: COLORS.primary, fontWeight: '800' }}>{ticket.ticketNumber}</Text>
            <Text style={{ color: COLORS.textSecondary, fontWeight: '700' }}>{ticket.status.replace('_', ' ')}</Text>
          </View>
          <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '800' }}>{ticket.title}</Text>
          <Text style={{ color: COLORS.textSecondary, lineHeight: 19 }}>{ticket.description}</Text>
          <Text style={{ color: COLORS.textMuted, fontSize: 12 }}>{ticket.category} · {ticket.priority} · {ticket.locationArea || 'Location not set'}{ticket.preferredTimeSlot ? ` · Preferred: ${ticket.preferredTimeSlot}` : ''}</Text>
          {ticket.scheduledAt ? <Text style={{ color: '#047857', fontSize: 12, fontWeight: '700' }}>Confirmed visit: {new Date(ticket.scheduledAt).toLocaleString()}</Text> : null}
          <Text style={{ color: ticket.slaDeadline && new Date(ticket.slaDeadline).getTime() < Date.now() && !['RESOLVED', 'CLOSED'].includes(ticket.status) ? '#B91C1C' : COLORS.textMuted, fontSize: 12, fontWeight: '700' }}>
            {ticket.slaDeadline ? `SLA due ${new Date(ticket.slaDeadline).toLocaleString()}` : 'SLA deadline not provided'}
            {(ticket.escalationLevel ?? 0) > 0 ? ` · Escalation L${ticket.escalationLevel}` : ''}
          </Text>
          {ticket.assignedTo ? <Text style={{ color: COLORS.textSecondary }}>Assigned to {ticket.assignedTo}</Text> : null}
          {ticket.timeline?.length ? (
            <View style={{ backgroundColor: '#F8FAFC', borderRadius: 10, padding: 10, gap: 5 }}>
              {ticket.timeline.slice(-3).map((item, index) => <Text key={item.id || index} style={{ color: COLORS.textSecondary, fontSize: 12 }}><Text style={{ fontWeight: '800' }}>{item.author}: </Text>{item.note}</Text>)}
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput value={ticketUpdates[ticket.id] || ''} onChangeText={(value) => setTicketUpdates((previous) => ({ ...previous, [ticket.id]: value }))} placeholder="Post a resident update" placeholderTextColor={COLORS.textMuted} style={{ flex: 1, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 10 }} />
            <TouchableOpacity disabled={!ticketUpdates[ticket.id]?.trim() || commentMutation.isPending} onPress={() => commentMutation.mutate({ ticketId: ticket.id, message: ticketUpdates[ticket.id].trim() })} style={{ backgroundColor: '#E0F2FE', borderRadius: RADIUS.md, padding: 11, justifyContent: 'center' }}>
              <Text style={{ color: '#0369A1', fontWeight: '800' }}>Update</Text>
            </TouchableOpacity>
          </View>

          {assignees.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {assignees.map((person) => (
                <TouchableOpacity key={person.id} onPress={() => setSelectedAssignees((previous) => ({ ...previous, [ticket.id]: person.id }))} style={{ paddingHorizontal: 10, paddingVertical: 7, borderRadius: 18, backgroundColor: selectedAssignees[ticket.id] === person.id ? '#DBEAFE' : '#F1F5F9' }}>
                  <Text style={{ fontSize: 11, color: COLORS.textSecondary, fontWeight: '700' }}>{person.fullName}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <TextInput
              value={assigneeIds[ticket.id] || ''}
              onChangeText={(value) => setAssigneeIds((previous) => ({ ...previous, [ticket.id]: value.replace(/\D/g, '') }))}
              keyboardType="number-pad"
              placeholder="Staff user ID"
              placeholderTextColor={COLORS.textMuted}
              style={{ flex: 1, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 10 }}
            />
            <TouchableOpacity
              onPress={() => {
                const id = selectedAssignees[ticket.id] || Number(assigneeIds[ticket.id]);
                if (!Number.isInteger(id) || id <= 0) return Alert.alert('Enter staff ID', 'Use the numeric staff user ID to assign this ticket.');
                assignMutation.mutate({ ticketId: ticket.id, assigneeId: id });
              }}
              style={{ backgroundColor: '#EEF2FF', borderRadius: RADIUS.md, padding: 11 }}
            ><Text style={{ color: COLORS.primary, fontWeight: '800' }}>Assign</Text></TouchableOpacity>
          </View>
          {ticket.status === 'OPEN' ? (
            <TouchableOpacity onPress={() => statusMutation.mutate({ ticketId: ticket.id, next: 'IN_PROGRESS', note: 'Work started by helpdesk.' })} style={{ backgroundColor: '#FEF3C7', padding: 11, borderRadius: RADIUS.md, alignItems: 'center' }}>
              <Text style={{ color: '#92400E', fontWeight: '800' }}>Start work</Text>
            </TouchableOpacity>
          ) : null}
          {ticket.status === 'ON_HOLD' ? (
            <View style={{ gap: 8, backgroundColor: '#F5F3FF', padding: 11, borderRadius: RADIUS.md }}>
              <Text style={{ color: '#5B21B6', fontWeight: '700' }}>On hold: {ticket.holdReason || 'waiting'}</Text>
              <TouchableOpacity disabled={statusMutation.isPending} onPress={() => statusMutation.mutate({ ticketId: ticket.id, next: 'IN_PROGRESS', note: 'Work resumed by helpdesk.' })} style={{ backgroundColor: '#7C3AED', padding: 11, borderRadius: RADIUS.md, alignItems: 'center' }}>
                <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>Resume work</Text>
              </TouchableOpacity>
            </View>
          ) : null}
          {ticket.status === 'IN_PROGRESS' ? (
            <View style={{ gap: 7, flexDirection: 'row' }}>
              <TextInput value={holdReasons[ticket.id] || ''} onChangeText={(value) => setHoldReasons((previous) => ({ ...previous, [ticket.id]: value }))} placeholder="Why is this waiting? e.g. spare part ordered" placeholderTextColor={COLORS.textMuted} maxLength={500} style={{ flex: 1, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 10 }} />
              <TouchableOpacity disabled={statusMutation.isPending || !(holdReasons[ticket.id] || '').trim()} onPress={() => statusMutation.mutate({ ticketId: ticket.id, next: 'ON_HOLD', note: (holdReasons[ticket.id] || '').trim() })} style={{ backgroundColor: '#EDE9FE', borderRadius: RADIUS.md, padding: 11, opacity: (holdReasons[ticket.id] || '').trim() ? 1 : 0.5 }}>
                <Text style={{ color: '#5B21B6', fontWeight: '800' }}>Put on hold</Text>
              </TouchableOpacity>
            </View>
          ) : null}
          {['OPEN', 'IN_PROGRESS'].includes(ticket.status) ? (
            <View style={{ gap: 7 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity onPress={() => setSchedulePicker({ ticketId: ticket.id, mode: 'date' })} style={{ flex: 1, padding: 10, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md }}>
                  <Text style={{ color: COLORS.textSecondary, textAlign: 'center', fontWeight: '700' }}>Date: {getScheduleDate(ticket.id).toLocaleDateString()}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setSchedulePicker({ ticketId: ticket.id, mode: 'time' })} style={{ flex: 1, padding: 10, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md }}>
                  <Text style={{ color: COLORS.textSecondary, textAlign: 'center', fontWeight: '700' }}>Time: {getScheduleDate(ticket.id).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity disabled={scheduleMutation.isPending || !ticket.assignedToId} onPress={() => scheduleMutation.mutate({ ticketId: ticket.id, scheduledAt: scheduleDateToLocalIso(getScheduleDate(ticket.id)) })} style={{ backgroundColor: '#CCFBF1', padding: 10, borderRadius: RADIUS.md, alignItems: 'center' }}>
                <Text style={{ color: '#115E59', fontWeight: '800' }}>{!ticket.assignedToId ? 'Assign a technician first' : ticket.scheduledAt ? 'Update confirmed visit' : 'Confirm visit time'}</Text>
              </TouchableOpacity>
            </View>
          ) : null}
          {ticket.status === 'IN_PROGRESS' ? (
            <View style={{ gap: 8 }}>
              <TextInput value={resolutionCodes[ticket.id] || ''} onChangeText={(value) => setResolutionCodes((previous) => ({ ...previous, [ticket.id]: value.replace(/\D/g, '').slice(0, 6) }))} placeholder="6-digit handoff code from resident" keyboardType="number-pad" maxLength={6} placeholderTextColor={COLORS.textMuted} style={{ borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 10 }} />
              <TextInput value={resolutionNotes[ticket.id] || ''} onChangeText={(value) => setResolutionNotes((previous) => ({ ...previous, [ticket.id]: value }))} placeholder="Resolution notes" placeholderTextColor={COLORS.textMuted} maxLength={1000} style={{ borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 10 }} />
              <TouchableOpacity onPress={() => selectProofPhoto(ticket.id)} style={{ padding: 11, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, alignItems: 'center' }}>
                <Text style={{ color: COLORS.textSecondary, fontWeight: '700' }}>{proofPhotos[ticket.id] ? 'Change proof photo' : 'Attach resolution proof photo'}</Text>
              </TouchableOpacity>
              {proofPhotos[ticket.id] ? <Image source={{ uri: proofPhotos[ticket.id] }} style={{ width: 88, height: 66, borderRadius: 8 }} /> : null}
              <TouchableOpacity onPress={() => {
                if (!proofPhotos[ticket.id] || (resolutionCodes[ticket.id] || '').length !== 6) return Alert.alert('Required details', 'Enter the resident handoff code and attach a resolution proof photo before resolving.');
                resolveMutation.mutate({ ticket });
              }} style={{ backgroundColor: '#DCFCE7', padding: 11, borderRadius: RADIUS.md, alignItems: 'center' }}>
                <Text style={{ color: '#166534', fontWeight: '800' }}>Resolve request</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      ))}
      {schedulePicker ? <DateTimePicker value={getScheduleDate(schedulePicker.ticketId)} mode={schedulePicker.mode} minimumDate={schedulePicker.mode === 'date' ? new Date() : undefined} onChange={(_event, selected) => {
        setSchedulePicker(null);
        if (selected) setScheduleDrafts((previous) => ({ ...previous, [schedulePicker.ticketId]: selected }));
      }} /> : null}
      {filtered.length === 0 ? <Text style={{ textAlign: 'center', color: COLORS.textMuted, padding: 28 }}>No tickets match these filters.</Text> : null}
    </ScrollView>
  );
}
