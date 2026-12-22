import { apiClient } from '@/services/apiClient';
import { vehicleCareService } from '@/services/vehicleCareService';

jest.mock('@/services/apiClient', () => {
  const api = { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() };
  return { __esModule: true, default: api, apiClient: api };
});

const mockApi = apiClient as unknown as { get: jest.Mock; post: jest.Mock; patch: jest.Mock };

describe('vehicle care (Washcaro)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('books without a made-up payment reference and can use a plan wash', async () => {
    mockApi.post.mockResolvedValueOnce({ data: { id: 70, status: 'CONFIRMED', totalAmount: 0, amountDue: 0, planId: 60, paidAmount: 0 } });
    const booking = await vehicleCareService.createBooking({
      vehicleId: '5', serviceId: '20', slotId: '40', addonIds: [], location: 'B2-114', planId: '60',
    });
    const payload = mockApi.post.mock.calls[0][1];
    expect(payload).toEqual(expect.objectContaining({ vehicleId: 5, serviceId: 20, slotId: 40, planId: 60, locationNotes: 'B2-114' }));
    expect(payload).not.toHaveProperty('paymentReference');
    expect(booking.amountDue).toBe(0);
    expect(booking.planId).toBe('60');
  });

  it('reads what is still to pay, and never counts an unpaid booking as paid', async () => {
    mockApi.post.mockResolvedValueOnce({ data: { id: 71, status: 'PENDING_PAYMENT', totalAmount: 348, amountDue: 348, paidAmount: 0 } });
    const booking = await vehicleCareService.createBooking({ vehicleId: '5', serviceId: '20', slotId: '40', addonIds: ['30'], location: 'B2' });
    expect(booking.amountDue).toBe(348);
    expect(booking.paidAmount).toBe(0);
  });

  it('subscribes to a plan without claiming a payment', async () => {
    mockApi.post.mockResolvedValueOnce({ data: { id: 61, status: 'PENDING_PAYMENT', name: 'Basic Plan', price: 999 } });
    const plan = await vehicleCareService.subscribePlan({ planCatalogId: '80', vehicleId: '5' });
    expect(mockApi.post.mock.calls[0][1]).toEqual({ planCatalogId: 80, vehicleId: 5 });
    expect(plan.status).toBe('PENDING_PAYMENT');
    expect(plan.price).toBe(999);
  });

  it('loads open jobs, takes one, and gives one back', async () => {
    mockApi.get.mockResolvedValueOnce({ data: [] });
    mockApi.post.mockResolvedValueOnce({ data: {} });
    mockApi.patch.mockResolvedValueOnce({ data: {} });
    await vehicleCareService.getVendorJobs('open');
    await vehicleCareService.acceptJob('70');
    await vehicleCareService.releaseJob('70');
    expect(mockApi.get).toHaveBeenCalledWith('/vehicle-care/vendor/jobs', { params: { filter: 'open' } });
    expect(mockApi.post).toHaveBeenCalledWith('/vehicle-care/vendor/jobs/70/accept');
    expect(mockApi.patch).toHaveBeenCalledWith('/vehicle-care/vendor/jobs/70/status', null, { params: { status: 'CONFIRMED' } });
  });
});
