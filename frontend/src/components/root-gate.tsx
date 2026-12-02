"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { FullPageLoader } from "@/components/ui";

export function RootGate({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "authenticated") router.replace("/reports");
  }, [status, router]);

  if (status !== "unauthenticated") {
    return <FullPageLoader label={status === "authenticated" ? "Opening your reports" : "Loading Nourish"} />;
  }

  return <>{children}</>;
}
