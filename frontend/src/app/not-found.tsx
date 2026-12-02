import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { Brand } from "@/components/brand";

export default function NotFound() {
  return (
    <main className="full-page-loader">
      <Brand />
      <div className="empty-state not-found-card">
        <span className="empty-icon" aria-hidden="true"><FileText size={25} /></span>
        <h1>Page not found</h1>
        <p className="empty-copy">The page you requested does not exist.</p>
        <div className="empty-action">
          <Link className="button button-primary" href="/">
            <ArrowLeft size={17} aria-hidden="true" />
            Return home
          </Link>
        </div>
      </div>
    </main>
  );
}
