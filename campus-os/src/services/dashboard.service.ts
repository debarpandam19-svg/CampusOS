import type { SupabaseClient } from "@supabase/supabase-js";
import { isDateOnlyValue, isDeadlineOverdue } from "@/lib/utils";
import {
  listSubjectsWithTopics,
  type SubjectWithTopics,
} from "@/services/learning.service";
import {
  listProjectsWithMilestones,
  type ProjectWithMilestones,
} from "@/services/projects.service";
import { listTasks } from "@/services/tasks.service";
import type { Task } from "@/types/database";

export interface DashboardOverview {
  tasks: {
    total: number;
    pending: number;
    inProgress: number;
    completed: number;
    overdue: number;
    dueSoon: number;
    upcoming: Task[];
  };
  learning: {
    totalSubjects: number;
    totalTopics: number;
    completedTopics: number;
    overallProgressPercent: number;
    subjects: Pick<
      SubjectWithTopics,
      | "id"
      | "name"
      | "code"
      | "color"
      | "totalTopics"
      | "completedTopics"
      | "progressPercent"
    >[];
  };
  projects: {
    total: number;
    active: number;
    completed: number;
    featured: Pick<
      ProjectWithMilestones,
      | "id"
      | "title"
      | "status"
      | "target_date"
      | "totalMilestones"
      | "completedMilestones"
      | "progressPercent"
    >[];
  };
  generatedAt: string;
}

const PRIORITY_WEIGHT: Record<Task["priority"], number> = {
  high: 0,
  medium: 1,
  low: 2,
};

/**
 * Aggregates live metrics and top items for the signed-in user.
 */
export async function getDashboardOverview(
  supabase: SupabaseClient
): Promise<DashboardOverview> {
  const [allTasks, allSubjects, allProjects] = await Promise.all([
    listTasks(supabase),
    listSubjectsWithTopics(supabase),
    listProjectsWithMilestones(supabase),
  ]);

  const now = new Date();
  const nowMs = now.getTime();
  const sevenDaysLaterMs = nowMs + 7 * 24 * 60 * 60 * 1000;

  const openTasks = allTasks.filter((t) => t.status !== "completed");
  const pending = allTasks.filter((t) => t.status === "pending").length;
  const inProgress = allTasks.filter((t) => t.status === "in_progress").length;
  const completed = allTasks.filter((t) => t.status === "completed").length;

  let overdue = 0;
  let dueSoon = 0;
  for (const task of openTasks) {
    if (!task.due_date) continue;
    if (isDeadlineOverdue(task.due_date, now)) {
      overdue += 1;
      continue;
    }
    const dueMs = isDateOnlyValue(task.due_date)
      ? new Date(`${task.due_date}T23:59:59.999Z`).getTime()
      : new Date(task.due_date).getTime();
    if (!Number.isNaN(dueMs) && dueMs <= sevenDaysLaterMs) {
      dueSoon += 1;
    }
  }

  const upcoming = [...openTasks]
    .sort((a, b) => {
      if (a.due_date && b.due_date) {
        const cmp = a.due_date.localeCompare(b.due_date);
        if (cmp !== 0) return cmp;
      } else if (a.due_date) {
        return -1;
      } else if (b.due_date) {
        return 1;
      }
      return PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
    })
    .slice(0, 5);

  const totalTopics = allSubjects.reduce((sum, s) => sum + s.totalTopics, 0);
  const completedTopics = allSubjects.reduce(
    (sum, s) => sum + s.completedTopics,
    0
  );
  const overallProgressPercent =
    totalTopics === 0 ? 0 : Math.round((completedTopics / totalTopics) * 100);

  const activeProjects = allProjects.filter(
    (p) => p.status === "planning" || p.status === "in_progress"
  );
  const completedProjects = allProjects.filter(
    (p) => p.status === "completed"
  ).length;

  return {
    tasks: {
      total: allTasks.length,
      pending,
      inProgress,
      completed,
      overdue,
      dueSoon,
      upcoming,
    },
    learning: {
      totalSubjects: allSubjects.length,
      totalTopics,
      completedTopics,
      overallProgressPercent,
      subjects: allSubjects.slice(0, 4).map((s) => ({
        id: s.id,
        name: s.name,
        code: s.code,
        color: s.color,
        totalTopics: s.totalTopics,
        completedTopics: s.completedTopics,
        progressPercent: s.progressPercent,
      })),
    },
    projects: {
      total: allProjects.length,
      active: activeProjects.length,
      completed: completedProjects,
      featured: activeProjects.slice(0, 4).map((p) => ({
        id: p.id,
        title: p.title,
        status: p.status,
        target_date: p.target_date,
        totalMilestones: p.totalMilestones,
        completedMilestones: p.completedMilestones,
        progressPercent: p.progressPercent,
      })),
    },
    generatedAt: new Date().toISOString(),
  };
}
