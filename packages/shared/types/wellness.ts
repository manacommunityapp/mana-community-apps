// ─────────────────────────────────────────────────────────────
// MANA HEALTH BUDDY — Wellness, Nutrition & Fitness Types
// ─────────────────────────────────────────────────────────────

export type GoalType = "WEIGHT_LOSS" | "WEIGHT_GAIN" | "MAINTAIN" | "MUSCLE_GAIN" | "GENERAL_WELLNESS";
export type ActivityLevel = "SEDENTARY" | "LIGHTLY_ACTIVE" | "MODERATELY_ACTIVE" | "VERY_ACTIVE" | "EXTRA_ACTIVE";
export type MealType = "BREAKFAST" | "LUNCH" | "DINNER" | "SNACK";
export type MealSourceType = "AI_PHOTO" | "AI_TEXT" | "AI_VOICE" | "MANUAL" | "FOOD_DATABASE";
export type ChallengeType = "WALKING" | "HYDRATION" | "NUTRITION" | "FITNESS" | "YOGA" | "CUSTOM";
export type ChallengeStatus = "UPCOMING" | "ACTIVE" | "COMPLETED" | "CANCELLED";
export type SharingPreference = "PUBLIC" | "FRIENDS_ONLY" | "PRIVATE";
export type ConsentType = "ACCOUNTABILITY_PARTNER" | "CHALLENGE_PROGRESS" | "WELLNESS_REPORTS";
export type CoachingStyle = "GENTLE" | "MOTIVATIONAL" | "STRICT" | "DATA_FOCUSED";
export type ProviderType = "DIETITIAN" | "NUTRITIONIST" | "PERSONAL_TRAINER" | "YOGA_INSTRUCTOR" | "GYM";

/** Every field is optional: a member who has not set up a profile gets an empty one. */
export interface WellnessProfileDto {
  goalType?: GoalType | null;
  activityLevel?: ActivityLevel | null;
  coachingStyle?: CoachingStyle | null;
  weightKg?: number | null;
  targetWeightKg?: number | null;
  heightCm?: number | null;
  age?: number | null;
  gender?: string | null;
  dietaryRestrictions?: string | null;
  allergies?: string | null;
  healthConditions?: string | null;
  sharingPreference?: SharingPreference | null;
  dailyCalorieTarget?: number | null;
  dailyProteinTarget?: number | null;
  dailyCarbsTarget?: number | null;
  dailyFatTarget?: number | null;
  dailyWaterTargetMl?: number | null;
}

export interface NutritionGoalDto {
  id: string;
  memberId: string;
  effectiveDate: string;
  calorieTarget: number;
  proteinTarget: number;
  carbsTarget: number;
  fatTarget: number;
  waterTarget: number;
  fiberTarget?: number;
}

/** What one amount of a food contains. Changing the amount scales from here, so nothing drifts. */
export interface FoodAmount {
  quantity: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export interface MealItemDto extends FoodAmount {
  id: string;
  foodId?: number;
  name: string;
  servingUnit: string;
  /** The member typed the calories: the food is not in the food list. */
  addedByMember?: boolean;
  base?: FoodAmount;
}

export interface MealLogDto {
  id: string;
  mealType: MealType;
  mealTime: string;
  items: MealItemDto[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  notes?: string;
}

/** Something the member typed that is not in the food list. */
export interface UnknownFood {
  text: string;
  similar: string[];
}

export interface MealReading {
  items: MealItemDto[];
  notFound: UnknownFood[];
}

export interface DailyNutritionSummary {
  date: string;
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  totalFiber: number;
  waterIntakeMl: number;
  mealsLogged: number;
  calorieTarget: number;
  proteinTarget: number;
  carbsTarget: number;
  fatTarget: number;
  waterTarget: number;
}

export interface WeeklyTrend {
  weekStart: string;
  avgCalories: number;
  avgProtein: number;
  avgCarbs: number;
  avgFat: number;
  avgWater: number;
  daysLogged: number;
  bestDay: string;
  streakDays: number;
}

export interface WellnessChallengeDto {
  id: string;
  communityId: string;
  title: string;
  description: string;
  challengeType: ChallengeType;
  status: ChallengeStatus;
  startDate: string;
  endDate: string;
  targetValue: number;
  targetUnit: string;
  participantCount: number;
  maxParticipants?: number;
  badgeName?: string;
  isJoined: boolean;
  myProgress: number;
}

export interface AccountabilityPartnerDto {
  id: string;
  memberId: string;
  partnerName: string;
  partnerContact: string;
  consentStatus: "PENDING" | "ACCEPTED" | "DECLINED" | "REVOKED";
  sharedMetrics: ConsentType[];
  status: "ACTIVE" | "INACTIVE";
  createdAt: string;
}

export interface WellnessProviderDto {
  id: string;
  name: string;
  providerType: ProviderType;
  specialization?: string;
  experienceYears?: number;
  rating?: number;
  consultationFee?: number;
  sessionModes: SessionMode[];
  verified: boolean;
  location?: string;
  about?: string;
  phone?: string;
}

export interface ProviderSlotDto {
  time: string;
  label: string;
  available: boolean;
}

export type SessionMode = 'ONLINE' | 'IN_PERSON';

export interface AppointmentBookingDto {
  id: string;
  providerId: string;
  providerName: string;
  date: string;
  timeSlot: string;
  sessionMode: SessionMode;
  fee?: number;
  status: string;
  bookingRef: string;
  providerPhone?: string;
  /** The society's admins were told. When false, the member has to phone the provider. */
  officeTold: boolean;
}

export type AccountabilityAlertType = 'CALORIE_OVERAGE' | 'MISSED_DAY' | 'JUNK_FOOD' | 'BUDDY_CHANGES';

export interface AccountabilityAlertDto {
  id: string;
  alertType: AccountabilityAlertType;
  partnerName?: string;
  triggeredAt: string;
  message: string;
  isRead: boolean;
  data?: Record<string, unknown>;
}

export interface WaterLogDto {
  id: string;
  memberId: string;
  amountMl: number;
  loggedAt: string;
}

export interface WellnessReminderDto {
  id: string;
  memberId: string;
  type: "MEAL_LOG" | "WATER" | "EXERCISE" | "WEIGH_IN" | "CHALLENGE";
  time: string;
  enabled: boolean;
  message?: string;
}
