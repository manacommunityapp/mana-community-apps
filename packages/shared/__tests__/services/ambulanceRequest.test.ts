import api from '@/services/apiClient';
import { healthGuardService } from '@/services/healthGuardService';
import { safetyService } from '@/services/safetyService';

jest.mock('@/services/apiClient', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));

const request = {
  pickupAddress: 'Tower A, Flat 402', destinationAddress: '', patientName: 'Ravi', patientPhone: '9000000001', emergencyDescription: '',
};

it('shows the server\'s reason when nobody could be alerted, so the resident knows to phone', async () => {
  (api.post as jest.Mock).mockRejectedValue({ response: { data: { message: 'Nobody was alerted. Call 108 for an ambulance now.' } } });

  await expect(healthGuardService.bookAmbulance(request)).rejects.toThrow('Call 108');
});

it('does not show guards an empty list when the alerts could not load', async () => {
  (api.get as jest.Mock).mockRejectedValue(new Error('offline'));

  await expect(safetyService.loadActiveAlerts()).rejects.toThrow('offline');
});
