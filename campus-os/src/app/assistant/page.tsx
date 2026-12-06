import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { Card, CardContent } from "@/components/ui/card";
import { AssistantPanel } from "@/components/assistant/assistant-panel";
import { getOptionalAuthenticatedUser } from "@/lib/supabase/server";
import { aiModeSchema, type AiMode } from "@/lib/validators/ai";
import { uuidSchema } from "@/lib/validators/common";
import { getAssistantWorkspaceContext } from "@/services/assistant-context.service";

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
  const { contextOptions, credits } = await getAssistantWorkspaceContext(
    auth.supabase,
    auth.user.id
  );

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
  const initialMode: AiMode | undefined = parsedMode.success
    ? parsedMode.data
    : undefined;

  return (
    <AssistantPanel
      contextOptions={contextOptions}
      initialCredits={credits}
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
            Loading Campus Mentor...
          </CardContent>
        </Card>
      }
    >
      <AssistantGate searchParams={props.searchParams} />
    </Suspense>
  );
}
