import api from '@/services/apiClient';
import { shiftHandoverService } from '@/services/shiftHandoverService';
import { watchlistService } from '@/services/watchlistService';
import { whitelistService } from '@/services/whitelistService';
import { vehicleRegistrationService } from '@/services/vehicleRegistrationService';
import { familyService } from '@/services/familyService';
import { directoryService } from '@/services/directoryService';
import { broadcastService } from '@/services/broadcastService';
import { groupInviteService } from '@/services/groupInviteService';
import { upiHistoryService } from '@/services/upiHistoryService';
import { kycService } from '@/services/kycService';
import { entryLogService } from '@/services/entryLogService';
import { generatorMaintenanceService } from '@/services/generatorMaintenanceService';
import { waterMaintenanceService } from '@/services/waterMaintenanceService';
import { lostFoundService } from '@/services/lostFoundService';
import { offersService } from '@/services/offersService';
import { vehicleCareService } from '@/services/vehicleCareService';
import { experiencesService } from '@/services/experiencesService';
import { getProjects } from '@/services/projectsService';
import { fdService } from '@/services/fdService';
import { loanService } from '@/services/loanService';
import { goldService } from '@/services/goldService';
import { mutualFundService } from '@/services/mutualFundService';
import { insuranceService } from '@/services/insuranceService';
import { splitBillService } from '@/services/splitBillService';
import { cposService } from '@/services/cposService';
import { eventAdminService } from '@/services/eventAdminService';
import { inventoryService } from '@/services/inventoryService';
import { tripsService } from '@/services/tripsService';
import { freshKitchenService } from '@/services/freshKitchenService';
import { wellnessBasketService } from '@/services/wellnessBasketService';
import { wellnessService } from '@/services/wellnessService';
import { healthService } from '@/services/healthService';
import { healthGuardService } from '@/services/healthGuardService';
import { petService } from '@/services/petService';
import { sellerService } from '@/services/sellerService';
import { movieService } from '@/services/movieService';
import { fulfillmentService } from '@/services/fulfillmentService';
import { automationService } from '@/services/automationService';
import { personalFinanceService } from '@/services/personalFinanceService';
import { eventSponsorService } from '@/services/eventSponsorService';
import { eventDonationService } from '@/services/eventDonationService';
import { eventExpenseService } from '@/services/eventExpenseService';
import { visitorService } from '@/services/visitorService';

jest.mock('expo-secure-store', () => ({}));
jest.mock('@/services/apiClient', () => {
  const client = {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  };
  return { __esModule: true, default: client, apiClient: client };
});

const get = api.get as jest.Mock;

const lists: Array<[string, () => Promise<unknown>]> = [
  ["today's handovers", () => shiftHandoverService.getTodayHandovers()],
  ['handover history', () => shiftHandoverService.getHandoverHistory(20)],
  ['watchlist', () => watchlistService.getCommunityWatchlist()],
  ['trusted visitors', () => whitelistService.getMyWhitelist()],
  ['vehicles', () => vehicleRegistrationService.getMyVehicles()],
  ['family', () => familyService.getMyFamily()],
  ['resident directory', () => directoryService.getDirectory()],
  ['broadcasts', () => broadcastService.getBroadcastHistory()],
  ['group invites', () => groupInviteService.getMyGroupInvites()],
  ['UPI history', () => upiHistoryService.getTransactions()],
  ['generator', () => generatorMaintenanceService.getGenerators()],
  ['generator run', () => generatorMaintenanceService.getRunLogs()],
  ['water tank', () => waterMaintenanceService.getTanks()],
  ['water tanker', () => waterMaintenanceService.getTankers()],
  ['lost and found', () => lostFoundService.getItems()],
  ['offer', () => offersService.getOffers()],
  ['offer voucher', () => offersService.getMyClaims()],
  ['vehicle care booking', () => vehicleCareService.getMyBookings()],
  ['wash slot', () => vehicleCareService.getAvailableSlots('2026-12-07')],
  ['coaching session', () => experiencesService.getCoachingSessions()],
  ['interest match', () => experiencesService.getInterestMatches()],
  ['project', () => getProjects()],
  ['FD product', () => fdService.getProducts()],
  ['active FD', () => fdService.getMyFDs()],
  ['loan offer', () => loanService.getOffers()],
  ['active loan', () => loanService.getMyLoans()],
  ['gold transaction', () => goldService.getHistory()],
  ['mutual fund', () => mutualFundService.getFunds()],
  ['mutual fund holding', () => mutualFundService.getHoldings()],
  ['SIP', () => mutualFundService.getSips()],
  ['insurance policy', () => insuranceService.policies()],
  ['insurance claim case', () => insuranceService.claimCases()],
  ['split bill', () => splitBillService.getSplits()],
  ['CPOS property', () => cposService.getMyProperties()],
  ['event admin list', () => eventAdminService.getEvents()],
  ['event venue', () => eventAdminService.getVenues()],
  ['inventory item', () => inventoryService.getItems()],
  ['trip list', () => tripsService.getTrips()],
  ['trip booking', () => tripsService.getMyBookings()],
  ['fresh kitchen product', () => freshKitchenService.getProducts()],
  ['fresh breakfast combo', () => freshKitchenService.getBreakfastCombos()],
  ['wellness basket plan', () => wellnessBasketService.getPlans()],
  ['wellness cluster', () => wellnessBasketService.getClusters()],
  ['wellness meal', () => wellnessService.getMeals()],
  ['health doctor', () => healthService.getDoctors()],
  ['health camp', () => healthService.getHealthCamps()],
  ['healthguard contact', () => healthGuardService.getContacts()],
  ['pet registry', () => petService.getPets()],
  ['pet service', () => petService.getPetServices()],
  ['seller directory', () => sellerService.getCommunityListings(1)],
  ['fulfillment timeline', () => fulfillmentService.getTimeline('ord-1')],
  ['automation rule', () => automationService.getRules()],
  ['automation audit log', () => automationService.getExecutionLogs()],
  ['event sponsor', () => eventSponsorService.getAll(1)],
  ['event donation', () => eventDonationService.getAll(1)],
  ['event expense', () => eventExpenseService.getAll(1)],
  ['my visitors', () => visitorService.getMyVisitors()],
];

