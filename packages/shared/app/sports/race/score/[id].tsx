import { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Alert, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { sportsService } from '@/services/sportsService';
import { useAuth } from '@/hooks/useAuth';
import { useAppBack } from '@/hooks/useAppBack';
import { COLORS, RADIUS, SHADOWS } from '@/constants/config';
import { MIN_TOUCH_TARGET_DP } from '@/utils/accessibilityAndPermissions';
import { canScoreSportsMatch } from '@/utils/sportsPermissions';
import type { RaceResultRequest, SportsRaceResultResponse } from '@/types/api';

function formatTimer(ms: number): string {
  const mins = Math.floor(ms / 60000);
  const secs = Math.floor((ms % 60000) / 1000);
  const hundredths = Math.floor((ms % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export default function RaceScoringScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const matchId = Number(id);
  const router = useRouter();
  const qc = useQueryClient();
  const auth = useAuth();

  const { goBack } = useAppBack({
    fallbackRoute: matchId ? `/sports/match/race-results?matchId=${matchId}` : '/sports/matches',
  });

  const canScore = canScoreSportsMatch(auth);

  // Stopwatch state
  const [stopwatchRunning, setStopwatchRunning] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);
  const elapsedTimeRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (stopwatchRunning) {
      const startTime = Date.now() - elapsedTimeRef.current;
      timerRef.current = setInterval(() => {
        const nextElapsedTime = Date.now() - startTime;
        elapsedTimeRef.current = nextElapsedTime;
        setElapsedTime(nextElapsedTime);
      }, 50);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [stopwatchRunning]);

  // Form State
  const [playerId, setPlayerId] = useState('');
  const [heatNumber, setHeatNumber] = useState('1');
  const [laneNumber, setLaneNumber] = useState('1');
  const [formattedTime, setFormattedTime] = useState('');
  const [raceStatus, setRaceStatus] = useState<'FINISHED' | 'DNF' | 'DNS' | 'DQ'>('FINISHED');
  const [notes, setNotes] = useState('');

  // Fetch match, participants & results
  const { data: match } = useQuery({
    queryKey: ['match', matchId],
    queryFn: () => sportsService.getMatch(matchId),
    enabled: !!matchId,
  });

  const { data: participants = [] } = useQuery({
    queryKey: ['match-participants', matchId],
    queryFn: () => sportsService.getMatchParticipants(matchId),
    enabled: !!matchId,
  });

  useEffect(() => {
    if (!playerId && participants.length > 0 && participants[0].playerId) {
      setPlayerId(String(participants[0].playerId));
    }
  }, [participants, playerId]);

  const { data: results = [], isLoading } = useQuery({
    queryKey: ['race-results', matchId],
    queryFn: () => sportsService.getRaceResults(matchId),
    enabled: !!matchId,
  });

  const statusMutation = useMutation({
    mutationFn: (status: string) => sportsService.updateMatchStatus(matchId, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['match', matchId] });
    },
    onError: (err: any) => {
      Alert.alert('Status Error', err?.response?.data?.message || err?.message || 'Failed to update race status');
    },
  });

  const completeRaceMutation = useMutation({
    mutationFn: () => sportsService.completeRace(matchId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['match', matchId] });
      qc.invalidateQueries({ queryKey: ['race-results', matchId] });
      Alert.alert('Race Completed', 'Final race rankings locked and match marked as completed.');
    },
    onError: (err: any) => {
      Alert.alert('Complete Race Error', err?.response?.data?.message || err?.message || 'Failed to complete race');
    },
  });

  const isDone = match?.status === 'COMPLETED' || match?.status === 'CANCELLED';

  // Submit Result
  const recordMutation = useMutation({
    mutationFn: (req: RaceResultRequest) => sportsService.recordRaceResult(req),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['race-results', matchId] });
      Alert.alert('Success', 'Race result recorded successfully.');
      setFormattedTime('');
      setNotes('');
    },
    onError: (err: any) => {
      Alert.alert('Error', err?.response?.data?.message || err?.message || 'Failed to record race result');
    },
  });

  // Recalculate Ranks
  const rankMutation = useMutation({
    mutationFn: () => sportsService.recalculateRaceRanks(matchId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['race-results', matchId] });
      Alert.alert('Ranks Recalculated', 'All runner ranks and personal bests have been updated.');
    },
    onError: (err: any) => {
      Alert.alert('Error', err?.response?.data?.message || err?.message || 'Failed to recalculate ranks');
    },
  });

  const handleCaptureTimer = () => {
    setFormattedTime(formatTimer(elapsedTime));
  };

  const handleSaveResult = () => {
    if (!canScore) {
      Alert.alert('Permission Denied', 'Only sports admins, referees, or committee admins can record race results.');
      return;
    }
    const pid = Number(playerId);
    if (!pid || pid <= 0) {
      Alert.alert('Validation Error', 'Please enter a valid Player ID.');
      return;
    }

    const payload: RaceResultRequest = {
      matchId,
      playerId: pid,
      heatNumber: heatNumber ? Number(heatNumber) : 1,
      laneNumber: laneNumber ? Number(laneNumber) : undefined,
      formattedTime: formattedTime.trim() || undefined,
      finishTimeMillis: formattedTime ? undefined : elapsedTime > 0 ? elapsedTime : undefined,
      raceStatus,
      notes: notes.trim() || undefined,
    };

    recordMutation.mutate(payload);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={goBack}
          style={styles.backBtn}
          accessibilityLabel="Back"
          accessibilityRole="button"
        >
          <Ionicons name="arrow-back" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle}>🏁 Live Race Scorer</Text>
          <Text style={styles.headerSubtitle}>Race Match #{matchId}</Text>
        </View>
        <TouchableOpacity
          onPress={() => router.push(`/sports/match/race-results?matchId=${matchId}`)}
          style={styles.resultsBtn}
        >
          <Text style={styles.resultsBtnText}>Standings</Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Permission Notice */}
        {!canScore && (
          <View style={styles.readOnlyBanner}>
            <Ionicons name="eye-outline" size={20} color="#B45309" />
            <Text style={styles.readOnlyText}>
              Referee Scoring View (Read-Only). You do not have referee or admin authorization to input race times.
            </Text>
          </View>
        )}

        {isDone && (
          <View style={styles.doneBanner}>
            <Text style={styles.doneBannerText}>🏁 Race Completed · Final Standings Locked</Text>
          </View>
        )}

        {canScore && !isDone && (
          <View style={styles.lifecycleRow}>
            {match?.status === 'SCHEDULED' && (
              <TouchableOpacity
                disabled={statusMutation.isPending || completeRaceMutation.isPending}
                onPress={() => statusMutation.mutate('LIVE')}
                style={[styles.startRaceBtn, { minHeight: MIN_TOUCH_TARGET_DP }]}
              >
                <Ionicons name="play-circle" size={18} color="#FFFFFF" />
                <Text style={styles.lifecycleBtnText}>Start Race (Go Live)</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              disabled={statusMutation.isPending || completeRaceMutation.isPending}
              onPress={() =>
                Alert.alert('Complete Race', 'Lock rankings and mark this race match as Completed?', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Complete', style: 'destructive', onPress: () => completeRaceMutation.mutate() },
                ])
              }
              style={[styles.endRaceBtn, { minHeight: MIN_TOUCH_TARGET_DP }]}
            >
              <Ionicons name="flag" size={18} color="#FFFFFF" />
              <Text style={styles.lifecycleBtnText}>Complete Race</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Stopwatch & Lap Timer Section */}
        <View style={styles.stopwatchCard}>
          <Text style={styles.stopwatchLabel}>OFFICIAL HEAT STOPWATCH</Text>
          <Text style={styles.stopwatchDigits}>{formatTimer(elapsedTime)}</Text>
          <View style={styles.stopwatchActions}>
            <TouchableOpacity
              disabled={!canScore}
              onPress={() => setStopwatchRunning(!stopwatchRunning)}
              style={[
                styles.stopwatchBtn,
                stopwatchRunning ? styles.stopwatchStopBtn : styles.stopwatchStartBtn,
                { minHeight: MIN_TOUCH_TARGET_DP },
              ]}
            >
              <Ionicons name={stopwatchRunning ? 'pause' : 'play'} size={18} color="#FFFFFF" />
              <Text style={styles.stopwatchBtnText}>{stopwatchRunning ? 'PAUSE' : 'START'}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleCaptureTimer}
              disabled={!canScore || elapsedTime === 0}
              style={[styles.stopwatchBtn, styles.stopwatchLapBtn, { minHeight: MIN_TOUCH_TARGET_DP }]}
            >
              <Ionicons name="stopwatch" size={18} color="#1E293B" />
              <Text style={styles.stopwatchLapBtnText}>CAPTURE TIME</Text>
            </TouchableOpacity>

            <TouchableOpacity
              disabled={!canScore}
              onPress={() => {
                setStopwatchRunning(false);
                elapsedTimeRef.current = 0;
                setElapsedTime(0);
              }}
              style={[styles.stopwatchResetBtn, { minHeight: MIN_TOUCH_TARGET_DP }]}
            >
              <Ionicons name="refresh" size={18} color="#64748B" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Entry Form */}
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>Record Lane / Runner Finish</Text>

          {participants.length > 0 && (
            <View style={styles.runnerPickerWrap}>
              <Text style={styles.inputLabel}>Select Runner</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.runnerChipsScroll}>
                {participants.map((p) => {
                  const idStr = String(p.playerId);
                  const active = playerId === idStr;
                  return (
                    <TouchableOpacity
                      key={p.playerId}
                      disabled={!canScore || isDone}
                      onPress={() => setPlayerId(idStr)}
                      style={[styles.runnerChip, active && styles.runnerChipActive]}
                    >
                      <Text style={[styles.runnerChipName, active && styles.runnerChipNameActive]} numberOfLines={1}>
                        {p.playerName}
                      </Text>
                      <Text style={[styles.runnerChipId, active && styles.runnerChipIdActive]} numberOfLines={1}>
                        #{p.playerId}{p.teamName ? ` · ${p.teamName}` : ''}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}

          <View style={styles.inputRow}>
            <View style={styles.inputCol}>
              <Text style={styles.inputLabel}>Player ID *</Text>
              <TextInput
                style={styles.textInput}
                value={playerId}
                onChangeText={setPlayerId}
                keyboardType="numeric"
                placeholder="101"
                placeholderTextColor={COLORS.textMuted}
                editable={canScore && !isDone}
              />
            </View>
            <View style={styles.inputCol}>
              <Text style={styles.inputLabel}>Heat #</Text>
              <TextInput
                style={styles.textInput}
                value={heatNumber}
                onChangeText={setHeatNumber}
                keyboardType="numeric"
                placeholder="1"
                placeholderTextColor={COLORS.textMuted}
                editable={canScore && !isDone}
              />
            </View>
            <View style={styles.inputCol}>
              <Text style={styles.inputLabel}>Lane #</Text>
              <TextInput
                style={styles.textInput}
                value={laneNumber}
                onChangeText={setLaneNumber}
                keyboardType="numeric"
                placeholder="4"
                placeholderTextColor={COLORS.textMuted}
                editable={canScore && !isDone}
              />
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Finish Time (mm:ss.ms)</Text>
            <TextInput
              style={styles.textInput}
              value={formattedTime}
              onChangeText={setFormattedTime}
              placeholder="00:10.45"
              placeholderTextColor={COLORS.textMuted}
              editable={canScore && !isDone}
            />
          </View>

          {/* Status Selector */}
          <Text style={styles.inputLabel}>Runner Status</Text>
          <View style={styles.statusRow}>
            {(['FINISHED', 'DNF', 'DNS', 'DQ'] as const).map((st) => (
              <TouchableOpacity
                key={st}
                disabled={!canScore || isDone}
                onPress={() => setRaceStatus(st)}
                style={[
                  styles.statusTab,
                  raceStatus === st && styles.statusTabActive,
                  { minHeight: MIN_TOUCH_TARGET_DP },
                ]}
              >
                <Text style={[styles.statusTabText, raceStatus === st && styles.statusTabTextActive]}>
                  {st}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Referee Notes (Optional)</Text>
            <TextInput
              style={styles.textInput}
              value={notes}
              onChangeText={setNotes}
              placeholder="False start warning, wind speed, etc."
              placeholderTextColor={COLORS.textMuted}
              editable={canScore && !isDone}
            />
          </View>

          <TouchableOpacity
            disabled={!canScore || isDone || recordMutation.isPending}
            onPress={handleSaveResult}
            style={[styles.saveBtn, { minHeight: MIN_TOUCH_TARGET_DP }]}
          >
            {recordMutation.isPending ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.saveBtnText}>Save Runner Result</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Existing Results List & Recalculate Button */}
        <View style={styles.resultsCard}>
          <View style={styles.resultsHeader}>
            <Text style={styles.resultsTitle}>Recorded Results ({results.length})</Text>
            <TouchableOpacity
              disabled={!canScore || rankMutation.isPending}
              onPress={() => rankMutation.mutate()}
              style={styles.recalcBtn}
            >
              <Text style={styles.recalcBtnText}>⚡ Recalculate Ranks</Text>
            </TouchableOpacity>
          </View>

          {isLoading ? (
            <ActivityIndicator style={{ marginVertical: 16 }} color={COLORS.primary} />
          ) : results.length === 0 ? (
            <Text style={styles.emptyText}>No race results recorded yet for this match.</Text>
          ) : (
            results.map((res: SportsRaceResultResponse, idx: number) => (
              <View key={res.id || idx} style={styles.resultItem}>
                <View style={styles.rankBadge}>
                  <Text style={styles.rankNum}>{res.overallRank ? `#${res.overallRank}` : '—'}</Text>
                </View>
                <View style={styles.resultInfo}>
                  <Text style={styles.resultName} numberOfLines={1}>
                    {res.playerName || `Player #${res.playerId || '—'}`}
                  </Text>
                  <Text style={styles.resultMeta}>
                    Heat {res.heatNumber || 1} · Lane {res.laneNumber || '—'} · {res.raceStatus || 'FINISHED'}
                  </Text>
                </View>
                <Text style={styles.resultTime}>{res.formattedTime || '—'}</Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  backBtn: { marginRight: 12, padding: 4 },
  headerTitleWrap: { flex: 1 },
  headerTitle: { fontSize: 17, fontFamily: 'DMSans-Bold', fontWeight: '700', color: COLORS.text },
  headerSubtitle: { fontSize: 12, fontFamily: 'DMSans-Regular', color: COLORS.textMuted },
  resultsBtn: { backgroundColor: '#EEF2FF', paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.sm },
  resultsBtnText: { fontSize: 12, fontFamily: 'DMSans-Bold', color: COLORS.primary },
  scrollContent: { padding: 16, paddingBottom: 40 },
  readOnlyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: RADIUS.md,
    padding: 12,
    marginBottom: 16,
  },
  readOnlyText: { flex: 1, fontSize: 12, color: '#92400E', fontFamily: 'DMSans-Medium' },
  stopwatchCard: {
    backgroundColor: '#0F172A',
    borderRadius: RADIUS.lg,
    padding: 20,
    alignItems: 'center',
    marginBottom: 16,
    ...SHADOWS.md,
  },
  stopwatchLabel: { fontSize: 11, fontFamily: 'DMSans-Bold', color: '#94A3B8', letterSpacing: 1 },
  stopwatchDigits: { fontSize: 40, fontFamily: 'DMSans-Bold', fontWeight: '800', color: '#38BDF8', marginVertical: 10 },
  stopwatchActions: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  stopwatchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 16,
    borderRadius: RADIUS.md,
  },
  stopwatchStartBtn: { backgroundColor: '#10B981' },
  stopwatchStopBtn: { backgroundColor: '#EF4444' },
  stopwatchLapBtn: { backgroundColor: '#F8FAFC' },
  stopwatchResetBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stopwatchBtnText: { color: '#FFFFFF', fontSize: 13, fontFamily: 'DMSans-Bold', fontWeight: '700' },
  stopwatchLapBtnText: { color: '#1E293B', fontSize: 13, fontFamily: 'DMSans-Bold', fontWeight: '700' },
  formCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginBottom: 16,
    ...SHADOWS.sm,
  },
  formTitle: { fontSize: 16, fontFamily: 'DMSans-Bold', fontWeight: '700', color: COLORS.text, marginBottom: 12 },
  inputRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  inputCol: { flex: 1 },
  inputGroup: { marginBottom: 12 },
  inputLabel: { fontSize: 12, fontFamily: 'DMSans-Bold', color: COLORS.textMuted, marginBottom: 4 },
  textInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.background,
  },
  statusRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  statusTab: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.background,
  },
  statusTabActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  statusTabText: { fontSize: 12, fontFamily: 'DMSans-Bold', color: COLORS.textMuted },
  statusTabTextActive: { color: '#FFFFFF' },
  saveBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 15, fontFamily: 'DMSans-Bold', fontWeight: '700' },
  resultsCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    padding: 16,
    ...SHADOWS.sm,
  },
  resultsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  resultsTitle: { fontSize: 15, fontFamily: 'DMSans-Bold', color: COLORS.text },
  recalcBtn: { backgroundColor: '#F0FDF4', paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.sm, borderWidth: 1, borderColor: '#BBF7D0' },
  recalcBtnText: { fontSize: 11, fontFamily: 'DMSans-Bold', color: '#16A34A' },
  emptyText: { textAlign: 'center', color: COLORS.textMuted, fontSize: 13, marginVertical: 16 },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  rankBadge: { width: 32, alignItems: 'center' },
  rankNum: { fontSize: 13, fontFamily: 'DMSans-Bold', color: COLORS.text },
  resultInfo: { flex: 1, marginLeft: 8 },
  resultName: { fontSize: 14, fontFamily: 'DMSans-Bold', color: COLORS.text },
  resultMeta: { fontSize: 11, fontFamily: 'DMSans-Regular', color: COLORS.textMuted },
  resultTime: { fontSize: 14, fontFamily: 'DMSans-Bold', color: COLORS.primary },
  lifecycleRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  startRaceBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#16A34A',
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
  },
  endRaceBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#0F172A',
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
  },
  lifecycleBtnText: { color: '#FFFFFF', fontSize: 13, fontFamily: 'DMSans-Bold', fontWeight: '700' },
  doneBanner: {
    backgroundColor: '#EEF2FF',
    borderRadius: RADIUS.md,
    padding: 12,
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  doneBannerText: { fontSize: 13, fontFamily: 'DMSans-Bold', fontWeight: '700', color: COLORS.primary },
  runnerPickerWrap: { marginBottom: 12 },
  runnerChipsScroll: { gap: 8, paddingVertical: 2 },
  runnerChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
    minWidth: 96,
  },
  runnerChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  runnerChipName: { fontSize: 12, fontFamily: 'DMSans-Bold', fontWeight: '700', color: COLORS.text },
  runnerChipNameActive: { color: '#FFFFFF' },
  runnerChipId: { fontSize: 10, color: COLORS.textMuted, marginTop: 1 },
  runnerChipIdActive: { color: '#E0E7FF' },
});
