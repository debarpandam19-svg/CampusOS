import { Suspense } from "react";
import { connection } from "next/server";

import { Card, CardContent } from "@/components/ui/card";
import { LearningTracker } from "@/components/learning/learning-tracker";
import {
  listSubjectsWithTopics,
  type SubjectWithTopics,
} from "@/services/learning.service";

async function LearningLoader() {
  await connection();

  let initialSubjects: SubjectWithTopics[] = [];
  let initialError: string | null = null;

  try {
    initialSubjects = await listSubjectsWithTopics();
  } catch (err) {
    initialError =
      err instanceof Error
        ? err.message
        : "Failed to load learning subjects from database.";
  }

  return (
    <LearningTracker
      initialSubjects={initialSubjects}
      initialError={initialError}
    />
  );
}

export default function LearningPage() {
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
      <LearningLoader />
    </Suspense>
  );
}
