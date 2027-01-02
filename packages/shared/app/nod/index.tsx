import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { currentAppId } from '@/platform/currentApp';
import { useAppTheme } from '@/context/ThemeContext';
import { useAuth } from '@/hooks/useAuth';
import {
  nodService,
  type MobileNodAppId,
  type MobileNodApproval,
  type MobileNodStatus,
} from '@/services/nodService';
import { ManaBadge, ManaCard } from '@/components/ui';

function riskVariant(level: MobileNodApproval['riskLevel']): 'error' | 'warning' | 'info' {
  if (level === 'HIGH') return 'error';
  if (level === 'MEDIUM') return 'warning';
  return 'info';
}

export default function NodAgentScreen() {
  const { palette } = useAppTheme();
  const { user } = useAuth();
  const params = useLocalSearchParams<{ module?: string | string[] }>();
  const initialModuleParam = Array.isArray(params.module) ? params.module[0] : params.module;
  const appId = currentAppId as MobileNodAppId;
  const profile = nodService.getProfile(appId);
  const appModules = nodService.listModules(appId);
  const featuredModules = appModules.slice(0, 8);
  const [selectedModuleKey, setSelectedModuleKey] = useState<string>(() =>
    nodService.resolveModule(appId, initialModuleParam).moduleKey,
  );
  const activeModule = nodService.resolveModule(appId, selectedModuleKey);

  useEffect(() => {
    if (initialModuleParam) {
      setSelectedModuleKey(nodService.resolveModule(appId, initialModuleParam).moduleKey);
    }
  }, [appId, initialModuleParam]);

  const [status, setStatus] = useState<MobileNodStatus | null>(null);
  const [approvals, setApprovals] = useState<MobileNodApproval[]>([]);
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'info' | 'warning' | 'success'; text: string } | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const nextStatus = await nodService.getStatus();
      setStatus(nextStatus);
      if (nextStatus.bridgeOnline) {
        const list = await nodService.listApprovals(appId, 'pending').catch(() => []);
        setApprovals(list);
      } else {
        setApprovals([]);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [appId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDispatch = async () => {
    const trimmed = prompt.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await nodService.dispatchTask({
        appId,
        moduleKey: activeModule.moduleKey,
        workflowSlug: activeModule.workflowSlug,
        prompt: trimmed,
        trustCheck: activeModule.trustCheckDefaults,
      });
      if (res.status === 'approval_required') {
        setFeedback({
          kind: 'warning',
          text: `Paused by Trust Check (${res.approval?.id ?? 'pending'}). Review and approve below.`,
        });
        setPrompt('');
        await load(true);
      } else if (res.status === 'success') {
        setFeedback({ kind: 'success', text: `Executed ${res.workflowId} via Nod MCP bridge.` });
        setPrompt('');
      } else {
        setFeedback({
          kind: 'warning',
          text: res.message || 'Nod MCP bridge or n8n is unavailable. No automated action was executed.',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResolve = async (approvalId: string, approved: boolean) => {
    setBusy(true);
    try {
      const reviewer = user?.email || user?.name || `${appId}-reviewer`;
      const res = await nodService.resolveApproval(approvalId, approved, reviewer);
      if (res.resolved) {
        setFeedback({
          kind: approved ? 'success' : 'info',
          text: `Approval ${approvalId} ${approved ? 'approved' : 'rejected'}.`,
        });
      } else {
        Alert.alert('Not updated', 'Approval could not be resolved.');
      }
      await load(true);
    } catch (err: any) {
      Alert.alert('Failed', err?.message || 'Could not resolve approval.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView edges={['bottom']} style={[styles.root, { backgroundColor: palette.appBg }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
      >
        <ManaCard style={styles.card}>
          <Text style={[styles.title, { color: palette.text }]}>{profile.name}</Text>
          <Text style={[styles.subtitle, { color: palette.textMuted }]}>Skill: {profile.skill}</Text>
          <View style={styles.badges}>
            <ManaBadge
              variant={status?.bridgeOnline ? 'success' : 'warning'}
              label={status?.bridgeOnline ? 'MCP Bridge Online' : 'MCP Bridge Offline'}
            />
            <ManaBadge
              variant={status?.n8nReachable ? 'info' : 'neutral'}
              label={status?.n8nReachable ? `n8n Live (${status.workflowsCount})` : 'n8n Offline'}
            />
            <ManaBadge
              variant={status?.nodReachable ? 'success' : 'neutral'}
              label={status?.nodReachable ? 'Nod UI Online' : 'Nod UI Offline'}
            />
          </View>
          {!nodService.isConfigured() ? (
            <Text style={[styles.hint, { color: palette.textMuted }]}>
              Set EXPO_PUBLIC_NOD_BRIDGE_URL to connect this app to the Mana Nod MCP bridge.
            </Text>
          ) : null}
        </ManaCard>

        {feedback ? (
          <ManaCard style={styles.card}>
            <Text style={[styles.body, { color: feedback.kind === 'warning' ? palette.warning : palette.text }]}>
              {feedback.text}
            </Text>
          </ManaCard>
        ) : null}

        <ManaCard style={styles.card}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>Module Context ({appModules.length} mapped)</Text>
          <Text style={[styles.hint, { color: palette.textMuted }]}>
            Active: {activeModule.label} ({activeModule.workflowSlug}) — {activeModule.defaultSummary}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {featuredModules.map((mod) => {
              const selected = mod.moduleKey === activeModule.moduleKey;
              return (
                <TouchableOpacity
                  key={mod.moduleKey}
                  accessibilityRole="button"
                  onPress={() => setSelectedModuleKey(mod.moduleKey)}
                  style={[
                    styles.chip,
                    {
                      borderColor: selected ? palette.primary : palette.border,
                      backgroundColor: selected ? palette.primary : palette.surface,
                    },
                  ]}
                >
                  <Text style={[styles.chipText, { color: selected ? '#FFFFFF' : palette.text }]}>{mod.label}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </ManaCard>

        <ManaCard style={styles.card}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>Dispatch Task to Nod</Text>
          <TextInput
            style={[styles.input, { borderColor: palette.border, color: palette.text, backgroundColor: palette.surface }]}
            placeholder={`Ask Nod about ${activeModule.label} (${activeModule.workflowSlug})…`}
            placeholderTextColor={palette.textMuted}
            value={prompt}
            onChangeText={setPrompt}
            multiline
            editable={!busy}
          />
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.button, { backgroundColor: palette.primary, opacity: busy || !prompt.trim() ? 0.55 : 1 }]}
            disabled={busy || !prompt.trim()}
            onPress={() => void handleDispatch()}
          >
            {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonText}>Send to Nod</Text>}
          </TouchableOpacity>
        </ManaCard>

        <ManaCard style={styles.card}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>
            Pending Trust Check Approvals ({approvals.length})
          </Text>
          {loading ? (
            <ActivityIndicator color={palette.primary} style={{ marginVertical: 12 }} />
          ) : approvals.length === 0 ? (
            <Text style={[styles.hint, { color: palette.textMuted }]}>No pending approvals for {profile.name}.</Text>
          ) : (
            approvals.map((item) => (
              <View key={item.id} style={[styles.approvalItem, { borderColor: palette.border }]}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.approvalTitle, { color: palette.text }]}>{item.summary}</Text>
                  <ManaBadge variant={riskVariant(item.riskLevel)} label={item.riskLevel} />
                </View>
                <Text style={[styles.hint, { color: palette.textMuted }]}>{item.reasons.join(' ')}</Text>
                <View style={styles.actions}>
                  <TouchableOpacity
                    accessibilityRole="button"
                    style={[styles.outlineBtn, { borderColor: palette.border }]}
                    disabled={busy}
                    onPress={() => void handleResolve(item.id, false)}
                  >
                    <Text style={[styles.outlineBtnText, { color: palette.text }]}>Reject</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    accessibilityRole="button"
                    style={[styles.smallBtn, { backgroundColor: palette.primary }]}
                    disabled={busy}
                    onPress={() => void handleResolve(item.id, true)}
                  >
                    <Text style={styles.buttonText}>Approve</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </ManaCard>

        <ManaCard style={styles.card}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>Safety Guardrails</Text>
          {profile.guardrails.map((rule) => (
            <Text key={rule} style={[styles.hint, { color: palette.textMuted }]}>• {rule}</Text>
          ))}
        </ManaCard>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 12 },
  card: { padding: 14, gap: 8 },
  title: { fontSize: 18, fontWeight: '700' },
  subtitle: { fontSize: 12 },
  sectionTitle: { fontSize: 14, fontWeight: '700' },
  body: { fontSize: 13, lineHeight: 18 },
  hint: { fontSize: 12, lineHeight: 17 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, minHeight: 68, fontSize: 14, textAlignVertical: 'top' },
  button: { borderRadius: 10, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  approvalItem: { borderWidth: 1, borderRadius: 10, padding: 10, gap: 6 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  approvalTitle: { fontSize: 13, fontWeight: '600', flex: 1 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 4 },
  outlineBtn: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8 },
  outlineBtnText: { fontSize: 13, fontWeight: '600' },
  smallBtn: { borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8 },
  chipRow: { flexDirection: 'row', gap: 8, paddingVertical: 4 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  chipText: { fontSize: 12, fontWeight: '600' },
});
