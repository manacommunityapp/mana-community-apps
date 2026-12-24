import { useLocalSearchParams } from 'expo-router';
import { StreamViewer } from '@/components/stream/StreamViewer';
import { CONFIG } from '@/constants/config';
import { useAuth } from '@/hooks/useAuth';
import { useModuleGuard } from '@/hooks/useRoleGuard';
import { canScoreSportsMatch } from '@/utils/sportsPermissions';

export default function MatchStreamScreen() {
  useModuleGuard('SPORTS');
  const auth = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <StreamViewer
      kind="match"
      id={Number(id)}
      canManage={canScoreSportsMatch(auth)}
      managePath={`/sports/stream/manage/${id}`}
      after={{ label: 'View Scorecard', path: `/sports/match/${id}` }}
      shareUrl={`${CONFIG.API_BASE_URL}/sports/match/${id}/stream`}
    />
  );
}
