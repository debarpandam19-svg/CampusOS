import { Suspense } from "react";
import { connection } from "next/server";

import { Card, CardContent } from "@/components/ui/card";
import { ProjectManager } from "@/components/projects/project-manager";
import {
  listProjectsWithMilestones,
  type ProjectWithMilestones,
} from "@/services/projects.service";

async function ProjectsLoader() {
  await connection();

  let initialProjects: ProjectWithMilestones[] = [];
  let initialError: string | null = null;

  try {
    initialProjects = await listProjectsWithMilestones();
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
