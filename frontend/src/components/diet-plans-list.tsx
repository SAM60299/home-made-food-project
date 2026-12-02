"use client";

import Link from "next/link";
import {
  ArrowRight,
  CalendarRange,
  CheckCircle2,
  Clock3,
  Plus,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api, getApiErrorMessage, isNetworkError } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { DietPlanSummary } from "@/lib/types";
import { Alert, Badge, EmptyState, LoadingBlock, PageHeader } from "@/components/ui";

export function DietPlansList() {
  const [plans, setPlans] = useState<DietPlanSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const loadPlans = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.listDietPlans();
      setPlans(data);
    } catch (caught) {
      setError(caught);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void loadPlans();
    });
    return () => {
      cancelled = true;
    };
  }, [loadPlans]);

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Feature 4.7 · Personalized nutrition"
        title="Diet planner"
        description="Automatically generate balanced Monday–Sunday homemade meal plans, customize serving sizes, swap meals, and build grocery lists."
        actions={
          <Link className="button button-primary" href="/diet-plans/create">
            <Plus size={17} aria-hidden="true" />
            Create diet plan
          </Link>
        }
      />

      {loading ? (
        <LoadingBlock label="Loading your diet plans" />
      ) : error ? (
        <Alert
          tone={isNetworkError(error) ? "warning" : "error"}
          title="Could not load diet plans"
        >
          <p>{getApiErrorMessage(error, "Please try again.")}</p>
          <button className="button button-secondary button-small" type="button" onClick={() => void loadPlans()}>
            Try again
          </button>
        </Alert>
      ) : plans.length === 0 ? (
        <EmptyState
          icon={CalendarRange}
          title="No weekly diet plans yet"
          action={
            <Link className="button button-primary" href="/diet-plans/create">
              <Sparkles size={17} aria-hidden="true" />
              Create your first diet plan
            </Link>
          }
        >
          Use our 4-step wizard to generate a balanced 7-day homemade meal plan with
          automatic daily nutrition tracking and grocery list creation.
        </EmptyState>
      ) : (
        <div className="report-list">
          {plans.map((plan) => (
            <Link key={plan.id} href={`/diet-plans/${plan.id}`} className="report-card">
              <div className="report-card-top">
                <div className="header-badges">
                  <Badge
                    tone={plan.status === "saved" ? "sage" : "amber"}
                    icon={plan.status === "saved" ? CheckCircle2 : Clock3}
                  >
                    {plan.status === "saved" ? "Saved plan" : "Draft"}
                  </Badge>
                  <Badge tone="neutral">{plan.planning_mode_label}</Badge>
                </div>
                <span className="report-card-arrow" aria-hidden="true">
                  <ArrowRight size={17} />
                </span>
              </div>
              <h2 className="report-card-title">{plan.title}</h2>
              <p className="report-card-meta">
                {plan.diet_preference} · {plan.daily_calorie_target.toLocaleString()} kcal/day target ·{" "}
                {plan.data_completeness_score}% completeness
              </p>
              <div className="report-card-footer">
                <span>
                  {plan.used_medical_personalization ? (
                    <Badge tone="sage" icon={ShieldCheck}>Consented medical context</Badge>
                  ) : (
                    <Badge tone="neutral">General preferences</Badge>
                  )}
                </span>
                <span className="muted-copy">Updated {formatDateTime(plan.updated_at)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
