"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Heart,
  LogOut,
  Menu,
  ShoppingBasket,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { getUserDisplayName, getUserInitials } from "@/lib/format";
import { Brand } from "@/components/brand";
import { FullPageLoader } from "@/components/ui";

const topNavigation = [
  { href: "/home", label: "Home" },
  { href: "/diet-plans", label: "Diet plans" },
  { href: "/reports", label: "Health" },
  { href: "/insights", label: "Insights" },
  { href: "/profile", label: "Profile" },
  { href: "/privacy", label: "Privacy" },
];

export function AccountShell({ children }: { children: ReactNode }) {
  const { status, user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <div className="figma-shell">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <header className="figma-topbar">
        <div className="figma-topbar-inner">
          <div className="figma-topbar-left">
            <Brand href="/home" />
          </div>

          <nav className="figma-topnav" aria-label="Primary navigation">
            {topNavigation.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`figma-nav-link ${active ? "is-active" : ""}`}
                  aria-current={active ? "page" : undefined}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="figma-topbar-right">
            <Link
              href="/reports/upload"
              className="figma-icon-pill"
              title="Upload medical report"
              aria-label="Upload medical report"
            >
              <Upload size={16} aria-hidden="true" />
            </Link>
            <Link
              href="/insights"
              className="figma-icon-pill"
              title="Dietary insights"
              aria-label="Dietary insights"
            >
              <Heart size={16} aria-hidden="true" />
            </Link>
            <Link
              href="/diet-plans"
              className="figma-icon-pill"
              title="Diet plans & grocery list"
              aria-label="Diet plans and grocery list"
            >
              <ShoppingBasket size={16} aria-hidden="true" />
            </Link>

            <Link
              href="/profile"
              className="figma-avatar-chip"
              title={getUserDisplayName(user)}
              aria-label={`Profile for ${getUserDisplayName(user)}`}
            >
              {getUserInitials(user)}
            </Link>

            <button
              type="button"
              className="figma-signout-btn"
              onClick={handleLogout}
            >
              <LogOut size={15} aria-hidden="true" />
              <span>Sign out</span>
            </button>

            <button
              type="button"
              className="icon-button figma-mobile-toggle"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
            >
              {mobileMenuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen ? (
          <nav className="figma-mobile-nav" aria-label="Mobile navigation">
            {topNavigation.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`figma-mobile-link ${active ? "is-active" : ""}`}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {item.label}
                </Link>
              );
            })}
            <button
              type="button"
              className="figma-mobile-link figma-mobile-signout"
              onClick={handleLogout}
            >
              Sign out
            </button>
          </nav>
        ) : null}
      </header>

      <main className="figma-main" id="main-content" tabIndex={-1}>
        <div className="figma-container">{children}</div>
      </main>
    </div>
  );
}
