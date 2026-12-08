"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Dumbbell,
  FileHeart,
  HeartPulse,
  Leaf,
  LoaderCircle,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { api, getApiErrorMessage, isNetworkError } from "@/lib/api";
import {
  ACTIVITY_LEVELS,
  COMBINATION_TAGS,
  DIET_PREFERENCES,
  type ActivityLevel,
  type CustomerHealthProfile,
  type DietPreference,
  type MedicalReport,
  type PlanningMode,
} from "@/lib/types";
import { Alert, Badge, LoadingBlock } from "@/components/ui";

const PLANNING_MODES: Array<{
  id: PlanningMode;
  title: string;
  description: string;
  icon: typeof HeartPulse;
  defaultDiet?: DietPreference;
}> = [
  {
    id: "medical_report",
    title: "Medical Report-Based Plan",
    description: "Incorporate educational dietary tags from a consented medical report alongside your food preferences.",
    icon: FileHeart,
  },
  {
    id: "general_health",
    title: "General Health & Balanced Eating",
    description: "Everyday whole-food homemade meals balanced for steady energy, fiber, and micronutrients.",
    icon: HeartPulse,
    defaultDiet: "Balanced",
  },
  {
    id: "vegetarian",
    title: "Vegetarian Diet Plan",
    description: "Plant-forward homemade dishes rich in legumes, grains, vegetables, and complete protein pairings.",
    icon: Leaf,
    defaultDiet: "Vegetarian",
  },
  {
    id: "gym_fitness",
    title: "Gym & Fitness Diet Plan",
    description: "Higher-protein meals and recovery-friendly snacks tailored to active training schedules.",
    icon: Dumbbell,
    defaultDiet: "High Protein",
  },
  {
    id: "custom",
    title: "Custom Diet Plan",
    description: "Combine any dietary preference, calorie target, allergies, and personal goals freely.",
    icon: SlidersHorizontal,
    defaultDiet: "Custom",
  },
];

const QUICK_ALLERGIES = ["Peanuts", "Tree nuts", "Dairy", "Eggs", "Fish", "Shellfish", "Soy", "Gluten"];

const GOAL_SUGGESTIONS = [
  "Balanced daily energy",
  "Heart-friendly eating",
  "Lean muscle & recovery",
  "Higher fiber & gut health",
  "Weight management",
  "Lower sodium meals",
];

const WORKOUT_TIMINGS = [
  "",
  "Early morning (before breakfast)",
  "Late morning",
  "Midday / Lunch break",
  "Afternoon",
  "Evening (after work)",
];

const STEPS = [
  { number: 1, label: "Planning mode" },
  { number: 2, label: "Health & diet" },
  { number: 3, label: "Goals & lifestyle" },
  { number: 4, label: "Generate draft" },
] as const;

