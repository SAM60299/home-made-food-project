import type { Metadata } from "next";
import { ReportsList } from "@/components/reports-list";

export const instant = false;

export const metadata: Metadata = {
  title: "Medical reports",
  description: "Your private medical reports and AI consent states.",
};

export default function ReportsPage() {
  return <ReportsList />;
}
