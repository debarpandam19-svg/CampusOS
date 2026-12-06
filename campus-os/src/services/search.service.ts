import type { SupabaseClient } from "@supabase/supabase-js";
import { matchesSearchQuery } from "@/lib/search-match";
import { listSubjectsWithTopics } from "@/services/learning.service";
import { listProjectsWithMilestones } from "@/services/projects.service";
import { listTasks } from "@/services/tasks.service";

export type GlobalSearchResultType =
  | "task"
  | "subject"
  | "topic"
  | "project"
  | "milestone";

export interface GlobalSearchResult {
  id: string;
  type: GlobalSearchResultType;
  title: string;
  subtitle: string;
  href: string;
  badge: string;
}

/**
 * Searches strictly across Tasks, Subjects, Topics, Projects, and Milestones
 * using word/segment-prefix matching on each item's own content fields.
 */
export async function searchWorkspace(
  supabase: SupabaseClient,
  rawQuery: string,
  limitPerGroup = 5
): Promise<GlobalSearchResult[]> {
  const trimmed = rawQuery.trim();
  if (!trimmed) return [];

  const [tasks, subjects, projects] = await Promise.all([
    listTasks(supabase),
    listSubjectsWithTopics(supabase),
    listProjectsWithMilestones(supabase),
  ]);

  const subjectById = new Map(subjects.map((s) => [s.id, s]));

  const primaryMatches: GlobalSearchResult[] = [];
  const secondaryMatches: GlobalSearchResult[] = [];

  for (const task of tasks) {
    const titleMatched = matchesSearchQuery(trimmed, [task.title]);
    const descMatched =
      !titleMatched && matchesSearchQuery(trimmed, [task.description]);

    if (!titleMatched && !descMatched) continue;

    const linkedSubject = task.subject_id
      ? subjectById.get(task.subject_id)
      : undefined;
    const item: GlobalSearchResult = {
      id: `task:${task.id}`,
      type: "task",
      title: task.title,
      subtitle: [
        task.status.replace("_", " "),
        task.priority,
        linkedSubject?.code ?? linkedSubject?.name,
      ]
        .filter(Boolean)
        .join(" · "),
      href: `/tasks?q=${encodeURIComponent(trimmed)}`,
      badge: "Task",
    };

    if (titleMatched) {
      primaryMatches.push(item);
    } else {
      secondaryMatches.push(item);
    }
  }

  for (const subject of subjects) {
    if (matchesSearchQuery(trimmed, [subject.name, subject.code])) {
      primaryMatches.push({
        id: `subject:${subject.id}`,
        type: "subject",
        title: subject.code ? `${subject.code}: ${subject.name}` : subject.name,
        subtitle: `${subject.completedTopics}/${subject.totalTopics} topics (${subject.progressPercent}%)`,
        href: `/learning?q=${encodeURIComponent(trimmed)}`,
        badge: "Subject",
      });
    }

    for (const topic of subject.topics) {
      const titleMatched = matchesSearchQuery(trimmed, [topic.title]);
      const notesMatched =
        !titleMatched && matchesSearchQuery(trimmed, [topic.notes]);

      if (!titleMatched && !notesMatched) continue;

      const item: GlobalSearchResult = {
        id: `topic:${topic.id}`,
        type: "topic",
        title: topic.title,
        subtitle: `${subject.code ?? subject.name} · ${
          topic.is_completed ? "Completed" : "Pending"
        }`,
        href: `/learning?q=${encodeURIComponent(trimmed)}`,
        badge: "Topic",
      };

      if (titleMatched) {
        primaryMatches.push(item);
      } else {
        secondaryMatches.push(item);
      }
    }
  }

  for (const project of projects) {
    const titleMatched = matchesSearchQuery(trimmed, [project.title]);
    const descMatched =
      !titleMatched && matchesSearchQuery(trimmed, [project.description]);

    if (titleMatched || descMatched) {
      const item: GlobalSearchResult = {
        id: `project:${project.id}`,
        type: "project",
        title: project.title,
        subtitle: `${project.status.replace("_", " ")} · ${
          project.completedMilestones
        }/${project.totalMilestones} milestones`,
        href: `/projects?q=${encodeURIComponent(trimmed)}`,
        badge: "Project",
      };

      if (titleMatched) {
        primaryMatches.push(item);
      } else {
        secondaryMatches.push(item);
      }
    }

    for (const milestone of project.milestones) {
      if (matchesSearchQuery(trimmed, [milestone.title])) {
        primaryMatches.push({
          id: `milestone:${milestone.id}`,
          type: "milestone",
          title: milestone.title,
          subtitle: `${project.title} · ${
            milestone.is_completed ? "Completed" : "Pending"
          }`,
          href: `/projects?q=${encodeURIComponent(trimmed)}`,
          badge: "Milestone",
        });
      }
    }
  }

  return [...primaryMatches, ...secondaryMatches].slice(0, limitPerGroup * 3);
}
