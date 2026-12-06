"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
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
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Task, TaskPriority, TaskStatus } from "@/types/database";
import {
  TaskFormDialog,
  type TaskProjectOption,
  type TaskSubjectOption,
} from "./task-form-dialog";

interface TaskManagerProps {
  initialTasks: Task[];
  initialSubjects?: TaskSubjectOption[];
  initialProjects?: TaskProjectOption[];
  initialSearchQuery?: string;
  initialError?: string | null;
}

const PRIORITY_BADGE: Record<
  TaskPriority,
  { label: string; variant: "destructive" | "secondary" | "outline" }
> = {
  high: { label: "High", variant: "destructive" },
  medium: { label: "Medium", variant: "secondary" },
  low: { label: "Low", variant: "outline" },
};

const CATEGORY_LABEL: Record<Task["category"], string> = {
  assignment: "Assignment",
  reminder: "Reminder",
  general: "General",
};

const STATUS_FILTERS: { value: "all" | TaskStatus; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "in_progress", label: "In Progress" },
  { value: "completed", label: "Completed" },
];

export function TaskManager({
  initialTasks,
  initialSubjects = [],
  initialProjects = [],
  initialSearchQuery = "",
  initialError = null,
}: TaskManagerProps) {
  const router = useRouter();
  const assistant = useOptionalAssistant();
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [subjects, setSubjects] = useState<TaskSubjectOption[]>(initialSubjects);
  const [projects, setProjects] = useState<TaskProjectOption[]>(initialProjects);
  const [statusFilter, setStatusFilter] = useState<"all" | TaskStatus>("all");
  const [priorityFilter, setPriorityFilter] = useState<"all" | TaskPriority>(
    "all"
  );
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [prevInitialQuery, setPrevInitialQuery] = useState(initialSearchQuery);
  if (prevInitialQuery !== initialSearchQuery) {
    setPrevInitialQuery(initialSearchQuery);
    setSearchQuery(initialSearchQuery);
  }
  const deferredSearch = useDeferredValue(searchQuery);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(initialError);

  const counts = useMemo(() => {
    return tasks.reduce(
      (acc, task) => {
        acc[task.status] += 1;
        return acc;
      },
      { pending: 0, in_progress: 0, completed: 0 }
    );
  }, [tasks]);

  const subjectById = useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects]
  );

  const projectById = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  );

  const filteredTasks = useMemo(() => {
    const q = deferredSearch.trim();
    return tasks.filter((task) => {
      if (statusFilter !== "all" && task.status !== statusFilter) return false;
      if (priorityFilter !== "all" && task.priority !== priorityFilter) {
        return false;
      }
      if (q && !matchesSearchQuery(q, [task.title, task.description])) {
        return false;
      }
      return true;
    });
  }, [tasks, statusFilter, priorityFilter, deferredSearch]);

  async function refreshFromApi() {
    setRefreshing(true);
    setError(null);
    try {
      const [tasksRes, subjectsRes, projectsRes] = await Promise.all([
        fetch("/api/tasks", { cache: "no-store" }),
        fetch("/api/subjects", { cache: "no-store" }),
        fetch("/api/projects", { cache: "no-store" }),
      ]);
      const tasksData = await tasksRes.json();
      if (!tasksRes.ok) {
        setError(tasksData?.error ?? "Failed to refresh tasks.");
        return;
      }
      setTasks(tasksData.tasks as Task[]);

      if (subjectsRes.ok) {
        const subjectsData = await subjectsRes.json();
        setSubjects(
          (subjectsData.subjects ?? []).map((s: TaskSubjectOption) => ({
            id: s.id,
            name: s.name,
            code: s.code,
            color: s.color,
          }))
        );
      }
      if (projectsRes.ok) {
        const projectsData = await projectsRes.json();
        setProjects(
          (projectsData.projects ?? []).map((p: TaskProjectOption) => ({
            id: p.id,
            title: p.title,
          }))
        );
      }
      router.refresh();
    } catch {
      setError("Network error while loading tasks.");
    } finally {
      setRefreshing(false);
    }
  }

  async function handleToggleComplete(task: Task, checked: boolean) {
    const nextStatus: TaskStatus = checked ? "completed" : "pending";
    setBusyId(task.id);
    setError(null);

    try {
      const response = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data?.error ?? "Failed to update task status.");
        return;
      }
      const updated = data.task as Task;
      setTasks((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      router.refresh();
    } catch {
      setError("Network error while updating task.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id: string) {
    setBusyId(id);
    setError(null);

    try {
      const response = await fetch(`/api/tasks/${id}`, {
        method: "DELETE",
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data?.error ?? "Failed to delete task.");
        return;
      }
      setTasks((prev) => prev.filter((item) => item.id !== id));
      setConfirmDeleteId(null);
      void assistant?.refreshWorkspaceContext();
      router.refresh();
    } catch {
      setError("Network error while deleting task.");
    } finally {
      setBusyId(null);
    }
  }

  function handleSaved(saved: Task, isEdit: boolean) {
    setTasks((prev) =>
      isEdit
        ? prev.map((item) => (item.id === saved.id ? saved : item))
        : [saved, ...prev]
    );
    void assistant?.refreshWorkspaceContext();
    router.refresh();
  }

  function openCreateDialog() {
    setEditingTask(null);
    setDialogOpen(true);
  }

  function openEditDialog(task: Task) {
    setEditingTask(task);
    setDialogOpen(true);
  }

  return (
    <div className="space-y-6">
      {/* Header & Primary Action */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Task Manager</h2>
          <p className="text-sm text-muted-foreground">
            Track assignments, reminders, and priorities.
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
            onClick={openCreateDialog}
          >
            <Plus className="size-4" />
            New Task
          </Button>
        </div>
      </div>

      {/* Pastel Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl bg-pastel-amber p-4 text-pastel-amber-fg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold opacity-90">Pending</span>
            <span className="flex size-7 items-center justify-center rounded-full bg-white/80">
              <Circle className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums">{counts.pending}</p>
        </div>
        <div className="rounded-2xl bg-pastel-sky p-4 text-pastel-sky-fg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold opacity-90">In Progress</span>
            <span className="flex size-7 items-center justify-center rounded-full bg-white/80">
              <Clock className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums">{counts.in_progress}</p>
        </div>
        <div className="rounded-2xl bg-pastel-mint p-4 text-pastel-mint-fg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold opacity-90">Completed</span>
            <span className="flex size-7 items-center justify-center rounded-full bg-white/80">
              <CheckCircle2 className="size-3.5" />
            </span>
          </div>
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

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search tasks, subjects, projects..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="rounded-full bg-card pr-8 pl-9"
              aria-label="Search tasks"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear task search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
          <Select
            value={priorityFilter}
            onValueChange={(val) => {
              if (val) setPriorityFilter(val as "all" | TaskPriority);
            }}
          >
            <SelectTrigger className="w-full rounded-full bg-card sm:w-36" aria-label="Filter by priority">
              <SelectValue>
                {priorityFilter === "all"
                  ? "All Priorities"
                  : PRIORITY_BADGE[priorityFilter].label}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Priorities</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Task List */}
      {filteredTasks.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm font-medium">
              {tasks.length === 0
                ? "No tasks yet"
                : searchQuery.trim()
                  ? `No results found for "${searchQuery.trim()}"`
                  : "No tasks match your current filters"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {tasks.length === 0
                ? "Create your first assignment or reminder to start tracking."
                : "Try clearing your search or switching status/priority filters."}
            </p>
            {tasks.length === 0 ? (
              <Button size="sm" className="mt-4" onClick={openCreateDialog}>
                <Plus className="size-4" />
                Add Your First Task
              </Button>
            ) : (
              <Button
                size="sm"
                variant="outline"
                className="mt-4 rounded-full"
                onClick={() => {
                  setSearchQuery("");
                  setStatusFilter("all");
                  setPriorityFilter("all");
                }}
              >
                Clear search &amp; filters
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {filteredTasks.map((task) => {
            const isCompleted = task.status === "completed";
            const isBusy = busyId === task.id;
            const priorityMeta = PRIORITY_BADGE[task.priority];
            const isOverdue = isDeadlineOverdue(task.due_date);
            const linkedSubject = task.subject_id
              ? subjectById.get(task.subject_id)
              : undefined;
            const linkedProject = task.project_id
              ? projectById.get(task.project_id)
              : undefined;

            return (
              <Card
                key={task.id}
                className={cn(
                  "rounded-2xl shadow-2xs transition-all hover:shadow-xs",
                  isCompleted && "opacity-75",
                  isBusy && "pointer-events-none opacity-60"
                )}
              >
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3 min-w-0">
                    <Checkbox
                      checked={isCompleted}
                      onCheckedChange={(checked) =>
                        handleToggleComplete(task, Boolean(checked))
                      }
                      aria-label={`Mark "${task.title}" as completed`}
                      className="mt-0.5"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            "font-medium leading-snug break-words",
                            isCompleted && "line-through text-muted-foreground"
                          )}
                        >
                          {task.title}
                        </span>
                        {task.status === "in_progress" && (
                          <Badge className="rounded-full bg-pastel-sky text-pastel-sky-fg border-0">
                            In Progress
                          </Badge>
                        )}
                      </div>

                      {task.description && (
                        <p className="text-xs text-muted-foreground break-words">
                          {task.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <Badge
                          variant="outline"
                          className={cn(
                            "rounded-full border-0 font-semibold",
                            task.priority === "high"
                              ? "bg-pastel-pink text-pastel-pink-fg"
                              : task.priority === "medium"
                                ? "bg-pastel-amber text-pastel-amber-fg"
                                : "bg-pastel-sky text-pastel-sky-fg"
                          )}
                        >
                          {priorityMeta.label}
                        </Badge>
                        <Badge variant="outline">
                          {CATEGORY_LABEL[task.category]}
                        </Badge>
                        {linkedSubject && (
                          <Badge variant="outline" className="gap-1.5">
                            <span
                              className="size-2 rounded-full"
                              style={{ backgroundColor: linkedSubject.color }}
                            />
                            {linkedSubject.code ?? linkedSubject.name}
                          </Badge>
                        )}
                        {linkedProject && (
                          <Badge variant="outline" className="gap-1">
                            <FolderKanban className="size-3" />
                            <span className="max-w-40 truncate">
                              {linkedProject.title}
                            </span>
                          </Badge>
                        )}
                        {task.due_date && (
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 text-xs",
                              isOverdue && !isCompleted
                                ? "font-medium text-destructive"
                                : "text-muted-foreground"
                            )}
                          >
                            <Calendar className="size-3" />
                            <LocalDeadline
                              value={task.due_date}
                              prefix={
                                isOverdue && !isCompleted ? "Overdue (" : ""
                              }
                            />
                            {isOverdue && !isCompleted ? ")" : ""}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 shrink-0">
                    {assistant ? (
                      <button
                        type="button"
                        onClick={() =>
                          assistant.openAssistant({
                            mode: "breakdown",
                            taskId: task.id,
                          })
                        }
                        aria-label={`Ask Campus Mentor about "${task.title}"`}
                        title="Ask Campus Mentor / Break down this task"
                        className="inline-flex size-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-pastel-sky hover:text-pastel-sky-fg"
                      >
                        <Sparkles className="size-4" />
                      </button>
                    ) : (
                      <Link
                        href={`/assistant?taskId=${task.id}&mode=breakdown`}
                        aria-label={`Ask AI about "${task.title}"`}
                        title="Ask AI / Break down this task"
                        className="inline-flex size-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-pastel-sky hover:text-pastel-sky-fg"
                      >
                        <Sparkles className="size-4" />
                      </Link>
                    )}

                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => openEditDialog(task)}
                      aria-label={`Edit "${task.title}"`}
                    >
                      <Pencil className="size-4" />
                    </Button>

                    {confirmDeleteId === task.id ? (
                      <div className="flex items-center gap-1">
                        <Button
                          variant="destructive"
                          size="xs"
                          onClick={() => handleDelete(task.id)}
                          disabled={isBusy}
                        >
                          Confirm
                        </Button>
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => setConfirmDeleteId(null)}
                          disabled={isBusy}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setConfirmDeleteId(task.id)}
                        aria-label={`Delete "${task.title}"`}
                      >
                        <Trash2 className="size-4 text-muted-foreground hover:text-destructive" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <TaskFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingTask={editingTask}
        subjects={subjects}
        projects={projects}
        onSaved={handleSaved}
      />
    </div>
  );
}
