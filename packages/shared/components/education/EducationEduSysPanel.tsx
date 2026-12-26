import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { educationService } from '@/services/educationService';
import { edStyles as s, val } from './educationStyles';
import { useEducationMutation } from './useEducationMutation';

export function EducationEduSysPanel({ institutionId }: { institutionId: number }) {
  const connectorQ = useQuery({
    queryKey: ['education', institutionId, 'edusys-connector'],
    queryFn: () => educationService.edusysConnector(institutionId),
    enabled: institutionId > 0,
    retry: false,
  });
  const runsQ = useQuery({
    queryKey: ['education', institutionId, 'edusys-runs'],
    queryFn: () => educationService.edusysSyncRuns(institutionId),
    enabled: institutionId > 0,
    retry: false,
  });
  const deadLettersQ = useQuery({
    queryKey: ['education', institutionId, 'edusys-dead-letters'],
    queryFn: () => educationService.edusysDeadLetters(institutionId),
    enabled: institutionId > 0,
    retry: false,
  });

  const [baseUrl, setBaseUrl] = useState('');
  const [apiKey, setApiKey] = useState('');
  useEffect(() => {
    if (connectorQ.data) {
      setBaseUrl(String(connectorQ.data.base_url ?? connectorQ.data.baseUrl ?? ''));
    }
  }, [connectorQ.data]);

  const save = useEducationMutation(
    () => educationService.saveEdusysConnector(institutionId, {
      baseUrl: baseUrl.trim(),
      ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
      enabled: true,
    }),
    'EduSys connector saved.',
  );
  const testConn = useEducationMutation(
    () => educationService.testEdusysConnection(institutionId),
    (res) => `Connection test: ${val(res, 'status', 'message')}`,
  );
  const runSync = useEducationMutation(
    () => educationService.runEdusysSync(institutionId),
    'EduSys sync triggered.',
  );
  const pause = useEducationMutation(
    () => educationService.pauseEdusysConnector(institutionId),
    'EduSys connector paused.',
  );
  const resume = useEducationMutation(
    () => educationService.resumeEdusysConnector(institutionId),
    'EduSys connector resumed.',
  );
  const retryRun = useEducationMutation<number>(
    (runId) => educationService.retryEdusysSyncRun(institutionId, runId),
    'Sync run retried.',
  );
  const resolveDead = useEducationMutation<number>(
    (id) => educationService.resolveEdusysDeadLetter(institutionId, id),
    'Dead letter resolved.',
  );

  return (
    <View style={s.card}>
      <Text style={s.sectionTitle}>EduSys / ERP Connector</Text>
      <Text style={s.muted}>Status: {val(connectorQ.data, 'status', 'enabled')}</Text>
      <TextInput style={s.input} placeholder="Connector base URL" value={baseUrl} onChangeText={setBaseUrl} autoCapitalize="none" />
      <TextInput style={s.input} placeholder="API key (optional update)" value={apiKey} onChangeText={setApiKey} autoCapitalize="none" secureTextEntry />
      <View style={s.row}>
        <Pressable style={s.btn} disabled={!baseUrl.trim() || save.isPending} onPress={() => save.mutate()}>
          <Text style={s.btnText}>Save</Text>
        </Pressable>
        <Pressable style={s.btnOutline} disabled={testConn.isPending} onPress={() => testConn.mutate()}>
          <Text style={s.btnOutlineText}>Test</Text>
        </Pressable>
        <Pressable style={s.btnOutline} disabled={runSync.isPending} onPress={() => runSync.mutate()}>
          <Text style={s.btnOutlineText}>Sync</Text>
        </Pressable>
        <Pressable style={s.btnOutline} disabled={pause.isPending} onPress={() => pause.mutate()}>
          <Text style={s.btnOutlineText}>Pause</Text>
        </Pressable>
        <Pressable style={s.btnOutline} disabled={resume.isPending} onPress={() => resume.mutate()}>
          <Text style={s.btnOutlineText}>Resume</Text>
        </Pressable>
      </View>

      <Text style={s.muted}>Sync runs ({(runsQ.data ?? []).length})</Text>
      {(runsQ.data ?? []).slice(0, 5).map((r, i) => (
        <View key={r.id ?? i} style={s.itemRow}>
          <Text style={s.itemText}>Run #{val(r, 'id')} · {val(r, 'status')}</Text>
          {Number(r.id) > 0 ? (
            <Pressable style={s.btnOutline} disabled={retryRun.isPending} onPress={() => retryRun.mutate(Number(r.id))}>
              <Text style={s.btnOutlineText}>Retry</Text>
            </Pressable>
          ) : null}
        </View>
      ))}

      <Text style={s.muted}>Dead letters ({(deadLettersQ.data ?? []).length})</Text>
      {(deadLettersQ.data ?? []).slice(0, 5).map((d, i) => (
        <View key={d.id ?? i} style={s.itemRow}>
          <Text style={s.itemText}>#{val(d, 'id')} · {val(d, 'error_message', 'status')}</Text>
          {Number(d.id) > 0 ? (
            <Pressable style={s.btnOutline} disabled={resolveDead.isPending} onPress={() => resolveDead.mutate(Number(d.id))}>
              <Text style={s.btnOutlineText}>Resolve</Text>
            </Pressable>
          ) : null}
        </View>
      ))}
    </View>
  );
}
