import { DietPlanDetailView } from "@/components/diet-plan-detail";

export default async function DietPlanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <DietPlanDetailView planId={id} />;
}
