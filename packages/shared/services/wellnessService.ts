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

  async getDailySummary(date?: string): Promise<DailyNutritionSummary> {
    const res = await api.get<DailyNutritionSummary>("/wellness/summary/daily", { params: { date } });
    return res.data;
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
    const res = await api.post<WaterLogDto>("/nutrition/water", { amountMl });
    return res.data;
  },

  async getWaterLogs(date?: string): Promise<WaterLogDto[]> {
    const res = await api.get<WaterLogDto[]>("/nutrition/water", { params: { date } });
    return Array.isArray(res.data) ? res.data : [];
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
