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
  mode: 'family' | 'groups' | 'career' | 'ecosystem';
  students: EducationRecord[];
}

export function EducationEcosystemPanel({ institutionId, communityId = 0, mode, students }: Props) {
  const qc = useQueryClient();
  const sid = Number(students[0]?.id ?? 0);

  const [msgSubject, setMsgSubject] = useState('');
  const [msgBody, setMsgBody] = useState('');
  const [replyStaffId, setReplyStaffId] = useState('');
  const [replyBody, setReplyBody] = useState('');
  const [buddyQ, setBuddyQ] = useState('');
  const [buddyAns, setBuddyAns] = useState('');
  const [groupName, setGroupName] = useState('');
  const [postText, setPostText] = useState('');
  const [gradYear, setGradYear] = useState('2026');
  const [connectId, setConnectId] = useState('');
  const [empName, setEmpName] = useState('');
  const [jobEmpId, setJobEmpId] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [jobType, setJobType] = useState<'FULL_TIME' | 'INTERNSHIP'>('FULL_TIME');
  const [jobDeadline, setJobDeadline] = useState('');
  const [applyJobId, setApplyJobId] = useState('');
  const [resumeMediaId, setResumeMediaId] = useState('');
  const [leagueDivision, setLeagueDivision] = useState<'SCHOOL' | 'COLLEGE' | 'OPEN'>('SCHOOL');
  const [leagueName, setLeagueName] = useState('');
  const [teamName, setTeamName] = useState('');
  const [listingTitle, setListingTitle] = useState('');
  const [listingPrice, setListingPrice] = useState('');
  const [orderId, setOrderId] = useState('');
  const [netTitle, setNetTitle] = useState('');
  const [netBody, setNetBody] = useState('');
  const [netComment, setNetComment] = useState('');

  const parentInboxQ = useQuery({ queryKey: ['education', 'parent-inbox'], queryFn: educationService.parentInbox, enabled: mode === 'family', retry: false });
  const groupsQ = useQuery({ queryKey: ['education', institutionId, 'parent-groups'], queryFn: () => educationService.parentGroups(institutionId), enabled: mode === 'groups' && institutionId > 0, retry: false });
  const gid = Number(groupsQ.data?.[0]?.id ?? 0);
  const postsQ = useQuery({ queryKey: ['education', 'group-posts', gid], queryFn: () => educationService.parentGroupPosts(gid), enabled: mode === 'groups' && gid > 0, retry: false });
  const networkQ = useQuery({ queryKey: ['education', 'alumni-network'], queryFn: educationService.alumniNetwork, enabled: mode === 'career', retry: false });
  const jobsQ = useQuery({ queryKey: ['education', institutionId, 'jobs'], queryFn: () => educationService.jobs(institutionId), enabled: mode === 'career' && institutionId > 0, retry: false });
  const leaguesQ = useQuery({ queryKey: ['education', 'leagues', leagueDivision], queryFn: () => educationService.sportsLeagues(leagueDivision), enabled: mode === 'ecosystem', retry: false });
  const lid = Number(leaguesQ.data?.[0]?.id ?? 0);
  const standingsQ = useQuery({ queryKey: ['education', 'standings', lid], queryFn: () => educationService.sportsStandings(lid), enabled: mode === 'ecosystem' && lid > 0, retry: false });
  const listingsQ = useQuery({ queryKey: ['education', 'marketplace'], queryFn: () => educationService.marketplaceListings(), enabled: mode === 'ecosystem', retry: false });
  const netPostsQ = useQuery({ queryKey: ['education', 'net-posts'], queryFn: () => educationService.networkPosts(), enabled: mode === 'ecosystem', retry: false });
  const npid = Number(netPostsQ.data?.[0]?.id ?? 0);

  const refresh = () => qc.invalidateQueries({ queryKey: ['education'] });

  const sendMsg = useEducationMutation(() => educationService.sendParentMessage(institutionId, sid, { subject: msgSubject, body: msgBody }), 'Message sent.');
  const sendReply = useEducationMutation(() => educationService.sendParentReply({ studentId: sid, staffUserId: Number(replyStaffId), subject: 'Parent reply', body: replyBody }), 'Reply sent.');
  const askBuddy = useMutation({
    mutationFn: () => educationService.askBuddy(institutionId, sid, buddyQ),
    onSuccess: (r) => setBuddyAns(String(r.answer ?? '')),
    onError: (e: Error) => Alert.alert('Mana Buddy', e.message),
  });
  const createGroup = useEducationMutation(() => educationService.createParentGroup(institutionId, { name: groupName }), 'Group created.');
  const joinGroup = useEducationMutation(() => educationService.joinParentGroup(gid), 'Joined group.');
  const postGroup = useEducationMutation(() => educationService.postParentGroup(gid, postText), 'Posted.');
  const addAlum = useEducationMutation(() => educationService.addAlumnus(institutionId, sid, { graduationYear: Number(gradYear), visibility: 'NETWORK' }), 'Alumnus added.');
  const connectAlum = useEducationMutation(() => educationService.connectAlumni(Number(connectId), 'Connect'), 'Request sent.');
  const addEmp = useEducationMutation(() => educationService.createEmployer(institutionId, { name: empName }), 'Employer added.');
  const addJob = useEducationMutation(() => educationService.createJob(institutionId, { employerId: Number(jobEmpId), title: jobTitle, description: jobTitle, employmentType: jobType, applicationDeadline: jobDeadline }), 'Role created.');
  const applyJob = useEducationMutation(() => educationService.applyJob(institutionId, Number(applyJobId), sid, resumeMediaId ? { resumeMediaId } : {}), 'Application sent.');
  const createLeague = useEducationMutation(() => educationService.createSportsLeague({ name: leagueName, sport: 'CRICKET', division: leagueDivision }), 'League created.');
  const joinLeague = useEducationMutation(() => educationService.inviteSportsInstitution(lid, institutionId, { teamName }), 'Joined league.');
  const createListing = useEducationMutation(() => educationService.createMarketplaceListing(institutionId, { category: 'BOOK', title: listingTitle, price: Number(listingPrice) }), 'Listing published.');
  const orderListing = useMutation({ mutationFn: (listingId: number) => educationService.orderMarketplaceListing(listingId, 1), onSuccess: async (r) => { setOrderId(String(r.id ?? '')); Alert.alert('Ordered', `Order #${r.id}`); await refresh(); }, onError: (e: Error) => Alert.alert('Error', e.message) });
  const completeOrder = useEducationMutation(() => educationService.updateMarketplaceOrder(Number(orderId), 'COMPLETED', 'UPI-REF'), 'Order completed.');
  const addNetPost = useEducationMutation(() => educationService.createNetworkPost(institutionId, { postType: 'ANNOUNCEMENT', title: netTitle, body: netBody, visibility: 'NETWORK' }), 'Network post published.');
  const addNetComment = useEducationMutation(() => educationService.addNetworkComment(npid, netComment), 'Reply posted.');

  if (mode === 'family') {
    return (
      <View style={{ gap: 12 }}>
        <View style={s.card}>
          <Text style={s.sectionTitle}>Parent messages ({(parentInboxQ.data ?? []).length})</Text>
          <TextInput style={s.input} placeholder="Subject" value={msgSubject} onChangeText={setMsgSubject} />
          <TextInput style={s.input} placeholder="Message to guardians" value={msgBody} onChangeText={setMsgBody} />
          <Pressable style={s.btn} disabled={!institutionId || !sid || !msgSubject || !msgBody} onPress={() => sendMsg.mutate()}><Text style={s.btnText}>Send to guardians</Text></Pressable>
          <View style={s.row}>
            <TextInput style={[s.input, { width: 85 }]} placeholder="Staff ID" keyboardType="numeric" value={replyStaffId} onChangeText={setReplyStaffId} />
            <TextInput style={[s.input, { flex: 1 }]} placeholder="Parent reply" value={replyBody} onChangeText={setReplyBody} />
            <Pressable style={s.btnOutline} disabled={!sid || !replyStaffId || !replyBody} onPress={() => sendReply.mutate()}><Text style={s.btnOutlineText}>Reply</Text></Pressable>
          </View>
        </View>
        <View style={s.card}>
          <Text style={s.sectionTitle}>Mana Buddy AI tutor</Text>
          <TextInput style={s.input} placeholder="Ask about upcoming tasks or exams..." value={buddyQ} onChangeText={setBuddyQ} />
          <Pressable style={s.btn} disabled={!institutionId || !sid || !buddyQ.trim()} onPress={() => askBuddy.mutate()}><Text style={s.btnText}>Ask Mana Buddy</Text></Pressable>
          {buddyAns ? <View style={s.notice}><Text style={s.itemText}>{buddyAns}</Text></View> : null}
        </View>
      </View>
    );
  }

  if (mode === 'groups') {
    return (
      <View style={s.card}>
        <View style={s.row}>
          <Text style={[s.sectionTitle, { flex: 1 }]}>Parent groups ({(groupsQ.data ?? []).length})</Text>
          {gid > 0 && <Pressable style={s.btnOutline} onPress={() => joinGroup.mutate()}><Text style={s.btnOutlineText}>Join</Text></Pressable>}
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="New parent group" value={groupName} onChangeText={setGroupName} />
          <Pressable style={s.btn} disabled={!institutionId || !groupName} onPress={() => createGroup.mutate()}><Text style={s.btnText}>Create</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Post in group" value={postText} onChangeText={setPostText} />
          <Pressable style={s.btnOutline} disabled={!gid || !postText} onPress={() => postGroup.mutate()}><Text style={s.btnOutlineText}>Post</Text></Pressable>
        </View>
        {(postsQ.data ?? []).slice(0, 4).map((p) => <View key={p.id} style={s.itemRow}><Text style={s.itemText}>{val(p, 'author_email')}: {val(p, 'body')}</Text></View>)}
      </View>
    );
  }

  if (mode === 'career') {
    return (
      <View style={{ gap: 12 }}>
        <View style={s.card}>
          <Text style={s.sectionTitle}>Alumni network ({(networkQ.data ?? []).length})</Text>
          <View style={s.row}>
            <TextInput style={[s.input, { flex: 1 }]} placeholder="Graduation year" keyboardType="numeric" value={gradYear} onChangeText={setGradYear} />
            <Pressable style={s.btn} disabled={!sid} onPress={() => addAlum.mutate()}><Text style={s.btnText}>Add alumnus</Text></Pressable>
          </View>
          <View style={s.row}>
            <TextInput style={[s.input, { flex: 1 }]} placeholder="Alumni ID to connect" keyboardType="numeric" value={connectId} onChangeText={setConnectId} />
            <Pressable style={s.btnOutline} disabled={!connectId} onPress={() => connectAlum.mutate()}><Text style={s.btnOutlineText}>Connect</Text></Pressable>
          </View>
          {(networkQ.data ?? []).slice(0, 4).map((a) => <View key={a.id} style={s.itemRow}><Text style={s.itemText}>#{a.id} {val(a, 'given_name')} {val(a, 'family_name')} · {val(a, 'institution_name')}</Text></View>)}
        </View>

        <View style={s.card}>
          <View style={s.row}>
            <Text style={[s.sectionTitle, { flex: 1 }]}>Jobs & Internships ({(jobsQ.data ?? []).length})</Text>
            <Pressable style={s.chip} onPress={() => setJobType((t) => (t === 'FULL_TIME' ? 'INTERNSHIP' : 'FULL_TIME'))}><Text style={s.chipText}>{jobType}</Text></Pressable>
          </View>
          <View style={s.row}>
            <TextInput style={[s.input, { flex: 1 }]} placeholder="Employer name" value={empName} onChangeText={setEmpName} />
            <Pressable style={s.btnOutline} disabled={!empName} onPress={() => addEmp.mutate()}><Text style={s.btnOutlineText}>+ Employer</Text></Pressable>
          </View>
          <View style={s.row}>
            <TextInput style={[s.input, { width: 70 }]} placeholder="Emp ID" keyboardType="numeric" value={jobEmpId} onChangeText={setJobEmpId} />
            <TextInput style={[s.input, { flex: 1 }]} placeholder="Role / Internship" value={jobTitle} onChangeText={setJobTitle} />
            <TextInput style={[s.input, { width: 105 }]} placeholder="YYYY-MM-DD" value={jobDeadline} onChangeText={setJobDeadline} />
          </View>
          <Pressable style={s.btn} disabled={!jobEmpId || !jobTitle || !jobDeadline} onPress={() => addJob.mutate()}><Text style={s.btnText}>Create {jobType.toLowerCase()}</Text></Pressable>
          <EducationS3UploadPicker
            communityId={communityId}
            moduleId={String(institutionId)}
            label={resumeMediaId ? 'Resume attached (S3)' : 'Attach resume (S3)'}
            onUploaded={(mediaId) => setResumeMediaId(mediaId)}
          />
          <View style={s.row}>
            <TextInput style={[s.input, { flex: 1 }]} placeholder="Job ID to apply" keyboardType="numeric" value={applyJobId} onChangeText={setApplyJobId} />
            <Pressable style={s.btnOutline} disabled={!sid || !applyJobId} onPress={() => applyJob.mutate()}><Text style={s.btnOutlineText}>Apply</Text></Pressable>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={{ gap: 12 }}>
      <View style={s.card}>
        <View style={s.row}>
          <Text style={[s.sectionTitle, { flex: 1 }]}>Sports Leagues ({(leaguesQ.data ?? []).length})</Text>
          <Pressable style={s.chip} onPress={() => setLeagueDivision((d) => (d === 'SCHOOL' ? 'COLLEGE' : d === 'COLLEGE' ? 'OPEN' : 'SCHOOL'))}><Text style={s.chipText}>{leagueDivision}</Text></Pressable>
        </View>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Sports league name" value={leagueName} onChangeText={setLeagueName} />
          <Pressable style={s.btn} disabled={!leagueName} onPress={() => createLeague.mutate()}><Text style={s.btnText}>Create</Text></Pressable>
        </View>
        {lid > 0 && (
          <View style={s.row}>
            <TextInput style={[s.input, { flex: 1 }]} placeholder="Team name" value={teamName} onChangeText={setTeamName} />
            <Pressable style={s.btnOutline} disabled={!teamName || !institutionId} onPress={() => joinLeague.mutate()}><Text style={s.btnOutlineText}>Join #{lid}</Text></Pressable>
          </View>
        )}
        {(standingsQ.data ?? []).slice(0, 3).map((st) => <View key={st.participant_id} style={s.itemRow}><Text style={s.itemText}>{val(st, 'team_name', 'institution_name')}</Text><Text style={s.muted}>{val(st, 'points')} pts</Text></View>)}
      </View>

      <View style={s.card}>
        <Text style={s.sectionTitle}>Marketplace ({(listingsQ.data ?? []).length})</Text>
        <View style={s.row}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Book/uniform title" value={listingTitle} onChangeText={setListingTitle} />
          <TextInput style={[s.input, { width: 85 }]} placeholder="Price" keyboardType="numeric" value={listingPrice} onChangeText={setListingPrice} />
          <Pressable style={s.btnOutline} disabled={!institutionId || !listingTitle || !listingPrice} onPress={() => createListing.mutate()}><Text style={s.btnOutlineText}>List</Text></Pressable>
        </View>
        {(listingsQ.data ?? []).slice(0, 3).map((l) => <View key={l.id} style={s.itemRow}><Text style={s.itemText}>{val(l, 'title')} · ₹{val(l, 'price')}</Text><Pressable onPress={() => orderListing.mutate(Number(l.id))}><Text style={{ color: '#2563EB', fontWeight: '700' }}>Order</Text></Pressable></View>)}
        {orderId ? <Pressable style={s.btnOutline} onPress={() => completeOrder.mutate()}><Text style={s.btnOutlineText}>Complete Order #{orderId}</Text></Pressable> : null}
      </View>

      <View style={s.card}>
        <Text style={s.sectionTitle}>Inter-Community Network ({(netPostsQ.data ?? []).length})</Text>
        <TextInput style={s.input} placeholder="Announcement title" value={netTitle} onChangeText={setNetTitle} />
        <TextInput style={s.input} placeholder="Share across schools & colleges..." value={netBody} onChangeText={setNetBody} />
        <Pressable style={s.btn} disabled={!institutionId || !netTitle || !netBody} onPress={() => addNetPost.mutate()}><Text style={s.btnText}>Publish to network</Text></Pressable>
        {(netPostsQ.data ?? []).slice(0, 2).map((p) => <View key={p.id} style={s.itemRow}><Text style={s.itemText}>[{val(p, 'post_type')}] {val(p, 'title')} · {val(p, 'institution_name')}</Text></View>)}
        {npid > 0 && (
          <View style={s.row}>
            <TextInput style={[s.input, { flex: 1 }]} placeholder="Comment on top post..." value={netComment} onChangeText={setNetComment} />
            <Pressable style={s.btnOutline} disabled={!netComment} onPress={() => addNetComment.mutate()}><Text style={s.btnOutlineText}>Reply</Text></Pressable>
          </View>
        )}
      </View>
    </View>
  );
}
