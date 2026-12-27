jest.mock('@/utils/i18n', () => ({ t: (key: string) => key }));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
}));

jest.mock('@/services/hrmService', () => ({
  hrmService: {
    getMyOrganizations: jest.fn(),
  },
}));

import { hrmService } from '@/services/hrmService';
import { useHrmOrg } from '@/hooks/useHrmOrg';

describe('useHrmOrg error and retry state', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useHrmOrg.setState({
      organizations: [],
      activeOrgId: null,
      loading: false,
      initialized: false,
      error: null,
    });
  });

  it('records the server error when loading HR organisations fails and clears it on retry', async () => {
    const getOrgs = hrmService.getMyOrganizations as jest.Mock;
    getOrgs.mockRejectedValueOnce({ response: { data: { message: 'HR access suspended' } } });

    await useHrmOrg.getState().initialize();

    expect(useHrmOrg.getState().initialized).toBe(true);
    expect(useHrmOrg.getState().activeOrgId).toBeNull();
    expect(useHrmOrg.getState().error).toBe('HR access suspended');

    getOrgs.mockResolvedValueOnce([{ id: 7, organizationName: 'Org 7' }]);
    await useHrmOrg.getState().initialize();

    expect(useHrmOrg.getState().error).toBeNull();
    expect(useHrmOrg.getState().activeOrgId).toBe(7);
  });
});
