jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));
jest.mock('@/security', () => ({
  secureLog: { warn: jest.fn(), info: jest.fn(), security: jest.fn(), debug: jest.fn(), error: jest.fn() },
}));

import api from '@/services/apiClient';
import {
  foodToItem, mealTimeLabel, ownItem, toChallenge, toProvider, wellnessService, withQuantity,
} from '@/services/wellnessService';

const answer = (data: unknown) => ({ data }) as never;

describe('Health Buddy calls match the server', () => {
  beforeEach(() => jest.restoreAllMocks());

  it('reads a typed meal and keeps the foods that were not found', async () => {
    const post = jest.spyOn(api, 'post').mockResolvedValue(answer({
      items: [
        { id: null, foodCatalogId: 1, foodName: 'Idli', quantity: 2, unit: 'pieces', calories: 130, protein: 4 },
        { id: null, foodCatalogId: 3, foodName: 'Sambar', quantity: 1, unit: 'cup', calories: 130 },
      ],
      notFound: [{ text: 'coffee', similar: [] }],
    }));
    const meal = await wellnessService.readMeal('2 idlis, sambar and coffee', 'LUNCH');
    expect(post).toHaveBeenCalledWith('/wellness/meals/analyze', { text: '2 idlis, sambar and coffee', mealType: 'LUNCH' });
    expect(meal.items.map((i) => [i.name, i.servingUnit, i.calories])).toEqual([['Idli', 'pieces', 130], ['Sambar', 'cup', 130]]);
    expect(meal.items[0]!.id).not.toBe(meal.items[1]!.id);
    expect(meal.notFound).toEqual([{ text: 'coffee', similar: [] }]);
  });

  it('saves a meal with the names, date and time the server accepts', async () => {
    const post = jest.spyOn(api, 'post').mockResolvedValue(answer({ id: 9, mealTime: '13:05:00', items: [] }));
    const roti = foodToItem({ id: 4, name: 'Roti', servingSize: '1', servingUnit: 'piece', caloriesPerServing: 120, proteinPerServing: 3.5 });
    await wellnessService.logMeal({ mealType: 'LUNCH', items: [withQuantity(roti, 2), ownItem('Pickle', 30)], typed: '2 rotis, pickle' }, new Date(2026, 11, 25, 13, 5, 9));
    const [url, body] = post.mock.calls[0] as [string, any];
    expect(url).toBe('/wellness/meals');
    expect(body).toMatchObject({ mealType: 'LUNCH', mealDate: '2026-12-25', mealTime: '13:05:09', sourceType: 'MANUAL', originalInput: '2 rotis, pickle' });
    expect(body.items[0]).toMatchObject({ foodCatalogId: 4, foodName: 'Roti', quantity: 2, unit: 'piece', calories: 240, protein: 7 });
    expect(body.items[1]).toEqual({ foodCatalogId: undefined, foodName: 'Pickle', quantity: 1, unit: 'serving', calories: 30 });
  });

  it('changing the amount up and back does not drift', () => {
    const idli = foodToItem({ id: 1, name: 'Idli', servingSize: '2', servingUnit: 'pieces', caloriesPerServing: 130 });
    expect(withQuantity(idli, 3).calories).toBe(195);
    expect(withQuantity(withQuantity(withQuantity(idli, 0.5), 3), 2).calories).toBe(130);
  });

  it('asks for a day of meals and searches with the server\'s field names', async () => {
    const get = jest.spyOn(api, 'get').mockResolvedValue(answer([]));
    await wellnessService.getMeals('2026-12-25');
    await wellnessService.searchFood('idli');
    expect(get).toHaveBeenCalledWith('/wellness/meals', { params: { date: '2026-12-25' } });
    expect(get).toHaveBeenCalledWith('/wellness/food/search', { params: { query: 'idli' } });
  });

  it('shows the time a meal was logged', () => {
    expect(mealTimeLabel('13:05:00')).toBe('1:05 PM');
    expect(mealTimeLabel('00:30:00.123')).toBe('12:30 AM');
    expect(mealTimeLabel('')).toBe('');
  });

  it('reads joined and progress from the server and saves progress', async () => {
    expect(toChallenge({ id: 3, title: 'Walk', status: 'ACTIVE', targetValue: 100, joined: true, myProgress: 40 }))
      .toMatchObject({ id: '3', isJoined: true, myProgress: 40 });
    expect(toChallenge({ id: 4 })).toMatchObject({ isJoined: false, myProgress: 0 });
    const put = jest.spyOn(api, 'put').mockResolvedValue(answer({}));
    await wellnessService.updateChallengeProgress('3', 55);
    expect(put).toHaveBeenCalledWith('/wellness/challenges/3/progress', undefined, { params: { progress: 55 } });
  });

  it('shows no rating, fee or session type a dietitian does not have', () => {
    const p = toProvider({ id: 1, name: 'Meena', providerType: 'DIETITIAN', specialty: 'Diabetes', availableOnline: true, availableInPerson: false, verified: false });
    expect(p).toMatchObject({ specialization: 'Diabetes', sessionModes: ['ONLINE'], verified: false });
    expect([p.rating, p.consultationFee, p.experienceYears]).toEqual([undefined, undefined, undefined]);
  });

  it('a booking counts as passed on only when the server says so', async () => {
    jest.spyOn(api, 'post').mockResolvedValue(answer({ id: 1, status: 'REQUESTED', bookingRef: 'WB-1' }));
    expect((await wellnessService.bookAppointment('1', '2026-12-26', '10:00', 'ONLINE')).officeTold).toBe(false);
  });
});
