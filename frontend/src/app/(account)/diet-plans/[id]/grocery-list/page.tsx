import { GroceryListView } from "@/components/grocery-list-view";

export default async function DietPlanGroceryListPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <GroceryListView planId={id} />;
}
