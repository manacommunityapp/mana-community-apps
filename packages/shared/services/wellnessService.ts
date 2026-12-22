import api from "./apiClient";
import {
  WellnessProfileDto,
  NutritionGoalDto,
  MealLogDto,
  MealItemDto,
  DailyNutritionSummary,
  WeeklyTrend,
  WellnessChallengeDto,
  ChallengeParticipantDto,
  AccountabilityPartnerDto,
  WellnessProviderDto,
  AiMealAnalysisResponse,
  AccountabilityAlertDto,
  AccountabilityAlertType,
  FoodItemDto,
  WaterLogDto,
  ProviderSlotDto,
  AppointmentBookingDto,
  SessionMode,
} from "../types/wellness";

// Foods with high junk food score — global + Indian street food
const JUNK_FOOD_KEYWORDS: Record<string, number> = {
  pizza: 0.9, burger: 0.9, "french fries": 0.9, fries: 0.85, chips: 0.8,
  hotdog: 0.85, "hot dog": 0.85, donut: 0.9, "doughnut": 0.9,
  "fried chicken": 0.8, nuggets: 0.85, soda: 0.75, cola: 0.75,
  candy: 0.85, chocolate: 0.6, cookie: 0.65, cake: 0.65, pastry: 0.7,
  "ice cream": 0.7, "deep fried": 0.8,
  "vada pav": 0.8, "pav bhaji": 0.75, samosa: 0.75, "kachori": 0.8,
  "pani puri": 0.6, "bhel puri": 0.55, "sev puri": 0.65,
  "aloo tikki": 0.7, "raj kachori": 0.75, "dahi vada": 0.5,
  "jalebi": 0.85, "gulab jamun": 0.85, "rabri": 0.75,
  "namkeen": 0.7, "chakli": 0.65, "gathiya": 0.65,
};

const JUNK_FOOD_THRESHOLD = 0.6;

function computeJunkFoodScore(items: MealItemDto[], text?: string): number {
  const searchText = [
    ...items.map(i => i.name.toLowerCase()),
    text?.toLowerCase() ?? "",
  ].join(" ");

  let maxScore = 0;
  for (const [keyword, score] of Object.entries(JUNK_FOOD_KEYWORDS)) {
    if (searchText.includes(keyword) && score > maxScore) maxScore = score;
  }
  return maxScore;
}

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

export const wellnessService = {
  async getProfile(): Promise<WellnessProfileDto> {
    const res = await api.get<WellnessProfileDto>("/wellness/profile");
    return res.data;
  },

  async updateProfile(data: Partial<WellnessProfileDto>): Promise<WellnessProfileDto> {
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

  async getMeals(date?: string): Promise<MealLogDto[]> {
    const res = await api.get<MealLogDto[]>("/wellness/meals", { params: { date } });
    return Array.isArray(res.data) ? res.data : [];
  },

  async logMeal(meal: Omit<MealLogDto, "id" | "createdAt">): Promise<MealLogDto> {
    const res = await api.post<MealLogDto>("/wellness/meals", meal);
    return res.data;
  },

  async analyzeMealPhoto(imageBase64: string, mealType: string): Promise<AiMealAnalysisResponse> {
    const res = await api.post<AiMealAnalysisResponse>("/wellness/meals/analyze", { imageBase64, mealType });
    return res.data;
  },

  async analyzeMealText(text: string, mealType: string): Promise<AiMealAnalysisResponse> {
    const res = await api.post<AiMealAnalysisResponse>("/wellness/meals/analyze", { textDescription: text, mealType });
    return res.data;
  },

  async searchFood(query: string): Promise<FoodItemDto[]> {
    const res = await api.get<FoodItemDto[]>("/wellness/food/search", { params: { q: query } });
    return Array.isArray(res.data) ? res.data : [];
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
    const res = await api.get<WellnessChallengeDto[]>("/wellness/challenges");
    return Array.isArray(res.data) ? res.data : [];
  },

  async joinChallenge(challengeId: string): Promise<ChallengeParticipantDto> {
    const res = await api.post<ChallengeParticipantDto>(`/wellness/challenges/${challengeId}/join`);
    return res.data;
  },

  async getProviders(): Promise<WellnessProviderDto[]> {
    const res = await api.get<WellnessProviderDto[]>("/wellness/providers");
    return Array.isArray(res.data) ? res.data : [];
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

  async sendAccountabilityAlert(type: AccountabilityAlertType, message: string, data?: Record<string, unknown>): Promise<void> {
    await api.post("/wellness/alerts", { alertType: type, message, data });
  },

  async checkAndTriggerJunkFoodAlert(analysis: AiMealAnalysisResponse): Promise<void> {
    const score = analysis.junkFoodScore ?? computeJunkFoodScore(analysis.items);
    if (!analysis.isJunkFood && score < JUNK_FOOD_THRESHOLD) return;
    const partners = await this.getPartners();
    const activePartners = partners.filter(p => p.consentStatus === "ACCEPTED" && p.status === "ACTIVE");
    if (activePartners.length === 0) return;
    const foodNames = analysis.items.map(i => i.name).join(", ");
    await this.sendAccountabilityAlert(
      "JUNK_FOOD",
      `Junk food detected in your meal: ${foodNames}. Score: ${Math.round(score * 100)}%.`,
      { junkFoodScore: score, items: foodNames },
    );
  },

  async getAvailableSlots(providerId: string, date: string): Promise<ProviderSlotDto[]> {
    const res = await api.get<ProviderSlotDto[]>(`/wellness/providers/${providerId}/slots`, { params: { date } });
    return Array.isArray(res.data) ? res.data : [];
  },

  async bookAppointment(
    providerId: string,
    _providerName: string,
    date: string,
    timeSlot: string,
    sessionMode: SessionMode,
    _fee: number,
  ): Promise<AppointmentBookingDto> {
    const res = await api.post<AppointmentBookingDto>('/wellness/appointments', {
      providerId, date, timeSlot, sessionMode,
    });
    return res.data;
  },
};
