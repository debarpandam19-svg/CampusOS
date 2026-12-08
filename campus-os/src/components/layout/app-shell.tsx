"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  GraduationCap,
  LogOut,
  Menu,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { AssistantProvider } from "@/components/assistant/assistant-context";
import { FloatingAssistant } from "@/components/assistant/floating-assistant";
import {
  PreferencesProvider,
  useOptionalPreferences,
} from "@/components/settings/preferences-context";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { GlobalSearch } from "./global-search";
import { NAV_ITEMS } from "./nav-items";

interface SidebarNavProps {
  collapsed?: boolean;
  onNavigate?: () => void;
}

function SidebarNav({ collapsed = false, onNavigate }: SidebarNavProps) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-1 px-3 py-3" aria-label="Main navigation">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive =
          item.href === "/"
            ? pathname === "/"
            : pathname.startsWith(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            title={collapsed ? item.label : undefined}
            className={cn(
              "flex items-center gap-3 overflow-hidden rounded-xl px-4 py-2.5 text-sm font-medium transition-colors",
              isActive
                ? "bg-sidebar-accent text-sidebar-accent-foreground font-semibold shadow-2xs"
                : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
            )}
          >
            <Icon className="size-4 shrink-0" />
            <span
              className={cn(
                "whitespace-nowrap transition-opacity duration-150",
                collapsed ? "pointer-events-none opacity-0" : "opacity-100"
              )}
            >
              {item.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

function BrandHeader({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-3 overflow-hidden px-4.5 py-5">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-pastel-pink text-pastel-pink-fg shadow-2xs">
        <GraduationCap className="size-4.5" />
      </div>
      <div
        className={cn(
          "flex min-w-0 flex-col whitespace-nowrap transition-opacity duration-150",
          collapsed ? "pointer-events-none opacity-0" : "opacity-100"
        )}
      >
        <span className="text-sm font-bold tracking-wider uppercase">
          CAMPUS OS
        </span>
        <span className="text-[11px] text-muted-foreground">
          Your Personal Academic Tracker
        </span>
      </div>
    </div>
  );
}

function AccountFooter({
  collapsed = false,
  userEmail,
  displayName,
  onSignOut,
  signingOut,
}: {
  collapsed?: boolean;
  userEmail: string | null;
  displayName: string | null;
  onSignOut: () => void;
  signingOut: boolean;
}) {
  const label = displayName?.trim() || userEmail;
  const initial = label ? label.charAt(0).toUpperCase() : "U";

  return (
    <div className="border-t border-sidebar-border p-3 space-y-2">
      {label && (
        <Link
          href="/settings"
          className="flex items-center gap-2.5 overflow-hidden rounded-xl bg-muted/60 px-2.5 py-2 transition-colors hover:bg-muted"
          title={userEmail ? `${label} (${userEmail})` : label}
        >
          <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-pastel-sky text-xs font-bold text-pastel-sky-fg">
            {initial}
          </div>
          <p
            className={cn(
              "truncate whitespace-nowrap text-xs font-medium text-foreground/85 transition-opacity duration-150",
              collapsed ? "pointer-events-none opacity-0" : "opacity-100"
            )}
          >
            {label}
          </p>
        </Link>
      )}
      <Button
        variant="ghost"
        size="sm"
        className="w-full justify-start gap-3 overflow-hidden rounded-xl px-4 text-muted-foreground hover:text-foreground"
        onClick={onSignOut}
        disabled={signingOut}
        title={
          collapsed ? (signingOut ? "Signing out..." : "Sign Out") : undefined
        }
      >
        <LogOut className="size-4 shrink-0" />
        <span
          className={cn(
            "whitespace-nowrap transition-opacity duration-150",
            collapsed ? "pointer-events-none opacity-0" : "opacity-100"
          )}
        >
          {signingOut ? "Signing out..." : "Sign Out"}
        </span>
      </Button>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarHovered, setSidebarHovered] = useState(false);
  const [sidebarFocused, setSidebarFocused] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const isSidebarExpanded = sidebarHovered || sidebarFocused;

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  function handleSidebarMouseEnter() {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setSidebarHovered(true);
  }

  function handleSidebarMouseLeave() {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = setTimeout(() => {
      setSidebarHovered(false);
      closeTimerRef.current = null;
    }, 120);
  }

  function handleSidebarFocusCapture() {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setSidebarFocused(true);
  }

  function handleSidebarBlurCapture(e: React.FocusEvent<HTMLElement>) {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setSidebarFocused(false);
    }
  }

  const isAuthPage =
    pathname.startsWith("/login") || pathname.startsWith("/signup");

  useEffect(() => {
    if (isAuthPage) return;

    const supabase = createBrowserSupabaseClient();
    let active = true;

    supabase.auth.getUser().then(({ data }) => {
      if (active) {
        setUserEmail(data.user?.email ?? null);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) {
        setUserEmail(session?.user?.email ?? null);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [isAuthPage]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const supabase = createBrowserSupabaseClient();
      await supabase.auth.signOut();
      setMobileOpen(false);
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  if (isAuthPage) {
    return (
      <main className="min-h-screen bg-background px-4">{children}</main>
    );
  }

  return (
    <PreferencesProvider userEmail={userEmail}>
      <AssistantProvider userEmail={userEmail}>
        <AppShellLayout
          pathname={pathname}
          userEmail={userEmail}
          mobileOpen={mobileOpen}
          setMobileOpen={setMobileOpen}
          isSidebarExpanded={isSidebarExpanded}
          handleSidebarMouseEnter={handleSidebarMouseEnter}
          handleSidebarMouseLeave={handleSidebarMouseLeave}
          handleSidebarFocusCapture={handleSidebarFocusCapture}
          handleSidebarBlurCapture={handleSidebarBlurCapture}
          handleSignOut={handleSignOut}
          signingOut={signingOut}
        >
          {children}
        </AppShellLayout>
      </AssistantProvider>
    </PreferencesProvider>
  );
}

interface AppShellLayoutProps {
  pathname: string;
  userEmail: string | null;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  isSidebarExpanded: boolean;
  handleSidebarMouseEnter: () => void;
  handleSidebarMouseLeave: () => void;
  handleSidebarFocusCapture: () => void;
  handleSidebarBlurCapture: (e: React.FocusEvent<HTMLElement>) => void;
  handleSignOut: () => void;
  signingOut: boolean;
  children: React.ReactNode;
}

function AppShellLayout({
  pathname,
  userEmail,
  mobileOpen,
  setMobileOpen,
  isSidebarExpanded,
  handleSidebarMouseEnter,
  handleSidebarMouseLeave,
  handleSidebarFocusCapture,
  handleSidebarBlurCapture,
  handleSignOut,
  signingOut,
  children,
}: AppShellLayoutProps) {
  const prefsCtx = useOptionalPreferences();
  const displayName = prefsCtx?.preferences.display_name?.trim() || null;

  const currentPage =
    NAV_ITEMS.find((item) =>
      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
    ) ??
    (pathname.startsWith("/assistant")
      ? { label: "Campus Mentor" }
      : NAV_ITEMS[0]);
  const initialSource = displayName || userEmail;
  const userInitial = initialSource
    ? initialSource.charAt(0).toUpperCase()
    : "C";

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Mini Icon Siderail + Hover-Expandable Overlay */}
      <div className="hidden w-[72px] shrink-0 md:block">
        <aside
          aria-label="Sidebar navigation"
          data-expanded={isSidebarExpanded}
          onMouseEnter={handleSidebarMouseEnter}
          onMouseLeave={handleSidebarMouseLeave}
          onFocusCapture={handleSidebarFocusCapture}
          onBlurCapture={handleSidebarBlurCapture}
          className={cn(
            "fixed inset-y-0 left-0 z-40 flex flex-col overflow-hidden border-r border-sidebar-border bg-sidebar transition-[width,box-shadow] duration-200 ease-out",
            isSidebarExpanded ? "w-64 shadow-xl" : "w-[72px]"
          )}
        >
          <BrandHeader collapsed={!isSidebarExpanded} />
          <div className="flex-1 overflow-y-auto overflow-x-hidden">
            <SidebarNav collapsed={!isSidebarExpanded} />
          </div>
          <AccountFooter
            collapsed={!isSidebarExpanded}
            userEmail={userEmail}
            displayName={displayName}
            onSignOut={handleSignOut}
            signingOut={signingOut}
          />
        </aside>
      </div>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border/70 bg-background/90 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/70 md:px-7">
          <div className="flex items-center gap-3 min-w-0">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon"
                    className="md:hidden rounded-xl"
                    aria-label="Open navigation menu"
                  />
                }
              >
                <Menu className="size-5" />
              </SheetTrigger>
              <SheetContent side="left" className="flex w-64 flex-col p-0">
                <SheetHeader className="p-0 text-left">
                  <SheetTitle className="sr-only">
                    CAMPUS OS Navigation
                  </SheetTitle>
                  <BrandHeader />
                </SheetHeader>
                <div className="flex-1 overflow-y-auto">
                  <SidebarNav onNavigate={() => setMobileOpen(false)} />
                </div>
                <AccountFooter
                  userEmail={userEmail}
                  displayName={displayName}
                  onSignOut={handleSignOut}
                  signingOut={signingOut}
                />
              </SheetContent>
            </Sheet>

            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold tracking-tight md:text-xl">
                {currentPage.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <GlobalSearch />

            <Link
              href="/settings"
              aria-label="Open settings"
              title={
                displayName
                  ? `${displayName} (${userEmail ?? "Settings"})`
                  : (userEmail ?? "Settings")
              }
              className="flex size-9 items-center justify-center rounded-full bg-pastel-pink text-xs font-bold text-pastel-pink-fg ring-2 ring-background shadow-2xs transition-transform hover:scale-105"
            >
              {userInitial}
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 pb-20 md:p-7 md:pb-24">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>

      <FloatingAssistant />
    </div>
  );
}
