import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { AccountShell } from "@/components/account-shell";
import { FullPageLoader } from "@/components/ui";

export const metadata: Metadata = {
  title: "Your private workspace",
  description: "Manage private medical reports, simulated insights, and AI consent.",
};

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<FullPageLoader label="Opening your private workspace" />}>
      <AccountShell>{children}</AccountShell>
    </Suspense>
  );
}
