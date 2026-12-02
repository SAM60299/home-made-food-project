import type { Metadata } from "next";
import { PrivacyView } from "@/components/privacy-view";

export const instant = false;

export const metadata: Metadata = {
  title: "Privacy & data",
  description: "Understand report storage and manage per-report AI consent.",
};

export default function PrivacyPage() {
  return <PrivacyView />;
}
