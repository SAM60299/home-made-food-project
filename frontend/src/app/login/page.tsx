import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { RootGate } from "@/components/root-gate";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your private Nourish medical-report workspace.",
};

export default function LoginPage() {
  return (
    <RootGate>
      <AuthShell mode="login" />
    </RootGate>
  );
}
