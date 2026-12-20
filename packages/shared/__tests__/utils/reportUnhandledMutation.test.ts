import { Alert } from 'react-native';
import { reportUnhandledMutation } from '@/utils/reportUnhandledMutation';

jest.mock('@/utils/i18n', () => ({ t: (key: string) => key }));

describe('reportUnhandledMutation', () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  beforeEach(() => alert.mockClear());

  it("says why a save failed, using the server's words when it gives them", () => {
    reportUnhandledMutation({ response: { data: { message: 'Slot already taken' } } }, null, null, { options: {} });

    expect(alert).toHaveBeenCalledWith(expect.any(String), 'Slot already taken');
  });

  it('leaves screens that handle their own errors alone', () => {
    reportUnhandledMutation(new Error('x'), null, null, { options: { onError: () => undefined } });

    expect(alert).not.toHaveBeenCalled();
  });
});
