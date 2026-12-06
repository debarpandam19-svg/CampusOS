"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FolderKanban,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

import { matchesSearchQuery } from "@/lib/search-match";
import { cn, isDeadlineOverdue } from "@/lib/utils";
import { useOptionalAssistant } from "@/components/assistant/assistant-context";
import { LocalDeadline } from "@/components/shared/local-deadline";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import type { ProjectWithMilestones } from "@/services/projects.service";
import type { Milestone, Project, ProjectStatus } from "@/types/database";
import { MilestoneFormDialog } from "./milestone-form-dialog";
import { ProjectFormDialog } from "./project-form-dialog";

interface ProjectManagerProps {
  initialProjects: ProjectWithMilestones[];
  initialSearchQuery?: string;
  initialError?: string | null;
}

const STATUS_META: Record<
  ProjectStatus,
  { label: string; variant: "default" | "secondary" | "outline" }
> = {
  planning: { label: "Planning", variant: "outline" },
  in_progress: { label: "In Progress", variant: "default" },
  completed: { label: "Completed", variant: "secondary" },
  on_hold: { label: "On Hold", variant: "outline" },
};

const STATUS_FILTERS: { value: "all" | ProjectStatus; label: string }[] = [
  { value: "all", label: "All" },
  { value: "planning", label: "Planning" },
  { value: "in_progress", label: "In Progress" },
  { value: "completed", label: "Completed" },
  { value: "on_hold", label: "On Hold" },
];

function recomputeProject(
  project: Project,
  milestones: Milestone[]
): ProjectWithMilestones {
  const sorted = [...milestones].sort((a, b) => a.sort_order - b.sort_order);
  const totalMilestones = sorted.length;
  const completedMilestones = sorted.filter((m) => m.is_completed).length;
  const progressPercent =
    totalMilestones === 0
      ? 0
      : Math.round((completedMilestones / totalMilestones) * 100);

  return {
    ...project,
    milestones: sorted,
    totalMilestones,
    completedMilestones,
    progressPercent,
  };
}

