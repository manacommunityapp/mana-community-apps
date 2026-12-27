import { Alert } from 'react-native';
import { getErrorMessage, reportUnhandledMutation } from '@/utils/reportUnhandledMutation';

jest.mock('@/utils/i18n', () => ({ t: (key: string) => key }));

describe('reportUnhandledMutation & getErrorMessage', () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  beforeEach(() => alert.mockClear());

  it("says why a save failed, using the server's words when it gives them", () => {
    reportUnhandledMutation({ response: { data: { message: 'Slot already taken' } } }, null, null, { options: {} });

    expect(alert).toHaveBeenCalledWith(expect.any(String), 'Slot already taken');
  });

  it('extracts fieldErrors, response error codes, and plain Error messages before falling back', () => {
    expect(getErrorMessage({ response: { data: { fieldErrors: [{ message: 'Title is required' }] } } }, 'Fallback'))
      .toBe('Title is required');
    expect(getErrorMessage({ response: { data: { error: 'FORBIDDEN' } } }, 'Fallback'))
      .toBe('FORBIDDEN');
    expect(getErrorMessage(new Error('Network Error'), 'Fallback'))
      .toBe('Network Error');
    expect(getErrorMessage({}, 'Fallback')).toBe('Fallback');
  });

  it('leaves screens that handle their own errors alone', () => {
    reportUnhandledMutation(new Error('x'), null, null, { options: { onError: () => undefined } });

    expect(alert).not.toHaveBeenCalled();
  });
});
