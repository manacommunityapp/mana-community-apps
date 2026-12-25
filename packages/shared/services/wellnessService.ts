import api from "./apiClient";
import type {
  WellnessProfileDto,
  NutritionGoalDto,
  MealLogDto,
  MealItemDto,
  MealReading,
  MealType,
  DailyNutritionSummary,
  WeeklyTrend,
  WellnessChallengeDto,
  AccountabilityPartnerDto,
  WellnessProviderDto,
  AccountabilityAlertDto,
  WaterLogDto,
  ProviderSlotDto,
  AppointmentBookingDto,
  SessionMode,
} from "../types/wellness";

/** Today's date on the phone (YYYY-MM-DD), so "today" matches the member's day, not the server's. */
export function localDate(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const num = (v: unknown, fallback = 0): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

export function toDailySummary(raw: any, goals?: Partial<NutritionGoalDto>): DailyNutritionSummary {
  return {
    date: String(raw.date ?? localDate()),
    totalCalories: num(raw.totalCalories),
    totalProtein: num(raw.totalProtein),
    totalCarbs: num(raw.totalCarbs),
    totalFat: num(raw.totalFat),
    totalFiber: num(raw.totalFiber),
    waterIntakeMl: num(raw.totalWaterMl ?? raw.waterIntakeMl),
    mealsLogged: num(raw.mealCount ?? raw.mealsLogged),
    calorieTarget: num(raw.calorieTarget, num(goals?.calorieTarget, 2000)) || 2000,
    proteinTarget: num(goals?.proteinTarget, 60),
    carbsTarget: num(goals?.carbsTarget, 250),
    fatTarget: num(goals?.fatTarget, 65),
    waterTarget: num(raw.waterTargetMl, num(goals?.waterTarget, 2500)) || 2500,
  };
}

export function toWaterLog(raw: any): WaterLogDto {
  const at = raw.loggedAt ?? (raw.logDate ? `${raw.logDate}T${String(raw.logTime ?? "00:00:00").slice(0, 8)}` : "");
  return {
    id: String(raw.id ?? ""),
    memberId: String(raw.memberId ?? raw.userId ?? ""),
    amountMl: num(raw.amountMl),
    loggedAt: at,
  };
}

const text = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v.trim() : undefined);
const maybeNum = (v: unknown): number | undefined => (v === null || v === undefined || v === "" ? undefined : num(v));
const list = (v: unknown): any[] => (Array.isArray(v) ? v : []);
const round1 = (n: number) => Math.round(n * 10) / 10;

let nextItem = 0;
/** Foods that are not saved yet have no id from the server, so each gets its own here. */
const itemId = () => `new-${++nextItem}`;

function toItem(raw: any): MealItemDto {
  return {
    id: raw.id != null ? String(raw.id) : itemId(),
    foodId: maybeNum(raw.foodCatalogId),
    name: text(raw.foodName) ?? "Food",
    quantity: num(raw.quantity, 1) || 1,
    servingUnit: text(raw.unit) ?? "serving",
    calories: num(raw.calories),
    protein: num(raw.protein),
    carbs: num(raw.carbs),
    fat: num(raw.fat),
    fiber: num(raw.fiber),
  };
}

export function toMeal(raw: any): MealLogDto {
  return {
    id: String(raw.id ?? ""),
    mealType: raw.mealType ?? "SNACK",
    mealTime: String(raw.mealTime ?? ""),
    items: list(raw.items).map(toItem),
    totalCalories: num(raw.totalCalories),
    totalProtein: num(raw.totalProtein),
    totalCarbs: num(raw.totalCarbs),
    totalFat: num(raw.totalFat),
    notes: text(raw.notes),
  };
}

/** One serving of a food picked from the food list. */
export function foodToItem(raw: any): MealItemDto {
  return toItem({
    foodCatalogId: raw.id, foodName: raw.name, quantity: num(raw.servingSize, 1) || 1, unit: raw.servingUnit,
    calories: raw.caloriesPerServing, protein: raw.proteinPerServing, carbs: raw.carbsPerServing,
    fat: raw.fatPerServing, fiber: raw.fiberPerServing,
  });
}

