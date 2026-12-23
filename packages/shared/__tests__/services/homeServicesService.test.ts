import { homeServicesService, toVisitTime } from '@/services/homeServicesService';
import api from '@/services/apiClient';

jest.mock('@/services/apiClient', () => {
  return {
    __esModule: true,
    default: {
      get: jest.fn(),
      post: jest.fn(),
      put: jest.fn(),
      patch: jest.fn(),
    },
  };
});

jest.mock('@/security', () => ({
  secureLog: { warn: jest.fn(), debug: jest.fn(), error: jest.fn() },
}));

const mockApi = api as unknown as { get: jest.Mock; post: jest.Mock; put: jest.Mock; patch: jest.Mock };

const MOCK_WORKERS = [
  { id: 'w1', name: 'Ramesh Kumar', category: 'PLUMBING', phone: '+919876543210', rating: 4.8, totalReviews: 24, active: true },
  { id: 'w2', name: 'Suresh Electrician', category: 'ELECTRICAL', phone: '+919876543211', rating: 4.9, totalReviews: 40, active: true },
];

const MOCK_STAFF = [
  { id: 's1', name: 'Lakshmi Bai', role: 'MAID', phone: '+919876543220', monthlySalary: 8000, active: true },
  { id: 's2', name: 'Raju Cook', role: 'COOK', phone: '+919876543221', monthlySalary: 12000, active: true },
];

const MOCK_ATTENDANCE = [
  { id: 'a1', staffId: 's1', staffName: 'Lakshmi Bai', role: 'MAID', status: 'CHECKED_IN', checkInTime: '08:30' },
];

const MOCK_SUMMARY = {
  totalStaff: 10,
  checkedIn: 7,
  checkedOut: 2,
  onLeave: 1,
  absent: 0,
};

const MOCK_PACKAGES = [
  { id: 'p1', staffId: 's1', staffName: 'Lakshmi Bai', monthlySalary: 8000, paymentStatus: 'PAID', dueDate: '2026-11-05' },
];

const MOCK_JOBS = [
  { id: 'j1', title: 'Experienced Cook for Family', role: 'COOK', status: 'OPEN', salaryOffered: '₹12,000/mo' },
];

const MOCK_BOOKINGS = [
  { id: 'b1', providerName: 'Ramesh Kumar', serviceType: 'Plumbing Repair', status: 'CONFIRMED', timeSlot: '10:00 AM' },
];

