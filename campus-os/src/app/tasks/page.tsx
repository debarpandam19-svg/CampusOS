import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { Card, CardContent } from "@/components/ui/card";
import { TaskManager } from "@/components/tasks/task-manager";
import { getOptionalAuthenticatedUser } from "@/lib/supabase/server";
import { listTasks } from "@/services/tasks.service";
import type { Task } from "@/types/database";

async function TasksLoader() {
  await connection();
  const auth = await getOptionalAuthenticatedUser();
  if (!auth) {
    redirect("/login");
  }

  let initialTasks: Task[] = [];
  let initialError: string | null = null;

  try {
    initialTasks = await listTasks(auth.supabase);
  } catch (err) {
    initialError =
      err instanceof Error
        ? err.message
        : "Failed to load tasks from database.";
  }

  return (
    <TaskManager initialTasks={initialTasks} initialError={initialError} />
  );
}

export default function TasksPage() {
  return (
    <Suspense
      fallback={
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Loading tasks...
          </CardContent>
        </Card>
      }
    >
      <TasksLoader />
    </Suspense>
  );
}