/** A food the member adds themselves, with the calories they typed. */
export function ownItem(name: string, calories: number): MealItemDto {
  return { ...toItem({ foodName: name, calories }), addedByMember: true };
}

export function withQuantity(item: MealItemDto, quantity: number): MealItemDto {
  const base = item.base ?? item;
  const times = quantity / base.quantity;
  return {
    ...item, base, quantity: round1(quantity),
    calories: Math.round(base.calories * times),
    protein: round1(base.protein * times), carbs: round1(base.carbs * times),
    fat: round1(base.fat * times), fiber: round1(base.fiber * times),
  };
}

/** "13:05:00" becomes "1:05 PM". */
export function mealTimeLabel(time: string): string {
  const m = /(\d{1,2}):(\d{2})/.exec(time);
  if (!m) return "";
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? "AM" : "PM"}`;
}

export function toChallenge(raw: any): WellnessChallengeDto {
  return {
    id: String(raw.id),
    communityId: String(raw.communityId ?? ""),
    title: text(raw.title) ?? "Challenge",
    description: text(raw.description) ?? "",
    challengeType: raw.challengeType ?? "CUSTOM",
    status: raw.status,
    startDate: raw.startDate,
    endDate: raw.endDate,
    targetValue: num(raw.targetValue),
    targetUnit: text(raw.targetUnit) ?? "",
    participantCount: num(raw.participantCount),
    maxParticipants: maybeNum(raw.maxParticipants),
    badgeName: text(raw.badgeName),
    isJoined: raw.joined === true,
    myProgress: num(raw.myProgress),
  };
}

export function toProvider(raw: any): WellnessProviderDto {
  const sessionModes: SessionMode[] = [];
  if (raw.availableOnline) sessionModes.push("ONLINE");
  if (raw.availableInPerson) sessionModes.push("IN_PERSON");
  return {
    id: String(raw.id),
    name: text(raw.name) ?? "Provider",
    providerType: raw.providerType ?? "DIETITIAN",
    specialization: text(raw.specialty),
    experienceYears: maybeNum(raw.experienceYears),
    rating: num(raw.rating) > 0 ? num(raw.rating) : undefined,
    consultationFee: maybeNum(raw.consultationFee),
    sessionModes: raw.active === false ? [] : sessionModes,
    verified: raw.verified === true,
    location: text(raw.location),
    about: text(raw.description),
    phone: text(raw.phone),
  };
}

export const wellnessService = {
  async getProfile(): Promise<WellnessProfileDto> {
    const res = await api.get<WellnessProfileDto>("/wellness/profile");
    return res.data;
  },

  /** The server replaces the whole profile, so send every field, not only the changed ones. */
  async updateProfile(data: WellnessProfileDto): Promise<WellnessProfileDto> {
    const res = await api.put<WellnessProfileDto>("/wellness/profile", data);
    return res.data;
  },

  async getGoals(): Promise<NutritionGoalDto> {
    const res = await api.get<NutritionGoalDto>("/wellness/goals");
    return res.data;
  },

  /** The server's daily summary uses its own field names; protein/carb/fat targets come from goals. */
  async getDailySummary(date?: string): Promise<DailyNutritionSummary> {
    const [res, goals] = await Promise.all([
      api.get<any>("/wellness/summary", { params: { date } }),
      api.get<NutritionGoalDto>("/wellness/goals").then((r) => r.data).catch(() => undefined),
    ]);
    return toDailySummary(res.data ?? {}, goals);
  },

  async getWeeklyTrend(): Promise<WeeklyTrend> {
    const res = await api.get<WeeklyTrend>("/wellness/summary/weekly");
    return res.data;
  },

  async getMeals(date: string = localDate()): Promise<MealLogDto[]> {
    const res = await api.get<any[]>("/wellness/meals", { params: { date } });
    return list(res.data).map(toMeal);
  },

  async logMeal(meal: { mealType: MealType; items: MealItemDto[]; typed?: string }, now: Date = new Date()): Promise<MealLogDto> {
    const res = await api.post<any>("/wellness/meals", {
      mealType: meal.mealType,
      mealDate: localDate(now),
      mealTime: [now.getHours(), now.getMinutes(), now.getSeconds()].map((n) => String(n).padStart(2, "0")).join(":"),
      sourceType: meal.items.some((i) => i.addedByMember) ? "MANUAL" : "FOOD_DATABASE",
      originalInput: meal.typed,
      status: "CONFIRMED",
      items: meal.items.map((i) => ({
        foodCatalogId: i.foodId, foodName: i.name, quantity: i.quantity, unit: i.servingUnit, calories: i.calories,
        // The member gave only the calories, so the rest is unknown rather than zero.
        ...(i.addedByMember ? {} : { protein: i.protein, carbs: i.carbs, fat: i.fat, fiber: i.fiber }),
      })),
    });
    return toMeal(res.data ?? {});
  },

  /** Looks the typed foods up in the food list. Foods that are not there come back in `notFound`. */
  async readMeal(typed: string, mealType: MealType): Promise<MealReading> {
    const res = await api.post<any>("/wellness/meals/analyze", { text: typed, mealType });
    return {
      items: list(res.data?.items).map(toItem),
      notFound: list(res.data?.notFound).map((u) => ({ text: String(u.text ?? ""), similar: list(u.similar).map(String) })),
    };
  },

  async searchFood(query: string): Promise<MealItemDto[]> {
    const res = await api.get<any[]>("/wellness/food/search", { params: { query } });
    return list(res.data).map(foodToItem);
  },

  async logWater(amountMl: number): Promise<WaterLogDto> {
    const res = await api.post<any>("/wellness/water", { amountMl, logDate: localDate() });
    return toWaterLog(res.data ?? {});
  },

  async getWaterLogs(date?: string): Promise<WaterLogDto[]> {
    const res = await api.get<any[]>("/wellness/water", { params: { date: date ?? localDate() } });
    return Array.isArray(res.data) ? res.data.map(toWaterLog) : [];
  },

  async getChallenges(): Promise<WellnessChallengeDto[]> {
    const res = await api.get<any[]>("/wellness/challenges");
    return list(res.data).map(toChallenge);
  },

  async joinChallenge(challengeId: string): Promise<void> {
    await api.post(`/wellness/challenges/${challengeId}/join`);
  },

  async updateChallengeProgress(challengeId: string, progress: number): Promise<void> {
    await api.put(`/wellness/challenges/${challengeId}/progress`, undefined, { params: { progress } });
  },

  async getProviders(): Promise<WellnessProviderDto[]> {
    const res = await api.get<any[]>("/wellness/providers");
    return list(res.data).map(toProvider);
  },

  async getPartners(): Promise<AccountabilityPartnerDto[]> {
    const res = await api.get<AccountabilityPartnerDto[]>("/wellness/accountability/partners");
    return Array.isArray(res.data) ? res.data : [];
  },

  async getAlerts(): Promise<AccountabilityAlertDto[]> {
    const res = await api.get<AccountabilityAlertDto[]>("/wellness/alerts");
    return Array.isArray(res.data) ? res.data : [];
  },

  async markAlertRead(alertId: string): Promise<void> {
    await api.put(`/wellness/alerts/${alertId}/read`);
  },

  async getAvailableSlots(providerId: string, date: string): Promise<ProviderSlotDto[]> {
    const res = await api.get<ProviderSlotDto[]>(`/wellness/providers/${providerId}/slots`, { params: { date } });
    return Array.isArray(res.data) ? res.data : [];
  },

  async bookAppointment(
    providerId: string,
    date: string,
    timeSlot: string,
    sessionMode: SessionMode,
  ): Promise<AppointmentBookingDto> {
    const res = await api.post<any>('/wellness/appointments', {
      providerId, date, timeSlot, sessionMode,
    });
    return { ...res.data, officeTold: res.data?.officeTold === true };
  },
};
