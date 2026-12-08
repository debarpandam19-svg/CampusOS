import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  FolderKanban,
  MoreHorizontal,
  Plus,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DashboardAskAiButton } from "@/components/dashboard/dashboard-ask-ai";
import { LocalDeadline } from "@/components/shared/local-deadline";
import { Progress } from "@/components/ui/progress";
import {
  formatDeadlineDisplay,
  getDeadlineLocalDateKey,
  getLocalDateIso,
  isDeadlineOverdue,
} from "@/lib/utils";
import type { DashboardOverview } from "@/services/dashboard.service";
import type {
  ProjectStatus,
  Task,
  TaskPriority,
  WeekStartsOn,
} from "@/types/database";

interface DashboardViewProps {
  overview: DashboardOverview;
  error?: string | null;
  displayName?: string | null;
  weekStartsOn?: WeekStartsOn;
}

const PRIORITY_PILL: Record<TaskPriority, string> = {
  high: "bg-pastel-pink text-pastel-pink-fg",
  medium: "bg-pastel-amber text-pastel-amber-fg",
  low: "bg-pastel-sky text-pastel-sky-fg",
};

const PRIORITY_DOT: Record<TaskPriority, string> = {
  high: "bg-emerald-700",
  medium: "bg-emerald-500",
  low: "bg-emerald-300",
};

const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  planning: "Planning",
  in_progress: "In Progress",
  completed: "Completed",
  on_hold: "On Hold",
};

const MONDAY_WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const SUNDAY_WEEK_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const SCHEDULE_SLOTS = ["Focus", "Deadlines", "Review"];

function buildCurrentWeekDays(
  generatedAt: string,
  weekStartsOn: WeekStartsOn = "monday"
): {
  label: string;
  iso: string;
  dayNum: number;
  isWeekend: boolean;
  isToday: boolean;
}[] {
  const baseDateStr = generatedAt.slice(0, 10);
  const [y, m, d] = baseDateStr.split("-").map(Number);
  const anchor = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = anchor.getUTCDay();
  const diffToStart =
    weekStartsOn === "sunday"
      ? -dayOfWeek
      : dayOfWeek === 0
        ? -6
        : 1 - dayOfWeek;
  const weekStart = new Date(anchor);
  weekStart.setUTCDate(anchor.getUTCDate() + diffToStart);

  const labels = weekStartsOn === "sunday" ? SUNDAY_WEEK_DAYS : MONDAY_WEEK_DAYS;

  return labels.map((label, index) => {
    const dt = new Date(weekStart);
    dt.setUTCDate(weekStart.getUTCDate() + index);
    const iso = dt.toISOString().slice(0, 10);
    const utcDay = dt.getUTCDay();
    return {
      label,
      iso,
      dayNum: dt.getUTCDate(),
      isWeekend: utcDay === 0 || utcDay === 6,
      isToday: iso === baseDateStr,
    };
  });
}

