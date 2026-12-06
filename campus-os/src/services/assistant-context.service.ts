import type { SupabaseClient } from "@supabase/supabase-js";
import { getAiCreditStatus, type AiCreditStatus } from "@/lib/gemini/client";
import { listSubjectsWithTopics } from "@/services/learning.service";
import { listProjectsWithMilestones } from "@/services/projects.service";
import { listTasks } from "@/services/tasks.service";

export interface AssistantContextOption {
  id: string;
  type: "subject" | "project" | "task";
  label: string;
  subtitle: string;
  color?: string;
  dueAt?: string | null;
}

/**
 * Loads selectable subjects, projects, and tasks for @mention / context attachment
 * along with the user's current AI credit status.
 */
export async function getAssistantWorkspaceContext(
  supabase: SupabaseClient,
  userId: string
): Promise<{
  contextOptions: AssistantContextOption[];
  credits: AiCreditStatus;
}> {
  const [tasks, subjects, projects] = await Promise.all([
    listTasks(supabase).catch(() => []),
    listSubjectsWithTopics(supabase).catch(() => []),
    listProjectsWithMilestones(supabase).catch(() => []),
  ]);

  const contextOptions: AssistantContextOption[] = [
    ...subjects.map((s) => ({
      id: s.id,
      type: "subject" as const,
      label: s.code ? `${s.code}: ${s.name}` : s.name,
      subtitle: `${s.completedTopics}/${s.totalTopics} topics (${s.progressPercent}%)`,
      color: s.color,
    })),
    ...projects.map((p) => ({
      id: p.id,
      type: "project" as const,
      label: p.title,
      subtitle: `${p.status.replace("_", " ")} · ${p.completedMilestones}/${p.totalMilestones} milestones`,
      dueAt: p.target_date,
    })),
    ...tasks.map((t) => ({
      id: t.id,
      type: "task" as const,
      label: t.title,
      subtitle: `${t.category} · ${t.priority} priority`,
      dueAt: t.due_date,
    })),
  ];

  return {
    contextOptions,
    credits: getAiCreditStatus(userId),
  };
}
