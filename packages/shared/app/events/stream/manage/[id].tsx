import { useLocalSearchParams } from 'expo-router';
import { StreamManager } from '@/components/stream/StreamManager';
import { useAuth } from '@/hooks/useAuth';
import { canManageEventStream } from '@/utils/eventPermissions';

export default function EventStreamManageScreen() {
  const auth = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <StreamManager
      kind="event"
      id={Number(id)}
      subtitle={`Event #${id}`}
      canManage={auth.isLoading || canManageEventStream(auth)}
      viewPath={`/events/stream/${id}`}
    />
  );
}
