"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarRange,
  FileText,
  Home,
  LogOut,
  Menu,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { getUserDisplayName, getUserInitials } from "@/lib/format";
import { FullPageLoader } from "@/components/ui";

const portalNavigation = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/diet-plans", label: "Diet plans", icon: CalendarRange },
  { href: "/diet-plans/create", label: "Create diet plan", icon: Plus },
  { href: "/reports", label: "Medical reports", icon: FileText },
  { href: "/insights", label: "Dietary insights", icon: Sparkles },
  { href: "/profile", label: "Profile & health", icon: UserRound },
  { href: "/privacy", label: "Privacy & data", icon: ShieldCheck },
];

export function AccountShell({ children }: { children: ReactNode }) {
  const { status, user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState("");

  useEffect(() => {
    if (status === "unauthenticated") router.replace("/login");
  }, [status, router]);

  if (status === "loading") {
    return <FullPageLoader label="Opening Home Made Food" />;
  }

  if (status === "unauthenticated") {
    return (
      <FullPageLoader label="Redirecting to sign in">
        <Link className="text-link" href="/login">
          Go to sign in
        </Link>
      </FullPageLoader>
    );
  }

  function handleLogout() {
    logout();
    router.replace("/login");
  }

  function isActive(href: string) {
    if (href === "/home") return pathname === "/home";
    if (href === "/diet-plans/create") return pathname === "/diet-plans/create";
    if (href === "/diet-plans") {
      return pathname === "/diet-plans" || (pathname.startsWith("/diet-plans/") && pathname !== "/diet-plans/create");
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  function handleQuickSearch(event: FormEvent) {
    event.preventDefault();
    const q = quickQuery.trim().toLowerCase();
    if (!q) return;
    if (q.includes("diet") || q.includes("plan") || q.includes("meal")) {
      router.push("/diet-plans");
    } else if (q.includes("create") || q.includes("new")) {
      router.push("/diet-plans/create");
    } else if (q.includes("upload")) {
      router.push("/reports/upload");
    } else if (q.includes("insight")) {
      router.push("/insights");
    } else if (q.includes("profile") || q.includes("allerg")) {
      router.push("/profile");
    } else if (q.includes("privacy") || q.includes("consent")) {
      router.push("/privacy");
    } else {
      router.push("/reports");
    }
    setQuickQuery("");
  }

  const isDietSection = pathname.startsWith("/diet-plans");

  return (
    <div className="portal-layout">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      {mobileOpen ? (
        <button
          type="button"
          className="portal-backdrop"
          aria-label="Close navigation menu"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        className={`portal-sidebar ${mobileOpen ? "is-open" : ""}`}
        aria-label="Customer portal navigation"
      >
        <div className="portal-sidebar-header">
          <Link href="/home" className="portal-brand" onClick={() => setMobileOpen(false)}>
            <span className="portal-brand-box" aria-hidden="true">H</span>
            <span className="portal-brand-text">Home Made Food</span>
          </Link>
          <button
            type="button"
            className="portal-mobile-close"
            aria-label="Close sidebar"
            onClick={() => setMobileOpen(false)}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <p className="portal-section-label">CUSTOMER PORTAL</p>

        <nav className="portal-nav">
          {portalNavigation.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`portal-nav-item ${active ? "is-active" : ""}`}
                aria-current={active ? "page" : undefined}
                onClick={() => setMobileOpen(false)}
              >
                <Icon size={17} aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="portal-sidebar-footer">
          <div className="portal-privacy-note">
            <ShieldCheck size={16} aria-hidden="true" />
            <span>Private by default · Explicit AI consent</span>
          </div>

          <div className="portal-user-row">
            <span className="portal-user-avatar" aria-hidden="true">
              {getUserInitials(user)}
            </span>
            <div className="portal-user-meta">
              <p className="portal-user-name">{getUserDisplayName(user)}</p>
              <p className="portal-user-email">{user?.email}</p>
            </div>
          </div>
        </div>
      </aside>

      <div className="portal-main-wrap">
        <header className="portal-topbar">
          <div className="portal-topbar-left">
            <button
              type="button"
              className="portal-menu-btn"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={20} aria-hidden="true" />
            </button>

            <form className="portal-search-form" onSubmit={handleQuickSearch}>
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Search diet plans, reports, profile..."
                aria-label="Quick navigation search"
              />
            </form>
          </div>

          <div className="portal-topbar-right">
            <Link
              href={isDietSection ? "/diet-plans/create" : "/reports/upload"}
              className="portal-cta-btn"
            >
              {isDietSection ? (
                <>
                  <Plus size={16} aria-hidden="true" />
                  <span>Create diet plan</span>
                </>
              ) : (
                <>
                  <Upload size={15} aria-hidden="true" />
                  <span>Upload report</span>
                </>
              )}
            </Link>

            <button
              type="button"
              className="portal-signout-btn"
              onClick={handleLogout}
            >
              <LogOut size={15} aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </header>

        <main className="portal-content" id="main-content" tabIndex={-1}>
          <div className="portal-content-inner">{children}</div>
        </main>
      </div>
    </div>
  );
}
