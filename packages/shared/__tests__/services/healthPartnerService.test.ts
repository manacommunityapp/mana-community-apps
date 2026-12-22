jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { extra: { manaApp: 'partner' } } } }));
jest.mock('@/services/apiClient', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));

import apiClient from '@/services/apiClient';
import { healthPartnerAdminService, healthPartnerFulfilmentService, EMPTY_HEALTH_PARTNER } from '@/services/healthPartnerService';

const api = apiClient as unknown as Record<'get' | 'post' | 'put', jest.Mock>;

beforeEach(() => jest.clearAllMocks());

describe('healthPartnerService', () => {
  it('adds, verifies, and links local lab and home-care partners as admin', async () => {
    api.post.mockResolvedValue({ data: { id: 10, category: 'DIAGNOSTIC_CENTER', name: 'Apex Labs', verified: false } });
    await healthPartnerAdminService.add({
      ...EMPTY_HEALTH_PARTNER,
      category: 'DIAGNOSTIC_CENTER',
      name: 'Apex Labs',
      phone: '98765-43210',
      address: 'Main Road',
    });
    expect(api.post).toHaveBeenCalledWith('/health/admin/partners', expect.objectContaining({
      category: 'DIAGNOSTIC_CENTER',
      name: 'Apex Labs',
      phone: '9876543210',
    }));

    api.put.mockResolvedValue({ data: { id: 10, verified: true } });
    await healthPartnerAdminService.setVerified(10, true);
    expect(api.put).toHaveBeenCalledWith('/health/admin/partners/10/verified', null, { params: { verified: true } });

    await healthPartnerAdminService.linkAccount(10, '98765 43210');
    expect(api.put).toHaveBeenCalledWith('/health/admin/partners/10/account', { phone: '9876543210' });
  });

  it('assigns staff, updates statuses, and creates lab packages from Partner app', async () => {
    api.put.mockResolvedValue({ data: { bookingUuid: 'lb-1', status: 'PHLEBOTOMIST_ASSIGNED' } });
    await healthPartnerFulfilmentService.assignPhlebotomist('lb-1', 'Ramesh', '90000 11111');
    expect(api.put).toHaveBeenCalledWith('/health/partner/lab-bookings/lb-1/assign', {
      collectorName: 'Ramesh',
      collectorPhone: '9000011111',
    });

    await healthPartnerFulfilmentService.updateLabBookingStatus('lb-1', 'REPORT_READY', 'https://reports.example/1.pdf');
    expect(api.put).toHaveBeenCalledWith('/health/partner/lab-bookings/lb-1/status', {
      status: 'REPORT_READY',
      reportUrl: 'https://reports.example/1.pdf',
    });

    await healthPartnerFulfilmentService.assignCaregiver('hc-1', 'Lakshmi', '9000022222');
    expect(api.put).toHaveBeenCalledWith('/health/partner/homecare-bookings/hc-1/assign', {
      caregiverName: 'Lakshmi',
      caregiverPhone: '9000022222',
    });

    api.post.mockResolvedValue({ data: { id: 'pkg-1', name: 'Thyroid', price: 499 } });
    await healthPartnerFulfilmentService.createPackage({
      name: 'Thyroid',
      price: 499,
      testsIncluded: ['T3', 'T4', 'TSH'],
      reportTurnaroundHours: 12,
      fastingRequired: false,
    });
    expect(api.post).toHaveBeenCalledWith('/health/partner/packages', expect.objectContaining({
      name: 'Thyroid',
      price: 499,
      category: 'GENERAL',
    }));
  });
});
