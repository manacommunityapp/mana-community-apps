jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));
jest.mock('@/security', () => ({
  secureLog: { warn: jest.fn(), info: jest.fn(), security: jest.fn(), debug: jest.fn(), error: jest.fn() },
}));
jest.mock('@/hooks/useAuth', () => ({
  useAuth: { getState: () => ({ user: { fullName: 'Asha Rao', phone: '9000000003' } }) },
}));

import api from '@/services/apiClient';
import { khatabookService, toParty } from '@/services/khatabookService';
import { cposService, crmSummary, toCrmLead } from '@/services/cposService';
import { vendorService } from '@/services/vendorService';
import { bazaarService, toBazaarStall } from '@/services/bazaarService';

describe('app calls match the server', () => {
  beforeEach(() => jest.restoreAllMocks());

  it('Khatabook uses /khata and sends partyType', async () => {
    const get = jest.spyOn(api, 'get').mockResolvedValue({ data: [{ id: 3, name: 'Ravi Kumar', type: 'CUSTOMER', balance: '250.00' }] } as never);
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: { id: 4, name: 'Mohan' } } as never);
    const [party] = await khatabookService.getVendorParties();
    await khatabookService.addPersonalParty({ name: 'Mohan', phone: '9', type: 'FRIEND' });
    expect(get).toHaveBeenCalledWith('/khata/vendor/parties');
    expect(post).toHaveBeenCalledWith('/khata/personal/parties', { name: 'Mohan', phone: '9', partyType: 'FRIEND', notes: undefined });
    expect(party).toMatchObject({ id: '3', balance: 250, avatarInitials: 'RK' });
    expect(toParty({ name: '' }).avatarInitials).toBe('?');
  });

  it('CRM reads the v1 leads page and translates stages both ways', async () => {
    jest.spyOn(api, 'get').mockResolvedValue({ data: { content: [
      { id: 1, leadName: 'A', stage: 'QUALIFIED', budgetLakhs: 80 },
      { id: 2, leadName: 'B', stage: 'CLOSED', leadType: 'RENTAL', budgetLakhs: 1 },
    ] } } as never);
    const leads = await cposService.getCrmLeads();
    expect(leads.map((l) => l.stage)).toEqual(['INQUIRY', 'CLOSED_WON']);
    expect(leads[0].askingPrice).toBe(8000000);
    expect(leads[1]).toMatchObject({ dealType: 'RENTAL', monthlyRent: 100000 });
    expect(crmSummary(leads)).toMatchObject({ totalLeads: 2, inquiry: 1, closedWon: 1 });

    const put = jest.spyOn(api, 'put').mockResolvedValue({ data: { id: 1, stage: 'NEGOTIATION' } } as never);
    await cposService.updateCrmLeadStage('1', 'AGREEMENT');
    expect(put).toHaveBeenCalledWith('/v1/cpos/crm/leads/1/stage', { stage: 'NEGOTIATION', reason: undefined });
    await cposService.updateCrmLeadStage('1', 'CLOSED_LOST', 'Bought elsewhere');
    expect(put).toHaveBeenCalledWith('/v1/cpos/crm/leads/1/stage', { stage: 'LOST', reason: 'Bought elsewhere' });
    expect(toCrmLead({ leadName: 'L', stage: 'LOST' }).stage).toBe('CLOSED_LOST');
    expect(toCrmLead({ leadName: 'X', stage: 'NEW' }).name).toBe('X');
  });

  it('vendor booking actions use the status endpoint and the list is the vendor\'s own', async () => {
    const get = jest.spyOn(api, 'get').mockResolvedValue({ data: [{ id: 9, user: { fullName: 'R' }, status: 'NO_SHOW', totalAmount: 500 }] } as never);
    const put = jest.spyOn(api, 'put').mockResolvedValue({ data: {} } as never);
    const [b] = await vendorService.getBookings();
    await vendorService.acceptBooking('9');
    await vendorService.completeBooking('9');
    expect(get).toHaveBeenCalledWith('/vendor/bookings/assigned');
    expect(b).toMatchObject({ id: '9', residentName: 'R', status: 'CANCELLED', amount: 500 });
    expect(put).toHaveBeenCalledWith('/vendor/bookings/9/status', null, { params: { status: 'CONFIRMED' } });
    expect(put).toHaveBeenCalledWith('/vendor/bookings/9/status', null, { params: { status: 'COMPLETED' } });
  });

  it('Bazaar books a stall by applying through the market endpoints', async () => {
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: { id: 5, eventId: 2, stallId: 7, status: 'SUBMITTED', amountDue: 1500 } } as never);
    const booking = await bazaarService.bookStall({ bazaarId: '2', stallId: '7', stallCategory: 'Food', notes: 'Dosa' });
    expect(post).toHaveBeenCalledWith('/market/events/2/applications', expect.objectContaining({
      stallId: 7, vendorName: 'Asha Rao', phone: '9000000003', category: 'Food', products: 'Dosa',
    }));
    expect(booking).toMatchObject({ status: 'PENDING', price: 1500 });
    expect(toBazaarStall({ id: 1, status: 'HELD', size: 'large' })).toMatchObject({ status: 'BOOKED', size: 'LARGE' });
    const cancelPost = jest.spyOn(api, 'post').mockResolvedValueOnce({ data: { id: 5, status: 'CANCELLED' } } as never);
    await bazaarService.cancelBooking('5', 'Not coming');
    expect(cancelPost).toHaveBeenCalledWith('/market/applications/5/cancel', { reason: 'Not coming' });
    expect(toBazaarStall).toBeDefined();
  });
});
