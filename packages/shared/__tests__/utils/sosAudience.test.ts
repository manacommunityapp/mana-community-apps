import { sosAudience } from '@/utils/sosAudience';

it('names only who the server says the SOS goes to', () => {
  expect(sosAudience({ staffAlerted: 3, alertsSent: 1 })).toBe('3 guards and admins and 1 emergency contact');
  expect(sosAudience({ staffAlerted: 1, alertsSent: 0 })).toBe('1 guard or admin');
  expect(sosAudience({ alertsSent: 2 })).toBe('2 emergency contacts');
});

it('says nobody, so the screen can tell the person to phone', () => {
  expect(sosAudience({ staffAlerted: 0, alertsSent: 0 })).toBeNull();
  expect(sosAudience(null)).toBeNull();
});
