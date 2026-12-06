import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { Card, CardContent } from "@/components/ui/card";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { getOptionalAuthenticatedUser } from "@/lib/supabase/server";
import {
  getDashboardOverview,
  type DashboardOverview,
} from "@/services/dashboard.service";

const EMPTY_OVERVIEW: DashboardOverview = {
  tasks: {
    total: 0,
    pending: 0,
    inProgress: 0,
    completed: 0,
    overdue: 0,
    dueSoon: 0,
    upcoming: [],
  },
  learning: {
    totalSubjects: 0,
    totalTopics: 0,
    completedTopics: 0,
    overallProgressPercent: 0,
    subjects: [],
  },
  projects: {
    total: 0,
    active: 0,
    completed: 0,
    featured: [],
  },
  generatedAt: new Date(0).toISOString(),
};

async function DashboardLoader() {
  await connection();
  const auth = await getOptionalAuthenticatedUser();
  if (!auth) {
    redirect("/login");
  }

  let overview: DashboardOverview = {
    ...EMPTY_OVERVIEW,
    generatedAt: new Date().toISOString(),
  };
  let error: string | null = null;

  try {
    overview = await getDashboardOverview(auth.supabase);
  } catch (err) {
    error =
      err instanceof Error
        ? err.message
        : "Failed to load dashboard overview.";
  }

  return <DashboardView overview={overview} error={error} />;
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Loading dashboard...
          </CardContent>
        </Card>
      }
    >
      <DashboardLoader />
    </Suspense>
  );
}
