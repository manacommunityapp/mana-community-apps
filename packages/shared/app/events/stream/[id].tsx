import { useLocalSearchParams } from 'expo-router';
import { StreamViewer } from '@/components/stream/StreamViewer';
import { useAuth } from '@/hooks/useAuth';
import { canManageEventStream } from '@/utils/eventPermissions';

export default function EventStreamScreen() {
  const auth = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <StreamViewer
      kind="event"
      id={Number(id)}
      canManage={canManageEventStream(auth)}
      managePath={`/events/stream/manage/${id}`}
      after={{ label: 'View Event', path: `/events/${id}` }}
    />
  );
}
