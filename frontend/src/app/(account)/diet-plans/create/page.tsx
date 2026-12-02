import { Suspense } from "react";
import { DietPlanWizard } from "@/components/diet-plan-wizard";
import { LoadingBlock } from "@/components/ui";

export default function CreateDietPlanPage() {
  return (
    <Suspense fallback={<LoadingBlock label="Loading diet plan wizard" />}>
      <DietPlanWizard />
    </Suspense>
  );
}
