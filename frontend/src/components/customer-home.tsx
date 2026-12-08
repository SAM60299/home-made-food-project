"use client";

import Link from "next/link";
import {
  ArrowRight,
  CalendarRange,
  Clock3,
  FileText,
  Flame,
  Heart,
  Leaf,
  ShieldCheck,
  ShoppingBasket,
  Sparkles,
  Upload,
} from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { getUserDisplayName } from "@/lib/format";
import type { DietPlanSummary, MedicalReport } from "@/lib/types";
import { Badge } from "@/components/ui";

const POPULAR_MEALS = [
  {
    name: "Mediterranean Lemon-Herb Chicken & Quinoa",
    kitchen: "Home Kitchen · Balanced",
    calories: 560,
    prep: "20 min",
    tags: ["High protein", "Whole foods"],
  },
  {
    name: "Homemade Spiced Red Lentil Dal & Basmati",
    kitchen: "Plant Kitchen · Vegetarian",
    calories: 550,
    prep: "28 min",
    tags: ["Fiber-rich", "Lower sodium"],
  },
  {
    name: "Herb-Baked Salmon with Brown Rice & Broccoli",
    kitchen: "Coastal Kitchen · Heart-friendly",
    calories: 590,
    prep: "25 min",
    tags: ["Unsaturated fats", "High protein"],
  },
  {
    name: "Warm Rolled Oats with Berries & Chia",
    kitchen: "Morning Kitchen · Vegan",
    calories: 390,
    prep: "10 min",
    tags: ["Whole foods", "Fiber-rich"],
  },
];

export function CustomerHomeView() {
  const { user } = useAuth();
  const [plans, setPlans] = useState<DietPlanSummary[]>([]);
  const [reports, setReports] = useState<MedicalReport[]>([]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      void Promise.all([
        api.listDietPlans().catch(() => [] as DietPlanSummary[]),
        api.listReports().catch(() => [] as MedicalReport[]),
      ]).then(([loadedPlans, loadedReports]) => {
        if (cancelled) return;
        setPlans(loadedPlans);
        setReports(loadedReports);
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const latestPlan = plans[0] ?? null;
  const groceryHref = latestPlan
    ? `/diet-plans/${latestPlan.id}/grocery-list`
    : "/diet-plans/create";
  const activeConsents = reports.filter((r) => r.consent.active).length;

  return (
    <div className="page-stack">
      <section className="home-hero-card">
        <div className="home-hero-copy">
          <div className="home-hero-pill">
            <Heart size={15} aria-hidden="true" />
            <span>
              <strong>Cooked with care</strong> · Real kitchens, familiar flavors
            </span>
          </div>
          <h1>Welcome back, {getUserDisplayName(user)}</h1>
          <p>
            Plan balanced weekly homemade meals, organize your private medical reports,
            and generate ready-to-shop grocery lists — all in one calm space.
          </p>
        </div>
        <div className="home-hero-stats">
          <Link href="/diet-plans" className="home-stat-tile">
            <CalendarRange size={18} aria-hidden="true" />
            <strong>{plans.length}</strong>
            <span>{plans.length === 1 ? "Diet plan" : "Diet plans"}</span>
          </Link>
          <Link href="/reports" className="home-stat-tile">
            <FileText size={18} aria-hidden="true" />
            <strong>{reports.length}</strong>
            <span>{reports.length === 1 ? "Medical report" : "Medical reports"}</span>
          </Link>
          <Link href="/privacy" className="home-stat-tile">
            <ShieldCheck size={18} aria-hidden="true" />
            <strong>{activeConsents}</strong>
            <span>Active consents</span>
          </Link>
        </div>
      </section>

      <section className="diet-banner-card" aria-labelledby="diet-banner-title">
        <div className="diet-banner-main">
          <span className="diet-banner-icon" aria-hidden="true">
            <Leaf size={24} />
          </span>
          <div className="diet-banner-copy">
            <span className="diet-banner-eyebrow">• Personalized planning · Illustrative</span>
            <h2 id="diet-banner-title">Create Your Personal Diet Plan</h2>
            <p>
              Build a meal plan around your dietary needs, food preferences, and fitness goals.
            </p>
          </div>
        </div>
        <div className="diet-banner-actions">
          <Link className="diet-banner-btn diet-banner-btn-primary" href="/diet-plans/create">
            <Sparkles size={16} aria-hidden="true" />
            Create Diet Plan
          </Link>
          <Link className="diet-banner-btn" href="/diet-plans">
            <CalendarRange size={16} aria-hidden="true" />
            View My Diet Plans
          </Link>
          <Link className="diet-banner-btn" href={groceryHref}>
            <ShoppingBasket size={16} aria-hidden="true" />
            Generate Grocery List
          </Link>
        </div>
      </section>

      <section className="home-section" aria-labelledby="popular-meals-title">
        <div className="section-heading-row">
          <div>
            <p className="eyebrow">Made nearby</p>
            <h2 id="popular-meals-title">Popular this week</h2>
          </div>
          <Link className="text-link home-see-all" href="/diet-plans/create">
            Build into my plan <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>

        <div className="popular-meals-grid">
          {POPULAR_MEALS.map((meal) => (
            <article key={meal.name} className="card popular-meal-card">
              <div className="popular-meal-top">
                <span className="popular-meal-kitchen">{meal.kitchen}</span>
                <Badge tone="sage" icon={Flame}>{meal.calories} kcal</Badge>
              </div>
              <h3>{meal.name}</h3>
              <div className="popular-meal-meta">
                <span><Clock3 size={14} aria-hidden="true" /> {meal.prep}</span>
                <div className="popular-meal-tags">
                  {meal.tags.map((tag) => (
                    <Badge key={tag} tone="neutral">{tag}</Badge>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="home-quick-grid" aria-label="Health and privacy shortcuts">
        <article className="card home-quick-card">
          <p className="eyebrow">4.6 Health &amp; Reports</p>
          <h3>Private medical reports</h3>
          <p className="muted-copy">
            Upload PDFs or lab scans privately. AI processing stays off unless you
            explicitly consent on each report.
          </p>
          <div className="home-quick-actions">
            <Link className="button button-primary button-small" href="/reports/upload">
              <Upload size={15} aria-hidden="true" />
              Upload report
            </Link>
            <Link className="button button-secondary button-small" href="/reports">
              View reports
            </Link>
          </div>
        </article>

        <article className="card home-quick-card">
          <p className="eyebrow">Preferences</p>
          <h3>Health &amp; dietary profile</h3>
          <p className="muted-copy">
            Save your allergies, ingredients to avoid, calorie targets, and clinician
            instructions once to pre-fill future diet plans.
          </p>
          <div className="home-quick-actions">
            <Link className="button button-secondary button-small" href="/profile">
              Edit health profile
            </Link>
            <Link className="button button-secondary button-small" href="/privacy">
              Privacy &amp; consent
            </Link>
          </div>
        </article>
      </section>
    </div>
  );
}
