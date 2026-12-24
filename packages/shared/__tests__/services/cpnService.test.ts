jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));
jest.mock('@/security', () => ({
  secureLog: { warn: jest.fn(), info: jest.fn(), security: jest.fn(), debug: jest.fn(), error: jest.fn() },
}));

import api from '@/services/apiClient';
import { cpnService, toProfile } from '@/services/cpnService';

const wrap = (data: unknown) => ({ data: { success: true, data, message: null } });

describe('CPN reads the server envelope and invents nothing', () => {
  beforeEach(() => jest.restoreAllMocks());

  it('unwraps directory, feed and coach replies', async () => {
    jest.spyOn(api, 'get').mockImplementation(async (url: string) => {
      if (url === '/cpn/directory') return wrap([{ id: 4, fullName: 'Asha', flatLabel: 'B-302', skills: 'Java, SQL', mentorshipAvailable: true }]) as never;
      if (url === '/cpn/feed') return wrap([{ id: 9, authorName: 'Ravi', content: 'Hiring', reactionsCount: 2, mine: true }]) as never;
      return wrap(null) as never;
    });
    const [person] = await cpnService.getDirectory();
    expect(person).toMatchObject({ name: 'Asha', tower: 'B', flatNumber: '302', skills: ['Java', 'SQL'], isAvailableForMentorship: true });
    const [post] = await cpnService.getFeed();
    expect(post).toMatchObject({ id: '9', reactionsCount: 2, mine: true });
    expect(await cpnService.getMyProfile()).toBeNull();
    expect(await cpnService.getAICareerCoach()).toBeNull();
  });

  it('failures reach the screen instead of a made-up profile or a fake success', async () => {
    jest.spyOn(api, 'get').mockRejectedValue(new Error('down'));
    jest.spyOn(api, 'post').mockRejectedValue({ response: { data: { message: 'Mentor unavailable' } } });
    await expect(cpnService.getMyProfile()).rejects.toThrow('down');
    await expect(cpnService.bookMentorship('3', 'Sat 10am')).rejects.toThrow('Mentor unavailable');
    expect(toProfile({}).isVerified).toBe(false);
  });

  it('posts and likes go to /cpn/feed', async () => {
    const post = jest.spyOn(api, 'post').mockResolvedValue(wrap({ liked: true }) as never);
    expect(await cpnService.toggleLikePost('9')).toBe(true);
    expect(post).toHaveBeenCalledWith('/cpn/feed/9/like');
  });
});
