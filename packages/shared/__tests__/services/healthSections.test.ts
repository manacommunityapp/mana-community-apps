// Health sections read the server's real addresses and translate its shapes for the screens.
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { extra: { manaApp: 'community' } } } }));
jest.mock('@/services/apiClient', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));

import apiClient from '@/services/apiClient';
import { healthService } from '@/services/healthService';

const api = apiClient as unknown as Record<'get' | 'post', jest.Mock>;
const reply = (routes: Record<string, unknown>) =>
  api.get.mockImplementation((url: string) => {
    if (!(url in routes)) return Promise.reject(new Error(`unexpected ${url}`));
    return Promise.resolve({ data: routes[url] });
  });

beforeEach(() => jest.clearAllMocks());

describe('health sections', () => {
  it('lists upcoming camps with the seats left', async () => {
    reply({ '/health/camps/upcoming': [{ id: 7, title: 'Eye camp', category: 'DENTAL_EYE', venue: 'Clubhouse', campDate: '2027-01-10', startTime: '09:00', endTime: '13:00', maxSlots: 50, registeredSlots: 12, isFree: true, feeAmount: 0 }] });
    const [camp] = await healthService.getHealthCamps();
    expect(camp).toMatchObject({ id: '7', campCategory: 'DENTAL_EYE', date: '2027-01-10', totalSlots: 50, availableSlots: 38, isFree: true });
  });

  it('registers for a camp with the chosen family member and shows the token', async () => {
    api.post.mockResolvedValue({ data: { id: 3, campId: 7, patientId: 'p-1', tokenNumber: 'T-12', slotTime: '09:30' } });
    const r = await healthService.registerForCamp('7', 'p-1', '09:30');
    expect(api.post).toHaveBeenCalledWith('/health/camps/7/register', { patientId: 'p-1' });
    expect(r).toMatchObject({ id: '3', campId: '7', attendanceStatus: 'REGISTERED', notes: 'Token T-12' });
  });

  it('collects records for each family member, newest first', async () => {
    reply({
      '/health/patients/family': [{ patientUuid: 'a', fullName: 'Asha', relationship: 'SELF' }, { patientUuid: 'b', fullName: 'Bala', relationship: 'CHILD' }],
      '/health/records/a': [{ id: 1, patientId: 'a', recordType: 'LAB_REPORT', title: 'CBC', recordDate: '2026-11-02' }],
      '/health/records/b': [{ id: 2, patientId: 'b', recordType: 'VACCINATION', title: 'MMR', recordDate: '2026-12-01', documentFileUrl: 'https://files.example/2' }],
    });
    const records = await healthService.getMedicalRecords();
    expect(records.map(r => [r.title, r.patientName, r.type])).toEqual([['MMR', 'Bala', 'VACCINATION'], ['CBC', 'Asha', 'LAB_REPORT']]);
  });

  it('fills care journeys with the doctor from the appointment they follow', async () => {
    reply({
      '/health/care-journeys/my': [{ careJourneyUuid: 'j1', appointmentUuid: 'ap1', currentStage: 'RESULTS_READY', steps: [{ stage: 'RESULTS_READY', completed: true }] }],
      '/health/appointments/my': [{ appointmentUuid: 'ap1', doctorId: 9, doctorName: 'Dr. Rao', specialty: 'General Physician', patientId: 'a', patientName: 'Asha', slotDate: '2026-12-20', slotStartTime: '10:00', slotEndTime: '10:30', mode: 'IN_PERSON', status: 'COMPLETED', consultationFee: 500, paymentStatus: null }],
    });
    const [j] = await healthService.getCareJourneys();
    expect(j).toMatchObject({ id: 'j1', appointmentId: 'ap1', doctorName: 'Dr. Rao', patientName: 'Asha', currentStage: 'RESULTS_READY', resultsAvailable: true });
  });

  it('reads benefits, verified local lab packages, and verified home-care providers', async () => {
    reply({
      '/health/benefits/summary': { communityAllowance: 5000, usedAllowance: 1200, remainingAllowance: 3800, cashlessActive: true },
      '/health/labs/packages': [{ id: 'pkg-1', name: 'Full Body Checkup', price: 999, originalPrice: 1499, testCount: 40, testsIncluded: ['CBC', 'Lipid'], homeCollectionAvailable: true, fastingRequired: true, reportTurnaroundHours: 24 }],
      '/health/homecare/providers': [{ id: '12', name: 'CareFirst Nurses', role: 'Nurse', experienceYears: 6, rating: 4.8, verifiedHealthcareBadge: true, licenseNumber: 'LIC-1', dailyRate: 1200, hourlyRate: 300, available: true, description: 'Verified society nursing agency' }],
    });
    expect(await healthService.getBenefitWallet()).toMatchObject({ communityAllowance: 5000, remainingAllowance: 3800, reimbursementActive: true, recentClaims: [] });
    expect(await healthService.getLabPackages()).toMatchObject([{ id: 'pkg-1', name: 'Full Body Checkup', price: 999 }]);
    expect(await healthService.getHomecareProviders()).toMatchObject([{ id: '12', name: 'CareFirst Nurses', role: 'Nurse' }]);
  });

  it('books lab home sample collection and home care with the backend', async () => {
    api.post.mockResolvedValueOnce({ data: { bookingUuid: 'lb-1', packageName: 'CBC', status: 'BOOKED' } });
    const lab = await healthService.bookLabHomeCollection({
      packageId: 'pkg-1', patientId: 'pat-1', collectionDate: 'Tomorrow', collectionSlot: '6:00 AM - 9:00 AM', address: 'Flat B-402',
    });
    expect(api.post).toHaveBeenCalledWith('/health/labs/home-collection/book', {
      packageId: 'pkg-1', patientId: 'pat-1', collectionDate: 'Tomorrow', collectionSlot: '6:00 AM - 9:00 AM', address: 'Flat B-402',
    });
    expect(lab).toMatchObject({ bookingUuid: 'lb-1', status: 'BOOKED' });

    api.post.mockResolvedValueOnce({ data: { bookingUuid: 'hc-1', providerId: 12, status: 'BOOKED', fee: 1200 } });
    const care = await healthService.bookHomecare({
      providerId: '12', patientName: 'Asha', serviceType: 'Nurse', shiftType: '12 Hour Shift', serviceDate: '2026-12-23', startTime: '09:00 AM', address: 'Flat B-402',
    });
    expect(api.post).toHaveBeenCalledWith('/health/homecare/bookings', {
      providerId: '12', patientName: 'Asha', serviceType: 'Nurse', shiftType: '12 Hour Shift', serviceDate: '2026-12-23', startTime: '09:00 AM', address: 'Flat B-402',
    });
    expect(care).toMatchObject({ bookingUuid: 'hc-1', fee: 1200 });
  });

  it('sends an emergency callback request to the server', async () => {
    api.post.mockResolvedValue({ data: { id: 1 } });
    await healthService.requestEmergencyCallback({ callerName: 'Asha', callerPhone: '9000000000', emergencyDescription: 'Fall', address: 'B-204' });
    expect(api.post).toHaveBeenCalledWith('/health/emergency/callback', { callerName: 'Asha', callerPhone: '9000000000', emergencyDescription: 'Fall', address: 'B-204' });
  });

  it('saves a resident-uploaded medical record to the backend', async () => {
    api.post.mockResolvedValueOnce({
      data: { id: 14, patientId: 'pat-1', recordType: 'LAB_REPORT', title: 'Thyroid Report', recordDate: '2026-12-22', documentFileUrl: 'https://cdn.example/thyroid.jpg' },
    });
    const rec = await healthService.addMedicalRecord({
      patientId: 'pat-1', patientName: 'Asha', recordType: 'LAB_REPORT', title: 'Thyroid Report', documentFileUrl: 'https://cdn.example/thyroid.jpg',
    });
    expect(api.post).toHaveBeenCalledWith('/health/records', {
      patientId: 'pat-1', recordType: 'LAB_REPORT', title: 'Thyroid Report', recordDate: undefined, clinicalNotes: undefined, documentFileUrl: 'https://cdn.example/thyroid.jpg',
    });
    expect(rec).toMatchObject({ id: '14', title: 'Thyroid Report', fileUrl: 'https://cdn.example/thyroid.jpg' });
  });
});