describe('homeServicesService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getWorkers', () => {
    it('fetches workers from API and maps DTOs', async () => {
      mockApi.get.mockResolvedValueOnce({ data: MOCK_WORKERS });
      const workers = await homeServicesService.getWorkers();
      expect(mockApi.get).toHaveBeenCalledWith('/v1/home-services/workers', { params: undefined });
      expect(Array.isArray(workers)).toBe(true);
      expect(workers.length).toBe(2);
      expect(workers[0]).toHaveProperty('id', 'w1');
      expect(workers[0]).toHaveProperty('name', 'Ramesh Kumar');
      expect(workers[0]).toHaveProperty('phone', '+919876543210');
    });

    it('passes category filter to API', async () => {
      mockApi.get.mockResolvedValueOnce({ data: [MOCK_WORKERS[0]] });
      const plumbers = await homeServicesService.getWorkers('PLUMBING');
      expect(mockApi.get).toHaveBeenCalledWith('/v1/home-services/workers', { params: { category: 'PLUMBING' } });
      expect(plumbers.length).toBe(1);
      expect(plumbers[0].category).toBe('PLUMBING');
    });

    it('omits params when category is ALL', async () => {
      mockApi.get.mockResolvedValueOnce({ data: MOCK_WORKERS });
      const all = await homeServicesService.getWorkers('ALL');
      expect(mockApi.get).toHaveBeenCalledWith('/v1/home-services/workers', { params: undefined });
      expect(all.length).toBe(2);
    });
  });

  describe('getDomesticStaff', () => {
    it('fetches domestic staff from API', async () => {
      mockApi.get.mockResolvedValueOnce({ data: MOCK_STAFF });
      const staff = await homeServicesService.getDomesticStaff();
      expect(mockApi.get).toHaveBeenCalledWith('/v1/home-services/domestic-staff', { params: {} });
      expect(staff.length).toBe(2);
    });

    it('each staff has required fields', async () => {
      mockApi.get.mockResolvedValueOnce({ data: MOCK_STAFF });
      const staff = await homeServicesService.getDomesticStaff();
      staff.forEach((s) => {
        expect(s).toHaveProperty('id');
        expect(s).toHaveProperty('name');
        expect(s).toHaveProperty('role');
        expect(s).toHaveProperty('phone');
        expect(s).toHaveProperty('monthlySalary');
        expect(typeof s.monthlySalary).toBe('number');
      });
    });

    it('filters by role', async () => {
      mockApi.get.mockResolvedValueOnce({ data: [MOCK_STAFF[0]] });
      const maids = await homeServicesService.getDomesticStaff('MAID');
      expect(mockApi.get).toHaveBeenCalledWith('/v1/home-services/domestic-staff', { params: { role: 'MAID' } });
      expect(maids.length).toBe(1);
      expect(maids[0].role).toBe('MAID');
    });
  });

  describe('getStaffAttendance', () => {
    it('returns attendance records from API', async () => {
      mockApi.get.mockResolvedValueOnce({ data: MOCK_ATTENDANCE });
      const att = await homeServicesService.getStaffAttendance();
      expect(mockApi.get).toHaveBeenCalledWith('/v1/home-services/attendance', { params: {} });
      expect(Array.isArray(att)).toBe(true);
      expect(att.length).toBe(1);
      expect(att[0]).toHaveProperty('staffName', 'Lakshmi Bai');
      expect(att[0]).toHaveProperty('status', 'CHECKED_IN');
      expect(att[0]).toHaveProperty('role', 'MAID');
    });
  });

  describe('getAttendanceSummary', () => {
    it('returns attendance summary with correct fields', async () => {
      mockApi.get.mockResolvedValueOnce({ data: MOCK_SUMMARY });
      const summary = await homeServicesService.getAttendanceSummary();
      expect(mockApi.get).toHaveBeenCalledWith('/v1/home-services/attendance/summary');
      expect(summary).toHaveProperty('totalStaff', 10);
      expect(summary).toHaveProperty('checkedIn', 7);
      expect(summary).toHaveProperty('checkedOut', 2);
      expect(summary).toHaveProperty('onLeave', 1);
      expect(summary).toHaveProperty('absent', 0);
    });
  });

  describe('getServicePackages', () => {
    it('returns packages with payment info', async () => {
      mockApi.get.mockResolvedValueOnce({ data: MOCK_PACKAGES });
      const pkgs = await homeServicesService.getServicePackages();
      expect(mockApi.get).toHaveBeenCalledWith('/v1/home-services/packages');
      expect(Array.isArray(pkgs)).toBe(true);
      expect(pkgs.length).toBe(1);
      expect(pkgs[0]).toHaveProperty('staffName', 'Lakshmi Bai');
      expect(pkgs[0]).toHaveProperty('monthlySalary', 8000);
      expect(pkgs[0]).toHaveProperty('paymentStatus', 'PAID');
    });
  });

  describe('getJobPosts', () => {
    it('returns job posts from API', async () => {
      mockApi.get.mockResolvedValueOnce({ data: MOCK_JOBS });
      const jobs = await homeServicesService.getJobPosts();
      expect(mockApi.get).toHaveBeenCalledWith('/v1/home-services/jobs');
      expect(Array.isArray(jobs)).toBe(true);
      expect(jobs.length).toBe(1);
      expect(jobs[0]).toHaveProperty('title', 'Experienced Cook for Family');
      expect(jobs[0]).toHaveProperty('role', 'COOK');
      expect(jobs[0]).toHaveProperty('status', 'OPEN');
    });
  });

  describe('getMyBookings', () => {
    it('returns user bookings from API', async () => {
      mockApi.get.mockResolvedValueOnce({ data: MOCK_BOOKINGS });
      const bookings = await homeServicesService.getMyBookings();
      expect(mockApi.get).toHaveBeenCalledWith('/v1/home-services/bookings/mine');
      expect(Array.isArray(bookings)).toBe(true);
      expect(bookings.length).toBe(1);
      expect(bookings[0]).toHaveProperty('id', 'b1');
      expect(bookings[0]).toHaveProperty('providerName', 'Ramesh Kumar');
      expect(bookings[0]).toHaveProperty('status', 'CONFIRMED');
    });
  });

  describe('verification, photo proof, review & gate-pass parity', () => {
    it('calls admin worker verification route', async () => {
      mockApi.patch.mockResolvedValueOnce({ data: { id: 'w1', verificationStatus: 'VERIFIED' } });
      const ok = await homeServicesService.updateWorkerVerification('w1', 'VERIFIED');
      expect(ok).toBe(true);
      expect(mockApi.patch).toHaveBeenCalledWith(
        '/v1/home-services/admin/workers/w1/verify',
        null,
        { params: { status: 'VERIFIED' } },
      );
    });

    it('completes a job with the PIN and the photos themselves', async () => {
      mockApi.post.mockResolvedValueOnce({ data: { id: 'b1', status: 'COMPLETED' } });
      const proof = { otp: '123456', afterPhoto: 'data:image/jpeg;base64,AAAA' };
      await homeServicesService.completeJob('b1', proof);
      expect(mockApi.post).toHaveBeenCalledWith('/v1/home-services/bookings/b1/complete-photo', proof, expect.anything());
    });

    it('shows what the server said when it refuses', async () => {
      mockApi.post.mockRejectedValueOnce({ message: 'Request failed', response: { data: { message: 'That PIN is not right.' } } });
      await expect(homeServicesService.completeJob('b1', { otp: '1', afterPhoto: 'x' })).rejects.toThrow('That PIN is not right.');
    });

    it('loads assigned jobs with their real status and no invented phone number', async () => {
      mockApi.get.mockResolvedValueOnce({ data: [
        { id: 'b1', status: 'REQUESTED', categoryId: 'PLUMBING', tower: 'B', flatNumber: '204', startDate: '2026-12-22', startTime: '09:00:00', endTime: '12:00:00' },
        { id: 'b2', status: 'CANCELLED_BY_RESIDENT', categoryId: 'PLUMBING' },
      ] });
      const jobs = await homeServicesService.getAssignedJobs();
      expect(mockApi.get).toHaveBeenCalledWith('/v1/home-services/bookings/assigned');
      expect(jobs[0]).toMatchObject({ status: 'REQUESTED', flat: 'B, 204', timeSlot: '09:00 to 12:00', phone: '' });
      expect(jobs[1].status).toBe('CANCELLED');
    });

    it('cancels with a status the server knows', async () => {
      mockApi.patch.mockResolvedValueOnce({ data: {} });
      await homeServicesService.cancelBooking('b1');
      expect(mockApi.patch).toHaveBeenCalledWith('/v1/home-services/bookings/b1/status', null, { params: { status: 'CANCELLED_BY_RESIDENT' } });
    });

    it('fetches gate pass from backend endpoint', async () => {
      mockApi.get.mockResolvedValueOnce({ data: { id: 'gp-1', workerId: 'w1', status: 'ACTIVE' } });
      const pass = await homeServicesService.getGatePassForStaff('w1');
      expect(mockApi.get).toHaveBeenCalledWith('/v1/home-services/gate-passes/worker/w1');
      expect(pass).toHaveProperty('status', 'ACTIVE');
    });

    it('submits booking review to backend endpoint', async () => {
      mockApi.post.mockResolvedValueOnce({ data: { revieweeWorkerId: 'w1' } });
      const res = await homeServicesService.rateBooking('b1', 5, 'Great work', 'w1');
      expect(mockApi.post).toHaveBeenCalledWith('/v1/home-services/reviews', {
        bookingId: 'b1',
        revieweeWorkerId: 'w1',
        rating: 5,
        comment: 'Great work',
      });
      expect(res.rating).toBe(5);
    });
  });
});

