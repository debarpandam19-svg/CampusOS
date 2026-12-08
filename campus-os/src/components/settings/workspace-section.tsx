"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { cn, formatDeadlineDisplay } from "@/lib/utils";
import type { AiMode } from "@/lib/validators/ai";
import { useAssistant } from "@/components/assistant/assistant-context";
import { usePreferences } from "@/components/settings/preferences-context";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { TimeFormatPreference, WeekStartsOn } from "@/types/database";

const AI_MODE_LABELS: Record<AiMode, string> = {
  explain: "Explain Concept",
  summarize: "Summarize Notes",
  breakdown: "Break Down Assignment",
  study_plan: "Study Plan",
};

const TIME_FORMAT_LABELS: Record<TimeFormatPreference, string> = {
  system: "System Default",
  "12h": "12-hour (AM/PM)",
  "24h": "24-hour",
};

const SAMPLE_DEADLINE_ISO = "2026-12-07T16:30:00.000Z";

interface WorkspaceSectionProps {
  group?: "all" | "mentor" | "workspace";
}

export function WorkspaceSection({ group = "all" }: WorkspaceSectionProps) {
  const router = useRouter();
  const { preferences, updatePreferences, saving } = usePreferences();
  const { credits, clearAllThreads } = useAssistant();

  const [mentorNotice, setMentorNotice] = useState<string | null>(null);
  const [workspaceNotice, setWorkspaceNotice] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const creditPercent = credits
    ? Math.max(
        0,
        Math.min(100, Math.round((credits.remaining / credits.dailyLimit) * 100))
      )
    : 100;

  async function handleDefaultAiModeChange(mode: AiMode) {
    setMentorNotice(null);
    const res = await updatePreferences({ default_ai_mode: mode });
    if (res.ok) {
      setMentorNotice("Default Campus Mentor mode saved.");
    }
  }

  async function handleOverviewDefaultToggle(checked: boolean) {
    setMentorNotice(null);
    const res = await updatePreferences({ ai_include_overview: checked });
    if (res.ok) {
      setMentorNotice("Workspace context default saved.");
    }
  }

  function handleClearThreads() {
    clearAllThreads();
    setMentorNotice("Cleared all saved local Campus Mentor conversation threads.");
  }

  async function handleWeekStartChange(value: WeekStartsOn) {
    setWorkspaceNotice(null);
    const res = await updatePreferences({ week_starts_on: value });
    if (res.ok) {
      setWorkspaceNotice("Calendar week start saved.");
      router.refresh();
    }
  }

  async function handleTimeFormatChange(value: TimeFormatPreference) {
    setWorkspaceNotice(null);
    const res = await updatePreferences({ time_format: value });
    if (res.ok) {
      setWorkspaceNotice("Deadline time format saved.");
      router.refresh();
    }
  }

  async function handleExportData() {
    setExporting(true);
    setExportError(null);
    try {
      const response = await fetch("/api/export", { cache: "no-store" });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        setExportError(data?.error ?? "Failed to export data.");
        return;
      }

      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition") ?? "";
      const filenameMatch = disposition.match(/filename="([^"]+)"/);
      const filename = filenameMatch?.[1] ?? "campus-os-export.json";

      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(url);
      setWorkspaceNotice("Workspace backup downloaded.");
    } catch {
      setExportError("Network error while exporting your data.");
    } finally {
      setExporting(false);
    }
  }

  const showMentor = group === "all" || group === "mentor";
  const showWorkspace = group === "all" || group === "workspace";

  return (
    <div className="space-y-6">
      {showMentor && (
        <div className="space-y-4">
          <Card className="rounded-2xl shadow-2xs">
            <CardHeader>
              <CardTitle className="text-base font-bold">
                Campus Mentor Defaults
              </CardTitle>
              <CardDescription className="text-xs">
                Applied whenever you start a new Campus Mentor session.
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-border/70 pt-0">
              {credits && (
                <div className="flex flex-col gap-3 py-3.5 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-foreground">
                        Daily AI credits
                      </p>
                      <span className="rounded-full bg-pastel-mint px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-pastel-mint-fg">
                        {credits.remaining}/{credits.dailyLimit}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Remaining requests in your current daily allowance.
                    </p>
                  </div>
                  <div className="w-full shrink-0 sm:w-36">
                    <Progress value={creditPercent} className="h-2" />
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-3 py-3.5 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    Default mentor mode
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Controls the initial mode selected when opening Campus Mentor.
                  </p>
                </div>

                <Select
                  value={preferences.default_ai_mode}
                  onValueChange={(val) => {
                    if (val) void handleDefaultAiModeChange(val as AiMode);
                  }}
                  disabled={saving}
                >
                  <SelectTrigger
                    id="settings-ai-mode"
                    className="h-9 w-full shrink-0 rounded-xl bg-card text-xs font-medium sm:w-48"
                    aria-label="Default mentor mode"
                  >
                    <SelectValue>
                      {AI_MODE_LABELS[preferences.default_ai_mode]}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="explain">Explain Concept</SelectItem>
                    <SelectItem value="summarize">Summarize Notes</SelectItem>
                    <SelectItem value="breakdown">
                      Break Down Assignment
                    </SelectItem>
                    <SelectItem value="study_plan">Study Plan</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    Include workspace context
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Automatically attach open tasks and subjects to new sessions.
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="Include workspace context by default"
                  className="grid w-full shrink-0 grid-cols-2 rounded-xl bg-muted p-1 sm:inline-flex sm:w-auto"
                >
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleOverviewDefaultToggle(true)}
                    aria-pressed={preferences.ai_include_overview}
                    className={cn(
                      "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:py-1",
                      preferences.ai_include_overview
                        ? "bg-card text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    On
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleOverviewDefaultToggle(false)}
                    aria-pressed={!preferences.ai_include_overview}
                    className={cn(
                      "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:py-1",
                      !preferences.ai_include_overview
                        ? "bg-card text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Off
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-3 py-3.5 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    Saved local threads
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Clear cached Campus Mentor conversation history in this browser.
                  </p>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full shrink-0 rounded-xl bg-card text-xs sm:w-fit"
                  onClick={handleClearThreads}
                >
                  Clear
                </Button>
              </div>
            </CardContent>
          </Card>

          {mentorNotice && (
            <p className="text-xs font-medium text-emerald-700">
              {mentorNotice}
            </p>
          )}
        </div>
      )}

      {showWorkspace && (
        <div className="space-y-4">
          <Card className="rounded-2xl shadow-2xs">
            <CardHeader>
              <CardTitle className="text-base font-bold">
                Schedule &amp; Formatting
              </CardTitle>
              <CardDescription className="text-xs">
                Controls how weekly dates and due timestamps appear across your workspace.
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-border/70 pt-0">
              <div className="flex flex-col gap-3 py-3.5 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    Week starts on
                  </p>
                  <p className="text-xs text-muted-foreground">
                    First day column shown on your Dashboard weekly calendar.
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="Week starts on"
                  className="grid w-full shrink-0 grid-cols-2 rounded-xl bg-muted p-1 sm:inline-flex sm:w-auto"
                >
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleWeekStartChange("monday")}
                    aria-pressed={preferences.week_starts_on === "monday"}
                    className={cn(
                      "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:py-1",
                      preferences.week_starts_on === "monday"
                        ? "bg-card text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Monday
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleWeekStartChange("sunday")}
                    aria-pressed={preferences.week_starts_on === "sunday"}
                    className={cn(
                      "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:py-1",
                      preferences.week_starts_on === "sunday"
                        ? "bg-card text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Sunday
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-3 py-3.5 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    Deadline time format
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Preview:{" "}
                    <span className="font-mono text-foreground">
                      {formatDeadlineDisplay(SAMPLE_DEADLINE_ISO, {
                        includeYear: false,
                        timeFormat: preferences.time_format,
                      })}
                    </span>
                  </p>
                </div>

                <Select
                  value={preferences.time_format}
                  onValueChange={(val) => {
                    if (val)
                      void handleTimeFormatChange(val as TimeFormatPreference);
                  }}
                  disabled={saving}
                >
                  <SelectTrigger
                    id="settings-time-format"
                    className="h-9 w-full shrink-0 rounded-xl bg-card text-xs font-medium sm:w-44"
                    aria-label="Deadline time format"
                  >
                    <SelectValue>
                      {TIME_FORMAT_LABELS[preferences.time_format]}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="system">System Default</SelectItem>
                    <SelectItem value="12h">12-hour (AM/PM)</SelectItem>
                    <SelectItem value="24h">24-hour</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl shadow-2xs">
            <CardHeader>
              <CardTitle className="text-base font-bold">Data Backup</CardTitle>
              <CardDescription className="text-xs">
                Export your records anytime as portable JSON.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    Export workspace data
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Download tasks, subjects, topics, projects, milestones, and preferences.
                  </p>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full shrink-0 rounded-xl bg-card text-xs sm:w-fit"
                  onClick={handleExportData}
                  disabled={exporting}
                >
                  {exporting && <Loader2 className="size-3.5 animate-spin" />}
                  Export JSON
                </Button>
              </div>
            </CardContent>
          </Card>

          {exportError && (
            <p role="alert" className="text-xs font-medium text-destructive">
              {exportError}
            </p>
          )}
          {workspaceNotice && (
            <p className="text-xs font-medium text-emerald-700">
              {workspaceNotice}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
