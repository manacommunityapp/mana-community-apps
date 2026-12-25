import { useLocalSearchParams } from 'expo-router';
import { StreamManager } from '@/components/stream/StreamManager';
import { CONFIG } from '@/constants/config';
import { useAuth } from '@/hooks/useAuth';
import { useModuleGuard } from '@/hooks/useRoleGuard';
import { canScoreSportsMatch } from '@/utils/sportsPermissions';

export default function MatchStreamManageScreen() {
  useModuleGuard('SPORTS');
  const auth = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <StreamManager
      kind="match"
      id={Number(id)}
      subtitle={`Match #${id}`}
      canManage={auth.isLoading || canScoreSportsMatch(auth)}
      viewPath={`/sports/stream/${id}`}
      shareUrl={`${CONFIG.API_BASE_URL}/sports/match/${id}/stream`}
    />
  );
}
