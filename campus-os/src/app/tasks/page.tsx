import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { Card, CardContent } from "@/components/ui/card";
import type {
  TaskProjectOption,
  TaskSubjectOption,
} from "@/components/tasks/task-form-dialog";
import { TaskManager } from "@/components/tasks/task-manager";
import { getOptionalAuthenticatedUser } from "@/lib/supabase/server";
import { listSubjectsWithTopics } from "@/services/learning.service";
import { listProjectsWithMilestones } from "@/services/projects.service";
import { listTasks } from "@/services/tasks.service";
import type { Task } from "@/types/database";

interface TasksPageProps {
  searchParams: Promise<{ q?: string }>;
}

async function TasksLoader({ searchParams }: TasksPageProps) {
  await connection();
  const auth = await getOptionalAuthenticatedUser();
  if (!auth) {
    redirect("/login");
  }

  const params = await searchParams;
  const initialSearchQuery = params.q?.trim() ?? "";

  let initialTasks: Task[] = [];
  let initialSubjects: TaskSubjectOption[] = [];
  let initialProjects: TaskProjectOption[] = [];
  let initialError: string | null = null;

  try {
    const [tasks, subjects, projects] = await Promise.all([
      listTasks(auth.supabase),
      listSubjectsWithTopics(auth.supabase),
      listProjectsWithMilestones(auth.supabase),
    ]);
    initialTasks = tasks;
    initialSubjects = subjects.map((s) => ({
      id: s.id,
      name: s.name,
      code: s.code,
      color: s.color,
    }));
    initialProjects = projects.map((p) => ({
      id: p.id,
      title: p.title,
    }));
  } catch (err) {
    initialError =
      err instanceof Error
        ? err.message
        : "Failed to load tasks from database.";
  }

  return (
    <TaskManager
      key={initialSearchQuery}
      initialTasks={initialTasks}
      initialSubjects={initialSubjects}
      initialProjects={initialProjects}
      initialSearchQuery={initialSearchQuery}
      initialError={initialError}
    />
  );
}

export default function TasksPage(props: TasksPageProps) {
  return (
    <Suspense
      fallback={
        <Card className="rounded-2xl">
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Loading tasks...
          </CardContent>
        </Card>
      }
    >
      <TasksLoader searchParams={props.searchParams} />
    </Suspense>
  );
}