function TaskBreakdownDonut({
  pending,
  inProgress,
  completed,
}: {
  pending: number;
  inProgress: number;
  completed: number;
}) {
  const total = pending + inProgress + completed;
  const radius = 44;
  const circumference = 2 * Math.PI * radius;

  const segments =
    total === 0
      ? []
      : [
        {
          label: "Pending",
          value: pending,
          color: "var(--chart-2)",
        },
        {
          label: "In Progress",
          value: inProgress,
          color: "var(--chart-3)",
        },
        {
          label: "Completed",
          value: completed,
          color: "var(--chart-1)",
        },
      ];

  let cumulativeOffset = 0;

  return (
    <Card className="rounded-2xl shadow-2xs">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <div>
          <CardTitle className="text-base font-bold">Task Breakdown</CardTitle>
          <CardDescription className="text-xs">
            Status distribution across all tasks
          </CardDescription>
        </div>
        <Link
          href="/tasks"
          className="text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          Details
        </Link>
      </CardHeader>

      <CardContent className="pt-2">
        <div className="flex items-center justify-center py-3">
          <div className="relative flex size-36 items-center justify-center">
            <svg viewBox="0 0 120 120" className="size-full -rotate-90">
              <circle
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="16"
                className="text-muted/70"
              />
              {segments.map((segment) => {
                if (segment.value === 0) return null;
                const length = (segment.value / total) * circumference;
                const dashOffset = -cumulativeOffset;
                cumulativeOffset += length;
                return (
                  <circle
                    key={segment.label}
                    cx="60"
                    cy="60"
                    r={radius}
                    fill="none"
                    stroke={segment.color}
                    strokeWidth="16"
                    strokeDasharray={`${length} ${circumference}`}
                    strokeDashoffset={dashOffset}
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-2xl font-bold tabular-nums">{total}</span>
              <span className="text-[11px] text-muted-foreground">
                Total Tasks
              </span>
            </div>
          </div>
        </div>

        <div className="mt-2 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-pastel-amber px-2 py-2 text-pastel-amber-fg">
            <p className="text-sm font-bold tabular-nums">{pending}</p>
            <p className="text-[11px] opacity-80">Pending</p>
          </div>
          <div className="rounded-xl bg-pastel-sky px-2 py-2 text-pastel-sky-fg">
            <p className="text-sm font-bold tabular-nums">{inProgress}</p>
            <p className="text-[11px] opacity-80">Active</p>
          </div>
          <div className="rounded-xl bg-pastel-pink px-2 py-2 text-pastel-pink-fg">
            <p className="text-sm font-bold tabular-nums">{completed}</p>
            <p className="text-[11px] opacity-80">Done</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function DashboardView({
  overview,
  error = null,
  displayName = null,
  weekStartsOn = "monday",
}: DashboardViewProps) {
  const openCount = overview.tasks.pending + overview.tasks.inProgress;
  const generatedAtDate = new Date(overview.generatedAt);
  const todayIso = getLocalDateIso(generatedAtDate);
  const monthLabel = new Date(`${todayIso}T00:00:00.000Z`).toLocaleDateString(
    undefined,
    { month: "long", year: "numeric", timeZone: "UTC" }
  );

  const weekDays = buildCurrentWeekDays(todayIso, weekStartsOn);
  const tasksByDate = new Map<string, Task[]>();
  for (const task of overview.tasks.upcoming) {
    const dateKey = getDeadlineLocalDateKey(task.due_date);
    if (!dateKey) continue;
    const bucket = tasksByDate.get(dateKey) ?? [];
    bucket.push(task);
    tasksByDate.set(dateKey, bucket);
  }

  return (
    <div className="space-y-6">
      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight">
            {displayName?.trim()
              ? `Welcome back, ${displayName.trim()}`
              : "Your Progress"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {openCount} open task{openCount === 1 ? "" : "s"} &middot;{" "}
            {overview.learning.overallProgressPercent}% learning completed
            &middot; {overview.projects.active} active project
            {overview.projects.active === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {overview.tasks.overdue > 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-pastel-pink px-3.5 py-1 text-xs font-semibold text-pastel-pink-fg">
              {overview.tasks.overdue} overdue task
              {overview.tasks.overdue === 1 ? "" : "s"}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-pastel-mint px-3.5 py-1 text-xs font-semibold text-pastel-mint-fg">
              On track &middot; 0 overdue
            </span>
          )}
        </div>
      </div>

      {/* Main 12-Column Asymmetric Layout */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left / Main Column (8 cols) */}
        <div className="space-y-6 xl:col-span-8">
          {/* Top 3 Spacious Pastel KPI Cards (matching reference proportions) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {/* Pink KPI Card */}
            <Link
              href="/tasks"
              className="group rounded-2xl bg-pastel-pink p-5 text-pastel-pink-fg transition-transform hover:-translate-y-0.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">Open Tasks</span>
                <span className="flex size-8 items-center justify-center rounded-full bg-white/85 text-pastel-pink-fg">
                  <MoreHorizontal className="size-4" />
                </span>
              </div>
              <p className="mt-3 text-4xl font-bold tracking-tight tabular-nums">
                {openCount}
              </p>
              <div className="mt-5 flex items-center gap-2 text-xs font-medium">
                <span className="opacity-75">Completed</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-0.5 font-semibold text-pastel-pink-fg">
                  <ArrowUpRight className="size-3.5" />
                  {overview.tasks.completed} done
                </span>
              </div>
            </Link>

            {/* Amber KPI Card */}
            <Link
              href="/tasks"
              className="group rounded-2xl bg-pastel-amber p-5 text-pastel-amber-fg transition-transform hover:-translate-y-0.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">Due Next 7 Days</span>
                <span className="flex size-8 items-center justify-center rounded-full bg-white/85 text-pastel-amber-fg">
                  <Clock className="size-4" />
                </span>
              </div>
              <p className="mt-3 text-4xl font-bold tracking-tight tabular-nums">
                {overview.tasks.dueSoon}
              </p>
              <div className="mt-5 flex items-center gap-2 text-xs font-medium">
                <span className="opacity-75">In progress</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-0.5 font-semibold text-pastel-amber-fg">
                  {overview.tasks.inProgress} active
                </span>
              </div>
            </Link>

            {/* Sky Blue KPI Card */}
            <Link
              href="/learning"
              className="group rounded-2xl bg-pastel-sky p-5 text-pastel-sky-fg transition-transform hover:-translate-y-0.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">Learning Progress</span>
                <span className="flex size-8 items-center justify-center rounded-full bg-white/85 text-pastel-sky-fg">
                  <BookOpen className="size-4" />
                </span>
              </div>
              <p className="mt-3 text-4xl font-bold tracking-tight tabular-nums">
                {overview.learning.overallProgressPercent}%
              </p>
              <div className="mt-5 flex items-center gap-2 text-xs font-medium">
                <span className="opacity-75">Topics</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-0.5 font-semibold text-pastel-sky-fg">
                  {overview.learning.completedTopics}/
                  {overview.learning.totalTopics} done
                </span>
              </div>
            </Link>
          </div>

          {/* Weekly Schedule Calendar Grid */}
          <Card className="rounded-2xl shadow-2xs">
            <CardHeader className="flex flex-col gap-2 pb-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <CardTitle className="text-base font-bold">Calendar</CardTitle>
                <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
                  {monthLabel}
                </span>
              </div>
              <div className="flex items-center gap-1 rounded-full bg-muted p-1 text-xs">
                <span className="rounded-full bg-card px-3 py-1 font-semibold shadow-2xs">
                  Week
                </span>
                <Link
                  href="/tasks"
                  className="rounded-full px-3 py-1 text-muted-foreground hover:text-foreground"
                >
                  All Tasks
                </Link>
              </div>
            </CardHeader>

            <CardContent>
              <div className="overflow-x-auto">
                <div className="min-w-[600px] overflow-hidden rounded-xl border border-border/80 bg-card">
                  {/* Column Header */}
                  <div className="grid grid-cols-[72px_repeat(7,minmax(0,1fr))] border-b border-border/70 bg-muted/30 text-xs">
                    <div className="border-r border-border/60 px-3 py-2.5 font-medium text-muted-foreground">
                      Track
                    </div>
                    {weekDays.map((day) => (
                      <div
                        key={day.iso}
                        className={`flex items-center justify-between border-r border-border/60 px-2.5 py-2.5 last:border-r-0 ${day.isToday
                          ? "bg-pastel-sky font-bold text-pastel-sky-fg"
                          : "font-medium text-muted-foreground"
                          }`}
                      >
                        <span>{day.label}</span>
                        <span className="tabular-nums">{day.dayNum}</span>
                      </div>
                    ))}
                  </div>

                  {/* Structured Grid Rows */}
                  {SCHEDULE_SLOTS.map((slot, rowIdx) => (
                    <div
                      key={slot}
                      className="grid grid-cols-[72px_repeat(7,minmax(0,1fr))] border-b border-border/60 last:border-b-0"
                    >
                      <div className="flex items-center border-r border-border/60 px-3 py-3.5 text-[11px] font-medium text-muted-foreground">
                        {slot}
                      </div>
                      {weekDays.map((day) => {
                        const dayTasks = tasksByDate.get(day.iso) ?? [];
                        const slotTask = dayTasks[rowIdx];
                        return (
                          <div
                            key={`${slot}-${day.iso}`}
                            className={`flex min-h-12 items-center border-r border-border/60 px-1.5 py-1.5 last:border-r-0 ${day.isWeekend ? "bg-muted/25" : ""
                              }`}
                          >
                            {slotTask && (
                              <Link
                                href="/tasks"
                                title={
                                  slotTask.due_date
                                    ? `${slotTask.title} (${formatDeadlineDisplay(slotTask.due_date, { includeYear: false })})`
                                    : slotTask.title
                                }
                                className={`w-full truncate rounded-lg px-2 py-1 text-[11px] font-semibold transition-opacity hover:opacity-85 ${PRIORITY_PILL[slotTask.priority]
                                  }`}
                              >
                                {slotTask.title}
                              </Link>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Bottom Grid: Subject Progress & Active Projects */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <Card className="rounded-2xl shadow-2xs">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                <div>
                  <CardTitle className="text-base font-bold">
                    Subject Progress
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {overview.learning.totalSubjects} subject
                    {overview.learning.totalSubjects === 1 ? "" : "s"} tracked
                  </CardDescription>
                </div>
                <Link
                  href="/learning"
                  className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-xs font-medium text-foreground hover:bg-muted/80"
                >
                  Open
                  <ArrowRight className="size-3" />
                </Link>
              </CardHeader>
              <CardContent>
                {overview.learning.subjects.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-6 text-center">
                    <span className="mb-2 flex size-10 items-center justify-center rounded-full bg-pastel-sky text-pastel-sky-fg">
                      <BookOpen className="size-4" />
                    </span>
                    <p className="text-xs font-medium">No subjects yet</p>
                    <Link
                      href="/learning"
                      className="mt-1 text-xs font-semibold text-pastel-sky-fg underline underline-offset-4"
                    >
                      Add your first subject
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {overview.learning.subjects.map((subject) => (
                      <div key={subject.id} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-sm">
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className="size-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: subject.color }}
                            />
                            <span className="truncate font-medium">
                              {subject.name}
                            </span>
                            {subject.code && (
                              <Badge
                                variant="outline"
                                className="rounded-full text-[10px]"
                              >
                                {subject.code}
                              </Badge>
                            )}
                          </div>
                          <span className="shrink-0 text-xs font-medium text-muted-foreground tabular-nums">
                            {subject.completedTopics}/{subject.totalTopics} (
                            {subject.progressPercent}%)
                          </span>
                        </div>
                        <Progress value={subject.progressPercent} />
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="rounded-2xl shadow-2xs">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                <div>
                  <CardTitle className="text-base font-bold">
                    Active Projects
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {overview.projects.active} active &middot;{" "}
                    {overview.projects.completed} completed
                  </CardDescription>
                </div>
                <Link
                  href="/projects"
                  className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-xs font-medium text-foreground hover:bg-muted/80"
                >
                  Open
                  <ArrowRight className="size-3" />
                </Link>
              </CardHeader>
              <CardContent>
                {overview.projects.featured.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-6 text-center">
                    <span className="mb-2 flex size-10 items-center justify-center rounded-full bg-pastel-lavender text-pastel-lavender-fg">
                      <FolderKanban className="size-4" />
                    </span>
                    <p className="text-xs font-medium">No active projects</p>
                    <Link
                      href="/projects"
                      className="mt-1 text-xs font-semibold text-pastel-lavender-fg underline underline-offset-4"
                    >
                      Start a new project
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {overview.projects.featured.map((project) => (
                      <div key={project.id} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-sm">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="truncate font-medium">
                              {project.title}
                            </span>
                            <Badge
                              variant="outline"
                              className="rounded-full text-[10px]"
                            >
                              {PROJECT_STATUS_LABELS[project.status]}
                            </Badge>
                          </div>
                          <span className="shrink-0 text-xs font-medium text-muted-foreground tabular-nums">
                            {project.completedMilestones}/
                            {project.totalMilestones} ({project.progressPercent}
                            %)
                          </span>
                        </div>
                        {project.target_date && (
                          <p className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                            <Calendar className="size-3" />
                            <LocalDeadline
                              value={project.target_date}
                              includeYear={false}
                              prefix="Deadline: "
                            />
                          </p>
                        )}
                        <Progress value={project.progressPercent} />
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Right Utility Rail (4 cols) */}
        <div className="space-y-6 xl:col-span-4">
          {/* Quick Action Pills */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Link
                href="/tasks"
                className="flex h-11 items-center justify-between rounded-2xl bg-pastel-pink px-4 text-sm font-semibold text-pastel-pink-fg transition-transform hover:-translate-y-0.5"
              >
                <span>New Task</span>
                <Plus className="size-4" />
              </Link>
              <Link
                href="/learning"
                className="flex h-11 items-center justify-between rounded-2xl border border-border bg-card px-4 text-sm font-semibold transition-colors hover:bg-muted/70"
              >
                <span>New Subject</span>
                <Plus className="size-4" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Link
                href="/projects"
                className="flex h-11 items-center justify-between rounded-2xl border border-border bg-card px-4 text-sm font-semibold transition-colors hover:bg-muted/70"
              >
                <span>New Project</span>
                <Plus className="size-4" />
              </Link>
              <DashboardAskAiButton />
            </div>
          </div>

          {/* Upcoming Focus Feed */}
          <Card className="rounded-2xl shadow-2xs">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-base font-bold">
                Upcoming Focus
              </CardTitle>
              <Link
                href="/tasks"
                className="text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                View all
              </Link>
            </CardHeader>
            <CardContent>
              {overview.tasks.upcoming.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-6 text-center">
                  <span className="mb-2 flex size-10 items-center justify-center rounded-full bg-pastel-mint text-pastel-mint-fg">
                    <CheckCircle2 className="size-4" />
                  </span>
                  <p className="text-xs font-medium">All caught up!</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Add a task to see it on your focus feed.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {overview.tasks.upcoming.map((task) => {
                    const isOverdue = isDeadlineOverdue(
                      task.due_date,
                      generatedAtDate
                    );

                    return (
                      <Link
                        key={task.id}
                        href="/tasks"
                        className="flex items-start gap-3 rounded-xl p-2 transition-colors hover:bg-muted/60"
                      >
                        <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-muted">
                          <span
                            className={`size-2.5 rounded-full ${PRIORITY_DOT[task.priority]
                              }`}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            {task.title}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                            <span className="capitalize">{task.category}</span>
                            {task.due_date && (
                              <span
                                className={
                                  isOverdue
                                    ? "inline-flex items-center gap-1 font-semibold text-destructive"
                                    : "inline-flex items-center gap-1"
                                }
                              >
                                &middot; <Calendar className="size-3" />
                                <LocalDeadline
                                  value={task.due_date}
                                  includeYear={false}
                                  prefix={isOverdue ? "Overdue (" : ""}
                                />
                                {isOverdue ? ")" : ""}
                              </span>
                            )}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${PRIORITY_PILL[task.priority]
                            }`}
                        >
                          {task.priority}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Donut Breakdown Card */}
          <TaskBreakdownDonut
            pending={overview.tasks.pending}
            inProgress={overview.tasks.inProgress}
            completed={overview.tasks.completed}
          />
        </div>
      </div>
    </div>
  );
}
