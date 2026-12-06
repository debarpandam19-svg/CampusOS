import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { Card, CardContent } from "@/components/ui/card";
import {
  AssistantPanel,
  type AssistantContextOption,
} from "@/components/assistant/assistant-panel";
import { getOptionalAuthenticatedUser } from "@/lib/supabase/server";
import { aiModeSchema, type AiMode } from "@/lib/validators/ai";
import { uuidSchema } from "@/lib/validators/common";
import { listSubjectsWithTopics } from "@/services/learning.service";
import { listProjectsWithMilestones } from "@/services/projects.service";
import { listTasks } from "@/services/tasks.service";

interface AssistantPageProps {
  searchParams: Promise<{
    taskId?: string;
    subjectId?: string;
    projectId?: string;
    mode?: string;
  }>;
}

async function AssistantGate({ searchParams }: AssistantPageProps) {
  await connection();
  const auth = await getOptionalAuthenticatedUser();
  if (!auth) {
    redirect("/login");
  }

  const params = await searchParams;
  const [tasks, subjects, projects] = await Promise.all([
    listTasks(auth.supabase).catch(() => []),
    listSubjectsWithTopics(auth.supabase).catch(() => []),
    listProjectsWithMilestones(auth.supabase).catch(() => []),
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
    })),
    ...tasks.map((t) => ({
      id: t.id,
      type: "task" as const,
      label: t.title,
      subtitle: `${t.category} · ${t.priority} priority${
        t.due_date ? ` · due ${t.due_date.slice(0, 10)}` : ""
      }`,
    })),
  ];

  const validTaskId = uuidSchema.safeParse(params.taskId).success
    ? params.taskId
    : undefined;
  const validSubjectId = uuidSchema.safeParse(params.subjectId).success
    ? params.subjectId
    : undefined;
  const validProjectId = uuidSchema.safeParse(params.projectId).success
    ? params.projectId
    : undefined;
  const parsedMode = aiModeSchema.safeParse(params.mode);
  const initialMode: AiMode = parsedMode.success ? parsedMode.data : "explain";

  return (
    <AssistantPanel
      contextOptions={contextOptions}
      initialMode={initialMode}
      initialTaskIds={validTaskId ? [validTaskId] : []}
      initialSubjectIds={validSubjectId ? [validSubjectId] : []}
      initialProjectIds={validProjectId ? [validProjectId] : []}
    />
  );
}

export default function AssistantPage(props: AssistantPageProps) {
  return (
    <Suspense
      fallback={
        <Card className="rounded-2xl">
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Loading AI assistant...
          </CardContent>
        </Card>
      }
    >
      <AssistantGate searchParams={props.searchParams} />
    </Suspense>
  );
}
