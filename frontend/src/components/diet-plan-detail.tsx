"use client";

import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  Leaf,
  LoaderCircle,
  RefreshCw,
  Repeat2,
  Save,
  ShieldCheck,
  ShoppingBasket,
  SlidersHorizontal,
  Utensils,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api, getApiErrorMessage, isNetworkError, isNotFoundError } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type {
  DietPlanDetail as DietPlanDetailType,
  MealAlternative,
  PlannedMeal,
} from "@/lib/types";
import { Modal } from "@/components/modal";
import { Alert, Badge, EmptyState, LoadingBlock } from "@/components/ui";

const SERVING_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];

function formatNumber(val: number): string {
  return Number.isInteger(val) ? String(val) : val.toFixed(1);
}

export function DietPlanDetailView({ planId }: { planId: string }) {
  const [plan, setPlan] = useState<DietPlanDetailType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [actionNotice, setActionNotice] = useState("");

  // Meal details modal
  const [detailMeal, setDetailMeal] = useState<PlannedMeal | null>(null);

  // Replace meal modal
  const [replaceTarget, setReplaceTarget] = useState<PlannedMeal | null>(null);
  const [alternatives, setAlternatives] = useState<MealAlternative[]>([]);
  const [loadingAlts, setLoadingAlts] = useState(false);

  const loadPlan = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getDietPlan(planId);
      setPlan(data);
    } catch (caught) {
      setError(caught);
    } finally {
      setLoading(false);
    }
  }, [planId]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void loadPlan();
    });
    return () => {
      cancelled = true;
    };
  }, [loadPlan]);

  async function handleSavePlan() {
    if (!plan) return;
    setBusyAction("save");
    setActionError("");
    setActionNotice("");
    try {
      const updated = await api.saveDietPlan(plan.id);
      setPlan(updated);
      setActionNotice("Diet plan saved to your account.");
    } catch (caught) {
      setActionError(getApiErrorMessage(caught, "Could not save this diet plan."));
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRegenerate() {
    if (!plan) return;
    setBusyAction("regenerate");
    setActionError("");
    setActionNotice("");
    try {
      const updated = await api.regenerateDietPlan(plan.id);
      setPlan(updated);
      setActionNotice("Generated a fresh weekly rotation while keeping your preferences.");
    } catch (caught) {
      setActionError(getApiErrorMessage(caught, "Could not regenerate the draft."));
    } finally {
      setBusyAction(null);
    }
  }

  async function handleServingChange(meal: PlannedMeal, nextServing: number) {
    if (!plan) return;
    setBusyAction(`serving:${meal.id}`);
    setActionError("");
    setActionNotice("");
    try {
      const updated = await api.updateMealServingSize(plan.id, meal.id, nextServing);
      setPlan(updated);
    } catch (caught) {
      setActionError(getApiErrorMessage(caught, "Could not update serving size."));
    } finally {
      setBusyAction(null);
    }
  }

  async function openReplaceModal(meal: PlannedMeal) {
    if (!plan) return;
    setReplaceTarget(meal);
    setAlternatives([]);
    setLoadingAlts(true);
    setActionError("");
    try {
      const alts = await api.getMealAlternatives(plan.id, meal.id);
      setAlternatives(alts);
    } catch (caught) {
      setActionError(getApiErrorMessage(caught, "Could not load alternative meals."));
    } finally {
      setLoadingAlts(false);
    }
  }

  async function confirmReplace(mealCode?: string) {
    if (!plan || !replaceTarget) return;
    setBusyAction(`replace:${replaceTarget.id}`);
    setActionError("");
    setActionNotice("");
    try {
      const updated = await api.replaceMeal(plan.id, replaceTarget.id, mealCode);
      setPlan(updated);
      setReplaceTarget(null);
      setActionNotice("Meal replaced and daily nutrition summary recalculated.");
    } catch (caught) {
      setActionError(getApiErrorMessage(caught, "Could not replace meal."));
    } finally {
      setBusyAction(null);
    }
  }

  if (loading) {
    return (
      <div className="page-stack">
        <Link className="back-link" href="/diet-plans">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to diet plans
        </Link>
        <LoadingBlock label="Loading your weekly diet plan" />
      </div>
    );
  }

  if (error || !plan) {
    return (
      <div className="page-stack">
        <Link className="back-link" href="/diet-plans">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to diet plans
        </Link>
        {isNotFoundError(error) ? (
          <EmptyState
            icon={Utensils}
            title="Diet plan not found"
            action={<Link className="button button-primary" href="/diet-plans">View all plans</Link>}
          >
            This diet plan does not exist or is not accessible from your account.
          </EmptyState>
        ) : (
          <Alert tone={isNetworkError(error) ? "warning" : "error"} title="Could not load diet plan">
            <p>{getApiErrorMessage(error, "Please try again.")}</p>
            <button className="button button-secondary button-small" type="button" onClick={() => void loadPlan()}>
              Try again
            </button>
          </Alert>
        )}
      </div>
    );
  }

  const activeDay = plan.days[selectedDayIndex] ?? plan.days[0];
  const summary = activeDay?.nutrition_summary;

  const nutritionRows = summary
    ? [
        { label: "Calories", value: `${formatNumber(summary.calories)} kcal`, pct: Math.min(100, Math.round((summary.calories / (plan.daily_calorie_target || 2000)) * 100)), target: `Target ${plan.daily_calorie_target.toLocaleString()} kcal` },
        { label: "Protein", value: `${formatNumber(summary.protein_g)} g`, pct: Math.min(100, Math.round((summary.protein_g / 110) * 100)), target: "Daily ref ~90–120 g" },
        { label: "Carbohydrates", value: `${formatNumber(summary.carbs_g)} g`, pct: Math.min(100, Math.round((summary.carbs_g / 250) * 100)), target: "Daily ref ~225–275 g" },
        { label: "Fat", value: `${formatNumber(summary.fat_g)} g`, pct: Math.min(100, Math.round((summary.fat_g / 70) * 100)), target: "Daily ref ~55–75 g" },
        { label: "Fiber", value: `${formatNumber(summary.fiber_g)} g`, pct: Math.min(100, Math.round((summary.fiber_g / 30) * 100)), target: "Daily ref 25–35 g" },
        { label: "Sodium", value: `${formatNumber(summary.sodium_mg)} mg`, pct: Math.min(100, Math.round((summary.sodium_mg / 2300) * 100)), target: "Limit <2,300 mg" },
        { label: "Sugar", value: `${formatNumber(summary.sugar_g)} g`, pct: Math.min(100, Math.round((summary.sugar_g / 50) * 100)), target: "Keep moderate" },
      ]
    : [];

  return (
    <div className="page-stack">
      <Link className="back-link" href="/diet-plans">
        <ArrowLeft size={16} aria-hidden="true" />
        Back to diet plans
      </Link>

      <header className="figma-plan-header">
        <div className="figma-plan-header-copy">
          <div className="header-badges">
            <span className={`figma-pill ${plan.status === "saved" ? "figma-pill-sage" : "figma-pill-sage"}`}>
              • {plan.status === "saved" ? "Saved plan" : "Illustrative draft"}
            </span>
            {plan.used_medical_personalization ? (
              <Badge tone="sage" icon={ShieldCheck}>
                Consented report: {plan.source_report_title}
              </Badge>
            ) : null}
          </div>
          <h1>{plan.title}</h1>
          <p className="page-description">
            Preference-aware educational suggestions with estimated nutrition. Values vary by
            ingredients, preparation, and serving size.
          </p>
        </div>

        <div className="page-actions">
          <Link className="button button-secondary" href={`/diet-plans/create?edit=${plan.id}`}>
            <SlidersHorizontal size={16} aria-hidden="true" />
            Edit preferences
          </Link>
          <button
            className="button button-primary"
            type="button"
            onClick={() => void handleSavePlan()}
            disabled={busyAction !== null}
          >
            {busyAction === "save" ? (
              <LoaderCircle className="spinner" size={16} aria-hidden="true" />
            ) : plan.status === "saved" ? (
              <CheckCircle2 size={16} aria-hidden="true" />
            ) : (
              <Save size={16} aria-hidden="true" />
            )}
            {plan.status === "saved" ? "Saved diet plan" : "Save diet plan"}
          </button>
        </div>
      </header>

      {actionNotice ? (
        <Alert tone="success" title="Updated">{actionNotice}</Alert>
      ) : null}
      {actionError ? (
        <Alert tone="error" title="Action failed">{actionError}</Alert>
      ) : null}

      <div className="figma-disclaimer-bar" role="status">
        <span className="figma-disclaimer-icon" aria-hidden="true">!</span>
        <p>
          <strong>Sample data only.</strong> {plan.disclaimer_text}{" "}
          <strong>Data completeness: {plan.data_completeness_score}%.</strong>
          {plan.saved_at ? ` Saved ${formatDateTime(plan.saved_at)}.` : ""}
        </p>
      </div>

      <div className="day-tabs figma-day-tabs" role="tablist" aria-label="Days of the week">
        {plan.days.map((day, idx) => {
          const active = idx === selectedDayIndex;
          return (
            <button
              key={day.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`day-tab ${active ? "is-active" : ""}`}
              onClick={() => setSelectedDayIndex(idx)}
            >
              <span className="day-tab-short">{day.day_short}</span>
              <span className="day-tab-cal">{Math.round(day.nutrition_summary.calories)} kcal</span>
            </button>
          );
        })}
      </div>

      {activeDay ? (
        <div className="planner-grid">
          <section className="meals-column" aria-label={`${activeDay.day_name} meals`}>
            <div className="figma-day-heading-row">
              <div>
                <h2>{activeDay.day_name}</h2>
                <p className="muted-copy">3 meals · 1 optional snack</p>
              </div>
              {summary ? (
                <div className="figma-mini-macros" aria-label="Day macro overview">
                  <div><strong>{Math.round(summary.calories).toLocaleString()}</strong><span>kcal</span></div>
                  <div><strong>{formatNumber(summary.protein_g)}g</strong><span>protein</span></div>
                  <div><strong>{formatNumber(summary.carbs_g)}g</strong><span>carbs</span></div>
                  <div><strong>{formatNumber(summary.fat_g)}g</strong><span>fat</span></div>
                  <div><strong>{formatNumber(summary.fiber_g)}g</strong><span>fiber</span></div>
                </div>
              ) : null}
            </div>

            {activeDay.meals.map((meal) => {
              const servingBusy = busyAction === `serving:${meal.id}`;
              const replaceBusy = busyAction === `replace:${meal.id}`;
              const isBlushTile = meal.slot === "lunch";
              return (
                <article key={meal.id} className="card figma-meal-card">
                  <div className={`figma-meal-tile ${isBlushTile ? "is-blush" : "is-sage"}`} aria-hidden="true">
                    <Leaf size={20} strokeWidth={1.7} />
                  </div>
                  <div className="figma-meal-body">
                    <div className="figma-meal-eyebrow-row">
                      <span className="figma-meal-slot">{meal.slot_label.toUpperCase()}</span>
                      <span className="figma-meal-kcal">{formatNumber(meal.calories)} kcal</span>
                    </div>
                    <h3>{meal.name}</h3>
                    <p className="meal-description">
                      {meal.serving_size}× {meal.serving_label} · {meal.description}
                    </p>
                    {meal.rationale ? (
                      <p className="figma-meal-rationale">{meal.rationale}</p>
                    ) : null}

                    <div className="meal-card-actions">
                      <button
                        type="button"
                        className="figma-inline-action"
                        onClick={() => setDetailMeal(meal)}
                      >
                        <Eye size={14} aria-hidden="true" />
                        View meal details
                      </button>

                      <button
                        type="button"
                        className="figma-inline-action"
                        onClick={() => void openReplaceModal(meal)}
                        disabled={busyAction !== null}
                      >
                        {replaceBusy ? (
                          <LoaderCircle className="spinner" size={14} aria-hidden="true" />
                        ) : (
                          <Repeat2 size={14} aria-hidden="true" />
                        )}
                        Replace meal
                      </button>

                      <label className="serving-select-wrap">
                        <span className="sr-only">Change serving size for {meal.name}</span>
                        <span className="serving-select-label">Change serving size:</span>
                        <select
                          className="input select serving-select"
                          value={meal.serving_size}
                          disabled={busyAction !== null}
                          onChange={(e) => void handleServingChange(meal, Number(e.target.value))}
                        >
                          {SERVING_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}×
                            </option>
                          ))}
                        </select>
                        {servingBusy ? <LoaderCircle className="spinner" size={14} aria-hidden="true" /> : null}
                      </label>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>

          <aside className="nutrition-column" aria-label="Daily nutrition summary">
            <div className="card nutrition-summary-card">
              <h2>Daily nutrition summary</h2>

              <dl className="figma-nutrition-table">
                {nutritionRows.map((row) => (
                  <div key={row.label} className="figma-nutrition-row">
                    <dt>{row.label}</dt>
                    <dd>{row.value}</dd>
                  </div>
                ))}
              </dl>

              <div className="figma-completeness-pill">
                {plan.data_completeness_score}% data complete · Illustrative
              </div>

              <div className="planner-aside-actions">
                <Link
                  className="button button-primary button-full"
                  href={`/diet-plans/${plan.id}/grocery-list`}
                >
                  <ShoppingBasket size={16} aria-hidden="true" />
                  Generate Grocery List
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  className="button button-secondary button-full"
                  onClick={() => void handleRegenerate()}
                  disabled={busyAction !== null}
                >
                  {busyAction === "regenerate" ? (
                    <LoaderCircle className="spinner" size={15} aria-hidden="true" />
                  ) : (
                    <RefreshCw size={15} aria-hidden="true" />
                  )}
                  {busyAction === "regenerate" ? "Regenerating…" : "Regenerate draft"}
                </button>
              </div>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Meal Details Modal */}
      <Modal
        open={Boolean(detailMeal)}
        titleId="meal-detail-modal-title"
        onClose={() => setDetailMeal(null)}
      >
        {detailMeal ? (
          <>
            <p className="eyebrow">{detailMeal.slot_label} · {detailMeal.serving_size}× ({detailMeal.serving_label})</p>
            <h2 id="meal-detail-modal-title">{detailMeal.name}</h2>
            <p className="modal-description">{detailMeal.description}</p>
            {detailMeal.rationale ? (
              <Alert tone="sage" title="Why this meal">{detailMeal.rationale}</Alert>
            ) : null}
            <div className="modal-section">
              <h3>Nutrition (for {detailMeal.serving_size}× serving)</h3>
              <dl className="detail-metadata-grid compact">
                <div><dt>Calories</dt><dd>{formatNumber(detailMeal.calories)} kcal</dd></div>
                <div><dt>Protein</dt><dd>{formatNumber(detailMeal.protein_g)} g</dd></div>
                <div><dt>Carbs</dt><dd>{formatNumber(detailMeal.carbs_g)} g</dd></div>
                <div><dt>Fat</dt><dd>{formatNumber(detailMeal.fat_g)} g</dd></div>
                <div><dt>Fiber</dt><dd>{formatNumber(detailMeal.fiber_g)} g</dd></div>
                <div><dt>Sodium</dt><dd>{formatNumber(detailMeal.sodium_mg)} mg</dd></div>
                <div><dt>Sugar</dt><dd>{formatNumber(detailMeal.sugar_g)} g</dd></div>
              </dl>
            </div>
            <div className="modal-section">
              <h3>Ingredients</h3>
              <ul className="ingredient-list">
                {detailMeal.ingredients.map((ing) => (
                  <li key={ing.name}>
                    <span>{ing.name}</span>
                    <strong>{formatNumber(Math.round(ing.quantity * detailMeal.serving_size * 10) / 10)} {ing.unit}</strong>
                  </li>
                ))}
              </ul>
            </div>
            <div className="modal-actions">
              <button className="button button-primary" type="button" onClick={() => setDetailMeal(null)}>
                Close
              </button>
            </div>
          </>
        ) : null}
      </Modal>

      {/* Replace Meal Modal */}
      <Modal
        open={Boolean(replaceTarget)}
        titleId="replace-meal-modal-title"
        onClose={() => {
          if (!busyAction) setReplaceTarget(null);
        }}
        dismissible={!busyAction}
      >
        <p className="eyebrow">Swap {replaceTarget?.slot_label}</p>
        <h2 id="replace-meal-modal-title">Replace {replaceTarget?.name}</h2>
        <p className="modal-description">
          Choose a compatible homemade alternative below. Your daily nutrition summary will update automatically.
        </p>

        {loadingAlts ? (
          <LoadingBlock label="Finding compatible alternatives" />
        ) : (
          <div className="alternatives-list">
            {alternatives.map((alt) => (
              <div key={alt.meal_code} className="alternative-item">
                <div>
                  <strong>{alt.name}</strong>
                  <p className="muted-copy">
                    {formatNumber(alt.calories)} kcal · P {formatNumber(alt.protein_g)}g · C {formatNumber(alt.carbs_g)}g · F {formatNumber(alt.fat_g)}g
                  </p>
                </div>
                <button
                  type="button"
                  className="button button-secondary button-small"
                  disabled={busyAction !== null}
                  onClick={() => void confirmReplace(alt.meal_code)}
                >
                  Select
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="modal-actions">
          <button
            className="button button-secondary"
            type="button"
            onClick={() => setReplaceTarget(null)}
            disabled={busyAction !== null}
          >
            Cancel
          </button>
          <button
            className="button button-primary"
            type="button"
            onClick={() => void confirmReplace()}
            disabled={busyAction !== null || loadingAlts}
          >
            Quick swap
          </button>
        </div>
      </Modal>
    </div>
  );
}
