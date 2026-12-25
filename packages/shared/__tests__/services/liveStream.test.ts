import api from '@/services/apiClient';
import { applyStreamUpdate, streamService, streamTopic } from '@/services/streamService';
import type { LiveStreamResponse, StreamMessageDto } from '@/types/api';
import { canManageEventStream } from '@/utils/eventPermissions';
import { streamPlayerSource } from '@/utils/streamPlayer';

jest.mock('@/services/apiClient', () => ({
  __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));

const SITE = 'https://manacommunityhub.com';
const message = (id: number): StreamMessageDto => ({ id, authorName: 'A', text: 't', commentary: false, postedAt: '' });
const stream = (ids: number[]): LiveStreamResponse => ({ eventId: 4, status: 'LIVE', cameras: [], messages: ids.map(message) });

describe('streamService', () => {
  it('uses the match and event addresses', async () => {
    (api.post as jest.Mock).mockResolvedValue({ data: {} });

    await streamService.chat('match', 3, 'hi');
    await streamService.commentary('match', 3, 'four!');
    await streamService.commentary('event', 4, 'welcome');

    expect((api.post as jest.Mock).mock.calls).toEqual([
      ['/sports/matches/3/stream/chat', { text: 'hi', commentary: false }],
      ['/sports/matches/3/stream/chat', { text: 'four!', commentary: true }],
      ['/events/4/stream/commentary', { text: 'welcome', commentary: true }],
    ]);
    expect(streamTopic('match', 3)).toBe('/topic/match/3/stream');
    expect(streamTopic('event', 4)).toBe('/topic/events/4/stream');
  });
});

describe('applyStreamUpdate', () => {
  it('keeps the chat when the state changes', () => {
    const next = applyStreamUpdate(stream([1, 2]), {
      type: 'STATE', message: null, stream: { eventId: 4, status: 'ENDED', cameras: [], messages: null },
    });
    expect(next?.status).toBe('ENDED');
    expect(next?.messages.map((m) => m.id)).toEqual([1, 2]);
  });

  it('adds a message once and keeps the last hundred', () => {
    const full = stream(Array.from({ length: 100 }, (_, i) => i + 1));
    const next = applyStreamUpdate(full, { type: 'MESSAGE', stream: null, message: message(101) });
    expect(next?.messages).toHaveLength(100);
    expect(next?.messages[99].id).toBe(101);
    expect(applyStreamUpdate(next, { type: 'MESSAGE', stream: null, message: message(101) })).toBe(next);
  });
});

describe('streamPlayerSource', () => {
  it('frames YouTube on our own site', () => {
    const source = streamPlayerSource({ embedUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0' }, SITE);
    expect(source?.baseUrl).toBe(SITE);
    expect(source?.html).toContain('src="https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1&amp;rel=0"');
  });

  it('tells Twitch which site frames it, replacing any earlier value', () => {
    const source = streamPlayerSource({ embedUrl: 'https://player.twitch.tv/?channel=x&parent=mana.community' }, `${SITE}/`);
    expect(source?.html).toContain('channel=x&amp;parent=manacommunityhub.com"');
    expect(source?.html).not.toContain('mana.community');
  });

  it.each([
    'https://evil.example/', 'http://www.youtube.com/embed/x', 'https://www.youtube.com.evil.example/embed/x',
    'https://www.youtube.com/embed/x"><script>', 'javascript:alert(1)', '',
  ])('does not load %s', (embedUrl) => {
    expect(streamPlayerSource({ embedUrl }, SITE)).toBeNull();
  });
});

describe('canManageEventStream', () => {
  const auth = (roles: string[], permissions: string[]) => ({
    hasRole: (...r: string[]) => r.some((x) => roles.includes(x)),
    hasAnyPermission: (...p: string[]) => p.some((x) => permissions.includes(x)),
  });

  it('is for event organisers, not every admin', () => {
    expect(canManageEventStream(auth(['EVENT_ADMIN'], []))).toBe(true);
    expect(canManageEventStream(auth(['MEMBER'], ['Create Event']))).toBe(true);
    expect(canManageEventStream(auth(['FINANCE_ADMIN'], ['View Events']))).toBe(false);
  });
});
