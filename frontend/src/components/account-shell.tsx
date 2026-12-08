"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarRange,
  FileText,
  Home,
  LogOut,
  Menu,
  ShieldCheck,
  Sparkles,
  Upload,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { getUserDisplayName, getUserInitials } from "@/lib/format";
import { Brand } from "@/components/brand";
import { FullPageLoader } from "@/components/ui";

const navigation = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/diet-plans", label: "Diet plans", icon: CalendarRange },
  { href: "/reports", label: "Medical reports", icon: FileText },
  { href: "/insights", label: "Dietary insights", icon: Sparkles },
  { href: "/profile", label: "Profile & health", icon: UserRound },
  { href: "/privacy", label: "Privacy & data", icon: ShieldCheck },
];

export function AccountShell({ children }: { children: ReactNode }) {
  const { status, user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [drawerPath, setDrawerPath] = useState<string | null>(null);
  const drawerOpen = drawerPath === pathname;
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (status === "unauthenticated") router.replace("/login");
  }, [status, router]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 901px)");
    function handleViewportChange() {
      if (desktop.matches) setDrawerPath(null);
    }
    desktop.addEventListener("change", handleViewportChange);
    return () => desktop.removeEventListener("change", handleViewportChange);
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;

    const previousOverflow = document.body.style.overflow;
    const menuButton = menuButtonRef.current;
    const closeButton = closeButtonRef.current;
    document.body.style.overflow = "hidden";
    closeButton?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setDrawerPath(null);
        return;
      }
      if (event.key !== "Tab") return;

      const sidebar = sidebarRef.current;
      if (!sidebar) return;
      const focusable = Array.from(
        sidebar.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"),
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      menuButton?.focus();
    };
  }, [drawerOpen]);

  if (status === "loading") {
    return <FullPageLoader label="Opening your private workspace" />;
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

  return (
    <div className="account-layout">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <header className="mobile-account-header" inert={drawerOpen}>
        <Brand href="/reports" />
        <button
          ref={menuButtonRef}
          type="button"
          className="icon-button mobile-menu-button"
          aria-label="Open account navigation"
          aria-expanded={drawerOpen}
          aria-controls="account-sidebar"
          onClick={() => setDrawerPath(pathname)}
        >
          <Menu size={22} aria-hidden="true" />
        </button>
      </header>

      <button
        type="button"
        className={`drawer-backdrop ${drawerOpen ? "is-open" : ""}`}
        aria-label="Close account navigation"
        aria-hidden={!drawerOpen}
        tabIndex={drawerOpen ? 0 : -1}
        onClick={() => setDrawerPath(null)}
      />

      <aside
        ref={sidebarRef}
        id="account-sidebar"
        className={`account-sidebar ${drawerOpen ? "is-open" : ""}`}
        aria-label="Account navigation"
      >
        <div className="sidebar-top">
          <Brand href="/reports" />
          <button
            ref={closeButtonRef}
            type="button"
            className="icon-button sidebar-close"
            aria-label="Close account navigation"
            onClick={() => setDrawerPath(null)}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <Link className="button button-primary sidebar-upload" href="/reports/upload">
          <Upload size={17} aria-hidden="true" />
          Upload report
        </Link>

        <nav className="sidebar-nav">
          <p className="sidebar-label">Your health space</p>
          {navigation.map((item) => {
            const active =
              item.href === "/reports"
                ? pathname === "/reports" || pathname.startsWith("/reports/")
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`sidebar-link ${active ? "is-active" : ""}`}
                aria-current={active ? "page" : undefined}
                onClick={() => setDrawerPath(null)}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="privacy-mini-card">
            <ShieldCheck size={20} aria-hidden="true" />
            <div>
              <p className="privacy-mini-title">Private by default</p>
              <p>
                Reports are only available to your account. AI processing is off
                unless you explicitly consent.
              </p>
            </div>
          </div>

          <div className="sidebar-user">
            <span className="avatar" aria-hidden="true">
              {getUserInitials(user)}
            </span>
            <div className="sidebar-user-copy">
              <p className="sidebar-user-name">{getUserDisplayName(user)}</p>
              <p className="sidebar-user-email">{user?.email}</p>
            </div>
            <button
              type="button"
              className="icon-button signout-button"
              onClick={handleLogout}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      <main className="account-content" id="main-content" tabIndex={-1} inert={drawerOpen}>
        {children}
      </main>
    </div>
  );
}
