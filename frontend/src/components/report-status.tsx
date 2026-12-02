import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import type { MedicalReport } from "@/lib/types";
import { Badge, type BadgeTone } from "@/components/ui";

export function getReportStatus(report: MedicalReport): {
  label: string;
  tone: BadgeTone;
  icon: LucideIcon;
} {
  if (report.consent.active && report.ai_insights) {
    return { label: "Simulated insight ready", tone: "sage", icon: CheckCircle2 };
  }
  if (report.consent.active) {
    return { label: "AI consent active", tone: "sage", icon: CheckCircle2 };
  }
  if (report.consent.revoked_at) {
    return { label: "Consent revoked", tone: "amber", icon: Clock3 };
  }
  return { label: "AI consent required", tone: "coral", icon: AlertCircle };
}

export function SimulatedBadge() {
  return (
    <Badge tone="coral" icon={Sparkles}>
      Simulated analysis
    </Badge>
  );
}