describe('no invented records', () => {
  beforeEach(() => get.mockReset());

  it.each(lists)('an empty %s list stays empty', async (_name, read) => {
    get.mockResolvedValue({ data: [] });
    await expect(read()).resolves.toEqual([]);
  });

  it.each(lists)('a failed %s request is reported as a failure', async (_name, read) => {
    get.mockRejectedValue(new Error('offline'));
    await expect(read()).rejects.toThrow('offline');
  });

  it('does not make up an identity check or gate figures when the server is unreachable', async () => {
    get.mockRejectedValue(new Error('offline'));
    await expect(kycService.getKycStatus()).rejects.toThrow('offline');
    await expect(entryLogService.getStats()).rejects.toThrow('offline');
    await expect(entryLogService.getMyEntryLog()).rejects.toThrow('offline');
  });

  it('counts only people who actually came in or went out', async () => {
    const now = new Date().toISOString();
    get.mockResolvedValue({
      data: [
        { id: 1, visitorName: 'Expected, not arrived', createdAt: now },
        { id: 2, visitorName: 'Inside', checkedInAt: now },
        { id: 3, visitorName: 'Left', checkedInAt: now, checkedOutAt: now },
      ],
    });

    await expect(entryLogService.getMyEntryLog()).resolves.toMatchObject({ totalElements: 3 });
    await expect(entryLogService.getStats()).resolves.toEqual({ totalToday: 3, currentlyInside: 1, visitorEntriesToday: 2 });
  });

  it('lists a refunded payment as money out and money back', async () => {
    get.mockResolvedValue({
      data: [{ intentId: 'i1', domain: 'MAINTENANCE_BILL', amount: 500, status: 'REFUNDED', createdAt: '2026-12-01T10:30:00' }],
    });

    const list = await upiHistoryService.getTransactions();

    expect(list.map(x => x.amount)).toEqual([500, -500]);
    expect(upiHistoryService.getTotals(list)).toEqual({ sent: 500, received: 500 });
  });

  it('reports a save that failed instead of returning a made-up record', async () => {
    const offline = () => Promise.reject(new Error('offline'));
    (api.post as jest.Mock).mockImplementation(offline);
    (api.put as jest.Mock).mockImplementation(offline);

    await expect(generatorMaintenanceService.startRunLog(1, { operatorName: 'A' })).rejects.toThrow('offline');
    await expect(waterMaintenanceService.updateTankLevel(1, 100)).rejects.toThrow('offline');
    await expect(lostFoundService.createItem({ title: 'Keys', type: 'LOST', location: 'Lobby' } as never)).rejects.toThrow('offline');
    await expect(lostFoundService.claimItem('1')).rejects.toThrow('offline');
  });

  it('never grants a discount or confirms a booking on its own', async () => {
    (api.post as jest.Mock).mockRejectedValue(new Error('offline'));

    await expect(offersService.validateCoupon('MANA20', 1000)).rejects.toThrow('offline');
    await expect(offersService.claimOffer('1')).rejects.toThrow('offline');
    await expect(experiencesService.validateCoupon('SAVE50', '1', 1000)).rejects.toThrow('offline');
    await expect(vehicleCareService.createBooking({ vehicleId: '1', serviceId: '2', slotId: '3', addonIds: [], location: 'B1' } as never)).rejects.toThrow('offline');
  });

  it('never returns fallback data for finance, health, movie, wellness, or commerce failures', async () => {
    get.mockRejectedValue(new Error('offline'));
    (api.post as jest.Mock).mockRejectedValue(new Error('offline'));

    await expect(goldService.getPrice()).rejects.toThrow('offline');
    await expect(movieService.getMovies()).rejects.toThrow('offline');
    await expect(wellnessService.getProfile()).rejects.toThrow('offline');
    await expect(healthGuardService.getProfile()).rejects.toThrow('offline');
    await expect(personalFinanceService.getDashboardSummary()).rejects.toThrow('offline');
    await expect(fdService.book({ product_id: '1', principal: 10000, tenure_months: 12, rate: 7.5 })).rejects.toThrow('offline');
    await expect(loanService.apply({ offer_id: '1', amount: 50000, tenure_months: 12, rate: 11 })).rejects.toThrow('offline');
    await expect(splitBillService.settle('s1', 'm1', 250, 'Payee')).rejects.toThrow('offline');
  });
});
