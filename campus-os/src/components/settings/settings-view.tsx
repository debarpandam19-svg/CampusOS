"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, SlidersHorizontal, Sparkles, User } from "lucide-react";

import { cn } from "@/lib/utils";
import type { AccountSummary } from "@/services/preferences.service";
import type { UserPreferences } from "@/types/database";
import { AccountSection } from "@/components/settings/account-section";
import { usePreferences } from "@/components/settings/preferences-context";
import { WorkspaceSection } from "@/components/settings/workspace-section";
import { Card, CardContent } from "@/components/ui/card";

type SettingsTab = "workspace" | "mentor" | "account";

const SETTINGS_NAV: {
  id: SettingsTab;
  label: string;
  icon: typeof SlidersHorizontal;
}[] = [
  { id: "workspace", label: "Workspace", icon: SlidersHorizontal },
  { id: "mentor", label: "Campus Mentor", icon: Sparkles },
  { id: "account", label: "Account", icon: User },
];

interface SettingsViewProps {
  initialPreferences: UserPreferences;
  initialSchemaReady: boolean;
  initialError?: string | null;
  account: AccountSummary;
}

export function SettingsView({
  initialPreferences,
  initialSchemaReady,
  initialError = null,
  account,
}: SettingsViewProps) {
  const { hydratePreferences, preferences, schemaReady, error } =
    usePreferences();
  const hydratedRef = useRef(false);
  const [activeTab, setActiveTab] = useState<SettingsTab>("workspace");

  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;
    hydratePreferences(initialPreferences, initialSchemaReady);
  }, [hydratePreferences, initialPreferences, initialSchemaReady]);

  const displayName =
    preferences.display_name?.trim() ||
    initialPreferences.display_name?.trim() ||
    null;
  const initialSource = displayName || account.email;
  const userInitial = initialSource
    ? initialSource.charAt(0).toUpperCase()
    : "U";

  return (
    <div className="space-y-6">
      {/* Header matching Tasks / Learning / Projects */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Settings</h2>
        <p className="text-sm text-muted-foreground">
          Manage your workspace formatting, Campus Mentor defaults, and account preferences.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[240px_minmax(0,1fr)]">
        {/* Left Settings Navigation Card */}
        <aside className="space-y-4">
          <Card className="rounded-2xl shadow-2xs">
            <CardContent className="p-3 space-y-3">
              <nav
                aria-label="Settings sections"
                className="grid grid-cols-3 gap-1 md:flex md:flex-col"
              >
                {SETTINGS_NAV.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center justify-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-medium transition-colors sm:text-sm md:justify-start",
                        active
                          ? "bg-sidebar-accent text-sidebar-accent-foreground font-semibold shadow-2xs"
                          : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                      )}
                    >
                      <Icon className="size-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="hidden items-center gap-2.5 rounded-xl bg-muted/60 px-2.5 py-2 md:flex">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-pastel-sky text-xs font-bold text-pastel-sky-fg">
                  {userInitial}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-foreground/90">
                    {displayName ?? "Campus OS user"}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {account.email ?? "Signed in"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </aside>

        {/* Main Content Pane */}
        <div className="min-w-0 space-y-4">
          {!schemaReady && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-700" />
              <p className="leading-relaxed">
                Database table <code>public.user_preferences</code> is not applied
                yet. Run{" "}
                <code>supabase/migrations/004_user_preferences.sql</code> in
                Supabase SQL Editor to persist preferences across devices.
              </p>
            </div>
          )}

          {(error ?? initialError) && schemaReady && (
            <div
              role="alert"
              className="rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
            >
              {error ?? initialError}
            </div>
          )}

          {activeTab === "workspace" && <WorkspaceSection group="workspace" />}
          {activeTab === "mentor" && <WorkspaceSection group="mentor" />}
          {activeTab === "account" && (
            <AccountSection
              account={account}
              initialDisplayName={initialPreferences.display_name ?? ""}
            />
          )}
        </div>
      </div>
    </div>
  );
}
