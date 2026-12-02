import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { RootGate } from "@/components/root-gate";

export const metadata: Metadata = {
  title: "Create an account",
  description: "Create a private account for medical reports and consent controls.",
};

export default function RegisterPage() {
  return (
    <RootGate>
      <AuthShell mode="register" />
    </RootGate>
  );
}
