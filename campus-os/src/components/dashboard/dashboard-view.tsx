import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckSquare,
  FolderKanban,
  Sparkles,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { DashboardOverview } from "@/services/dashboard.service";
import type { ProjectStatus, TaskPriority } from "@/types/database";

interface DashboardViewProps {
  overview: DashboardOverview;
  error?: string | null;
}

const PRIORITY_VARIANT: Record<
  TaskPriority,
  "destructive" | "secondary" | "outline"
> = {
  high: "destructive",
  medium: "secondary",
  low: "outline",
};

const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  planning: "Planning",
  in_progress: "In Progress",
  completed: "Completed",
  on_hold: "On Hold",
};

function formatDate(isoOrDate: string | null): string {
  if (!isoOrDate) return "";
  const [year, month, day] = isoOrDate.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString(
    undefined,
    { month: "short", day: "numeric", timeZone: "UTC" }
  );
}

export function DashboardView({ overview, error = null }: DashboardViewProps) {
  const openCount = overview.tasks.pending + overview.tasks.inProgress;
  const todayLabel = new Date(overview.generatedAt).toLocaleDateString(
    undefined,
    { weekday: "long", month: "long", day: "numeric" }
  );
  const todayIso = overview.generatedAt.slice(0, 10);

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {todayLabel}
          </p>
          <h2 className="text-2xl font-bold tracking-tight">
            CAMPUS OS Overview
          </h2>
          <p className="text-sm text-muted-foreground">
            Live snapshot of your tasks, learning progress, and active projects.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href="/tasks">
            <Button size="sm" variant="outline">
              <CheckSquare className="size-4" />
              Tasks
            </Button>
          </Link>
          <Link href="/learning">
            <Button size="sm" variant="outline">
              <BookOpen className="size-4" />
              Learning
            </Button>
          </Link>
          <Link href="/projects">
            <Button size="sm" variant="outline">
              <FolderKanban className="size-4" />
              Projects
            </Button>
          </Link>
          <Link href="/assistant">
            <Button size="sm">
              <Sparkles className="size-4" />
              AI Assistant
            </Button>
          </Link>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Open Tasks</CardDescription>
            <CardTitle className="text-3xl tabular-nums">{openCount}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {overview.tasks.overdue > 0 ? (
              <span className="font-medium text-destructive">
                {overview.tasks.overdue} overdue
              </span>
            ) : (
              <span>No overdue tasks</span>
            )}{" "}
            &middot; {overview.tasks.completed} completed
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Due Next 7 Days</CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {overview.tasks.dueSoon}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {overview.tasks.inProgress} currently in progress
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Learning Progress</CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {overview.learning.overallProgressPercent}%
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Progress value={overview.learning.overallProgressPercent} />
            <p className="text-xs text-muted-foreground">
              {overview.learning.completedTopics} /{" "}
              {overview.learning.totalTopics} topics across{" "}
              {overview.learning.totalSubjects} subject
              {overview.learning.totalSubjects === 1 ? "" : "s"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Active Projects</CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {overview.projects.active}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {overview.projects.completed} completed &middot;{" "}
            {overview.projects.total} total
          </CardContent>
        </Card>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Upcoming Tasks */}
        <Card className="flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="text-base">
                Upcoming Deadlines & Focus
              </CardTitle>
              <CardDescription>
                Open tasks sorted by nearest due date and priority
              </CardDescription>
            </div>
            <Link href="/tasks">
              <Button variant="ghost" size="xs">
                View all
                <ArrowRight className="size-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="flex-1">
            {overview.tasks.upcoming.length === 0 ? (
              <div className="rounded-lg border border-dashed py-8 text-center text-xs text-muted-foreground">
                You have no pending tasks. Add one from the Task Manager.
              </div>
            ) : (
              <div className="divide-y rounded-lg border">
                {overview.tasks.upcoming.map((task) => {
                  const duePart = task.due_date?.slice(0, 10) ?? null;
                  const isOverdue = Boolean(duePart && duePart < todayIso);

                  return (
                    <div
                      key={task.id}
                      className="flex items-center justify-between gap-3 p-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="truncate text-sm font-medium">
                          {task.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                          <span className="capitalize">{task.category}</span>
                          {duePart && (
                            <span
                              className={
                                isOverdue
                                  ? "inline-flex items-center gap-1 font-medium text-destructive"
                                  : "inline-flex items-center gap-1"
                              }
                            >
                              <Calendar className="size-3" />
                              {isOverdue
                                ? `Overdue (${formatDate(duePart)})`
                                : formatDate(duePart)}
                            </span>
                          )}
                        </div>
                      </div>

                      <Badge variant={PRIORITY_VARIANT[task.priority]}>
                        {task.priority}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right Column: Subjects & Projects */}
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <div>
                <CardTitle className="text-base">Subject Progress</CardTitle>
                <CardDescription>
                  Topic completion across your courses
                </CardDescription>
              </div>
              <Link href="/learning">
                <Button variant="ghost" size="xs">
                  Open Learning
                  <ArrowRight className="size-3.5" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              {overview.learning.subjects.length === 0 ? (
                <div className="rounded-lg border border-dashed py-6 text-center text-xs text-muted-foreground">
                  No subjects added yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {overview.learning.subjects.map((subject) => (
                    <div key={subject.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="size-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: subject.color }}
                          />
                          <span className="truncate font-medium">
                            {subject.name}
                          </span>
                          {subject.code && (
                            <Badge variant="outline" className="text-[10px]">
                              {subject.code}
                            </Badge>
                          )}
                        </div>
                        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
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

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <div>
                <CardTitle className="text-base">Active Projects</CardTitle>
                <CardDescription>
                  Planning & in-progress milestone tracking
                </CardDescription>
              </div>
              <Link href="/projects">
                <Button variant="ghost" size="xs">
                  Open Projects
                  <ArrowRight className="size-3.5" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              {overview.projects.featured.length === 0 ? (
                <div className="rounded-lg border border-dashed py-6 text-center text-xs text-muted-foreground">
                  No active projects right now.
                </div>
              ) : (
                <div className="space-y-3">
                  {overview.projects.featured.map((project) => (
                    <div key={project.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="truncate font-medium">
                            {project.title}
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            {PROJECT_STATUS_LABELS[project.status]}
                          </Badge>
                        </div>
                        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                          {project.completedMilestones}/{project.totalMilestones}{" "}
                          ({project.progressPercent}%)
                        </span>
                      </div>
                      <Progress value={project.progressPercent} />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
