import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { Card, CardContent } from "@/components/ui/card";
import { LearningTracker } from "@/components/learning/learning-tracker";
import { getOptionalAuthenticatedUser } from "@/lib/supabase/server";
import {
  listSubjectsWithTopics,
  type SubjectWithTopics,
} from "@/services/learning.service";

interface LearningPageProps {
  searchParams: Promise<{ q?: string }>;
}

async function LearningLoader({ searchParams }: LearningPageProps) {
  await connection();
  const auth = await getOptionalAuthenticatedUser();
  if (!auth) {
    redirect("/login");
  }

  const params = await searchParams;
  const initialSearchQuery = params.q?.trim() ?? "";

  let initialSubjects: SubjectWithTopics[] = [];
  let initialError: string | null = null;

  try {
    initialSubjects = await listSubjectsWithTopics(auth.supabase);
  } catch (err) {
    initialError =
      err instanceof Error
        ? err.message
        : "Failed to load learning subjects from database.";
  }

  return (
    <LearningTracker
      initialSubjects={initialSubjects}
      initialSearchQuery={initialSearchQuery}
      initialError={initialError}
    />
  );
}

export default function LearningPage(props: LearningPageProps) {
  return (
    <Suspense
      fallback={
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Loading learning tracker...
          </CardContent>
        </Card>
      }
    >
      <LearningLoader searchParams={props.searchParams} />
    </Suspense>
  );
}
