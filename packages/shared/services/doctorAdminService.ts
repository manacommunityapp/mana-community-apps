import api from './apiClient';
import { withServerMessage } from './homeServicesService';

/** Server day numbers start at 1 for Monday. */
export const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export interface DoctorHours {
  day: number;
  morningStart: string | null;
  morningEnd: string | null;
  eveningStart: string | null;
  eveningEnd: string | null;
  slotMinutes: number;
}

export interface AdminDoctor {
  id: number;
  name: string;
  phone: string;
  specialty: string | null;
  registrationNumber: string | null;
  medicalCouncil: string | null;
  consultationFee: number;
  verified: boolean;
  /** Whose login gets this doctor's appointments. Null until one is linked. */
  accountName: string | null;
  hours: DoctorHours[];
}

export const EMPTY_DOCTOR = {
  name: '', phone: '', specialty: '', qualifications: '', experienceYears: '',
  registrationNumber: '', medicalCouncil: '', clinicName: '', clinicAddress: '', consultationFee: '',
};

export const EMPTY_HOURS = {
  days: [1, 2, 3, 4, 5, 6], morningStart: '', morningEnd: '', eveningStart: '', eveningEnd: '', slotMinutes: '15',
};

const wholeNumber = (text: string, what: string): number => {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) throw new Error(`Enter ${what} as a whole number.`);
  return Number(trimmed);
};

const clockTime = (text: string): string | null => {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const match = /^(\d{1,2}):([0-5]\d)$/.exec(trimmed);
  if (!match || Number(match[1]) > 23) throw new Error(`"${trimmed}" is not a time. Use 24-hour times, such as 09:30.`);
  return `${match[1].padStart(2, '0')}:${match[2]}`;
};

/** The form, filled in with the hours already set, or the defaults if there are none. */
export function hoursForm(hours: DoctorHours[]): typeof EMPTY_HOURS {
  const [first] = hours;
  if (!first) return EMPTY_HOURS;
  const hhmm = (time: string | null) => (time ?? '').slice(0, 5);
  return {
    days: hours.map((h) => h.day),
    morningStart: hhmm(first.morningStart), morningEnd: hhmm(first.morningEnd),
    eveningStart: hhmm(first.eveningStart), eveningEnd: hhmm(first.eveningEnd),
    slotMinutes: String(first.slotMinutes),
  };
}

/** For example "Mon, Wed: 09:00 to 12:00, 17:00 to 20:00". Every day has the same hours. */
export function describeHours(hours: DoctorHours[]): string {
  const [first] = hours;
  if (!first) return 'No hours set: residents cannot pick a time';
  const times = [[first.morningStart, first.morningEnd], [first.eveningStart, first.eveningEnd]]
    .filter(([from, to]) => from && to)
    .map(([from, to]) => `${from!.slice(0, 5)} to ${to!.slice(0, 5)}`);
  return `${hours.map((h) => WEEK[h.day - 1]).join(', ')}: ${times.join(', ')}`;
}

/** Admin side of health: who the society's doctors are, when they work, and which login gets their appointments. */
export const doctorAdminService = {
  async list(): Promise<AdminDoctor[]> {
    const { data } = await api.get<AdminDoctor[]>('/health/admin/doctors');
    return data;
  },

  async add(doctor: typeof EMPTY_DOCTOR): Promise<void> {
    const { experienceYears, consultationFee, phone, ...text } = doctor;
    await withServerMessage(api.post('/health/admin/doctors', {
      ...Object.fromEntries(Object.entries(text).map(([key, value]) => [key, value.trim()])),
      phone: phone.replace(/[\s-]/g, ''),
      experienceYears: experienceYears.trim() ? wholeNumber(experienceYears, 'years of experience') : null,
      consultationFee: wholeNumber(consultationFee, 'the fee'),
    }));
  },

  async setVerified(id: number, verified: boolean): Promise<void> {
    await withServerMessage(api.put(`/health/admin/doctors/${id}/verified`, null, { params: { verified } }));
  },

  async linkAccount(id: number, phone: string): Promise<void> {
    await withServerMessage(api.put(`/health/admin/doctors/${id}/account`, { phone: phone.replace(/[\s-]/g, '') }));
  },

  async setHours(id: number, hours: typeof EMPTY_HOURS): Promise<void> {
    await withServerMessage(api.put(`/health/admin/doctors/${id}/hours`, {
      days: hours.days,
      morningStart: clockTime(hours.morningStart),
      morningEnd: clockTime(hours.morningEnd),
      eveningStart: clockTime(hours.eveningStart),
      eveningEnd: clockTime(hours.eveningEnd),
      slotMinutes: wholeNumber(hours.slotMinutes, 'minutes for each patient'),
    }));
  },
};