export function ProjectManager({
  initialProjects,
  initialSearchQuery = "",
  initialError = null,
}: ProjectManagerProps) {
  const router = useRouter();
  const assistant = useOptionalAssistant();
  const [projects, setProjects] =
    useState<ProjectWithMilestones[]>(initialProjects);
  const [statusFilter, setStatusFilter] = useState<"all" | ProjectStatus>(
    "all"
  );
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [prevInitialQuery, setPrevInitialQuery] = useState(initialSearchQuery);
  if (prevInitialQuery !== initialSearchQuery) {
    setPrevInitialQuery(initialSearchQuery);
    setSearchQuery(initialSearchQuery);
  }
  const deferredSearch = useDeferredValue(searchQuery);
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});
  const [projectDialogOpen, setProjectDialogOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [milestoneDialogOpen, setMilestoneDialogOpen] = useState(false);
  const [milestoneProject, setMilestoneProject] = useState<{
    id: string;
    title: string;
    nextOrder: number;
  } | null>(null);
  const [editingMilestone, setEditingMilestone] = useState<Milestone | null>(
    null
  );
  const [confirmDeleteProjectId, setConfirmDeleteProjectId] = useState<
    string | null
  >(null);
  const [confirmDeleteMilestoneId, setConfirmDeleteMilestoneId] = useState<
    string | null
  >(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(initialError);

  const counts = useMemo(() => {
    return projects.reduce(
      (acc, project) => {
        acc[project.status] += 1;
        return acc;
      },
      { planning: 0, in_progress: 0, completed: 0, on_hold: 0 }
    );
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const q = deferredSearch.trim();
    const results: ProjectWithMilestones[] = [];

    for (const project of projects) {
      if (statusFilter !== "all" && project.status !== statusFilter) {
        continue;
      }
      if (!q) {
        results.push(project);
        continue;
      }

      const projectMatched = matchesSearchQuery(q, [
        project.title,
        project.description,
      ]);
      const matchingMilestones = project.milestones.filter((m) =>
        matchesSearchQuery(q, [m.title])
      );

      if (projectMatched) {
        results.push(
          matchingMilestones.length > 0
            ? { ...project, milestones: matchingMilestones }
            : project
        );
      } else if (matchingMilestones.length > 0) {
        results.push({ ...project, milestones: matchingMilestones });
      }
    }

    return results;
  }, [projects, statusFilter, deferredSearch]);

  async function refreshFromApi() {
    setRefreshing(true);
    setError(null);
    try {
      const response = await fetch("/api/projects", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) {
        setError(data?.error ?? "Failed to refresh projects.");
        return;
      }
      setProjects(data.projects as ProjectWithMilestones[]);
      router.refresh();
    } catch {
      setError("Network error while loading projects.");
    } finally {
      setRefreshing(false);
    }
  }

  function handleProjectSaved(saved: Project, isEdit: boolean) {
    setProjects((prev) => {
      if (isEdit) {
        return prev.map((p) =>
          p.id === saved.id ? recomputeProject(saved, p.milestones) : p
        );
      }
      return [recomputeProject(saved, []), ...prev];
    });
    void assistant?.refreshWorkspaceContext();
    router.refresh();
  }

  async function handleDeleteProject(projectId: string) {
    setBusyKey(`project:${projectId}`);
    setError(null);
    try {
      const response = await fetch(`/api/projects/${projectId}`, {
        method: "DELETE",
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data?.error ?? "Failed to delete project.");
        return;
      }
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      setConfirmDeleteProjectId(null);
      void assistant?.refreshWorkspaceContext();
      router.refresh();
    } catch {
      setError("Network error while deleting project.");
    } finally {
      setBusyKey(null);
    }
  }

  function handleMilestoneSaved(saved: Milestone, isEdit: boolean) {
    setProjects((prev) =>
      prev.map((p) => {
        if (p.id !== saved.project_id) return p;
        const nextMilestones = isEdit
          ? p.milestones.map((m) => (m.id === saved.id ? saved : m))
          : [...p.milestones, saved];
        return recomputeProject(p, nextMilestones);
      })
    );
    router.refresh();
  }

  async function handleToggleMilestone(milestone: Milestone, checked: boolean) {
    setBusyKey(`milestone:${milestone.id}`);
    setError(null);
    try {
      const response = await fetch(`/api/milestones/${milestone.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_completed: checked }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data?.error ?? "Failed to update milestone.");
        return;
      }
      const updated = data.milestone as Milestone;
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== updated.project_id) return p;
          const nextMilestones = p.milestones.map((m) =>
            m.id === updated.id ? updated : m
          );
          return recomputeProject(p, nextMilestones);
        })
      );
      router.refresh();
    } catch {
      setError("Network error while updating milestone.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDeleteMilestone(milestone: Milestone) {
    setBusyKey(`milestone:${milestone.id}`);
    setError(null);
    try {
      const response = await fetch(`/api/milestones/${milestone.id}`, {
        method: "DELETE",
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data?.error ?? "Failed to delete milestone.");
        return;
      }
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== milestone.project_id) return p;
          const nextMilestones = p.milestones.filter(
            (m) => m.id !== milestone.id
          );
          return recomputeProject(p, nextMilestones);
        })
      );
      setConfirmDeleteMilestoneId(null);
      router.refresh();
    } catch {
      setError("Network error while deleting milestone.");
    } finally {
      setBusyKey(null);
    }
  }

  function toggleCollapsed(projectId: string) {
    setCollapsedIds((prev) => ({ ...prev, [projectId]: !prev[projectId] }));
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            Project Manager
          </h2>
          <p className="text-sm text-muted-foreground">
            Track personal and academic projects, milestones, and useful links.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl bg-card"
            onClick={refreshFromApi}
            disabled={refreshing}
          >
            <RefreshCw
              className={cn("size-4", refreshing && "animate-spin")}
            />
            Refresh
          </Button>
          <Button
            size="sm"
            className="rounded-xl bg-pastel-pink text-pastel-pink-fg hover:brightness-95 font-semibold"
            onClick={() => {
              setEditingProject(null);
              setProjectDialogOpen(true);
            }}
          >
            <Plus className="size-4" />
            New Project
          </Button>
        </div>
      </div>

      {/* Pastel Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl bg-pastel-lavender p-4 text-pastel-lavender-fg">
          <p className="text-xs font-semibold opacity-90">Total Projects</p>
          <p className="mt-2 text-3xl font-bold tabular-nums">{projects.length}</p>
        </div>
        <div className="rounded-2xl bg-pastel-sky p-4 text-pastel-sky-fg">
          <p className="text-xs font-semibold opacity-90">Planning</p>
          <p className="mt-2 text-3xl font-bold tabular-nums">{counts.planning}</p>
        </div>
        <div className="rounded-2xl bg-pastel-amber p-4 text-pastel-amber-fg">
          <p className="text-xs font-semibold opacity-90">In Progress</p>
          <p className="mt-2 text-3xl font-bold tabular-nums">{counts.in_progress}</p>
        </div>
        <div className="rounded-2xl bg-pastel-mint p-4 text-pastel-mint-fg">
          <p className="text-xs font-semibold opacity-90">Completed</p>
          <p className="mt-2 text-3xl font-bold tabular-nums">{counts.completed}</p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="inline-flex flex-wrap gap-1 rounded-2xl bg-muted/80 p-1">
          {STATUS_FILTERS.map((filter) => (
            <Button
              key={filter.value}
              size="sm"
              variant="ghost"
              className={cn(
                "rounded-xl px-3.5 text-xs font-semibold",
                statusFilter === filter.value
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
              onClick={() => setStatusFilter(filter.value)}
            >
              {filter.label}
            </Button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search projects or milestones..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="rounded-full bg-card pr-8 pl-9"
            aria-label="Search projects"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear project search"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Project List */}
      {filteredProjects.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <FolderKanban className="mb-3 size-8 text-muted-foreground" />
            <p className="text-sm font-medium">
              {projects.length === 0
                ? "No projects yet"
                : searchQuery.trim()
                  ? `No results found for "${searchQuery.trim()}"`
                  : "No projects match your current filters"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {projects.length === 0
                ? "Create your first academic or personal project to start tracking milestones."
                : "Try clearing your search or switching status filters."}
            </p>
            {projects.length === 0 ? (
              <Button
                size="sm"
                className="mt-4"
                onClick={() => {
                  setEditingProject(null);
                  setProjectDialogOpen(true);
                }}
              >
                <Plus className="size-4" />
                Add Your First Project
              </Button>
            ) : (
              <Button
                size="sm"
                variant="outline"
                className="mt-4 rounded-full"
                onClick={() => {
                  setSearchQuery("");
                  setStatusFilter("all");
                }}
              >
                Clear search &amp; filters
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredProjects.map((project) => {
            const isCollapsed = Boolean(collapsedIds[project.id]);
            const isProjectBusy = busyKey === `project:${project.id}`;
            const statusMeta = STATUS_META[project.status];

            return (
              <Card
                key={project.id}
                className={cn(
                  "rounded-2xl shadow-2xs",
                  isProjectBusy && "pointer-events-none opacity-60"
                )}
              >
                <CardHeader className="pb-3">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleCollapsed(project.id)}
                        className="mt-0.5 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                        aria-label={
                          isCollapsed
                            ? `Expand ${project.title}`
                            : `Collapse ${project.title}`
                        }
                      >
                        {isCollapsed ? (
                          <ChevronRight className="size-4" />
                        ) : (
                          <ChevronDown className="size-4" />
                        )}
                      </button>

                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <CardTitle className="text-base break-words">
                            {project.title}
                          </CardTitle>
                          <Badge variant={statusMeta.variant}>
                            {statusMeta.label}
                          </Badge>
                          {project.target_date && (() => {
                            const targetOverdue =
                              project.status !== "completed" &&
                              isDeadlineOverdue(project.target_date);
                            return (
                              <span
                                className={cn(
                                  "inline-flex items-center gap-1 text-xs",
                                  targetOverdue
                                    ? "font-medium text-destructive"
                                    : "text-muted-foreground"
                                )}
                              >
                                <Calendar className="size-3" />
                                <LocalDeadline
                                  value={project.target_date}
                                  prefix={
                                    targetOverdue ? "Overdue (" : "Deadline: "
                                  }
                                />
                                {targetOverdue ? ")" : ""}
                              </span>
                            );
                          })()}
                        </div>

                        {project.description && (
                          <CardDescription className="whitespace-pre-line break-words">
                            {project.description}
                          </CardDescription>
                        )}

                        {project.links.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {project.links.map((url) => (
                              <a
                                key={url}
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-md border bg-muted/50 px-2 py-0.5 text-xs text-foreground hover:bg-muted"
                              >
                                <ExternalLink className="size-3" />
                                <span className="max-w-52 truncate">{url}</span>
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {assistant ? (
                        <button
                          type="button"
                          onClick={() =>
                            assistant.openAssistant({
                              mode: "breakdown",
                              projectId: project.id,
                            })
                          }
                          className="inline-flex h-6 items-center gap-1 rounded-lg border bg-pastel-sky px-2.5 text-xs font-medium text-pastel-sky-fg transition-opacity hover:opacity-85"
                        >
                          <Sparkles className="size-3" />
                          Ask AI
                        </button>
                      ) : (
                        <Link
                          href={`/assistant?projectId=${project.id}&mode=breakdown`}
                          className="inline-flex h-6 items-center gap-1 rounded-lg border bg-pastel-sky px-2.5 text-xs font-medium text-pastel-sky-fg transition-opacity hover:opacity-85"
                        >
                          <Sparkles className="size-3" />
                          Ask AI
                        </Link>
                      )}

                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => {
                          setMilestoneProject({
                            id: project.id,
                            title: project.title,
                            nextOrder: project.milestones.length + 1,
                          });
                          setEditingMilestone(null);
                          setMilestoneDialogOpen(true);
                        }}
                      >
                        <Plus className="size-3.5" />
                        Add Milestone
                      </Button>

                      <Button
                        size="icon-sm"
                        variant="ghost"
                        onClick={() => {
                          setEditingProject(project);
                          setProjectDialogOpen(true);
                        }}
                        aria-label={`Edit "${project.title}"`}
                      >
                        <Pencil className="size-4" />
                      </Button>

                      {confirmDeleteProjectId === project.id ? (
                        <div className="flex items-center gap-1">
                          <Button
                            size="xs"
                            variant="destructive"
                            onClick={() => handleDeleteProject(project.id)}
                          >
                            Confirm
                          </Button>
                          <Button
                            size="xs"
                            variant="ghost"
                            onClick={() => setConfirmDeleteProjectId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          onClick={() => setConfirmDeleteProjectId(project.id)}
                          aria-label={`Delete "${project.title}"`}
                        >
                          <Trash2 className="size-4 text-muted-foreground hover:text-destructive" />
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1 pt-2">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>
                        {project.completedMilestones} /{" "}
                        {project.totalMilestones} milestones completed
                      </span>
                      <span className="font-medium tabular-nums text-foreground">
                        {project.progressPercent}%
                      </span>
                    </div>
                    <Progress value={project.progressPercent} />
                  </div>
                </CardHeader>

                {!isCollapsed && (
                  <CardContent className="pt-0">
                    {project.milestones.length === 0 ? (
                      <p className="rounded-lg border border-dashed py-4 text-center text-xs text-muted-foreground">
                        No milestones yet. Click &ldquo;Add Milestone&rdquo; to
                        break this project into steps.
                      </p>
                    ) : (
                      <div className="divide-y rounded-lg border">
                        {project.milestones.map((milestone) => {
                          const isMilestoneBusy =
                            busyKey === `milestone:${milestone.id}`;

                          return (
                            <div
                              key={milestone.id}
                              className={cn(
                                "flex items-center justify-between gap-3 p-3",
                                isMilestoneBusy &&
                                  "pointer-events-none opacity-60"
                              )}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <Checkbox
                                  checked={milestone.is_completed}
                                  onCheckedChange={(checked) =>
                                    handleToggleMilestone(
                                      milestone,
                                      Boolean(checked)
                                    )
                                  }
                                  aria-label={`Mark "${milestone.title}" as completed`}
                                />
                                <span
                                  className={cn(
                                    "text-sm font-medium break-words",
                                    milestone.is_completed &&
                                      "line-through text-muted-foreground"
                                  )}
                                >
                                  {milestone.title}
                                </span>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <Button
                                  size="icon-xs"
                                  variant="ghost"
                                  onClick={() => {
                                    setMilestoneProject({
                                      id: project.id,
                                      title: project.title,
                                      nextOrder: project.milestones.length + 1,
                                    });
                                    setEditingMilestone(milestone);
                                    setMilestoneDialogOpen(true);
                                  }}
                                  aria-label={`Edit "${milestone.title}"`}
                                >
                                  <Pencil className="size-3.5" />
                                </Button>

                                {confirmDeleteMilestoneId === milestone.id ? (
                                  <div className="flex items-center gap-1">
                                    <Button
                                      size="xs"
                                      variant="destructive"
                                      onClick={() =>
                                        handleDeleteMilestone(milestone)
                                      }
                                    >
                                      Confirm
                                    </Button>
                                    <Button
                                      size="xs"
                                      variant="ghost"
                                      onClick={() =>
                                        setConfirmDeleteMilestoneId(null)
                                      }
                                    >
                                      Cancel
                                    </Button>
                                  </div>
                                ) : (
                                  <Button
                                    size="icon-xs"
                                    variant="ghost"
                                    onClick={() =>
                                      setConfirmDeleteMilestoneId(milestone.id)
                                    }
                                    aria-label={`Delete "${milestone.title}"`}
                                  >
                                    <Trash2 className="size-3.5 text-muted-foreground hover:text-destructive" />
                                  </Button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <ProjectFormDialog
        open={projectDialogOpen}
        onOpenChange={setProjectDialogOpen}
        editingProject={editingProject}
        onSaved={handleProjectSaved}
      />

      <MilestoneFormDialog
        open={milestoneDialogOpen}
        onOpenChange={setMilestoneDialogOpen}
        projectId={milestoneProject?.id ?? null}
        projectTitle={milestoneProject?.title ?? ""}
        defaultSortOrder={milestoneProject?.nextOrder ?? 1}
        editingMilestone={editingMilestone}
        onSaved={handleMilestoneSaved}
      />
    </div>
  );
}
