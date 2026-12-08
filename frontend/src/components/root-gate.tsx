"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { FullPageLoader } from "@/components/ui";

export function RootGate({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "authenticated") router.replace("/home");
  }, [status, router]);

  if (status !== "unauthenticated") {
    return <FullPageLoader label={status === "authenticated" ? "Opening Home Made Food" : "Loading Home Made Food"} />;
  }

  return <>{children}</>;
}
