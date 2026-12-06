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

interface ProjectsPageProps {
  searchParams: Promise<{ q?: string }>;
}

async function ProjectsLoader({ searchParams }: ProjectsPageProps) {
  await connection();
  const auth = await getOptionalAuthenticatedUser();
  if (!auth) {
    redirect("/login");
  }

  const params = await searchParams;
  const initialSearchQuery = params.q?.trim() ?? "";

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
      initialSearchQuery={initialSearchQuery}
      initialError={initialError}
    />
  );
}

export default function ProjectsPage(props: ProjectsPageProps) {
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
      <ProjectsLoader searchParams={props.searchParams} />
    </Suspense>
  );
}
