import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { Card, CardContent } from "@/components/ui/card";
import { ProjectManager } from "@/components/projects/project-manager";
import { getOptionalAuthenticatedUser } from "@/lib/supabase/server";
import {
  listProjectsWithMilestones,
  type ProjectWithMilestones,
} from "@/services/projects.service";

async function ProjectsLoader() {
  await connection();
  const auth = await getOptionalAuthenticatedUser();
  if (!auth) {
    redirect("/login");
  }

  let initialProjects: ProjectWithMilestones[] = [];
  let initialError: string | null = null;

  try {
    initialProjects = await listProjectsWithMilestones(auth.supabase);
  } catch (err) {
    initialError =
      err instanceof Error
        ? err.message
        : "Failed to load projects from database.";
  }

  return (
    <ProjectManager
      initialProjects={initialProjects}
      initialError={initialError}
    />
  );
}

export default function ProjectsPage() {
  return (
    <Suspense
      fallback={
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Loading projects...
          </CardContent>
        </Card>
      }
    >
      <ProjectsLoader />
    </Suspense>
  );
}
