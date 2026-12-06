"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  Bell,
  GraduationCap,
  LogOut,
  Menu,
  Search,
  Sparkles,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { NAV_ITEMS } from "./nav-items";

interface SidebarNavProps {
  onNavigate?: () => void;
}

function SidebarNav({ onNavigate }: SidebarNavProps) {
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
            className={cn(
              "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all",
              isActive
                ? "bg-sidebar-accent text-sidebar-accent-foreground font-semibold shadow-2xs"
                : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
            )}
          >
            <Icon className="size-4 shrink-0" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function BrandHeader() {
  return (
    <div className="flex items-center gap-3 px-5 py-5">
      <div className="flex size-9 items-center justify-center rounded-full bg-pastel-pink text-pastel-pink-fg shadow-2xs">
        <GraduationCap className="size-4.5" />
      </div>
      <div className="flex flex-col">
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

function AiSpotlightCard({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="mx-3 mb-3 rounded-2xl bg-pastel-amber p-4 text-pastel-amber-fg">
      <div className="mb-2 flex items-center gap-1.5">
        <span className="inline-flex size-6 items-center justify-center rounded-full bg-white/80 text-amber-600 dark:bg-black/25 dark:text-amber-300">
          <Sparkles className="size-3.5" />
        </span>
        <span className="text-sm font-bold">AI Copilot</span>
      </div>
      <p className="text-xs leading-relaxed opacity-85">
        Break assignments into tasks and build study plans from your live data.
      </p>
      <Link
        href="/assistant"
        onClick={onNavigate}
        className="mt-3 inline-flex items-center gap-1 text-xs font-semibold underline-offset-4 hover:underline"
      >
        Open Assistant
        <ArrowRight className="size-3.5" />
      </Link>
    </div>
  );
}

function AccountFooter({
  userEmail,
  onSignOut,
  signingOut,
}: {
  userEmail: string | null;
  onSignOut: () => void;
  signingOut: boolean;
}) {
  const initial = userEmail ? userEmail.charAt(0).toUpperCase() : "U";

  return (
    <div className="border-t border-sidebar-border p-3 space-y-2">
      {userEmail && (
        <div className="flex items-center gap-2.5 rounded-xl bg-muted/60 px-2.5 py-2">
          <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-pastel-sky text-xs font-bold text-pastel-sky-fg">
            {initial}
          </div>
          <p
            className="truncate text-xs font-medium text-foreground/85"
            title={userEmail}
          >
            {userEmail}
          </p>
        </div>
      )}
      <Button
        variant="ghost"
        size="sm"
        className="w-full justify-start rounded-xl text-muted-foreground hover:text-foreground"
        onClick={onSignOut}
        disabled={signingOut}
      >
        <LogOut className="size-4" />
        {signingOut ? "Signing out..." : "Sign Out"}
      </Button>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [quickSearch, setQuickSearch] = useState("");
  const pathname = usePathname();
  const router = useRouter();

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

  function handleQuickSearch(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = quickSearch.trim();
    if (!q) {
      router.push("/tasks");
      return;
    }
    const lower = q.toLowerCase();
    if (lower === "learning" || lower === "subjects") {
      router.push("/learning");
    } else if (lower === "projects") {
      router.push("/projects");
    } else if (lower === "assistant" || lower === "ai") {
      router.push("/assistant");
    } else {
      router.push(`/tasks?q=${encodeURIComponent(q)}`);
    }
    setQuickSearch("");
  }

  if (isAuthPage) {
    return (
      <main className="min-h-screen bg-background px-4">{children}</main>
    );
  }

  const currentPage =
    NAV_ITEMS.find((item) =>
      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
    ) ?? NAV_ITEMS[0];
  const userInitial = userEmail ? userEmail.charAt(0).toUpperCase() : "C";

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex">
        <BrandHeader />
        <div className="flex-1 overflow-y-auto">
          <SidebarNav />
        </div>
        <AiSpotlightCard />
        <AccountFooter
          userEmail={userEmail}
          onSignOut={handleSignOut}
          signingOut={signingOut}
        />
      </aside>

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
                <AiSpotlightCard onNavigate={() => setMobileOpen(false)} />
                <AccountFooter
                  userEmail={userEmail}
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
            <form
              onSubmit={handleQuickSearch}
              className="relative hidden sm:block sm:w-64 lg:w-72"
            >
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Jump to tasks, learning, projects..."
                aria-label="Quick navigation search"
                className="h-9 rounded-full border-border/80 bg-card pl-9 pr-4 text-xs shadow-2xs"
              />
            </form>

            <Link
              href="/tasks"
              aria-label="Check upcoming tasks"
              className="flex size-9 items-center justify-center rounded-full border border-border/80 bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Bell className="size-4" />
            </Link>

            <div
              title={userEmail ?? "Signed in"}
              className="flex size-9 items-center justify-center rounded-full bg-pastel-pink text-xs font-bold text-pastel-pink-fg ring-2 ring-background shadow-2xs"
            >
              {userInitial}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-7">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
