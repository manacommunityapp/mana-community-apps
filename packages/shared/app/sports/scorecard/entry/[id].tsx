import { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput,
  TouchableOpacity, Alert, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { sportsService } from '@/services/sportsService';
import { useAuth } from '@/hooks/useAuth';
import { useModuleGuard } from '@/hooks/useRoleGuard';
import { useAppBack } from '@/hooks/useAppBack';
import { COLORS } from '@/constants/config';
import { canScoreSportsMatch } from '@/utils/sportsPermissions';

type BattingRow = { playerName: string; runs: string; balls: string; fours: string; sixes: string; dismissal: string; isNotOut: boolean };
type BowlingRow = { playerName: string; overs: string; maidens: string; runs: string; wickets: string };

const emptyBatter = (): BattingRow => ({ playerName: '', runs: '', balls: '', fours: '0', sixes: '0', dismissal: '', isNotOut: false });
const emptyBowler = (): BowlingRow => ({ playerName: '', overs: '', maidens: '0', runs: '', wickets: '' });

function BatterInput({ row, onChange, onRemove }: { row: BattingRow; onChange: (r: BattingRow) => void; onRemove: () => void }) {
  return (
    <View style={ei.row}>
      <View style={{ flex: 1 }}>
        <View style={ei.nameRow}>
          <TextInput style={[ei.input, { flex: 1 }]} value={row.playerName} onChangeText={(v) => onChange({ ...row, playerName: v })} placeholder="Batter name" placeholderTextColor={COLORS.textMuted} />
          <TouchableOpacity onPress={() => onChange({ ...row, isNotOut: !row.isNotOut })} style={[ei.notOutBtn, row.isNotOut && ei.notOutBtnActive]}>
            <Text style={[ei.notOutText, row.isNotOut && ei.notOutTextActive]}>N/O</Text>
          </TouchableOpacity>
        </View>
        <View style={ei.statsRow}>
          {[
            { label: 'R', key: 'runs', width: 50 },
            { label: 'B', key: 'balls', width: 50 },
            { label: '4s', key: 'fours', width: 44 },
            { label: '6s', key: 'sixes', width: 44 },
          ].map(({ label, key, width }) => (
            <View key={key} style={{ width }}>
              <Text style={ei.statLabel}>{label}</Text>
              <TextInput
                style={ei.statInput}
                value={row[key as keyof BattingRow] as string}
                onChangeText={(v) => onChange({ ...row, [key]: v.replace(/\D/g, '') })}
                keyboardType="numeric"
                maxLength={4}
              />
            </View>
          ))}
          <View style={{ flex: 1 }}>
            <Text style={ei.statLabel}>Dismissal</Text>
            <TextInput style={ei.statInput} value={row.dismissal} onChangeText={(v) => onChange({ ...row, dismissal: v })} placeholder={row.isNotOut ? 'not out' : 'c Smith b Jones'} placeholderTextColor={COLORS.textMuted} />
          </View>
        </View>
      </View>
      <TouchableOpacity onPress={onRemove} style={ei.removeBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
        <Text style={ei.removeText}>✕</Text>
      </TouchableOpacity>
    </View>
  );
}

function BowlerInput({ row, onChange, onRemove }: { row: BowlingRow; onChange: (r: BowlingRow) => void; onRemove: () => void }) {
  return (
    <View style={ei.row}>
      <View style={{ flex: 1 }}>
        <TextInput style={ei.input} value={row.playerName} onChangeText={(v) => onChange({ ...row, playerName: v })} placeholder="Bowler name" placeholderTextColor={COLORS.textMuted} />
        <View style={ei.statsRow}>
          {[
            { label: 'O', key: 'overs', width: 50 },
            { label: 'M', key: 'maidens', width: 44 },
            { label: 'R', key: 'runs', width: 50 },
            { label: 'W', key: 'wickets', width: 44 },
          ].map(({ label, key, width }) => (
            <View key={key} style={{ width }}>
              <Text style={ei.statLabel}>{label}</Text>
              <TextInput
                style={ei.statInput}
                value={row[key as keyof BowlingRow] as string}
                onChangeText={(v) => onChange({ ...row, [key]: v.replace(/[^\d.]/g, '') })}
                keyboardType="decimal-pad"
                maxLength={5}
              />
            </View>
          ))}
        </View>
      </View>
      <TouchableOpacity onPress={onRemove} style={ei.removeBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
        <Text style={ei.removeText}>✕</Text>
      </TouchableOpacity>
    </View>
  );
}

const ei = StyleSheet.create({
  row:              { flexDirection: 'row', gap: 8, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  nameRow:          { flexDirection: 'row', gap: 8, marginBottom: 6 },
  statsRow:         { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  input:            { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 14, color: COLORS.text, backgroundColor: COLORS.surface },
  statLabel:        { fontSize: 10, fontFamily: 'DMSans-Bold', fontWeight: '700', color: COLORS.textMuted, marginBottom: 2 },
  statInput:        { borderWidth: 1, borderColor: COLORS.border, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 6, fontSize: 14, color: COLORS.text, textAlign: 'center' },
  notOutBtn:        { borderWidth: 1, borderColor: COLORS.border, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 8, backgroundColor: '#F3F4F6' },
  notOutBtnActive:  { backgroundColor: '#D1FAE5', borderColor: COLORS.success },
  notOutText:       { fontSize: 12, fontWeight: '700', color: COLORS.textMuted },
  notOutTextActive: { color: COLORS.success },
  removeBtn:        { paddingTop: 2 },
  removeText:       { fontSize: 18, color: COLORS.error, fontWeight: '700' },
});

function InningsSection({
  label, teamName, setTeamName, total, setTotal, wkts, setWkts, overs, setOvers,
  batters, setBatters, bowlers, setBowlers,
}: {
  label: string; teamName: string; setTeamName: (v: string) => void;
  total: string; setTotal: (v: string) => void; wkts: string; setWkts: (v: string) => void;
  overs: string; setOvers: (v: string) => void;
  batters: BattingRow[]; setBatters: React.Dispatch<React.SetStateAction<BattingRow[]>>;
  bowlers: BowlingRow[]; setBowlers: React.Dispatch<React.SetStateAction<BowlingRow[]>>;
}) {
  return (
    <View style={sec.wrap}>
      <Text style={sec.inningsLabel}>{label}</Text>
      <TextInput style={sec.teamInput} value={teamName} onChangeText={setTeamName} placeholder="Batting team name" placeholderTextColor={COLORS.textMuted} />
      <View style={sec.scoreRow}>
        <View style={sec.scoreField}><Text style={sec.scoreLabel}>Total</Text><TextInput style={sec.scoreInput} value={total} onChangeText={setTotal} keyboardType="numeric" maxLength={3} /></View>
        <View style={sec.scoreField}><Text style={sec.scoreLabel}>Wkts</Text><TextInput style={sec.scoreInput} value={wkts} onChangeText={setWkts} keyboardType="numeric" maxLength={2} /></View>
        <View style={sec.scoreField}><Text style={sec.scoreLabel}>Overs</Text><TextInput style={sec.scoreInput} value={overs} onChangeText={setOvers} placeholder="20.0" placeholderTextColor={COLORS.textMuted} /></View>
      </View>
      <Text style={sec.subLabel}>Batting</Text>
      {batters.map((b: BattingRow, i: number) => (
        <BatterInput key={i} row={b} onChange={(r) => setBatters((prev: BattingRow[]) => prev.map((x, j) => j === i ? r : x))} onRemove={() => setBatters((prev: BattingRow[]) => prev.filter((_: any, j: number) => j !== i))} />
      ))}
      <TouchableOpacity style={sec.addBtn} onPress={() => setBatters((p: BattingRow[]) => [...p, emptyBatter()])}>
        <Text style={sec.addBtnText}>+ Add batter</Text>
      </TouchableOpacity>
      <Text style={sec.subLabel}>Bowling</Text>
      {bowlers.map((b: BowlingRow, i: number) => (
        <BowlerInput key={i} row={b} onChange={(r) => setBowlers((prev: BowlingRow[]) => prev.map((x, j) => j === i ? r : x))} onRemove={() => setBowlers((prev: BowlingRow[]) => prev.filter((_: any, j: number) => j !== i))} />
      ))}
      <TouchableOpacity style={sec.addBtn} onPress={() => setBowlers((p: BowlingRow[]) => [...p, emptyBowler()])}>
        <Text style={sec.addBtnText}>+ Add bowler</Text>
      </TouchableOpacity>
    </View>
  );
}

export default function ScorecardEntryScreen() {
  useModuleGuard('SPORTS');
  const auth = useAuth();
  const canScore = canScoreSportsMatch(auth);

  const { id }   = useLocalSearchParams<{ id: string }>();
  const router   = useRouter();
  const { goBack } = useAppBack({ fallbackRoute: `/sports/scorecard/${id}` });
  const qc       = useQueryClient();

  const { data: match } = useQuery({
    queryKey: ['match', id],
    queryFn: () => sportsService.getMatch(Number(id)),
    enabled: canScore,
  });

  const { data: existingCard } = useQuery({
    queryKey: ['scorecard', id],
    queryFn: () => sportsService.getScorecard(Number(id)),
    enabled: canScore,
  });

  const [team1Name, setTeam1Name] = useState('');
  const [team2Name, setTeam2Name] = useState('');
  const [team1Total, setTeam1Total] = useState('');
  const [team1Wkts,  setTeam1Wkts]  = useState('');
  const [team1Overs, setTeam1Overs] = useState('');
  const [team2Total, setTeam2Total] = useState('');
  const [team2Wkts,  setTeam2Wkts]  = useState('');
  const [team2Overs, setTeam2Overs] = useState('');
  const [batters1, setBatters1] = useState<BattingRow[]>([emptyBatter(), emptyBatter()]);
  const [bowlers1, setBowlers1] = useState<BowlingRow[]>([emptyBowler()]);
  const [batters2, setBatters2] = useState<BattingRow[]>([emptyBatter(), emptyBatter()]);
  const [bowlers2, setBowlers2] = useState<BowlingRow[]>([emptyBowler()]);
  const [manOfMatch, setManOfMatch] = useState('');
  const [result,     setResult]     = useState('');
  const prefilledCardRef = useRef(false);
  const prefilledMatchRef = useRef(false);

  // Pre-fill once from existing card or match details without fighting user edits
  useEffect(() => {
    if (existingCard && !prefilledCardRef.current) {
      prefilledCardRef.current = true;
      const inn1 = existingCard.firstInnings || existingCard.innings?.[0];
      const inn2 = existingCard.secondInnings || existingCard.innings?.[1];
      if (inn1) {
        setTeam1Name(inn1.battingTeamName || inn1.teamName || '');
        if (inn1.totalRuns != null) setTeam1Total(String(inn1.totalRuns));
        if (inn1.wickets != null) setTeam1Wkts(String(inn1.wickets));
        if (inn1.overs != null) setTeam1Overs(String(inn1.overs));
        if (Array.isArray(inn1.batting) && inn1.batting.length > 0) {
          setBatters1(inn1.batting.map((b: any) => ({
            playerName: b.playerName || '',
            runs: String(b.runs ?? 0),
            balls: String(b.balls ?? 0),
            fours: String(b.fours ?? 0),
            sixes: String(b.sixes ?? 0),
            dismissal: b.dismissal || '',
            isNotOut: Boolean(b.isNotOut),
          })));
        }
        if (Array.isArray(inn1.bowling) && inn1.bowling.length > 0) {
          setBowlers1(inn1.bowling.map((b: any) => ({
            playerName: b.playerName || '',
            overs: String(b.overs ?? 0),
            maidens: String(b.maidens ?? 0),
            runs: String(b.runs ?? 0),
            wickets: String(b.wickets ?? 0),
          })));
        }
      }
      if (inn2) {
        setTeam2Name(inn2.battingTeamName || inn2.teamName || '');
        if (inn2.totalRuns != null) setTeam2Total(String(inn2.totalRuns));
        if (inn2.wickets != null) setTeam2Wkts(String(inn2.wickets));
        if (inn2.overs != null) setTeam2Overs(String(inn2.overs));
        if (Array.isArray(inn2.batting) && inn2.batting.length > 0) {
          setBatters2(inn2.batting.map((b: any) => ({
            playerName: b.playerName || '',
            runs: String(b.runs ?? 0),
            balls: String(b.balls ?? 0),
            fours: String(b.fours ?? 0),
            sixes: String(b.sixes ?? 0),
            dismissal: b.dismissal || '',
            isNotOut: Boolean(b.isNotOut),
          })));
        }
        if (Array.isArray(inn2.bowling) && inn2.bowling.length > 0) {
          setBowlers2(inn2.bowling.map((b: any) => ({
            playerName: b.playerName || '',
            overs: String(b.overs ?? 0),
            maidens: String(b.maidens ?? 0),
            runs: String(b.runs ?? 0),
            wickets: String(b.wickets ?? 0),
          })));
        }
      }
      if (existingCard.result) setResult(existingCard.result);
      const mom = existingCard.manOfMatch?.playerName || existingCard.manOfMatch?.name;
      if (mom) setManOfMatch(mom);
    } else if (match && !existingCard && !prefilledMatchRef.current) {
      prefilledMatchRef.current = true;
      if (match.homeTeamName) setTeam1Name(match.homeTeamName);
      if (match.awayTeamName) setTeam2Name(match.awayTeamName);
      if (match.homeScore != null) setTeam1Total(String(match.homeScore));
      if (match.awayScore != null) setTeam2Total(String(match.awayScore));
      if (match.homeWickets != null) setTeam1Wkts(String(match.homeWickets));
      if (match.awayWickets != null) setTeam2Wkts(String(match.awayWickets));
      if (match.homeOvers != null) setTeam1Overs(String(match.homeOvers));
      if (match.awayOvers != null) setTeam2Overs(String(match.awayOvers));
    }
  }, [existingCard, match]);

  const saveMutation = useMutation({
    mutationFn: () => {
      const trimmedMom = manOfMatch.trim();
      return sportsService.saveScorecard(Number(id), {
        firstInnings: {
          battingTeamName: team1Name, totalRuns: Number(team1Total || 0),
          wickets: Number(team1Wkts || 0), overs: team1Overs,
          batting: batters1.filter((b) => b.playerName).map((b, i) => ({
            playerName: b.playerName, runs: Number(b.runs || 0), balls: Number(b.balls || 0),
            fours: Number(b.fours || 0), sixes: Number(b.sixes || 0),
            strikeRate: b.balls ? (Number(b.runs || 0) / Number(b.balls)) * 100 : 0,
            dismissal: b.isNotOut ? 'not out' : b.dismissal,
            isNotOut: b.isNotOut, position: i + 1,
          })),
          bowling: bowlers1.filter((b) => b.playerName).map((b) => ({
            playerName: b.playerName, overs: Number(b.overs || 0),
            maidens: Number(b.maidens || 0), runs: Number(b.runs || 0),
            wickets: Number(b.wickets || 0),
            economy: b.overs ? Number(b.runs || 0) / Number(b.overs) : 0,
            wides: 0, noBalls: 0,
          })),
        },
        secondInnings: team2Name ? {
          battingTeamName: team2Name, totalRuns: Number(team2Total || 0),
          wickets: Number(team2Wkts || 0), overs: team2Overs,
          batting: batters2.filter((b) => b.playerName).map((b, i) => ({
            playerName: b.playerName, runs: Number(b.runs || 0), balls: Number(b.balls || 0),
            fours: Number(b.fours || 0), sixes: Number(b.sixes || 0),
            strikeRate: b.balls ? (Number(b.runs || 0) / Number(b.balls)) * 100 : 0,
            dismissal: b.isNotOut ? 'not out' : b.dismissal,
            isNotOut: b.isNotOut, position: i + 1,
          })),
          bowling: bowlers2.filter((b) => b.playerName).map((b) => ({
            playerName: b.playerName, overs: Number(b.overs || 0),
            maidens: Number(b.maidens || 0), runs: Number(b.runs || 0),
            wickets: Number(b.wickets || 0),
            economy: b.overs ? Number(b.runs || 0) / Number(b.overs) : 0,
            wides: 0, noBalls: 0,
          })),
        } : undefined,
        result,
        manOfMatch: trimmedMom ? { playerName: trimmedMom } : undefined,
        manOfMatchName: trimmedMom || undefined,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['scorecard', id] });
      Alert.alert('Saved!', 'Scorecard saved successfully.', [
        { text: 'View Scorecard', onPress: () => router.replace(`/sports/scorecard/${id}`) },
      ]);
    },
    onError: (err: any) => Alert.alert('Error', err?.response?.data?.message ?? 'Failed to save scorecard.'),
  });

  if (!auth.isLoading && !canScore) {
    return (
      <SafeAreaView style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 12, backgroundColor: COLORS.background }}>
        <Text style={{ fontSize: 16, fontWeight: '700', color: COLORS.text, textAlign: 'center' }}>
          You don't have permission to edit scorecards.
        </Text>
        <TouchableOpacity onPress={goBack} style={{ backgroundColor: COLORS.primary, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 }}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity onPress={goBack} hitSlop={8}><Text style={s.cancel}>Cancel</Text></TouchableOpacity>
        <Text style={s.title}>Enter Scorecard</Text>
        <TouchableOpacity onPress={() => {
          if (!canScore) {
            Alert.alert('Permission Denied', 'Only sports admins, community admins, or referees can save scorecards.');
            return;
          }
          if (!team1Name.trim() && !team1Total.trim()) {
            Alert.alert('Validation', 'Please enter at least the 1st innings team name and total.');
            return;
          }
          saveMutation.mutate();
        }} disabled={!canScore || saveMutation.isPending}>
          {saveMutation.isPending ? <ActivityIndicator size="small" color={COLORS.primary} /> : <Text style={s.save}>Save</Text>}
        </TouchableOpacity>
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <InningsSection
            label="1st Innings" teamName={team1Name} setTeamName={setTeam1Name}
            total={team1Total} setTotal={setTeam1Total} wkts={team1Wkts} setWkts={setTeam1Wkts}
            overs={team1Overs} setOvers={setTeam1Overs}
            batters={batters1} setBatters={setBatters1}
            bowlers={bowlers1} setBowlers={setBowlers1}
          />
          <InningsSection
            label="2nd Innings" teamName={team2Name} setTeamName={setTeam2Name}
            total={team2Total} setTotal={setTeam2Total} wkts={team2Wkts} setWkts={setTeam2Wkts}
            overs={team2Overs} setOvers={setTeam2Overs}
            batters={batters2} setBatters={setBatters2}
            bowlers={bowlers2} setBowlers={setBowlers2}
          />
          <View style={s.section}>
            <Text style={s.label}>Match result</Text>
            <TextInput style={s.input} value={result} onChangeText={setResult} placeholder="e.g. Team A won by 23 runs" placeholderTextColor={COLORS.textMuted} />
            <Text style={[s.label, { marginTop: 10 }]}>Man of the Match</Text>
            <TextInput style={s.input} value={manOfMatch} onChangeText={setManOfMatch} placeholder="Player name" placeholderTextColor={COLORS.textMuted} />
          </View>
          <View style={{ height: 32 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const sec = StyleSheet.create({
  wrap:       { backgroundColor: COLORS.surface, borderRadius: 14, padding: 14, gap: 10, borderWidth: 1, borderColor: COLORS.border, marginBottom: 12 },
  inningsLabel:{ fontSize: 14, fontFamily: 'DMSans-Bold', fontWeight: '800', color: COLORS.primary, textTransform: 'uppercase', letterSpacing: 0.5 },
  teamInput:  { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: COLORS.text },
  scoreRow:   { flexDirection: 'row', gap: 10 },
  scoreField: { flex: 1 },
  scoreLabel: { fontSize: 11, color: COLORS.textMuted, fontWeight: '600', marginBottom: 3 },
  scoreInput: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 16, color: COLORS.text, fontWeight: '700', textAlign: 'center' },
  subLabel:   { fontSize: 12, fontWeight: '700', color: COLORS.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 4 },
  addBtn:     { borderWidth: 1, borderColor: COLORS.primary, borderRadius: 8, paddingVertical: 8, alignItems: 'center', borderStyle: 'dashed' },
  addBtnText: { fontSize: 13, color: COLORS.primary, fontWeight: '600' },
});

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  cancel:    { fontSize: 16, color: COLORS.textMuted },
  title:     { fontSize: 17, fontFamily: 'Outfit-Bold', fontWeight: '700', color: COLORS.text },
  save:      { fontSize: 16, fontWeight: '700', color: COLORS.primary },
  scroll:    { padding: 12 },
  section:   { backgroundColor: COLORS.surface, borderRadius: 14, padding: 14, gap: 8, borderWidth: 1, borderColor: COLORS.border, marginBottom: 12 },
  label:     { fontSize: 14, fontWeight: '600', color: COLORS.text },
  input:     { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: COLORS.text },
});