describe('toVisitTime', () => {
  const monday = new Date(2026, 11, 21, 8, 0);
  const slot = 'Morning (9 AM – 12 PM)';

  it.each([
    ['Today', '2026-12-21'],
    ['Tomorrow', '2026-12-22'],
    ['Weekend', '2026-12-26'],
    ['2026-12-30', '2026-12-30'],
  ])('books %s as %s', (day, startDate) => {
    expect(toVisitTime(day, slot, monday)).toEqual({ startDate, startTime: '09:00', endTime: '12:00' });
  });

  it('uses today when it is already the weekend', () => {
    expect(toVisitTime('Weekend', slot, new Date(2026, 11, 27, 8, 0)).startDate).toBe('2026-12-27');
  });

  it('reads afternoon and evening slots', () => {
    expect(toVisitTime('Today', 'Afternoon (12 PM – 3 PM)', monday)).toMatchObject({ startTime: '12:00', endTime: '15:00' });
    expect(toVisitTime('Today', 'Evening (3 PM – 7 PM)', monday)).toMatchObject({ startTime: '15:00', endTime: '19:00' });
  });

  it('refuses a slot that is over, or one it cannot read', () => {
    expect(() => toVisitTime('Today', slot, new Date(2026, 11, 21, 13, 0))).toThrow('already passed');
    expect(() => toVisitTime('Today', 'Any time', monday)).toThrow('Choose a time');
  });
});
