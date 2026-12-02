"use client";

import Link from "next/link";
import { ArrowLeft, CheckCircle2, ShoppingBasket } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api, getApiErrorMessage, isNetworkError } from "@/lib/api";
import type { GroceryListResponse } from "@/lib/types";
import { Alert, Badge, LoadingBlock, PageHeader } from "@/components/ui";

export function GroceryListView({ planId }: { planId: string }) {
  const [data, setData] = useState<GroceryListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getDietPlanGroceryList(planId);
      setData(res);
    } catch (caught) {
      setError(caught);
    } finally {
      setLoading(false);
    }
  }, [planId]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void load();
    });
    return () => {
      cancelled = true;
    };
  }, [load]);

  function toggleItem(key: string) {
    setChecked((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  return (
    <div className="page-stack">
      <Link className="back-link" href={`/diet-plans/${planId}`}>
        <ArrowLeft size={16} aria-hidden="true" />
        Back to weekly diet plan
      </Link>

      <PageHeader
        eyebrow="Weekly shopping checklist"
        title="Grocery list"
        description={
          data
            ? `Aggregated ingredients for "${data.diet_plan_title}", scaled to your chosen serving sizes across Monday–Sunday.`
            : "Aggregated ingredients scaled to your weekly meal plan."
        }
        actions={
          data ? (
            <Badge tone="sage" icon={ShoppingBasket}>{data.total_items} ingredients</Badge>
          ) : null
        }
      />

      {loading ? (
        <LoadingBlock label="Building your weekly grocery list" />
      ) : error || !data ? (
        <Alert tone={isNetworkError(error) ? "warning" : "error"} title="Could not load grocery list">
          <p>{getApiErrorMessage(error, "Please try again.")}</p>
          <button className="button button-secondary button-small" type="button" onClick={() => void load()}>
            Try again
          </button>
        </Alert>
      ) : (
        <div className="grocery-grid">
          {data.categories.map((group) => (
            <section key={group.category} className="card grocery-category-card">
              <div className="card-heading-row">
                <h2>{group.category}</h2>
                <Badge tone="neutral">{group.items.length}</Badge>
              </div>
              <ul className="grocery-checklist">
                {group.items.map((item) => {
                  const key = `${group.category}:${item.name}:${item.unit}`;
                  const isDone = Boolean(checked[key]);
                  return (
                    <li key={key} className={isDone ? "is-checked" : ""}>
                      <label>
                        <input
                          type="checkbox"
                          checked={isDone}
                          onChange={() => toggleItem(key)}
                        />
                        <span className="grocery-item-name">
                          {isDone ? <CheckCircle2 size={15} aria-hidden="true" /> : null}
                          {item.name}
                        </span>
                        <span className="grocery-item-qty">
                          {item.quantity} {item.unit}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
