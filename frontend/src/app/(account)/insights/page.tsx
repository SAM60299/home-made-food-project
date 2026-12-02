import type { Metadata } from "next";
import { InsightsView } from "@/components/insights-view";

export const instant = false;

export const metadata: Metadata = {
  title: "Dietary insights",
  description: "Simulated, educational-only insights linked to your consented reports.",
};

export default function InsightsPage() {
  return <InsightsView />;
}
