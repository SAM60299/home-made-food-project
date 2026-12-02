export const REPORT_TYPES = [
  "Blood Test",
  "Lipid Panel",
  "Diabetes Screening",
  "Thyroid Panel",
  "Other",
] as const;

export type ReportType = (typeof REPORT_TYPES)[number];

export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
}

export interface AuthResponse {
  user: User;
  access: string;
  refresh: string;
}

export type AuthSession = AuthResponse;

export interface LoginInput {
  username: string;
  password: string;
}

export interface RegisterInput extends LoginInput {
  email: string;
  first_name: string;
  last_name: string;
}

export interface ReportConsent {
  exists: boolean;
  explicitly_consented: boolean;
  active: boolean;
  policy_version: string | null;
  consented_at: string | null;
  revoked_at: string | null;
}

export interface AiInsights {
  educational_summary: string;
  biomarkers: unknown[];
  suggested_dietary_tags: string[];
  generated_at: string;
  simulated: boolean;
}

export interface MedicalReport {
  id: string;
  title: string;
  report_type: ReportType;
  report_date: string | null;
  private_notes: string;
  original_filename: string;
  file_size: number;
  content_type: string;
  file_url: string;
  created_at: string;
  consent: ReportConsent;
  ai_insights: AiInsights | null;
}

export interface CreateReportInput {
  title: string;
  report_type: ReportType;
  report_date?: string;
  private_notes?: string;
  file: File;
}

export const AI_POLICY_VERSION = "v1.0-2026";
export const MAX_REPORT_FILE_BYTES = 10 * 1024 * 1024;

export interface UpdateReportInput {
  title?: string;
  report_type?: ReportType;
  report_date?: string | null;
  private_notes?: string;
}

export interface UpdateProfileInput {
  email?: string;
  first_name?: string;
  last_name?: string;
}

export const DIET_PREFERENCES = [
  "Balanced",
  "Vegetarian",
  "Vegan",
  "Pescatarian",
  "High Protein",
  "Mediterranean",
  "Low Carb",
  "Custom",
] as const;

export type DietPreference = (typeof DIET_PREFERENCES)[number];

export const ACTIVITY_LEVELS = [
  { value: "sedentary", label: "Sedentary (mostly seated)" },
  { value: "light", label: "Lightly active (1–2 workouts/week)" },
  { value: "moderate", label: "Moderately active (3–4 workouts/week)" },
  { value: "active", label: "Very active (5–6 workouts/week)" },
  { value: "athlete", label: "Athlete / intense daily training" },
] as const;

export type ActivityLevel = (typeof ACTIVITY_LEVELS)[number]["value"];

export interface CustomerHealthProfile {
  diet_preference: DietPreference;
  allergies: string[];
  ingredients_to_avoid: string[];
  health_goals: string[];
  clinician_instructions: string;
  activity_level: ActivityLevel;
  daily_calorie_target: number | null;
  allow_medical_personalization: boolean;
  personalization_consented_at: string | null;
  personalization_revoked_at: string | null;
  updated_at: string;
}

export interface UpdateHealthProfileInput {
  diet_preference?: DietPreference;
  allergies?: string[];
  ingredients_to_avoid?: string[];
  health_goals?: string[];
  clinician_instructions?: string;
  activity_level?: ActivityLevel;
  daily_calorie_target?: number | null;
  allow_medical_personalization?: boolean;
}

export type PlanningMode =
  | "medical_report"
  | "general_health"
  | "vegetarian"
  | "gym_fitness"
  | "custom";

export type PlanStatus = "draft" | "saved";
export type MealSlot = "breakfast" | "lunch" | "dinner" | "snack";

export const COMBINATION_TAGS = [
  "Vegetarian",
  "Vegan",
  "Food allergy",
  "Gym timing",
] as const;

export interface MealIngredient {
  name: string;
  quantity: number;
  unit: string;
  category: string;
}

export interface PlannedMeal {
  id: string;
  slot: MealSlot;
  slot_label: string;
  slot_order: number;
  meal_code: string;
  name: string;
  description: string;
  serving_size: number;
  serving_label: string;
  prep_time_minutes: number;
  ingredients: MealIngredient[];
  dietary_tags: string[];
  rationale: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  sodium_mg: number;
  sugar_g: number;
}

export interface DailyNutritionSummary {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  sodium_mg: number;
  sugar_g: number;
}

export interface DietDayPlan {
  id: string;
  day_index: number;
  day_name: string;
  day_short: string;
  nutrition_summary: DailyNutritionSummary;
  meals: PlannedMeal[];
}

export interface DietPlanSummary {
  id: string;
  title: string;
  status: PlanStatus;
  planning_mode: PlanningMode;
  planning_mode_label: string;
  combination_tags: string[];
  source_report: string | null;
  source_report_title: string | null;
  used_medical_personalization: boolean;
  diet_preference: DietPreference;
  daily_calorie_target: number;
  data_completeness_score: number;
  days_count: number;
  created_at: string;
  updated_at: string;
  saved_at: string | null;
}

export interface DietPlanDetail {
  id: string;
  title: string;
  status: PlanStatus;
  planning_mode: PlanningMode;
  planning_mode_label: string;
  combination_tags: string[];
  source_report: string | null;
  source_report_title: string | null;
  used_medical_personalization: boolean;
  medical_tags_applied: string[];
  clinician_instructions: string;
  diet_preference: DietPreference;
  allergies: string[];
  ingredients_to_avoid: string[];
  fitness_goals: string[];
  activity_level: ActivityLevel;
  workout_timing: string;
  daily_calorie_target: number;
  meals_per_day: number;
  disclaimer_text: string;
  data_completeness_score: number;
  data_completeness_notes: string[];
  generation_source: string;
  created_at: string;
  updated_at: string;
  saved_at: string | null;
  days: DietDayPlan[];
}

export interface CreateDietPlanInput {
  title?: string;
  planning_mode: PlanningMode;
  combination_tags?: string[];
  source_report_id?: string | null;
  use_medical_personalization?: boolean;
  clinician_instructions?: string;
  diet_preference?: DietPreference;
  allergies?: string[];
  ingredients_to_avoid?: string[];
  fitness_goals?: string[];
  activity_level?: ActivityLevel;
  workout_timing?: string;
  daily_calorie_target?: number;
  regenerate?: boolean;
}

export interface MealAlternative {
  meal_code: string;
  name: string;
  description: string;
  serving_label: string;
  prep_time_minutes: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  dietary_tags: string[];
}

export interface GroceryItem {
  name: string;
  quantity: number;
  unit: string;
  category: string;
  used_in_count: number;
}

export interface GroceryCategory {
  category: string;
  items: GroceryItem[];
}

export interface GroceryListResponse {
  diet_plan_id: string;
  diet_plan_title: string;
  total_items: number;
  categories: GroceryCategory[];
}
