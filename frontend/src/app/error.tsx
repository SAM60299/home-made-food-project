"use client";

import { AlertCircle } from "lucide-react";
import { Brand } from "@/components/brand";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="full-page-loader">
      <Brand />
      <div className="empty-state not-found-card">
        <span className="empty-icon" aria-hidden="true"><AlertCircle size={25} /></span>
        <h1>Something went wrong</h1>
        <p className="empty-copy">
          This screen could not be displayed. Try again, or return home and sign in
          again if the problem continues.
        </p>
        <div className="empty-action">
          <button className="button button-primary" type="button" onClick={reset}>Try again</button>
        </div>
      </div>
    </main>
  );
}
