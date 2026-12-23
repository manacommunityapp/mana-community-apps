import api from '@/services/apiClient';
import { describeHours, doctorAdminService, EMPTY_DOCTOR, EMPTY_HOURS, hoursForm } from '@/services/doctorAdminService';
import { dayLabel, healthService, timeLabel } from '@/services/healthService';
import { profileService } from '@/services/profileService';

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { extra: { manaApp: 'healthpro' } } } }));
jest.mock('@/services/apiClient', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn() },
}));

const client = api as unknown as { get: jest.Mock; post: jest.Mock; put: jest.Mock };
const appointment = {
  appointmentUuid: 'a-1', doctorId: 7, doctorName: 'Dr. Rao', specialty: 'General Physician', patientId: 'p-1', patientName: 'Asha',
  slotDate: '2026-12-24', slotStartTime: '10:30:00', mode: 'IN_PERSON', status: 'REQUESTED', consultationFee: 500,
  symptomsSummary: null, cancellationReason: null, paymentStatus: null,
};
const slot = { date: '2026-12-24', startTime: '10:30:00', endTime: '11:00:00' };

beforeEach(() => {
  jest.resetAllMocks();
  // 01:30 on 21 December in India, still 20 December in UTC
  jest.useFakeTimers().setSystemTime(new Date('2026-12-20T20:00:00Z'));
});
afterEach(() => jest.useRealTimers());

describe('appointment times', () => {
  it('names days by the Indian calendar', () => {
    expect(dayLabel('2026-12-21')).toBe('Today');
    expect(dayLabel('2026-12-22')).toBe('Tomorrow');
    expect(dayLabel('2026-12-24')).toBe('Thu 24 Dec');
  });

  it('shows midnight and noon correctly', () => {
    expect(timeLabel('00:00:00')).toBe('12:00 AM');
    expect(timeLabel('12:05')).toBe('12:05 PM');
    expect(timeLabel('16:30:00')).toBe('4:30 PM');
  });
});

describe('healthService', () => {
  it('copes with a doctor whose optional details are missing', async () => {
    client.get.mockResolvedValue({ data: [{
      id: 7, name: 'Dr. Rao', specialty: null, qualifications: [], experienceYears: null, consultationFee: 500, verifiedBadge: true,
      registrationNumber: null, medicalCouncil: null, phone: null, clinicName: null, clinicAddress: null,
      verifiedCommunityConsultations: null, consultationModes: ['IN_PERSON'], slots: [],
    }] });
    const doctor = await healthService.getDoctorById('7');
    expect(doctor).toMatchObject({ id: '7', nextAvailableSlot: 'No free times this week', clinicName: '', verifiedCommunityConsultations: 0 });
    expect(doctor?.rating).toBeUndefined();
  });

  it('books a slot without sending a fee, and reads back what the server stored', async () => {
    client.post.mockResolvedValue({ data: appointment });
    const booked = await healthService.bookAppointment({ doctorId: '7', patientId: null, slot, mode: 'IN_PERSON', note: '  ' });
    expect(client.post).toHaveBeenCalledWith('/health/appointments', {
      doctorId: 7, patientId: null, slotDate: '2026-12-24', slotStartTime: '10:30:00', mode: 'IN_PERSON', symptomsSummary: null,
    });
    expect(booked).toMatchObject({ id: 'a-1', slotTime: 'Thu 24 Dec, 10:30 AM', startsAt: '2026-12-24T10:30:00+05:30', paid: false });
  });

  it('passes on why a booking was refused', async () => {
    client.post.mockRejectedValue({ response: { data: { message: 'That time is no longer free. Choose another.' } } });
    await expect(healthService.bookAppointment({ doctorId: '7', patientId: null, slot, mode: 'IN_PERSON' }))
      .rejects.toThrow('That time is no longer free');
  });

  it('uses the doctor address for a doctor and the resident address for a resident', async () => {
    client.get.mockResolvedValue({ data: [appointment] });
    client.put.mockResolvedValue({ data: {} });
    await healthService.getAppointments();
    await healthService.getDoctorAppointments();
    expect(client.get.mock.calls.map(([url]) => url)).toEqual(['/health/appointments/my', '/health/doctor/appointments']);
    await healthService.setAppointmentStatus('a-1', 'CONFIRMED');
    expect(client.put).toHaveBeenLastCalledWith('/health/doctor/appointments/a-1/status', { status: 'CONFIRMED' });
    await healthService.cancelAppointment('a-1', 'Busy');
    expect(client.put).toHaveBeenLastCalledWith('/health/appointments/a-1/cancel', { reason: 'Busy' });
  });
});

describe('doctorAdminService', () => {
  it('tidies what an admin types', async () => {
    client.post.mockResolvedValue({ data: {} });
    await doctorAdminService.add({ ...EMPTY_DOCTOR, name: ' Dr. Rao ', phone: '90000 00013', consultationFee: '500' });
    expect(client.post.mock.calls[0][1]).toMatchObject({ name: 'Dr. Rao', phone: '9000000013', consultationFee: 500, experienceYears: null });
    await expect(doctorAdminService.add({ ...EMPTY_DOCTOR, consultationFee: 'free' })).rejects.toThrow('Enter the fee as a whole number.');
  });

  it('sends clean hours and refuses a time that is not one', async () => {
    client.put.mockResolvedValue({ data: {} });
    await doctorAdminService.setHours(7, { ...EMPTY_HOURS, morningStart: '9:00', morningEnd: '12:00' });
    expect(client.put.mock.calls[0][1]).toEqual({
      days: [1, 2, 3, 4, 5, 6], morningStart: '09:00', morningEnd: '12:00', eveningStart: null, eveningEnd: null, slotMinutes: 15,
    });
    await expect(doctorAdminService.setHours(7, { ...EMPTY_HOURS, morningStart: '25:00' })).rejects.toThrow('not a time');
    expect(client.put).toHaveBeenCalledTimes(1);
  });

  it('describes a week', () => {
    const day = { morningStart: '09:00:00', morningEnd: '12:00:00', eveningStart: null, eveningEnd: null, slotMinutes: 15 };
    expect(describeHours([{ day: 1, ...day }, { day: 3, ...day }])).toBe('Mon, Wed: 09:00 to 12:00');
    expect(describeHours([])).toContain('No hours set');
    expect(hoursForm([{ day: 1, ...day }, { day: 3, ...day }])).toEqual({
      days: [1, 3], morningStart: '09:00', morningEnd: '12:00', eveningStart: '', eveningEnd: '', slotMinutes: '15',
    });
    expect(hoursForm([])).toBe(EMPTY_HOURS);
  });
});

describe('push registration', () => {
  it('says which app the token belongs to', async () => {
    client.post.mockResolvedValue({ data: {} });
    await profileService.registerPushToken('ExponentPushToken[x]', 'android');
    expect(client.post).toHaveBeenCalledWith('/users/push-token', { token: 'ExponentPushToken[x]', platform: 'android', app: 'healthpro' });
  });
});