function parseCommaList(raw: string): string[] {
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function DietPlanWizard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editPlanId = searchParams.get("edit");

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [loadingInit, setLoadingInit] = useState(true);
  const [reports, setReports] = useState<MedicalReport[]>([]);
  const [healthProfile, setHealthProfile] = useState<CustomerHealthProfile | null>(null);

  // Step 1
  const [planningMode, setPlanningMode] = useState<PlanningMode>("general_health");
  const [combinationTags, setCombinationTags] = useState<string[]>([]);

  // Step 2
  const [sourceReportId, setSourceReportId] = useState<string>("");
  const [useMedicalPersonalization, setUseMedicalPersonalization] = useState<boolean>(false);
  const [clinicianInstructions, setClinicianInstructions] = useState<string>("");
  const [dietPreference, setDietPreference] = useState<DietPreference>("Balanced");
  const [allergies, setAllergies] = useState<string[]>([]);
  const [customAllergyInput, setCustomAllergyInput] = useState<string>("");
  const [avoidText, setAvoidText] = useState<string>("");

  // Step 3
  const [fitnessGoals, setFitnessGoals] = useState<string[]>(["Balanced daily energy"]);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>("moderate");
  const [dailyCalorieTarget, setDailyCalorieTarget] = useState<number>(2000);
  const [workoutTiming, setWorkoutTiming] = useState<string>("");
  const [title, setTitle] = useState<string>("Balanced weekly diet plan");

  // Submission
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [networkFailure, setNetworkFailure] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function loadInitialData() {
      setLoadingInit(true);
      try {
        const [reportsRes, profileRes, existingPlan] = await Promise.all([
          api.listReports().catch(() => [] as MedicalReport[]),
          api.getHealthProfile().catch(() => null),
          editPlanId ? api.getDietPlan(editPlanId).catch(() => null) : Promise.resolve(null),
        ]);
        if (cancelled) return;

        setReports(reportsRes);
        setHealthProfile(profileRes);

        if (existingPlan) {
          setTitle(existingPlan.title);
          setPlanningMode(existingPlan.planning_mode);
          setCombinationTags(existingPlan.combination_tags);
          setSourceReportId(existingPlan.source_report ?? "");
          setUseMedicalPersonalization(existingPlan.used_medical_personalization);
          setClinicianInstructions(existingPlan.clinician_instructions);
          setDietPreference(existingPlan.diet_preference);
          setAllergies(existingPlan.allergies);
          setAvoidText(existingPlan.ingredients_to_avoid.join(", "));
          setFitnessGoals(existingPlan.fitness_goals.length ? existingPlan.fitness_goals : ["Balanced daily energy"]);
          setActivityLevel(existingPlan.activity_level);
          setDailyCalorieTarget(existingPlan.daily_calorie_target);
          setWorkoutTiming(existingPlan.workout_timing);
        } else if (profileRes) {
          setDietPreference(profileRes.diet_preference);
          setAllergies(profileRes.allergies);
          setAvoidText(profileRes.ingredients_to_avoid.join(", "));
          if (profileRes.health_goals.length > 0) setFitnessGoals(profileRes.health_goals);
          setClinicianInstructions(profileRes.clinician_instructions);
          setActivityLevel(profileRes.activity_level);
          if (profileRes.daily_calorie_target) setDailyCalorieTarget(profileRes.daily_calorie_target);
          setUseMedicalPersonalization(profileRes.allow_medical_personalization);
        }
      } finally {
        if (!cancelled) setLoadingInit(false);
      }
    }
    void loadInitialData();
    return () => {
      cancelled = true;
    };
  }, [editPlanId]);

  const selectedReport = reports.find((r) => r.id === sourceReportId) ?? null;
  const selectedReportConsentActive = Boolean(selectedReport?.consent.active);
  const medicalPersonalizationEffective = Boolean(
    selectedReport && selectedReportConsentActive && useMedicalPersonalization,
  );

  function selectPlanningMode(mode: PlanningMode) {
    setPlanningMode(mode);
    const meta = PLANNING_MODES.find((m) => m.id === mode);
    if (meta?.defaultDiet) {
      setDietPreference(meta.defaultDiet);
    }
    if (mode === "vegetarian" && !combinationTags.includes("Vegetarian")) {
      setCombinationTags((prev) => [...prev, "Vegetarian"]);
    }
    if (mode === "gym_fitness" && !combinationTags.includes("Gym timing")) {
      setCombinationTags((prev) => [...prev, "Gym timing"]);
    }
  }

  function toggleCombinationTag(tag: string) {
    setCombinationTags((prev) => {
      const exists = prev.includes(tag);
      const next = exists ? prev.filter((item) => item !== tag) : [...prev, tag];
      if (!exists && tag === "Vegan") setDietPreference("Vegan");
      if (!exists && tag === "Vegetarian" && dietPreference !== "Vegan") setDietPreference("Vegetarian");
      return next;
    });
  }

  function toggleAllergy(item: string) {
    setAllergies((prev) =>
      prev.some((a) => a.toLowerCase() === item.toLowerCase())
        ? prev.filter((a) => a.toLowerCase() !== item.toLowerCase())
        : [...prev, item],
    );
  }

  function addCustomAllergy() {
    const cleaned = customAllergyInput.trim();
    if (!cleaned) return;
    if (!allergies.some((a) => a.toLowerCase() === cleaned.toLowerCase())) {
      setAllergies((prev) => [...prev, cleaned]);
    }
    setCustomAllergyInput("");
  }

  function toggleGoal(goal: string) {
    setFitnessGoals((prev) =>
      prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal],
    );
  }

  async function handleGenerate(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setSubmitError("");
    setNetworkFailure(false);

    const payload = {
      title: title.trim() || "Balanced weekly diet plan",
      planning_mode: planningMode,
      combination_tags: combinationTags,
      source_report_id: selectedReport ? selectedReport.id : null,
      use_medical_personalization: medicalPersonalizationEffective,
      clinician_instructions: clinicianInstructions.trim(),
      diet_preference: dietPreference,
      allergies,
      ingredients_to_avoid: parseCommaList(avoidText),
      fitness_goals: fitnessGoals,
      activity_level: activityLevel,
      workout_timing: workoutTiming,
      daily_calorie_target: Math.min(4500, Math.max(1200, Math.round(dailyCalorieTarget || 2000))),
      regenerate: true,
    };

    try {
      const result = editPlanId
        ? await api.updateDietPlan(editPlanId, payload)
        : await api.createDietPlan(payload);
      router.push(`/diet-plans/${result.id}`);
    } catch (caught) {
      setNetworkFailure(isNetworkError(caught));
      setSubmitError(getApiErrorMessage(caught, "Could not generate the weekly diet plan. Please try again."));
    } finally {
      setSubmitting(false);
    }
  }

  if (loadingInit) {
    return (
      <div className="page-stack">
        <LoadingBlock label="Preparing your personalized diet planner" />
      </div>
    );
  }

  return (
    <div className="page-stack">
      <Link className="back-link" href={editPlanId ? `/diet-plans/${editPlanId}` : "/home"}>
        <ArrowLeft size={16} aria-hidden="true" />
        {editPlanId ? "Back to diet plan" : "Back to customer home"}
      </Link>

      <div className="figma-wizard-header">
        <div>
          <span className="figma-pill figma-pill-coral">• Illustrative AI planner</span>
          <h1>{editPlanId ? "Edit your personal diet plan" : "Create your personal diet plan"}</h1>
          <p className="page-description">
            Build an editable educational draft from your preferences. This does not prescribe
            treatment, calorie deficits, supplements, or restrictive targets.
          </p>
        </div>
        <span className="figma-step-counter">Step {step} of 4</span>
      </div>

      <nav className="wizard-stepper card" aria-label="Diet plan creation steps">
        {STEPS.map((item) => {
          const isActive = step === item.number;
          const isComplete = step > item.number;
          return (
            <button
              key={item.number}
              type="button"
              className={`wizard-step ${isActive ? "is-active" : ""} ${isComplete ? "is-complete" : ""}`}
              onClick={() => setStep(item.number)}
              aria-current={isActive ? "step" : undefined}
            >
              <span className="wizard-step-num">
                {isComplete ? <CheckCircle2 size={15} aria-hidden="true" /> : item.number}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <form className="card wizard-panel" onSubmit={(e) => void handleGenerate(e)} noValidate>
        {submitError ? (
          <Alert
            tone={networkFailure ? "warning" : "error"}
            title={networkFailure ? "Connection problem" : "Could not generate plan"}
          >
            {submitError}
          </Alert>
        ) : null}

        {step === 1 ? (
          <div className="wizard-section">
            <div>
              <p className="eyebrow">Step 1 of 4</p>
              <h2>Choose your planning mode</h2>
              <p className="muted-copy">
                Pick the primary approach for your weekly plan, then optionally layer combination tags.
              </p>
            </div>

            <div className="mode-card-grid" role="radiogroup" aria-label="Primary planning mode">
              {PLANNING_MODES.map((mode) => {
                const Icon = mode.icon;
                const selected = planningMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`mode-card ${selected ? "is-selected" : ""}`}
                    onClick={() => selectPlanningMode(mode.id)}
                  >
                    <span className="mode-card-icon" aria-hidden="true">
                      <Icon size={20} />
                    </span>
                    <div className="mode-card-copy">
                      <strong>{mode.title}</strong>
                      <p>{mode.description}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="field-group figma-combine-row">
              <span className="figma-combine-label">Combine with:</span>
              <div className="chip-group">
                {COMBINATION_TAGS.map((tag) => {
                  const active = combinationTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      className={`chip-toggle ${active ? "is-active" : ""}`}
                      aria-pressed={active}
                      onClick={() => toggleCombinationTag(tag)}
                    >
                      {active ? <CheckCircle2 size={14} aria-hidden="true" /> : null}
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="wizard-section">
            <div>
              <h2>Health and dietary information</h2>
              <p className="muted-copy">
                Medical personalization requires both relevant saved information and separate explicit consent.
              </p>
            </div>

            <div className="consent-status-banner">
              <div className="consent-status-banner-head">
                <div>
                  <p className="eyebrow">Medical personalization status</p>
                  <h3>
                    {medicalPersonalizationEffective
                      ? "Consented medical context enabled"
                      : "Using general dietary preferences only"}
                  </h3>
                </div>
                {medicalPersonalizationEffective ? (
                  <Badge tone="sage" icon={ShieldCheck}>Consent verified</Badge>
                ) : (
                  <Badge tone="amber" icon={ShieldAlert}>Not using medical data</Badge>
                )}
              </div>
              <p className="muted-copy">
                {healthProfile?.allow_medical_personalization
                  ? "Your Health Profile allows medical personalization when a report with active AI consent is selected."
                  : "Medical report data is never used without both active per-report AI consent and your explicit opt-in below."}
              </p>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="wizard-report-select">
                Saved medical report <span className="optional-label">Optional</span>
              </label>
              <select
                id="wizard-report-select"
                className="input select"
                value={sourceReportId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSourceReportId(nextId);
                  const rep = reports.find((r) => r.id === nextId);
                  if (!rep?.consent.active) {
                    setUseMedicalPersonalization(false);
                  }
                }}
              >
                <option value="">None — plan from general preferences only</option>
                {reports.map((report) => (
                  <option key={report.id} value={report.id}>
                    {report.title} ({report.report_type}) —{" "}
                    {report.consent.active ? "AI consent active" : "AI consent required"}
                  </option>
                ))}
              </select>
            </div>

            {selectedReport ? (
              selectedReportConsentActive ? (
                <label className={`consent-checkbox ${useMedicalPersonalization ? "is-checked" : ""}`}>
                  <input
                    type="checkbox"
                    checked={useMedicalPersonalization}
                    onChange={(e) => setUseMedicalPersonalization(e.target.checked)}
                  />
                  <span>
                    <strong>Use consented dietary tags from &ldquo;{selectedReport.title}&rdquo;</strong>
                    <span>
                      Applies educational tags ({selectedReport.ai_insights?.suggested_dietary_tags.join(", ") || "Whole foods"})
                      to guide meal selection. Educational only, not medical advice.
                    </span>
                  </span>
                </label>
              ) : (
                <Alert tone="warning" title="Report AI consent is not active">
                  <p>
                    <strong>{selectedReport.title}</strong> does not have active AI consent, so its
                    data will not be used in this diet plan. You can continue using general dietary
                    preferences or{" "}
                    <Link className="text-link" href={`/reports/${selectedReport.id}`}>
                      review consent on the report page
                    </Link>
                    .
                  </p>
                </Alert>
              )
            ) : null}

            <div className="form-grid two-columns">
              <div className="field-group">
                <label className="field-label" htmlFor="wizard-diet-pref">Diet preference</label>
                <select
                  id="wizard-diet-pref"
                  className="input select"
                  value={dietPreference}
                  onChange={(e) => setDietPreference(e.target.value as DietPreference)}
                >
                  {DIET_PREFERENCES.map((pref) => (
                    <option key={pref} value={pref}>{pref}</option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="wizard-avoid">
                  Ingredients to avoid <span className="optional-label">Comma-separated</span>
                </label>
                <input
                  id="wizard-avoid"
                  className="input"
                  type="text"
                  value={avoidText}
                  onChange={(e) => setAvoidText(e.target.value)}
                  placeholder="e.g. Tofu, Mushrooms, Cilantro"
                />
              </div>
            </div>

            <div className="field-group">
              <p className="field-label">Allergies &amp; intolerances</p>
              <div className="chip-group">
                {QUICK_ALLERGIES.map((item) => {
                  const active = allergies.some((a) => a.toLowerCase() === item.toLowerCase());
                  return (
                    <button
                      key={item}
                      type="button"
                      className={`chip-toggle ${active ? "is-active" : ""}`}
                      aria-pressed={active}
                      onClick={() => toggleAllergy(item)}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
              <div className="inline-add-row">
                <input
                  className="input"
                  type="text"
                  value={customAllergyInput}
                  onChange={(e) => setCustomAllergyInput(e.target.value)}
                  placeholder="Add another allergy or intolerance"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCustomAllergy();
                    }
                  }}
                />
                <button className="button button-secondary" type="button" onClick={addCustomAllergy}>
                  Add
                </button>
              </div>
              {allergies.length > 0 ? (
                <p className="field-hint">Selected exclusions: {allergies.join(", ")}</p>
              ) : null}
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="wizard-clinician">
                Clinician-provided instructions <span className="optional-label">Optional</span>
              </label>
              <textarea
                id="wizard-clinician"
                className="input textarea"
                rows={3}
                maxLength={2000}
                value={clinicianInstructions}
                onChange={(e) => setClinicianInstructions(e.target.value)}
                placeholder="e.g. Keep sodium moderate, prioritize high-fiber legumes and vegetables"
              />
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="wizard-section">
            <div>
              <p className="eyebrow">Step 3 of 4</p>
              <h2>Goals &amp; lifestyle</h2>
              <p className="muted-copy">
                Fine-tune your daily energy target, activity level, and wellness goals for the week.
              </p>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="wizard-title">Plan title</label>
              <input
                id="wizard-title"
                className="input"
                type="text"
                maxLength={255}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Balanced weekly diet plan"
              />
            </div>

            <div className="field-group">
              <p className="field-label">Primary nutrition &amp; fitness goals</p>
              <div className="chip-group">
                {GOAL_SUGGESTIONS.map((goal) => {
                  const active = fitnessGoals.includes(goal);
                  return (
                    <button
                      key={goal}
                      type="button"
                      className={`chip-toggle ${active ? "is-active" : ""}`}
                      aria-pressed={active}
                      onClick={() => toggleGoal(goal)}
                    >
                      {active ? <CheckCircle2 size={14} aria-hidden="true" /> : null}
                      {goal}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="form-grid two-columns">
              <div className="field-group">
                <label className="field-label" htmlFor="wizard-activity">Activity level</label>
                <select
                  id="wizard-activity"
                  className="input select"
                  value={activityLevel}
                  onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
                >
                  {ACTIVITY_LEVELS.map((lvl) => (
                    <option key={lvl.value} value={lvl.value}>{lvl.label}</option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="wizard-calories">
                  Daily calorie target ({dailyCalorieTarget.toLocaleString()} kcal)
                </label>
                <input
                  id="wizard-calories"
                  className="input"
                  type="number"
                  min={1200}
                  max={4500}
                  step={50}
                  value={dailyCalorieTarget}
                  onChange={(e) => setDailyCalorieTarget(Number(e.target.value) || 2000)}
                />
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="wizard-workout">
                Workout timing <span className="optional-label">Optional</span>
              </label>
              <select
                id="wizard-workout"
                className="input select"
                value={workoutTiming}
                onChange={(e) => setWorkoutTiming(e.target.value)}
              >
                {WORKOUT_TIMINGS.map((option) => (
                  <option key={option || "none"} value={option}>
                    {option || "No specific workout timing"}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ) : null}

        {step === 4 ? (
          <div className="wizard-section">
            <div>
              <p className="eyebrow">Step 4 of 4</p>
              <h2>Review &amp; generate draft</h2>
              <p className="muted-copy">
                Confirm your choices below. You can still replace any meal, adjust serving sizes, or regenerate once the weekly draft opens.
              </p>
            </div>

            <Alert tone="warning" title="Educational planning preview — not medical advice">
              {medicalPersonalizationEffective
                ? `This draft will incorporate consented educational dietary tags from "${selectedReport?.title}" using sample nutritional estimates. It does not replace a clinician or registered dietitian.`
                : "This draft will be generated solely from your general dietary and lifestyle preferences using sample nutritional estimates. No medical report data will be used."}
            </Alert>

            <dl className="detail-metadata-grid">
              <div>
                <dt>Planning mode</dt>
                <dd>{PLANNING_MODES.find((m) => m.id === planningMode)?.title}</dd>
              </div>
              <div>
                <dt>Diet preference</dt>
                <dd>{dietPreference}</dd>
              </div>
              <div>
                <dt>Medical personalization</dt>
                <dd>{medicalPersonalizationEffective ? `Enabled (${selectedReport?.title})` : "Off (general inputs only)"}</dd>
              </div>
              <div>
                <dt>Daily calorie target</dt>
                <dd>{dailyCalorieTarget.toLocaleString()} kcal · {ACTIVITY_LEVELS.find((a) => a.value === activityLevel)?.label}</dd>
              </div>
              <div>
                <dt>Combination tags</dt>
                <dd>{combinationTags.length ? combinationTags.join(", ") : "None"}</dd>
              </div>
              <div>
                <dt>Allergies &amp; exclusions</dt>
                <dd>
                  {[...allergies, ...parseCommaList(avoidText)].length > 0
                    ? [...allergies, ...parseCommaList(avoidText)].join(", ")
                    : "None specified"}
                </dd>
              </div>
            </dl>
          </div>
        ) : null}

        <div className="wizard-footer">
          {step > 1 ? (
            <button
              className="button button-secondary"
              type="button"
              onClick={() => setStep((prev) => (prev - 1) as 1 | 2 | 3 | 4)}
              disabled={submitting}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              Previous
            </button>
          ) : (
            <Link className="button button-secondary" href="/diet-plans">
              Cancel
            </Link>
          )}

          {step < 4 ? (
            <button
              className="button button-primary"
              type="button"
              onClick={() => setStep((prev) => (prev + 1) as 1 | 2 | 3 | 4)}
            >
              Continue
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          ) : (
            <button className="button button-primary" type="submit" disabled={submitting}>
              {submitting ? (
                <LoaderCircle className="spinner" size={17} aria-hidden="true" />
              ) : (
                <Activity size={17} aria-hidden="true" />
              )}
              {submitting
                ? "Generating weekly plan…"
                : editPlanId
                  ? "Update & regenerate draft"
                  : "Generate weekly draft"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
